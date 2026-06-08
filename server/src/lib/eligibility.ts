// Yaser BNPL — eligibility engine & repayment math.
// Pure, deterministic functions (no DB) so they are easy to reason about and test.
//
// NOTE: In production the CRIF score and KYC status would come from the CRIF
// bureau and the bank's core-banking/KYC systems. Here they are modelled from
// the customer's profile so the full flow is exercised end-to-end with real
// persistence.

export const MAX_DBR = 0.5; // regulatory total Debt-Burden-Ratio ceiling
export const PRODUCT_MAX_LIMIT = 25000; // JOD
export const PRODUCT_MIN_LIMIT = 500; // JOD
export const MIN_SALARY_MONTHS = 3;
export const INACTIVITY_DAYS = 30;
export const SIZING_TENOR = 6; // representative tenor used to size the limit
export const TERMS_VERSION = '2026.1';
export const CASHBACK_RATE = 0.01; // 1% cashback rewarded on each purchase

export const TENOR_OPTIONS = [3, 6, 9, 12] as const;

// Annual flat profit rate per tenor (3 months is an interest-free promo).
export const TENOR_ANNUAL_RATE: Record<number, number> = {
  3: 0.0,
  6: 0.08,
  9: 0.1,
  12: 0.12,
};

export interface ProfileInput {
  monthlySalary: number;
  salaryConsecutiveMonths: number;
  kycUpToDate: boolean;
  existingMonthlyCommitments: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const roundTo = (v: number, step: number) => Math.round(v / step) * step;

export function dbrOf(p: ProfileInput): number {
  if (p.monthlySalary <= 0) return 1;
  return p.existingMonthlyCommitments / p.monthlySalary;
}

/** Model a CRIF-style credit score (300–900) from the customer profile. */
export function computeCrifScore(p: ProfileInput): number {
  const dbr = dbrOf(p);
  let score = 560;
  score += Math.min(p.salaryConsecutiveMonths, 24) * 8; // income stability
  score += Math.round((1 - Math.min(dbr, 1)) * 220); // low debt burden
  score += p.kycUpToDate ? 25 : -40;
  return Math.max(300, Math.min(900, Math.round(score)));
}

/** Size the approved limit from DBR headroom and the CRIF score. */
export function computeApprovedLimit(p: ProfileInput, crifScore: number): number {
  const dbr = dbrOf(p);
  const headroom = Math.max(0, MAX_DBR - dbr); // fraction of salary still lendable
  const affordableInstallment = headroom * p.monthlySalary; // JOD / month
  let limit = affordableInstallment * SIZING_TENOR;

  const scoreFactor =
    crifScore >= 750 ? 1 : crifScore >= 680 ? 0.85 : crifScore >= 600 ? 0.65 : 0.4;
  limit *= scoreFactor;

  limit = roundTo(limit, 50);
  return Math.max(0, Math.min(PRODUCT_MAX_LIMIT, limit));
}

export interface Criterion {
  key: 'crif' | 'kyc' | 'salary' | 'dbr';
  label: string;
  passed: boolean;
  detail: string;
}

export interface EligibilityResult {
  decision: 'APPROVED' | 'DECLINED';
  crifScore: number;
  dbrRatio: number;
  approvedLimit: number;
  kycPassed: boolean;
  salaryPassed: boolean;
  dbrPassed: boolean;
  consentGiven: boolean;
  criteria: Criterion[];
}

export function evaluateEligibility(p: ProfileInput, consentGiven: boolean): EligibilityResult {
  const dbr = dbrOf(p);
  const crifScore = computeCrifScore(p);
  const kycPassed = !!p.kycUpToDate;
  const salaryPassed = p.salaryConsecutiveMonths >= MIN_SALARY_MONTHS;
  const dbrPassed = dbr < MAX_DBR;
  const provisionalLimit = computeApprovedLimit(p, crifScore);
  const limitPassed = provisionalLimit >= PRODUCT_MIN_LIMIT;

  const criteria: Criterion[] = [
    {
      key: 'crif',
      label: 'CRIF Terms & Conditions',
      passed: consentGiven,
      detail: consentGiven
        ? 'Consent provided to query your CRIF profile'
        : 'Consent is required before we can query CRIF',
    },
    {
      key: 'kyc',
      label: 'KYC up to date',
      passed: kycPassed,
      detail: kycPassed ? 'Your Know-Your-Customer details are verified' : 'Please update your KYC details',
    },
    {
      key: 'salary',
      label: 'Salary transferred for 3+ consecutive months',
      passed: salaryPassed,
      detail: `${p.salaryConsecutiveMonths} consecutive month(s) on record`,
    },
    {
      key: 'dbr',
      label: 'DBR within approved facility limit',
      passed: dbrPassed,
      detail: `Current DBR ${(dbr * 100).toFixed(0)}% (maximum ${(MAX_DBR * 100).toFixed(0)}%)`,
    },
  ];

  const decision: 'APPROVED' | 'DECLINED' =
    consentGiven && kycPassed && salaryPassed && dbrPassed && limitPassed ? 'APPROVED' : 'DECLINED';

  return {
    decision,
    crifScore,
    dbrRatio: dbr,
    approvedLimit: decision === 'APPROVED' ? provisionalLimit : 0,
    kycPassed,
    salaryPassed,
    dbrPassed,
    consentGiven,
    criteria,
  };
}

export interface InstallmentLine {
  number: number;
  dueDate: string; // ISO
  principal: number;
  profit: number;
  amount: number;
}

export interface Quote {
  amount: number;
  tenorMonths: number;
  annualRate: number;
  totalProfit: number;
  totalPayable: number;
  monthlyInstallment: number;
  cashbackEarned: number;
  installments: InstallmentLine[];
}

function addMonths(date: Date, m: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + m);
  return d;
}

