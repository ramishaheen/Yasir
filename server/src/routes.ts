import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from './lib/db';
import {
  TENOR_OPTIONS,
  TERMS_VERSION,
  PRODUCT_MIN_LIMIT,
  INACTIVITY_DAYS,
  evaluateEligibility,
  buildQuote,
  buildQrPayload,
  genReference,
  type ProfileInput,
} from './lib/eligibility';
import {
  getCurrentFacility,
  evaluateExpiry,
  applyLimitEvent,
  type LimitEventType,
} from './lib/facility';
import { getCurrentUser, hashPassword, verifyPassword, genToken, genOtp } from './lib/auth';
import { runAssistant } from './assistant';

export const router = Router();

const round2 = (v: number) => Math.round(v * 100) / 100;

// Wrap async handlers so rejected promises hit the error middleware.
const h =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

const profileOf = (u: {
  monthlySalary: number;
  salaryConsecutiveMonths: number;
  kycUpToDate: boolean;
  existingMonthlyCommitments: number;
}): ProfileInput => ({
  monthlySalary: u.monthlySalary,
  salaryConsecutiveMonths: u.salaryConsecutiveMonths,
  kycUpToDate: u.kycUpToDate,
  existingMonthlyCommitments: u.existingMonthlyCommitments,
});

const serializeFacility = (f: any) =>
  f && {
    id: f.id,
    approvedLimit: f.approvedLimit,
    availableLimit: f.availableLimit,
    status: f.status,
    activatedAt: f.activatedAt,
    expiresAt: f.expiresAt,
    lastActivityAt: f.lastActivityAt,
    daysUntilExpiry: Math.ceil((new Date(f.expiresAt).getTime() - Date.now()) / 86_400_000),
    notifyPaymentCommitment: f.notifyPaymentCommitment,
    notifySalaryIncrease: f.notifySalaryIncrease,
    notifyEarlySettlement: f.notifyEarlySettlement,
  };

const serializeEligibility = (e: any) =>
  e && {
    id: e.id,
    decision: e.decision,
    crifScore: e.crifScore,
    dbrRatio: e.dbrRatio,
    approvedLimit: e.approvedLimit,
    criteria: JSON.parse(e.criteria),
    createdAt: e.createdAt,
  };

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------
router.get('/health', (_req, res) => res.json({ ok: true, service: 'yassir-bnpl' }));

// ---------------------------------------------------------------------------
// Current user + facility snapshot
// ---------------------------------------------------------------------------
router.get(
  '/me',
  h(async (req, res) => {
    const user = await getCurrentUser(req);
    const facility = await evaluateExpiry(await getCurrentFacility(user.id));
    const unread = await prisma.notification.count({ where: { userId: user.id, read: false } });
    // Pre-consent preview so the eligibility screen can show the real KYC /
    // salary / DBR standing (CRIF criterion stays pending until consent).
    const preview = evaluateEligibility(profileOf(user), false);

    // Next due installment per active plan + total cashback rewards.
    const confirmed = await prisma.transaction.findMany({
      where: { facility: { userId: user.id }, status: 'CONFIRMED' },
      include: { vendor: true, installments: { where: { status: 'DUE' }, orderBy: { number: 'asc' }, take: 1 } },
    });
    const upcomingPayments = confirmed
      .filter((t) => t.installments.length > 0)
      .map((t) => ({
        transactionId: t.id,
        reference: t.reference,
        vendorName: t.vendor.name,
        vendorEmoji: t.vendor.emoji,
        number: t.installments[0].number,
        tenorMonths: t.tenorMonths,
        dueDate: t.installments[0].dueDate,
        amount: t.installments[0].amount,
      }))
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
    const round2 = (v: number) => Math.round(v * 100) / 100;
    const upcomingTotal = round2(upcomingPayments.reduce((s, u) => s + u.amount, 0));
    const rewardsBalance = round2(confirmed.reduce((s, t) => s + (t.cashbackEarned || 0), 0));

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        monthlySalary: user.monthlySalary,
        salaryConsecutiveMonths: user.salaryConsecutiveMonths,
        kycUpToDate: user.kycUpToDate,
        existingMonthlyCommitments: user.existingMonthlyCommitments,
        crifScore: user.crifScore,
        dbrRatio: preview.dbrRatio,
      },
      criteriaPreview: preview.criteria,
      facility: serializeFacility(facility),
      unreadNotifications: unread,
      upcomingPayments,
      upcomingTotal,
      rewardsBalance,
      termsVersion: TERMS_VERSION,
      inactivityDays: INACTIVITY_DAYS,
    });
  }),
);

