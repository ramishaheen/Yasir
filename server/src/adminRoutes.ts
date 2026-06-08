import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from './lib/db';
import { verifyPassword, genToken, getCurrentAdmin } from './lib/auth';

export const adminRouter = Router();

const h =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

async function requireAdmin(req: Request, res: Response) {
  const a = await getCurrentAdmin(req);
  if (!a) {
    res.status(401).json({ error: 'Admin authentication required' });
    return null;
  }
  return a;
}

const audit = (actor: string, action: string, target: string) =>
  prisma.auditLog.create({ data: { actor, action, target } });

function riskOf(u: { monthlySalary: number; existingMonthlyCommitments: number }, f: { approvedLimit: number; availableLimit: number } | null) {
  const dbr = u.monthlySalary > 0 ? u.existingMonthlyCommitments / u.monthlySalary : 1;
  const util = f && f.approvedLimit > 0 ? (f.approvedLimit - f.availableLimit) / f.approvedLimit : 0;
  if (util > 0.9 || dbr > 0.45) return 'High';
  if (util > 0.7 || dbr > 0.3) return 'Medium';
  return 'Low';
}

adminRouter.post(
  '/login',
  h(async (req, res) => {
    const body = z.object({ email: z.string(), password: z.string() }).parse(req.body);
    const a = await prisma.admin.findUnique({ where: { email: body.email } });
    if (!a || !verifyPassword(body.password, a.passwordHash))
      return res.status(401).json({ error: 'Invalid credentials' });
    res.json({ token: genToken(a.id), name: a.name });
  }),
);

adminRouter.get(
  '/overview',
  h(async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const [customers, merchants, activePlans, txns, pendingKyc, openDisputes] = await Promise.all([
      prisma.user.count(),
      prisma.merchant.count(),
      prisma.creditFacility.count({ where: { status: 'ACTIVE' } }),
      prisma.transaction.findMany({ where: { status: 'CONFIRMED' } }),
      prisma.user.count({ where: { kycStatus: 'PENDING' } }),
      prisma.dispute.count({ where: { status: 'OPEN' } }),
    ]);
    const volume = txns.reduce((s, t) => s + t.amount, 0);
    res.json({
      customers,
      merchants,
      activePlans,
      volume,
      transactions: txns.length,
      pendingKyc,
      openDisputes,
    });
  }),
);

adminRouter.get(
  '/customers',
  h(async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      include: { facilities: { orderBy: { activatedAt: 'desc' }, take: 1 } },
    });
    res.json({
      customers: users.map((u) => {
        const f = u.facilities[0] ?? null;
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          kycStatus: u.kycStatus,
          approvedLimit: f?.approvedLimit ?? 0,
          usedLimit: f ? f.approvedLimit - f.availableLimit : 0,
          status: f?.status ?? 'NONE',
          risk: riskOf(u, f),
        };
      }),
    });
  }),
);

adminRouter.get(
  '/customers/:id',
  h(async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const u = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: {
        facilities: { orderBy: { activatedAt: 'desc' }, include: { transactions: { include: { vendor: true } } } },
      },
    });
    if (!u) return res.status(404).json({ error: 'Customer not found' });
    const f = u.facilities[0] ?? null;
    res.json({
      customer: {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        kycStatus: u.kycStatus,
        crifScore: u.crifScore,
        monthlySalary: u.monthlySalary,
        existingMonthlyCommitments: u.existingMonthlyCommitments,
        approvedLimit: f?.approvedLimit ?? 0,
        usedLimit: f ? f.approvedLimit - f.availableLimit : 0,
        status: f?.status ?? 'NONE',
        risk: riskOf(u, f),
        plans: (f?.transactions ?? []).map((t) => ({
          reference: t.reference,
          vendor: t.vendor.name,
          amount: t.amount,
          status: t.status,
        })),
      },
    });
  }),
);

adminRouter.post(
  '/customers/:id/freeze',
  h(async (req, res) => {
    const a = await requireAdmin(req, res);
    if (!a) return;
    const f = await prisma.creditFacility.findFirst({ where: { userId: req.params.id }, orderBy: { activatedAt: 'desc' } });
    if (f) await prisma.creditFacility.update({ where: { id: f.id }, data: { status: 'CLOSED' } });
    await audit(a.name, 'Froze account', req.params.id);
    res.json({ ok: true });
  }),
);