/** Build a transparent flat-rate repayment plan with a full schedule. */
export function buildQuote(amount: number, tenorMonths: number, startDate = new Date()): Quote {
  const annualRate = TENOR_ANNUAL_RATE[tenorMonths] ?? 0;
  const totalProfit = round2(amount * annualRate * (tenorMonths / 12));
  const totalPayable = round2(amount + totalProfit);
  const monthlyInstallment = round2(totalPayable / tenorMonths);
  const principalPer = round2(amount / tenorMonths);
  const profitPer = round2(totalProfit / tenorMonths);

  const installments: InstallmentLine[] = [];
  let principalSum = 0;
  let profitSum = 0;
  let paySum = 0;

  for (let i = 1; i <= tenorMonths; i++) {
    let principal = principalPer;
    let profit = profitPer;
    let amt = monthlyInstallment;
    if (i === tenorMonths) {
      // Absorb rounding drift into the final installment.
      principal = round2(amount - principalSum);
      profit = round2(totalProfit - profitSum);
      amt = round2(totalPayable - paySum);
    }
    principalSum = round2(principalSum + principal);
    profitSum = round2(profitSum + profit);
    paySum = round2(paySum + amt);
    installments.push({
      number: i,
      dueDate: addMonths(startDate, i).toISOString(),
      principal,
      profit,
      amount: amt,
    });
  }

  const cashbackEarned = round2(amount * CASHBACK_RATE);

  return { amount, tenorMonths, annualRate, totalProfit, totalPayable, monthlyInstallment, cashbackEarned, installments };
}

export function buildQrPayload(p: {
  reference: string;
  amount: number;
  vendor: string;
  tenor: number;
  date: string;
}): string {
  return `YASER-BNPL|ref=${p.reference}|amt=${p.amount.toFixed(2)}JOD|tenor=${p.tenor}m|vendor=${p.vendor}|date=${p.date}`;
}

export function genReference(): string {
  const t = Date.now().toString(36).toUpperCase();
  const r = Math.floor(Math.random() * 1_000_000)
    .toString(36)
    .toUpperCase()
    .padStart(4, '0');
  return `YSR-${t}-${r}`;
}