// ---------------------------------------------------------------------------
// Eligibility — consent + check
// ---------------------------------------------------------------------------
router.post(
  '/eligibility/consent',
  h(async (req, res) => {
    const body = z.object({ accepted: z.literal(true) }).parse(req.body);
    const user = await getCurrentUser(req);
    const consentText =
      'I authorise Bank al Etihad to obtain and query my credit profile and credit score from CRIF, ' +
      'and I confirm that I have read, understood, and agree to the Terms and Conditions set out above.';
    const consent = await prisma.crifConsent.create({
      data: { userId: user.id, termsVersion: TERMS_VERSION, consentText },
    });
    res.json({ ok: body.accepted, consentId: consent.id, consentedAt: consent.consentedAt });
  }),
);

router.post(
  '/eligibility/check',
  h(async (req, res) => {
    const body = z.object({ consent: z.boolean() }).parse(req.body);
    const user = await getCurrentUser(req);

    // Consent must be on record (created via /eligibility/consent) AND ticked now.
    const consentCount = await prisma.crifConsent.count({ where: { userId: user.id } });
    const consentGiven = body.consent && consentCount > 0;

    const result = evaluateEligibility(profileOf(user), consentGiven);

    const check = await prisma.eligibilityCheck.create({
      data: {
        userId: user.id,
        kycPassed: result.kycPassed,
        salaryPassed: result.salaryPassed,
        dbrPassed: result.dbrPassed,
        consentGiven: result.consentGiven,
        crifScore: result.crifScore,
        dbrRatio: result.dbrRatio,
        decision: result.decision,
        approvedLimit: result.approvedLimit,
        criteria: JSON.stringify(result.criteria),
      },
    });

    await prisma.user.update({ where: { id: user.id }, data: { crifScore: result.crifScore } });

    let facility = null;
    if (result.decision === 'APPROVED') {
      const expiresAt = new Date(Date.now() + INACTIVITY_DAYS * 86_400_000);
      facility = await prisma.creditFacility.create({
        data: {
          userId: user.id,
          eligibilityCheckId: check.id,
          approvedLimit: result.approvedLimit,
          availableLimit: result.approvedLimit,
          status: 'ACTIVE',
          expiresAt,
        },
      });
      await prisma.notification.create({
        data: {
          userId: user.id,
          type: 'APPROVAL',
          title: `Yaser approved — limit JOD ${result.approvedLimit.toFixed(0)}`,
          body: `Your Buy Now, Pay Later facility is active. Use it within ${INACTIVITY_DAYS} days, or a fresh check will be required.`,
        },
      });
    }

    res.json({ eligibility: serializeEligibility(check), facility: serializeFacility(facility) });
  }),
);

// ---------------------------------------------------------------------------
// Facility
// ---------------------------------------------------------------------------
router.get(
  '/facility',
  h(async (req, res) => {
    const user = await getCurrentUser(req);
    const facility = await evaluateExpiry(await getCurrentFacility(user.id));
    res.json({ facility: serializeFacility(facility) });
  }),
);

