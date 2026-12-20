import {
  Budget,
  Category,
  Member,
  PlannedExpense,
  RecurringItem,
  Transaction,
  Transfer,
  Vault,
  Wallet,
} from './types';

export interface AppState {
  household: { name: string; inviteCode: string };
  me: { name: string; email: string; member: string; avatar: string | null };
  members: Member[];
  aiEnabled: boolean;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  transfers: Transfer[];
  budgets: Budget[];
  recurring: RecurringItem[];
  planned: PlannedExpense[];
  vaults: Vault[];
}

export type NomiApiReply =
  | { kind: 'ANSWER'; text: string }
  | { kind: 'DRAFT'; text: string; draft: Omit<Transaction, 'id'> }
  | { kind: 'FALLBACK'; reason: string };

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NO CONNECTION TO SERVER');
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON error page from a proxy */
  }
  if (!res.ok) {
    const raw = (data as { message?: string | string[] } | null)?.message;
    const message = Array.isArray(raw) ? raw[0] : raw;
    throw new ApiError(res.status, (message || `REQUEST FAILED (${res.status})`).toUpperCase());
  }
  return data as T;
}

const id = (s: string) => encodeURIComponent(s);
type New<T> = Omit<T, 'id'>;

export const api = {
  register: (b: { name: string; email: string; password: string; inviteCode?: string }) =>
    call<void>('POST', '/auth/register', b),
  login: (b: { email: string; password: string }) => call<void>('POST', '/auth/login', b),
  logout: () => call<void>('POST', '/auth/logout'),
  updateProfile: (b: { name?: string; avatar?: string | null }) =>
    call<{ name: string; avatar: string | null }>('PATCH', '/auth/profile', b),
  changePassword: (b: { currentPassword: string; newPassword: string }) => call<void>('POST', '/auth/password', b),
  state: () => call<AppState>('GET', '/state'),

  createWallet: (w: New<Wallet>) => call<Wallet>('POST', '/wallets', w),
  updateWallet: (wid: string, w: New<Wallet>) => call<Wallet>('PUT', `/wallets/${id(wid)}`, w),
  archiveWallet: (wid: string, archived: boolean) =>
    call<Wallet>('PATCH', `/wallets/${id(wid)}/archived`, { archived }),
  deleteWallet: (wid: string) => call<void>('DELETE', `/wallets/${id(wid)}`),
  createTransfer: (t: New<Transfer>) => call<Transfer>('POST', '/transfers', t),

  createCategory: ({ custom: _c, ...c }: New<Category>) => call<Category>('POST', '/categories', c),
  updateCategory: (cid: string, { custom: _c, ...c }: New<Category>) =>
    call<Category>('PUT', `/categories/${id(cid)}`, c),
  setCategoryActive: (cid: string, active: boolean) =>
    call<Category>('PATCH', `/categories/${id(cid)}/active`, { active }),

  createTransaction: (t: New<Transaction>) => call<Transaction>('POST', '/transactions', t),
  deleteTransaction: (tid: string) => call<void>('DELETE', `/transactions/${id(tid)}`),

  saveBudget: (b: New<Budget>) => call<Budget>('PUT', '/budgets', b),
  deleteBudget: (bid: string) => call<void>('DELETE', `/budgets/${id(bid)}`),
  copyBudgets: (month: string) => call<Budget[]>('POST', '/budgets/copy-previous', { month }),

  createRecurring: (r: New<RecurringItem>) => call<RecurringItem>('POST', '/recurring', r),
  setRecurringActive: (rid: string, active: boolean) =>
    call<RecurringItem>('PATCH', `/recurring/${id(rid)}/active`, { active }),
  logRecurring: (rid: string, date: string) =>
    call<Transaction>('POST', `/recurring/${id(rid)}/log`, { date }),

  createPlanned: ({ executed: _e, ...p }: New<PlannedExpense>) => call<PlannedExpense>('POST', '/planned', p),
  allocatePlanned: (pid: string, amount: number) =>
    call<PlannedExpense>('POST', `/planned/${id(pid)}/allocate`, { amount }),
  executePlanned: (pid: string, date: string, account: string) =>
    call<{ planned: PlannedExpense; transaction: Transaction }>('POST', `/planned/${id(pid)}/execute`, {
      date,
      account,
    }),

  createVault: (v: { name: string; target: number; note?: string }) => call<Vault>('POST', '/vaults', v),
  depositVault: (vid: string, amount: number) => call<Vault>('POST', `/vaults/${id(vid)}/deposit`, { amount }),

  nomiChat: (today: string, messages: { role: 'user' | 'assistant'; content: string }[]) =>
    call<NomiApiReply>('POST', '/nomi/chat', { today, messages }),
};
