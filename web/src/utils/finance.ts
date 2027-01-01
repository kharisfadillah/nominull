import { Budget, CategoryColor, Locale, Transaction, Transfer, Wallet, WalletWithBalance } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');
const now = new Date();

// Local calendar date at load time; the app is reloaded daily in practice.
export const TODAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
export const CURRENT_MONTH = TODAY.slice(0, 7);
export const DAY_OF_MONTH = now.getDate();
export const DAYS_IN_MONTH = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

const MONTHS_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTHS_ID = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];

export const monthOf = (isoDate: string): string => isoDate.slice(0, 7);

export function monthLabel(month: string, locale: Locale = 'EN'): string {
  const [y, m] = month.split('-').map(Number);
  const names = locale === 'ID' ? MONTHS_ID : MONTHS_EN;
  return `${names[m - 1]} ${y}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

// All amounts are integer IDR, so sums never drift.
export function withBalances(
  wallets: Wallet[],
  transactions: Transaction[],
  transfers: Transfer[]
): WalletWithBalance[] {
  return wallets.map((w) => {
    let inflow = 0;
    let outflow = 0;
    let entryCount = 0;
    for (const t of transactions) {
      if (t.account !== w.name) continue;
      entryCount += 1;
      if (t.type === 'INCOME') inflow += t.amount;
      else outflow += t.amount;
    }
    let transferNet = 0;
    for (const t of transfers) {
      if (t.to === w.name) transferNet += t.amount;
      if (t.from === w.name) transferNet -= t.amount;
    }
    return {
      ...w,
      inflow,
      outflow,
      entryCount,
      balance: w.openingBalance + inflow - outflow + transferNet,
    };
  });
}

export function sumByCategory(
  transactions: Transaction[],
  month: string,
  type: Transaction['type']
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of transactions) {
    if (t.type !== type || monthOf(t.date) !== month) continue;
    out[t.category] = (out[t.category] ?? 0) + t.amount;
  }
  return out;
}

export interface BudgetLine extends Budget {
  actual: number;
  percent: number;
  variance: number; // limit - actual
  status: CategoryColor;
}

// PRD thresholds: green < 75%, yellow 75–99%, red >= 100% of the cap.
export function budgetStatus(percent: number): CategoryColor {
  if (percent >= 100) return 'vermilion';
  if (percent >= 75) return 'amber';
  return 'volt';
}

export function budgetLines(budgets: Budget[], transactions: Transaction[], month: string): BudgetLine[] {
  const spent = sumByCategory(transactions, month, 'EXPENSE');
  const earned = sumByCategory(transactions, month, 'INCOME');
  return budgets
    .filter((b) => b.month === month)
    .map((b) => {
      const actual = (b.type === 'EXPENSE' ? spent : earned)[b.category] ?? 0;
      const percent = b.limit > 0 ? Math.round((actual / b.limit) * 100) : 0;
      return {
        ...b,
        actual,
        percent,
        variance: b.limit - actual,
        status: b.type === 'EXPENSE' ? budgetStatus(percent) : percent >= 100 ? 'volt' : 'cyan',
      };
    });
}
