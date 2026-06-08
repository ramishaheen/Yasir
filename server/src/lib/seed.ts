// Idempotent seed: demo customer + vendor catalogue + merchants + admin.
import { prisma } from './db';
import { hashPassword } from './auth';
import { buildQuote, genReference, buildQrPayload } from './eligibility';

async function main() {
  // Clear in FK-safe order so re-running the seed is clean.
  await prisma.installment.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.paymentLink.deleteMany();
  await prisma.settlement.deleteMany();
  await prisma.limitChangeEvent.deleteMany();
  await prisma.creditFacility.deleteMany();
  await prisma.eligibilityCheck.deleteMany();
  await prisma.crifConsent.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.merchant.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.user.deleteMany();
  await prisma.admin.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.dispute.deleteMany();

  const user = await prisma.user.create({
    data: {
      name: 'Ahmed Al Mansoori',
      email: 'ahmed@example.jo',
      phone: '+962 79 000 0000',
      passwordHash: hashPassword('password123'), // demo login: ahmed@example.jo / password123
      monthlySalary: 5000, // JOD
      salaryConsecutiveMonths: 8,
      kycUpToDate: true,
      kycStatus: 'VERIFIED',
      kycVerifiedAt: new Date(),
      existingMonthlyCommitments: 800, // JOD/month → DBR 16%
    },
  });

  const vendorData = [
    { name: 'Atimar Electronics', category: 'Electronics', emoji: '📱', description: 'Phones, laptops & smart home' },
    { name: 'Beit Home & Living', category: 'Furniture', emoji: '🛋️', description: 'Furniture and home essentials' },
    { name: 'Souq Market', category: 'Groceries', emoji: '🛒', description: 'Everyday groceries & household' },
    { name: 'Zayna Fashion', category: 'Fashion', emoji: '👗', description: 'Clothing, shoes & accessories' },
    { name: 'Rihla Travel', category: 'Travel', emoji: '✈️', description: 'Flights, hotels & holiday packages' },
    { name: 'Shifa Pharmacy', category: 'Health', emoji: '💊', description: 'Pharmacy & wellness' },
    { name: 'Madrasati Books', category: 'Education', emoji: '📚', description: 'Books, courses & supplies' },
    { name: 'Harakat Sports', category: 'Sports', emoji: '🏃', description: 'Sportswear & equipment' },
  ];
  await prisma.vendor.createMany({ data: vendorData });
  const vendors = await prisma.vendor.findMany();
  const byName = (n: string) => vendors.find((v) => v.name === n)!;

  // Merchants (storefront logins) for two of the vendors.
  const merchants = [
    { vendor: byName('Atimar Electronics'), email: 'merchant@atimar.jo', sector: 'Electronics', crNumber: 'CR-100245' },
    { vendor: byName('Beit Home & Living'), email: 'merchant@beit.jo', sector: 'Furniture', crNumber: 'CR-100876' },
  ];
  for (const m of merchants) {
    const merchant = await prisma.merchant.create({
      data: {
        name: m.vendor.name,
        email: m.email,
        passwordHash: hashPassword('merchant123'),
        sector: m.sector,
        crNumber: m.crNumber,
        status: 'ACTIVE',
        vendorId: m.vendor.id,
      },
    });
    await prisma.settlement.createMany({
      data: [
        { merchantId: merchant.id, amount: 14500, scheduledFor: new Date(Date.now() - 15 * 86_400_000), status: 'PAID' },
        { merchantId: merchant.id, amount: 11200, scheduledFor: new Date(Date.now() - 30 * 86_400_000), status: 'PAID' },
        { merchantId: merchant.id, amount: 9800, scheduledFor: new Date(Date.now() + 5 * 86_400_000), status: 'PENDING' },
      ],
    });
  }

  // One pending merchant (no login) to show in admin merchant management.
  await prisma.merchant.create({
    data: {
      name: 'Madrasati Books',
      email: 'merchant@madrasati.jo',
      passwordHash: hashPassword('merchant123'),
      sector: 'Education',
      crNumber: 'CR-100990',
      status: 'PENDING',
      vendorId: byName('Madrasati Books').id,
    },
  });

  // Give the demo customer an active facility + a few purchases so the merchant
  // and admin dashboards (and the customer's "payments due") have real data.
  const elig = await prisma.eligibilityCheck.create({
    data: {
      userId: user.id,
      kycPassed: true,
      salaryPassed: true,
      dbrPassed: true,
      consentGiven: true,
      crifScore: 833,
      dbrRatio: 0.16,
      decision: 'APPROVED',
      approvedLimit: 10200,
      criteria: '[]',
    },
  });
  const facility = await prisma.creditFacility.create({
    data: {
      userId: user.id,
      eligibilityCheckId: elig.id,
      approvedLimit: 10200,
      availableLimit: 10200,
      status: 'ACTIVE',
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
    },
  });
  const samples = [
    { vendor: byName('Atimar Electronics'), amount: 1200, tenor: 6 },
    { vendor: byName('Atimar Electronics'), amount: 800, tenor: 3 },
    { vendor: byName('Beit Home & Living'), amount: 1500, tenor: 12 },
  ];
  let used = 0;
  for (const s of samples) {
    const q = buildQuote(s.amount, s.tenor);
    const reference = genReference();
    await prisma.transaction.create({
      data: {
        facilityId: facility.id,
        vendorId: s.vendor.id,
        reference,
        amount: s.amount,
        tenorMonths: s.tenor,
        annualRate: q.annualRate,
        totalProfit: q.totalProfit,
        totalPayable: q.totalPayable,
        monthlyInstallment: q.monthlyInstallment,
        status: 'CONFIRMED',
        paymentMethod: 'SALARY_ACCOUNT',
        cashbackEarned: q.cashbackEarned,
        qrPayload: buildQrPayload({ reference, amount: s.amount, vendor: s.vendor.name, tenor: s.tenor, date: new Date().toISOString() }),
        confirmedAt: new Date(),
        installments: {
          create: q.installments.map((i) => ({
            number: i.number,
            dueDate: new Date(i.dueDate),
            principal: i.principal,
            profit: i.profit,
            amount: i.amount,
            status: 'DUE',
          })),
        },
      },
    });
    used += s.amount;
  }
  await prisma.creditFacility.update({ where: { id: facility.id }, data: { availableLimit: 10200 - used } });
  await prisma.user.update({ where: { id: user.id }, data: { crifScore: 833 } });

  await prisma.admin.create({
    data: { name: 'Yaser Operations', email: 'admin@yaser.jo', passwordHash: hashPassword('admin123') },
  });

  await prisma.dispute.create({
    data: { customerName: 'Omar Khalil', subject: 'Refund not received for cancelled order', status: 'OPEN' },
  });

  console.log(`Seeded customer ${user.email}, ${vendorData.length} vendors, 3 merchants, 1 admin.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