router.put(
  '/facility/notifications',
  h(async (req, res) => {
    const body = z
      .object({
        notifyPaymentCommitment: z.boolean().optional(),
        notifySalaryIncrease: z.boolean().optional(),
        notifyEarlySettlement: z.boolean().optional(),
      })
      .parse(req.body);
    const user = await getCurrentUser(req);
    const current = await getCurrentFacility(user.id);
    if (!current) return res.status(404).json({ error: 'No facility found' });
    const updated = await prisma.creditFacility.update({ where: { id: current.id }, data: body });
    res.json({ facility: serializeFacility(updated) });
  }),
);

// ---------------------------------------------------------------------------
// Vendors
// ---------------------------------------------------------------------------
router.get(
  '/vendors',
  h(async (req, res) => {
    const vendors = await prisma.vendor.findMany({ where: { active: true }, orderBy: { name: 'asc' } });
    res.json({ vendors });
  }),
);

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------
const tenorSchema = z.number().refine((t) => (TENOR_OPTIONS as readonly number[]).includes(t), {
  message: `tenorMonths must be one of ${TENOR_OPTIONS.join(', ')}`,
});

router.post(
  '/transactions/quote',
  h(async (req, res) => {
    const body = z.object({ amount: z.number().positive(), tenorMonths: tenorSchema }).parse(req.body);
    const user = await getCurrentUser(req);
    const facility = await evaluateExpiry(await getCurrentFacility(user.id));
    const available = facility?.status === 'ACTIVE' ? facility.availableLimit : 0;
    const quote = buildQuote(body.amount, body.tenorMonths);
    res.json({
      quote,
      availableLimit: available,
      withinLimit: body.amount <= available && body.amount >= 1,
    });
  }),
);

router.post(
  '/transactions',
  h(async (req, res) => {
    const body = z
      .object({
        vendorId: z.string().min(1),
        amount: z.number().positive(),
        tenorMonths: tenorSchema,
        paymentMethod: z.enum(['SALARY_ACCOUNT', 'DEBIT_CARD']).optional(),
      })
      .parse(req.body);
    const user = await getCurrentUser(req);
    const facility = await evaluateExpiry(await getCurrentFacility(user.id));

    if (!facility || facility.status !== 'ACTIVE')
      return res.status(409).json({ error: 'No active Yaser facility. Please activate or reactivate Yaser.' });
    if (body.amount > facility.availableLimit)
      return res
        .status(422)
        .json({ error: `Amount exceeds available limit (JOD ${facility.availableLimit.toFixed(2)})` });

    const vendor = await prisma.vendor.findUnique({ where: { id: body.vendorId } });
    if (!vendor) return res.status(404).json({ error: 'Vendor not found' });

    const quote = buildQuote(body.amount, body.tenorMonths);
    const reference = genReference();
    const qrPayload = buildQrPayload({
      reference,
      amount: body.amount,
      vendor: vendor.name,
      tenor: body.tenorMonths,
      date: new Date().toISOString(),
    });

    const tx = await prisma.transaction.create({
      data: {
        facilityId: facility.id,
        vendorId: vendor.id,
        reference,
        amount: body.amount,
        tenorMonths: body.tenorMonths,
        annualRate: quote.annualRate,
        totalProfit: quote.totalProfit,
        totalPayable: quote.totalPayable,
        monthlyInstallment: quote.monthlyInstallment,
        status: 'PENDING',
        paymentMethod: body.paymentMethod ?? 'SALARY_ACCOUNT',
        cashbackEarned: quote.cashbackEarned,
        qrPayload,
        installments: {
          create: quote.installments.map((i) => ({
            number: i.number,
            dueDate: new Date(i.dueDate),
            principal: i.principal,
            profit: i.profit,
            amount: i.amount,
            status: 'DUE',
          })),
        },
      },
      include: { installments: { orderBy: { number: 'asc' } }, vendor: true },
    });

    res.json({ transaction: tx });
  }),
);

