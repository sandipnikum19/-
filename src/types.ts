import { Timestamp } from 'firebase/firestore';

export type MemberRole = 'Member' | 'President' | 'Treasurer' | 'Secretary';
export type MemberStatus = 'active' | 'inactive';
export type TransactionType = 'deposit' | 'withdrawal' | 'repayment' | 'interest' | 'dividend';
export type PaymentMode = 'Cash' | 'UPI' | 'Bank Transfer';
export type TransactionStatus = 'completed' | 'voided';
export type Language = 'en' | 'mr';
export type NavTab = 'overview' | 'monthly' | 'loans' | 'members' | 'entries' | 'reports' | 'settings';

export interface Firm {
  id: string;
  name: string;
  currency: 'INR';
  savingsTiers: number[];
  defaultInterestRate: number;
  fyStartMonth: number;
  whatsappGroupUrl?: string;
  maxWithdrawLimit?: number;
  maxWithdrawPoolPercent?: number;
  memberPhones?: string[];
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Member {
  id: string;
  firmId: string;
  ownerId: string;
  memberCode: string;
  name: string;
  phone: string;
  phoneE164?: string;
  role: MemberRole;
  monthlyCommitment: number;
  joinedDate: string;
  status: MemberStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Transaction {
  id: string;
  firmId: string;
  ownerId: string;
  memberId: string;
  memberCode?: string;
  memberName: string;
  type: TransactionType;
  amount: number;
  interestRate?: number;
  dueDate?: string;
  receiptNo?: string;
  handledBy?: string;
  guarantorName?: string;
  approvedBy?: string;
  proofImage?: string;
  month: string;
  date: string;
  paymentMode: PaymentMode;
  referenceNo: string;
  note: string;
  status: TransactionStatus;
  recordedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FirmSummary {
  totalSavings: number;
  totalWithdrawn: number;
  totalRepaid: number;
  totalInterest: number;
  totalDividends: number;
  outstandingDue: number;
  availableBalance: number;
  activeMemberCount: number;
  totalMonthlyTarget: number;
  selectedMonthCollected: number;
  selectedMonthWithdrawn: number;
  selectedMonthRepaid: number;
  selectedMonthInterest: number;
  selectedMonthPaidCount: number;
  selectedMonthPartialCount: number;
  selectedMonthPendingCount: number;
  activeBorrowerCount: number;
  monthlyInterestExpected: number;
}

export interface MemberSummary {
  member: Member;
  totalSaved: number;
  totalWithdrawn: number;
  totalRepaid: number;
  totalInterest: number;
  totalDividends: number;
  pendingDue: number;
  netBalance: number;
  selectedMonthSaved: number;
  selectedMonthWithdrawn: number;
  selectedMonthRepaid: number;
  selectedMonthStatus: 'paid' | 'partial' | 'pending';
  selectedMonthShortfall: number;
  transactionCount: number;
  activeInterestRate: number;
  monthlyInterestDue: number;
  estimatedAccruedInterest: number;
  estimatedInterestPending: number;
  lastWithdrawalDate: string;
  lastWithdrawalNote: string;
  lastWithdrawalGuarantor: string;
  nextDueDate: string;
  isOverdue: boolean;
}

export interface MonthlyChartPoint {
  month: string;
  label: string;
  deposits: number;
  withdrawals: number;
  repayments: number;
  interest: number;
  netCashflow: number;
  runningBalance: number;
}

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const SCHEMA_LIMITS = {
  FIRM_NAME_MAX: 80,
  MEMBER_NAME_MAX: 80,
  MEMBER_CODE_MAX: 20,
  PHONE_MAX: 20,
  RECEIPT_MAX: 40,
  HANDLED_BY_MAX: 80,
  GUARANTOR_MAX: 80,
  APPROVED_BY_MAX: 120,
  PROOF_IMAGE_MAX: 200000,
  WHATSAPP_URL_MAX: 200,
  REFERENCE_MAX: 60,
  NOTE_MAX: 200,
  MAX_AMOUNT: 10000000,
  MAX_COMMITMENT: 1000000,
  MAX_TIERS: 6,
  MAX_INTEREST_RATE: 24,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MEMBER_CODE_PATTERN: /^[a-zA-Z0-9-]+$/,
  PHONE_PATTERN: /^[0-9+\-\s]*$/,
  WHATSAPP_URL_PATTERN: /^https:\/\/(chat\.whatsapp\.com|wa\.me)\/.+$/,
  MONTH_PATTERN: /^\d{4}-\d{2}$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
} as const;
