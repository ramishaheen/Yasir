export interface Criterion {
  key: 'crif' | 'kyc' | 'salary' | 'dbr';
  label: string;
  passed: boolean;
  detail: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  monthlySalary: number;
  salaryConsecutiveMonths: number;
  kycUpToDate: boolean;
  existingMonthlyCommitments: number;
  crifScore: number | null;
  dbrRatio: number;
}

export interface Facility {
  id: string;
  approvedLimit: number;
  availableLimit: number;
  status: 'ACTIVE' | 'EXPIRED' | 'CLOSED';
  activatedAt: string;
  expiresAt: string;
  lastActivityAt: string;
  daysUntilExpiry: number;
  notifyPaymentCommitment: boolean;
  notifySalaryIncrease: boolean;
  notifyEarlySettlement: boolean;
}

export interface UpcomingPayment {
  transactionId: string;
  reference: string;
  vendorName: string;
  vendorEmoji: string;
  number: number;
  tenorMonths: number;
  dueDate: string;
  amount: number;
}

export interface Me {
  user: User;
  criteriaPreview: Criterion[];
  facility: Facility | null;
  unreadNotifications: number;
  upcomingPayments: UpcomingPayment[];
  upcomingTotal: number;
  rewardsBalance: number;
  termsVersion: string;
  inactivityDays: number;
}

export type PaymentMethod = 'SALARY_ACCOUNT' | 'DEBIT_CARD';

export interface Eligibility {
  id: string;
  decision: 'APPROVED' | 'DECLINED';
  crifScore: number;
  dbrRatio: number;
  approvedLimit: number;
  criteria: Criterion[];
  createdAt: string;
}

export interface Vendor {
  id: string;
  name: string;
  category: string;
  emoji: string;
  description: string;
}

export interface Installment {
  id: string;
  number: number;
  dueDate: string;
  principal: number;
  profit: number;
  amount: number;
  status: 'DUE' | 'PAID';
}

export interface Transaction {
  id: string;
  reference: string;
  amount: number;
  tenorMonths: number;
  annualRate: number;
  totalProfit: number;
  totalPayable: number;
  monthlyInstallment: number;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  paymentMethod: 'SALARY_ACCOUNT' | 'DEBIT_CARD';
  cashbackEarned: number;
  qrPayload: string;
  createdAt: string;
  confirmedAt: string | null;
  vendor?: Vendor;
  installments?: Installment[];
}

export interface Quote {
  amount: number;
  tenorMonths: number;
  annualRate: number;
  totalProfit: number;
  totalPayable: number;
  monthlyInstallment: number;
  cashbackEarned: number;
  installments: Installment[];
}

export interface QuoteResponse {
  quote: Quote;
  availableLimit: number;
  withinLimit: boolean;
}

export interface AppNotification {
  id: string;
  type: 'APPROVAL' | 'LIMIT_INCREASE' | 'INACTIVITY_WARNING' | 'FACILITY_EXPIRED' | 'TRANSACTION';
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export type LimitEventType = 'PAYMENT_COMMITMENT_REDUCED' | 'SALARY_INCREASE' | 'EARLY_SETTLEMENT';