router.post(
  '/transactions/:id/confirm',
  h(async (req, res) => {
    const id = req.params.id;
    const tx = await prisma.transaction.findUnique({ where: { id }, include: { facility: true } });
    if (!tx) return res.status(404).json({ error: 'Transaction not found' });
    if (tx.status === 'CONFIRMED')
      return res.status(409).json({ error: 'Transaction already confirmed' });
    if (tx.amount > tx.facility.availableLimit)
      return res.status(422).json({ error: 'Available limit changed; amount no longer covered' });

    const [confirmed] = await prisma.$transaction([
      prisma.transaction.update({
        where: { id },
        data: { status: 'CONFIRMED', confirmedAt: new Date() },
        include: { installments: { orderBy: { number: 'asc' } }, vendor: true },
      }),
      prisma.creditFacility.update({
        where: { id: tx.facilityId },
        data: { availableLimit: { decrement: tx.amount }, lastActivityAt: new Date() },
      }),
      prisma.notification.create({
        data: {
          userId: tx.facility.userId,
          type: 'TRANSACTION',
          title: 'Purchase confirmed',
          body: `Your Yaser purchase of JOD ${tx.amount.toFixed(2)} (ref ${tx.reference}) is confirmed.`,
        },
      }),
    ]);

    res.json({ transaction: confirmed });
  }),
);

router.get(
  '/transactions/:id',
  h(async (req, res) => {
    const tx = await prisma.transaction.findUnique({
      where: { id: req.params.id },
      include: { installments: { orderBy: { number: 'asc' } }, vendor: true },
    });
    if (!tx) return res.status(404).json({ error: 'Transaction not found' });
    res.json({ transaction: tx });
  }),
);

router.get(
  '/transactions',
  h(async (req, res) => {
    const user = await getCurrentUser(req);
    const txns = await prisma.transaction.findMany({
      where: { facility: { userId: user.id } },
      orderBy: { createdAt: 'desc' },
      include: { vendor: true, installments: { orderBy: { number: 'asc' } } },
      take: 50,
    });
    res.json({ transactions: txns });
  }),
);

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
router.get(
  '/notifications',
  h(async (req, res) => {
    const user = await getCurrentUser(req);
    const notifications = await prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ notifications, unread: notifications.filter((n) => !n.read).length });
  }),
);

router.post(
  '/notifications/:id/read',
  h(async (req, res) => {
    await prisma.notification.update({ where: { id: req.params.id }, data: { read: true } });
    res.json({ ok: true });
  }),
);

router.post(
  '/notifications/read-all',
  h(async (req, res) => {
    const user = await getCurrentUser(req);
    await prisma.notification.updateMany({ where: { userId: user.id, read: false }, data: { read: true } });
    res.json({ ok: true });
  }),
);

// ---------------------------------------------------------------------------
// Demo controls — trigger limit events & inactivity expiry on demand.
// These exercise real backend logic; they exist because we cannot wait 30 days
// or receive a real salary-increase feed during a demo.
// ---------------------------------------------------------------------------
router.post(
  '/dev/limit-event',
  h(async (req, res) => {
    const body = z
      .object({
        type: z.enum(['PAYMENT_COMMITMENT_REDUCED', 'SALARY_INCREASE', 'EARLY_SETTLEMENT']),
      })
      .parse(req.body);
    const user = await getCurrentUser(req);
    const facility = await getCurrentFacility(user.id);
    if (!facility || facility.status !== 'ACTIVE')
      return res.status(409).json({ error: 'No active facility' });
    const out = await applyLimitEvent(facility, body.type as LimitEventType);
    res.json({
      changed: out.changed,
      facility: serializeFacility(out.facility),
      event: out.changed ? out.event : null,
    });
  }),
);

router.post(
  '/dev/expire-facility',
  h(async (req, res) => {
    const user = await getCurrentUser(req);
    const facility = await getCurrentFacility(user.id);
    if (!facility) return res.status(404).json({ error: 'No facility' });
    // Push the inactivity window into the past, then evaluate.
    await prisma.creditFacility.update({
      where: { id: facility.id },
      data: { expiresAt: new Date(Date.now() - 86_400_000), lastActivityAt: new Date(Date.now() - 31 * 86_400_000) },
    });
    const refreshed = await evaluateExpiry(await getCurrentFacility(user.id));
    res.json({ facility: serializeFacility(refreshed) });
  }),
);

