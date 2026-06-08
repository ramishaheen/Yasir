import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from './lib/db';
import { verifyPassword, genToken, getCurrentMerchant } from './lib/auth';
import { genReference } from './lib/eligibility';

export const merchantRouter = Router();

const h =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

async function requireMerchant(req: Request, res: Response) {
  const m = await getCurrentMerchant(req);
  if (!m) {
    res.status(401).json({ error: 'Merchant authentication required' });
    return null;
  }
  return m;
}

merchantRouter.post(
  '/login',
  h(async (req, res) => {
    const body = z.object({ email: z.string(), password: z.string() }).parse(req.body);
    const m = await prisma.merchant.findUnique({ where: { email: body.email } });
    if (!m || !verifyPassword(body.password, m.passwordHash))
      return res.status(401).json({ error: 'Invalid credentials' });
    if (m.status === 'SUSPENDED') return res.status(403).json({ error: 'This merchant account is suspended' });
    res.json({ token: genToken(m.id), name: m.name });
  }),
);

merchantRouter.get(
  '/me',
  h(async (req, res) => {
    const m = await requireMerchant(req, res);
    if (!m) return;
    res.json({
      merchant: {
        id: m.id,
        name: m.name,
        email: m.email,
        sector: m.sector,
        crNumber: m.crNumber,
        status: m.status,
        vendor: { id: m.vendor.id, name: m.vendor.name, emoji: m.vendor.emoji },
      },
    });
  }),
);

merchantRouter.get(
  '/dashboard',
  h(async (req, res) => {
    const m = await requireMerchant(req, res);
    if (!m) return;
    const orders = await prisma.transaction.findMany({
      where: { vendorId: m.vendorId },
      orderBy: { createdAt: 'desc' },
      include: { facility: { include: { user: true } } },
    });
    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);
    const confirmed = orders.filter((o) => o.status === 'CONFIRMED');
    const todaySales = confirmed.filter((o) => new Date(o.createdAt) >= startToday).reduce((s, o) => s + o.amount, 0);
    const totalSales = confirmed.reduce((s, o) => s + o.amount, 0);
    const nextSettlement = await prisma.settlement.findFirst({
      where: { merchantId: m.id, status: 'PENDING' },
      orderBy: { scheduledFor: 'asc' },
    });
    res.json({
      todaySales,
      totalSales,
      approved: confirmed.length,
      pending: orders.filter((o) => o.status === 'PENDING').length,
      settlementAmount: nextSettlement?.amount ?? 0,
      recent: orders.slice(0, 6).map((o) => ({
        id: o.id,
        reference: o.reference,
        customer: o.facility.user.name,
        amount: o.amount,
        status: o.status,
        createdAt: o.createdAt,
      })),
    });
  }),
);

merchantRouter.get(
  '/orders',
  h(async (req, res) => {
    const m = await requireMerchant(req, res);
    if (!m) return;
    const orders = await prisma.transaction.findMany({
      where: { vendorId: m.vendorId },
      orderBy: { createdAt: 'desc' },
      include: { facility: { include: { user: true } } },
    });
    res.json({
      orders: orders.map((o) => ({
        id: o.id,
        reference: o.reference,
        customer: o.facility.user.name,
        amount: o.amount,
        tenorMonths: o.tenorMonths,
        status: o.status,
        createdAt: o.createdAt,
      })),
    });
  }),
);

merchantRouter.post(
  '/payment-links',
  h(async (req, res) => {
    const m = await requireMerchant(req, res);
    if (!m) return;
    const body = z
      .object({
        customerName: z.string().min(1),
        customerMobile: z.string().min(4),
        productName: z.string().min(1),
        amount: z.number().positive(),
        plans: z.array(z.number()).min(1),
      })
      .parse(req.body);
    const reference = genReference();
    const link = await prisma.paymentLink.create({
      data: {
        merchantId: m.id,
        customerName: body.customerName,
        customerMobile: body.customerMobile,
        productName: body.productName,
        amount: body.amount,
        plans: JSON.stringify(body.plans),
        reference,
      },
    });
    res.json({
      link: {
        ...link,
        plans: body.plans,
        payload: `YASER-PAY|ref=${reference}|merchant=${m.name}|amt=${body.amount.toFixed(2)}JOD`,
        url: `https://pay.yaser.jo/l/${reference}`,
      },
    });
  }),
);

merchantRouter.get(
  '/payment-links',
  h(async (req, res) => {
    const m = await requireMerchant(req, res);
    if (!m) return;
    const links = await prisma.paymentLink.findMany({ where: { merchantId: m.id }, orderBy: { createdAt: 'desc' } });
    res.json({ links: links.map((l) => ({ ...l, plans: JSON.parse(l.plans) as number[] })) });
  }),
);

merchantRouter.get(
  '/settlements',
  h(async (req, res) => {
    const m = await requireMerchant(req, res);
    if (!m) return;
    const settlements = await prisma.settlement.findMany({
      where: { merchantId: m.id },
      orderBy: { scheduledFor: 'desc' },
    });
    res.json({ settlements, next: settlements.find((s) => s.status === 'PENDING') ?? null });
  }),
);

merchantRouter.get(
  '/analytics',
  h(async (req, res) => {
    const m = await requireMerchant(req, res);
    if (!m) return;
    const orders = await prisma.transaction.findMany({
      where: { vendorId: m.vendorId, status: 'CONFIRMED' },
      include: { facility: true },
    });
    const totalSales = orders.reduce((s, o) => s + o.amount, 0);
    const count = orders.length;
    const byTenor = [3, 6, 9, 12].map((t) => ({ tenor: t, count: orders.filter((o) => o.tenorMonths === t).length }));
    const unique = new Set(orders.map((o) => o.facility.userId)).size;
    res.json({
      totalSales,
      count,
      aov: count ? Math.round(totalSales / count) : 0,
      byTenor,
      uniqueCustomers: unique,
      repeatBuyers: Math.max(0, count - unique),
    });
  }),
);
