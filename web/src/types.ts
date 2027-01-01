export type CurrencyCode = 'IDR' | 'USD';

export type ThemeMode = 'DARK' | 'LIGHT';

export type Locale = 'EN' | 'ID';


export type MemberId = string;

export interface Member {
  name: MemberId;
  fullName: string;
  joint: boolean;
}

export type TransactionType = 'INCOME' | 'EXPENSE';

export type NavTab =
  | 'OVERVIEW'
  | 'WALLETS'
  | 'LEDGER'
  | 'CATEGORIES'
  | 'BUDGETS'
  | 'RECURRING'
  | 'PLANNED'
  | 'REPORTS'
  | 'FAMILY'
  | 'NOMI';

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: string;
  type: TransactionType;
  amount: number; // stored in IDR
  member: MemberId;
  account: string;
  notes?: string;
  fromRecurringId?: string;
  fromPlannedId?: string;
}

export interface RecurringItem {
  id: string;
  title: string;
  category: string;
  type: TransactionType;
  amount: number; // IDR
  dayOfMonth: number; // 1 - 31
  frequency: 'MONTHLY' | 'BIWEEKLY' | 'QUARTERLY';
  member: MemberId;
  account: string;
  active: boolean;
  autoDebit: boolean;
}

export type PlanPriority = 'ESSENTIAL' | 'SCHEDULED' | 'ASPIRATIONAL';

export interface PlannedExpense {
  id: string;
  title: string;
  category: string;
  targetAmount: number; // IDR
  fundedAmount: number; // IDR
  targetDate: string; // YYYY-MM-DD
  priority: PlanPriority;
  owner: MemberId;
  notes?: string;
  executed: boolean;
}

export interface Vault {
  id: string;
  name: string;
  code: string;
  balance: number; // IDR
  target: number; // IDR
  monthlyContribution: number; // IDR
  accent: 'volt' | 'cyan' | 'amber';
  note: string;
}

export interface AccountSummary {
  id: string;
  name: string;
  institution: string;
  owner: MemberId;
  balance: number; // IDR
  type: 'CHECKING' | 'SAVINGS' | 'CARD' | 'CASH';
}

export type WalletKind = 'CASH' | 'BANK' | 'EWALLET' | 'CARD';

export type NegativePolicy = 'WARN' | 'BLOCK';

export interface Wallet {
  id: string;
  name: string;
  institution: string;
  kind: WalletKind;
  owner: MemberId;
  openingBalance: number; // IDR, integer
  archived: boolean;
  negativePolicy: NegativePolicy;
}

export interface WalletWithBalance extends Wallet {
  balance: number; // IDR, derived from opening balance + mutations
  inflow: number;
  outflow: number;
  entryCount: number;
}

export interface Transfer {
  id: string;
  date: string; // YYYY-MM-DD
  from: string; // wallet name
  to: string; // wallet name
  amount: number; // IDR
  note?: string;
}

export type CategoryColor = 'volt' | 'cyan' | 'amber' | 'vermilion';

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  color: CategoryColor;
  active: boolean;
  custom: boolean;
  parent?: string; // parent category name
}

export interface Budget {
  id: string;
  month: string; // YYYY-MM
  category: string;
  type: TransactionType; // EXPENSE = spending cap, INCOME = income target
  limit: number; // IDR
}