// Reset all dynamic data (keeps the user & vendor catalogue) for a clean demo.
router.post(
  '/dev/reset',
  h(async (req, res) => {
    const user = await getCurrentUser(req);
    await prisma.installment.deleteMany();
    await prisma.transaction.deleteMany();
    await prisma.limitChangeEvent.deleteMany();
    await prisma.creditFacility.deleteMany();
    await prisma.eligibilityCheck.deleteMany();
    await prisma.crifConsent.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.user.update({
      where: { id: user.id },
      data: { monthlySalary: 5000, salaryConsecutiveMonths: 8, existingMonthlyCommitments: 800, crifScore: null },
    });
    res.json({ ok: true });
  }),
);

// ---------------------------------------------------------------------------
// Auth — register, OTP, verify, login. (No real SMS gateway in the prototype,
// so the OTP is returned as `devOtp` instead of being texted.)
// ---------------------------------------------------------------------------
const OTP_TTL_MS = 5 * 60_000;

router.post(
  '/auth/register',
  h(async (req, res) => {
    const body = z
      .object({
        fullName: z.string().min(2),
        mobile: z.string().min(6),
        email: z.string().email(),
        password: z.string().min(6),
      })
      .parse(req.body);

    const exists = await prisma.user.findUnique({ where: { email: body.email } });
    if (exists) return res.status(409).json({ error: 'An account with this email already exists' });

    const otp = genOtp();
    const user = await prisma.user.create({
      data: {
        name: body.fullName,
        email: body.email,
        phone: body.mobile,
        passwordHash: hashPassword(body.password),
        // Financials are modelled (in production they come from Bank Etihad core data).
        monthlySalary: 5000,
        salaryConsecutiveMonths: 6,
        existingMonthlyCommitments: 800,
        kycUpToDate: false,
        kycStatus: 'PENDING',
        otpCode: otp,
        otpExpiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });
    res.json({ userId: user.id, mobile: user.phone, devOtp: otp });
  }),
);

router.post(
  '/auth/request-otp',
  h(async (req, res) => {
    const body = z.object({ userId: z.string().min(1) }).parse(req.body);
    const otp = genOtp();
    const user = await prisma.user.update({
      where: { id: body.userId },
      data: { otpCode: otp, otpExpiresAt: new Date(Date.now() + OTP_TTL_MS) },
    });
    res.json({ userId: user.id, mobile: user.phone, devOtp: otp });
  }),
);

router.post(
  '/auth/verify-otp',
  h(async (req, res) => {
    const body = z.object({ userId: z.string().min(1), code: z.string().min(4) }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: body.userId } });
    if (!user || !user.otpCode || !user.otpExpiresAt)
      return res.status(400).json({ error: 'No pending verification' });
    if (new Date() > user.otpExpiresAt) return res.status(400).json({ error: 'Code expired, please resend' });
    if (user.otpCode !== body.code) return res.status(400).json({ error: 'Incorrect code' });

    await prisma.user.update({ where: { id: user.id }, data: { otpCode: null, otpExpiresAt: null } });
    res.json({ token: genToken(user.id), userId: user.id, kycStatus: user.kycStatus });
  }),
);

router.post(
  '/auth/login',
  h(async (req, res) => {
    const body = z.object({ identifier: z.string().min(3), password: z.string().min(1) }).parse(req.body);
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: body.identifier }, { phone: body.identifier }] },
    });
    if (!user || !verifyPassword(body.password, user.passwordHash))
      return res.status(401).json({ error: 'Invalid credentials' });
    res.json({ token: genToken(user.id), userId: user.id, kycStatus: user.kycStatus });
  }),
);