adminRouter.post(
  '/customers/:id/limit-increase',
  h(async (req, res) => {
    const a = await requireAdmin(req, res);
    if (!a) return;
    const f = await prisma.creditFacility.findFirst({ where: { userId: req.params.id, status: 'ACTIVE' }, orderBy: { activatedAt: 'desc' } });
    if (!f) return res.status(409).json({ error: 'No active facility' });
    const newLimit = Math.min(25000, Math.round(f.approvedLimit * 1.2));
    const delta = newLimit - f.approvedLimit;
    await prisma.creditFacility.update({ where: { id: f.id }, data: { approvedLimit: newLimit, availableLimit: f.availableLimit + delta } });
    await prisma.notification.create({
      data: { userId: req.params.id, type: 'LIMIT_INCREASE', title: `Your Yaser limit increased to JOD ${newLimit}`, body: 'Approved by Bank al Etihad operations.' },
    });
    await audit(a.name, `Increased limit to ${newLimit}`, req.params.id);
    res.json({ ok: true, newLimit });
  }),
);

adminRouter.get(
  '/merchants',
  h(async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const merchants = await prisma.merchant.findMany({ include: { vendor: { include: { transactions: { where: { status: 'CONFIRMED' } } } } } });
    res.json({
      merchants: merchants.map((m) => ({
        id: m.id,
        name: m.name,
        sector: m.sector,
        crNumber: m.crNumber,
        status: m.status,
        sales: m.vendor.transactions.reduce((s, t) => s + t.amount, 0),
      })),
    });
  }),
);

adminRouter.post(
  '/merchants/:id/status',
  h(async (req, res) => {
    const a = await requireAdmin(req, res);
    if (!a) return;
    const body = z.object({ status: z.enum(['ACTIVE', 'PENDING', 'SUSPENDED']) }).parse(req.body);
    await prisma.merchant.update({ where: { id: req.params.id }, data: { status: body.status } });
    await audit(a.name, `Set merchant status ${body.status}`, req.params.id);
    res.json({ ok: true });
  }),
);

adminRouter.get(
  '/payments',
  h(async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const txns = await prisma.transaction.findMany({
      where: { status: 'CONFIRMED' },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { facility: { include: { user: true } }, vendor: true },
    });
    const installments = await prisma.installment.findMany({ where: { status: 'DUE' } });
    const upcoming = installments.reduce((s, i) => s + i.amount, 0);
    res.json({
      collected: txns.reduce((s, t) => s + t.amount, 0),
      upcoming,
      rows: txns.map((t) => ({
        reference: t.reference,
        customer: t.facility.user.name,
        vendor: t.vendor.name,
        amount: t.amount,
        status: t.status,
        createdAt: t.createdAt,
      })),
    });
  }),
);

adminRouter.get(
  '/risk',
  h(async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const users = await prisma.user.findMany({ include: { facilities: { orderBy: { activatedAt: 'desc' }, take: 1 } } });
    const flagged = users
      .map((u) => {
        const f = u.facilities[0] ?? null;
        const risk = riskOf(u, f);
        const dbr = u.monthlySalary > 0 ? u.existingMonthlyCommitments / u.monthlySalary : 1;
        const util = f && f.approvedLimit > 0 ? (f.approvedLimit - f.availableLimit) / f.approvedLimit : 0;
        return { id: u.id, name: u.name, risk, dbr: Math.round(dbr * 100), utilization: Math.round(util * 100) };
      })
      .filter((x) => x.risk !== 'Low');
    res.json({ flagged });
  }),
);

// AI-assisted KYC review (modelled on profile completeness — in production this
// would call Bank al Etihad's KYC data source).
adminRouter.get(
  '/kyc',
  h(async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const pending = await prisma.user.findMany({ where: { kycStatus: 'PENDING' }, orderBy: { createdAt: 'desc' } });
    res.json({
      pending: pending.map((u) => {
        const complete = !!(u.name && u.email && u.phone && u.idNumber && u.dateOfBirth && u.address);
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          hasId: !!u.idNumber,
          aiRecommendation: complete ? 'Approve' : 'Needs review',
          aiConfidence: complete ? 92 : 54,
        };
      }),
    });
  }),
);

adminRouter.post(
  '/kyc/:id/approve',
  h(async (req, res) => {
    const a = await requireAdmin(req, res);
    if (!a) return;
    await prisma.user.update({ where: { id: req.params.id }, data: { kycStatus: 'VERIFIED', kycUpToDate: true, kycVerifiedAt: new Date() } });
    await audit(a.name, 'Approved KYC', req.params.id);
    res.json({ ok: true });
  }),
);

adminRouter.get(
  '/disputes',
  h(async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    res.json({ disputes: await prisma.dispute.findMany({ orderBy: { createdAt: 'desc' } }) });
  }),
);

adminRouter.post(
  '/disputes/:id/resolve',
  h(async (req, res) => {
    const a = await requireAdmin(req, res);
    if (!a) return;
    await prisma.dispute.update({ where: { id: req.params.id }, data: { status: 'RESOLVED' } });
    await audit(a.name, 'Resolved dispute', req.params.id);
    res.json({ ok: true });
  }),
);

adminRouter.get(
  '/audit',
  h(async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    res.json({ logs: await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }) });
  }),
);