// KYC capture — stores identity fields and marks the customer verified.
router.post(
  '/kyc',
  h(async (req, res) => {
    const body = z
      .object({
        idNumber: z.string().min(4),
        dateOfBirth: z.string().min(4),
        address: z.string().min(3),
      })
      .parse(req.body);
    const current = await getCurrentUser(req);
    const user = await prisma.user.update({
      where: { id: current.id },
      data: {
        idNumber: body.idNumber,
        dateOfBirth: body.dateOfBirth,
        address: body.address,
        kycUpToDate: true,
        kycStatus: 'VERIFIED',
        kycVerifiedAt: new Date(),
      },
    });
    res.json({ ok: true, kycStatus: user.kycStatus });
  }),
);

// Request a spending-limit increase — re-scores and bumps the approved limit.
router.post(
  '/facility/limit-increase-request',
  h(async (req, res) => {
    const user = await getCurrentUser(req);
    const facility = await evaluateExpiry(await getCurrentFacility(user.id));
    if (!facility || facility.status !== 'ACTIVE')
      return res.status(409).json({ error: 'No active facility' });

    const oldLimit = facility.approvedLimit;
    const newLimit = Math.min(25000, round2(oldLimit * 1.2));
    const delta = round2(newLimit - oldLimit);
    if (delta <= 0) {
      return res.json({ approved: false, message: 'You are already at the maximum limit.', facility: serializeFacility(facility) });
    }
    const updated = await prisma.creditFacility.update({
      where: { id: facility.id },
      data: { approvedLimit: newLimit, availableLimit: round2(facility.availableLimit + delta) },
    });
    await prisma.notification.create({
      data: {
        userId: user.id,
        type: 'LIMIT_INCREASE',
        title: `Your Yaser limit increased to JOD ${newLimit.toFixed(0)}`,
        body: `Your limit-increase request was approved — from JOD ${oldLimit.toFixed(0)} to JOD ${newLimit.toFixed(0)}.`,
      },
    });
    res.json({ approved: true, facility: serializeFacility(updated) });
  }),
);

// Pay the next due installment of a transaction (revolving: restores principal to the limit).
router.post(
  '/transactions/:id/pay-next',
  h(async (req, res) => {
    const tx = await prisma.transaction.findUnique({
      where: { id: req.params.id },
      include: { installments: { where: { status: 'DUE' }, orderBy: { number: 'asc' }, take: 1 }, facility: true },
    });
    if (!tx) return res.status(404).json({ error: 'Transaction not found' });
    const next = tx.installments[0];
    if (!next) return res.status(409).json({ error: 'No remaining installments — plan is fully paid' });

    await prisma.$transaction([
      prisma.installment.update({ where: { id: next.id }, data: { status: 'PAID' } }),
      prisma.creditFacility.update({
        where: { id: tx.facilityId },
        data: { availableLimit: { increment: next.principal }, lastActivityAt: new Date() },
      }),
      prisma.notification.create({
        data: {
          userId: tx.facility.userId,
          type: 'TRANSACTION',
          title: 'Installment paid',
          body: `Installment ${next.number} of JOD ${next.amount.toFixed(2)} paid for ref ${tx.reference}.`,
        },
      }),
    ]);

    const updated = await prisma.transaction.findUnique({
      where: { id: tx.id },
      include: { installments: { orderBy: { number: 'asc' } }, vendor: true },
    });
    res.json({ transaction: updated });
  }),
);

// ---------------------------------------------------------------------------
// AI Assistant — natural-language instruction → real actions in Yaser.
// ---------------------------------------------------------------------------
router.post(
  '/assistant/command',
  h(async (req, res) => {
    const body = z.object({ instruction: z.string().min(1).max(500) }).parse(req.body);
    const user = await getCurrentUser(req);
    const result = await runAssistant(body.instruction, user.id);
    res.json(result);
  }),
);
