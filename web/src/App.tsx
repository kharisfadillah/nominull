import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LogOut, Moon, Plus, Sparkles, Sun, X } from 'lucide-react';
import {
  Budget,
  Category,
  CurrencyCode,
  NavTab,
  PlannedExpense,
  RecurringItem,
  ThemeMode,
  Transaction,
  Transfer,
  Vault,
  Wallet,
} from './types';
import { ApiError, AppState, api } from './api';
import { SessionContext } from './session';
import { AuthScreen } from './components/AuthScreen';
import { BrandMark } from './components/BrandMark';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { LedgerView } from './components/LedgerView';
import { RecurringView } from './components/RecurringView';
import { PlannedView } from './components/PlannedView';
import { FamilyVaultsView } from './components/FamilyVaultsView';
import { TransactionModal } from './components/TransactionModal';
import { Avatar, ProfileModal } from './components/ProfileModal';
import { WalletsView } from './components/WalletsView';
import { CategoriesView } from './components/CategoriesView';
import { BudgetsView, BudgetWidget } from './components/BudgetsView';
import { ReportsView } from './components/ReportsView';
import { NomiView, NOMI_GREETING, NomiMessage } from './components/NomiView';
import { CURRENT_MONTH, TODAY, monthOf, withBalances } from './utils/finance';
import { formatMoney } from './utils/format';

const TAB_META: Record<NavTab, { title: string; subtitle: string }> = {
  OVERVIEW: {
    title: 'OVERVIEW & RUNWAY',
    subtitle: 'REAL-TIME SAFE-TO-SPEND, BURN VELOCITY & 6-MONTH LIQUIDITY PROJECTION',
  },
  WALLETS: {
    title: 'WALLETS',
    subtitle: 'FUNDING SOURCES, RUNNING BALANCES & TRANSFERS BETWEEN WALLETS',
  },
  CATEGORIES: {
    title: 'CATEGORIES',
    subtitle: 'INCOME & EXPENSE CATEGORIES, SUB-CATEGORIES AND MARKER COLORS',
  },
  BUDGETS: {
    title: 'BUDGETS',
    subtitle: 'INCOME TARGETS & SPENDING CAPS PER CATEGORY, TRACKED AGAINST ACTUALS',
  },
  REPORTS: {
    title: 'REPORTS',
    subtitle: 'CASH FLOW TREND, CATEGORY DISTRIBUTION & PLAN VS ACTUAL VARIANCE',
  },
  NOMI: {
    title: 'NOMIMIN',
    subtitle: 'NATURAL LANGUAGE QUERIES, QUICK INPUT VIA CHAT & EARLY WARNINGS',
  },
  LEDGER: {
    title: 'TRANSACTIONS LEDGER',
    subtitle: 'UNIFIED INFLOW & OUTFLOW RECORD ACROSS ALL WALLETS',
  },
  RECURRING: {
    title: 'RECURRING CASHFLOW',
    subtitle: 'AUTOMATED MONTHLY INFLOWS, FIXED OBLIGATIONS & 31-DAY SCHEDULE',
  },
  PLANNED: {
    title: 'PLANNED EXPENSES',
    subtitle: 'NON-ROUTINE COMMITMENTS, SINKING ALLOCATIONS & DIRECT LEDGER EXECUTION',
  },
  FAMILY: {
    title: 'FAMILY SPLIT & VAULTS',
    subtitle: 'PROPORTIONAL HOUSEHOLD SETTLEMENT, EMERGENCY RUNWAY & OPERATING ACCOUNTS',
  },
};

function useTheme(): [ThemeMode, React.Dispatch<React.SetStateAction<ThemeMode>>] {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('nominal-theme');
    return saved === 'LIGHT' ? 'LIGHT' : 'DARK';
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme === 'LIGHT' ? 'light' : 'dark';
    localStorage.setItem('nominal-theme', theme);
  }, [theme]);
  return [theme, setTheme];
}

type Boot =
  | { status: 'LOADING' }
  | { status: 'SIGNED_OUT' }
  | { status: 'ERROR'; message: string }
  | { status: 'READY'; state: AppState };

export const App: React.FC = () => {
  const [theme, setTheme] = useTheme();
  const [boot, setBoot] = useState<Boot>({ status: 'LOADING' });

  const load = useCallback(async () => {
    try {
      setBoot({ status: 'READY', state: await api.state() });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setBoot({ status: 'SIGNED_OUT' });
      else setBoot({ status: 'ERROR', message: e instanceof Error ? e.message : 'UNEXPECTED ERROR' });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (boot.status === 'SIGNED_OUT') return <AuthScreen onAuthenticated={load} />;

  if (boot.status !== 'READY') {
    return (
      <div className="min-h-dvh flex items-center justify-center py-6 px-4 flex-col gap-4 text-[11px] tracking-[0.12em]">
        <BrandMark size={44} />
        {boot.status === 'LOADING' ? (
          <span className="font-mono tabular-nums text-ink-3">LOADING LEDGER…</span>
        ) : (
          <>
            <span className="font-mono tabular-nums text-vermilion">{boot.message}</span>
            <button type="button" className="btn btn-ghost" onClick={() => void load()}>
              RETRY
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <Workspace
      initial={boot.state}
      theme={theme}
      setTheme={setTheme}
      onSignedOut={() => setBoot({ status: 'SIGNED_OUT' })}
    />
  );
};

interface WorkspaceProps {
  initial: AppState;
  theme: ThemeMode;
  setTheme: React.Dispatch<React.SetStateAction<ThemeMode>>;
  onSignedOut: () => void;
}

const Workspace: React.FC<WorkspaceProps> = ({ initial, theme, setTheme, onSignedOut }) => {
  const [activeTab, setActiveTab] = useState<NavTab>('OVERVIEW');
  const currency: CurrencyCode = 'IDR';

  const [me, setMe] = useState(initial.me);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const session = useMemo(
    () => ({
      household: initial.household,
      me,
      members: initial.members.map((m) => (m.name === me.member ? { ...m, fullName: me.name } : m)),
      aiEnabled: initial.aiEnabled,
    }),
    [initial, me]
  );

  const [transactions, setTransactions] = useState<Transaction[]>(initial.transactions);
  const [recurring, setRecurring] = useState<RecurringItem[]>(initial.recurring);
  const [planned, setPlanned] = useState<PlannedExpense[]>(initial.planned);
  const [vaults, setVaults] = useState<Vault[]>(initial.vaults);
  const [wallets, setWallets] = useState<Wallet[]>(initial.wallets);
  const [transfers, setTransfers] = useState<Transfer[]>(initial.transfers);
  const [categories, setCategories] = useState<Category[]>(initial.categories);
  const [budgets, setBudgets] = useState<Budget[]>(initial.budgets);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [nomiMessages, setNomiMessages] = useState<NomiMessage[]>(NOMI_GREETING);
  const [nomiOpen, setNomiOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Press 'n' to open quick transaction modal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setTxModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const walletBalances = useMemo(
    () => withBalances(wallets, transactions, transfers),
    [wallets, transactions, transfers]
  );
  const activeWallets = useMemo(() => walletBalances.filter((w) => !w.archived), [walletBalances]);

  // Dashboard-style views report on the current month only; ledger and reports see everything.
  const monthTransactions = useMemo(
    () => transactions.filter((t) => monthOf(t.date) === CURRENT_MONTH),
    [transactions]
  );

  const expenseCategoryNames = categories
    .filter((c) => c.active && c.type === 'EXPENSE')
    .map((c) => c.name);
  const incomeCategoryNames = categories
    .filter((c) => c.active && c.type === 'INCOME')
    .map((c) => c.name);

  // Runs a server call, then applies the result locally. Resolves to an error message or null.
  const mutate = async <T,>(request: () => Promise<T>, apply: (result: T) => string): Promise<string | null> => {
    try {
      showToast(apply(await request()));
      return null;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        onSignedOut();
        return 'SESSION EXPIRED';
      }
      const message = e instanceof Error ? e.message : 'UNEXPECTED ERROR';
      showToast(message);
      return message;
    }
  };

  // Renames ripple into entries that reference the old name, so re-read those from the server.
  const refreshAll = async () => {
    const s = await api.state();
    setTransactions(s.transactions);
    setRecurring(s.recurring);
    setPlanned(s.planned);
    setWallets(s.wallets);
    setTransfers(s.transfers);
    setCategories(s.categories);
    setBudgets(s.budgets);
  };

  const handleAddTransaction = (tx: Omit<Transaction, 'id'>) => {
    const before = walletBalances.find((x) => x.name === tx.account);
    return mutate(
      () => api.createTransaction(tx),
      (created) => {
        setTransactions((prev) => [created, ...prev]);
        const negative = tx.type === 'EXPENSE' && before && before.balance - tx.amount < 0;
        return negative
          ? `SAVED — WARNING: ${tx.account} IS NOW NEGATIVE`
          : `${tx.type} COMMITTED TO LEDGER — ${tx.title.toUpperCase()}`;
      }
    );
  };

  const handleSaveWallet = (wallet: Omit<Wallet, 'id'>, id?: string) =>
    id
      ? mutate(
          async () => {
            const saved = await api.updateWallet(id, wallet);
            await refreshAll();
            return saved;
          },
          (saved) => `WALLET UPDATED — ${saved.name}`
        )
      : mutate(
          () => api.createWallet(wallet),
          (created) => {
            setWallets((prev) => [...prev, created]);
            return `WALLET CREATED — ${created.name}`;
          }
        );

  const handleToggleArchiveWallet = (id: string) => {
    const w = wallets.find((x) => x.id === id);
    if (!w) return;
    void mutate(
      () => api.archiveWallet(id, !w.archived),
      (saved) => {
        setWallets((prev) => prev.map((x) => (x.id === id ? saved : x)));
        return 'WALLET ARCHIVE STATUS UPDATED';
      }
    );
  };

  const handleDeleteWallet = (id: string) => {
    const w = wallets.find((x) => x.id === id);
    if (!w) return;
    void mutate(
      () => api.deleteWallet(id),
      () => {
        setWallets((prev) => prev.filter((x) => x.id !== id));
        return `WALLET DELETED — ${w.name}`;
      }
    );
  };

  const handleTransfer = (t: Omit<Transfer, 'id'>) =>
    mutate(
      () => api.createTransfer(t),
      (created) => {
        setTransfers((prev) => [created, ...prev]);
        return `TRANSFERRED ${formatMoney(t.amount, currency)} — ${t.from} → ${t.to}`;
      }
    );

  const handleSaveCategory = (cat: Omit<Category, 'id'>, id?: string) =>
    id
      ? mutate(
          async () => {
            const saved = await api.updateCategory(id, cat);
            await refreshAll();
            return saved;
          },
          (saved) => `CATEGORY UPDATED — ${saved.name}`
        )
      : mutate(
          () => api.createCategory(cat),
          (created) => {
            setCategories((prev) => [...prev, created]);
            return `CATEGORY CREATED — ${created.name}`;
          }
        );

  const handleToggleCategory = (id: string) => {
    const c = categories.find((x) => x.id === id);
    if (!c) return;
    void mutate(
      () => api.setCategoryActive(id, !c.active),
      (saved) => {
        setCategories((prev) => prev.map((x) => (x.id === id ? saved : x)));
        return 'CATEGORY STATUS UPDATED';
      }
    );
  };

  const handleSaveBudget = (b: Omit<Budget, 'id'>) => {
    void mutate(
      () => api.saveBudget(b),
      (saved) => {
        setBudgets((prev) => [...prev.filter((x) => x.id !== saved.id), saved]);
        return `BUDGET SAVED — ${saved.category}`;
      }
    );
  };

  const handleDeleteBudget = (id: string) => {
    void mutate(
      () => api.deleteBudget(id),
      () => {
        setBudgets((prev) => prev.filter((b) => b.id !== id));
        return 'BUDGET REMOVED';
      }
    );
  };

  const handleCopyBudgets = (month: string) => {
    void mutate(
      () => api.copyBudgets(month),
      (created) => {
        setBudgets((prev) => [...prev, ...created]);
        return created.length ? `${created.length} BUDGETS COPIED FROM PREVIOUS MONTH` : 'NOTHING NEW TO COPY';
      }
    );
  };

  const handleDeleteTransaction = (id: string) => {
    void mutate(
      () => api.deleteTransaction(id),
      () => {
        setTransactions((prev) => prev.filter((t) => t.id !== id));
        return 'ENTRY REMOVED FROM LEDGER';
      }
    );
  };

  const handleToggleRecurring = (id: string) => {
    const r = recurring.find((x) => x.id === id);
    if (!r) return;
    void mutate(
      () => api.setRecurringActive(id, !r.active),
      (saved) => {
        setRecurring((prev) => prev.map((x) => (x.id === id ? saved : x)));
        return 'RECURRING RULE STATUS UPDATED';
      }
    );
  };

  const handleLogRecurringNow = (item: RecurringItem) => {
    void mutate(
      () => api.logRecurring(item.id, TODAY),
      (created) => {
        setTransactions((prev) => [created, ...prev]);
        return `POSTED TO LEDGER — ${item.title.toUpperCase()}`;
      }
    );
  };

  const handleAddRecurring = (item: Omit<RecurringItem, 'id'>) => {
    void mutate(
      () => api.createRecurring(item),
      (created) => {
        setRecurring((prev) => [created, ...prev]);
        return `RECURRING ${created.type} RULE CREATED`;
      }
    );
  };

  const handleAllocatePlan = (id: string, deltaIDR: number) => {
    void mutate(
      () => api.allocatePlanned(id, deltaIDR),
      (saved) => {
        setPlanned((prev) => prev.map((p) => (p.id === id ? saved : p)));
        return 'ALLOCATION ADDED TO PLANNED EXPENSE';
      }
    );
  };

  const handleExecutePlan = (plan: PlannedExpense) => {
    const account = activeWallets[0]?.name;
    if (!account) {
      showToast('CREATE A WALLET FIRST');
      return;
    }
    void mutate(
      () => api.executePlanned(plan.id, TODAY, account),
      (result) => {
        setPlanned((prev) => prev.map((p) => (p.id === plan.id ? result.planned : p)));
        setTransactions((prev) => [result.transaction, ...prev]);
        return `PLAN EXECUTED & LOGGED — ${plan.title.toUpperCase()}`;
      }
    );
  };

  const handleAddPlanned = (item: Omit<PlannedExpense, 'id'>) => {
    void mutate(
      () => api.createPlanned(item),
      (created) => {
        setPlanned((prev) => [created, ...prev]);
        return `PLANNED EXPENSE ADDED — ${created.title.toUpperCase()}`;
      }
    );
  };

  const handleDepositVault = (vaultId: string, deltaIDR: number) => {
    void mutate(
      () => api.depositVault(vaultId, deltaIDR),
      (saved) => {
        setVaults((prev) => prev.map((v) => (v.id === vaultId ? saved : v)));
        return 'VAULT RESERVE TOPPED UP';
      }
    );
  };

  const handleCreateVault = (v: { name: string; target: number; note?: string }) =>
    mutate(
      () => api.createVault(v),
      (created) => {
        setVaults((prev) => [...prev, created]);
        return `VAULT CREATED — ${created.name}`;
      }
    );

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await api.logout();
    } finally {
      onSignedOut();
    }
  };

  const meta = TAB_META[activeTab];

  return (
    <SessionContext.Provider value={session}>
    <div className="grid grid-cols-[252px_1fr] min-h-screen mobile:grid-cols-[1fr] print:block">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={theme}
        onSelectTheme={setTheme}
        onNewEntry={() => setTxModalOpen(true)}
      />

      <div className="flex flex-col min-w-0">
        <header className="topbar sticky top-0 z-15 flex items-center justify-between gap-4 py-3.5 px-7 bg-topbar-bg backdrop-blur-[8px] border-b border-b-border mobile:py-2.5 mobile:px-4 mobile:gap-2.5 mobile:[&_.btn-label]:hidden print:hidden!">
          <div className="flex items-baseline gap-3.5 flex-wrap mobile:min-w-0">
            <h1 className="font-display text-[30px] font-extrabold tracking-[0.04em] leading-none uppercase mobile:text-[21px]">{meta.title}</h1>
            <span className="font-mono text-[11px] text-ink-3 tracking-[0.08em] mobile:hidden">
              {meta.subtitle}
            </span>
          </div>

          <div className="flex items-center gap-2.5 mobile:gap-1.5 mobile:shrink-0">
            <button
              type="button"
              className="btn btn-ghost hidden mobile:inline-flex"
              onClick={() => setTheme((t) => (t === 'DARK' ? 'LIGHT' : 'DARK'))}
              title="Switch light / dark theme"
            >
              {theme === 'DARK' ? <Sun size={13} /> : <Moon size={13} />}
              <span className="btn-label">{theme === 'DARK' ? 'LIGHT' : 'DARK'}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost pl-1.5"
              onClick={() => setProfileOpen(true)}
              title={`Profile — ${me.email}`}
            >
              <Avatar name={me.name} src={me.avatar} size={22} />
              <span className="btn-label max-w-[140px] truncate">{me.name.toUpperCase()}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setSignOutOpen(true)}
              title={`Sign out ${me.email}`}
            >
              <LogOut size={13} /> <span className="btn-label">SIGN OUT</span>
            </button>
            <button
              type="button"
              className="btn btn-primary mobile:hidden"
              onClick={() => setTxModalOpen(true)}
            >
              <Plus size={14} /> NEW ENTRY <span className="opacity-65 mobile:hidden">[N]</span>
            </button>
          </div>
        </header>

        <main className="pt-6 px-7 pb-12 max-w-none w-full flex flex-col gap-5 mobile:pt-4 mobile:px-4 mobile:pb-[84px] print:p-0">
          {activeTab === 'OVERVIEW' && (
            <OverviewView
              wallets={walletBalances.filter((w) => !w.archived)}
              transactions={monthTransactions}
              recurring={recurring}
              planned={planned}
              vaults={vaults}
              currency={currency}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === 'OVERVIEW' && (
            <BudgetWidget
              budgets={budgets}
              transactions={transactions}
              currency={currency}
              onOpenBudgets={() => setActiveTab('BUDGETS')}
            />
          )}

          {activeTab === 'WALLETS' && (
            <WalletsView
              wallets={walletBalances}
              transfers={transfers}
              currency={currency}
              onSaveWallet={handleSaveWallet}
              onToggleArchive={handleToggleArchiveWallet}
              onDeleteWallet={handleDeleteWallet}
              onTransfer={handleTransfer}
            />
          )}

          {activeTab === 'CATEGORIES' && (
            <CategoriesView
              categories={categories}
              transactions={transactions}
              onSaveCategory={handleSaveCategory}
              onToggleActive={handleToggleCategory}
            />
          )}

          {activeTab === 'BUDGETS' && (
            <BudgetsView
              budgets={budgets}
              transactions={transactions}
              categories={categories}
              currency={currency}
              onSaveBudget={handleSaveBudget}
              onDeleteBudget={handleDeleteBudget}
              onCopyPrevious={handleCopyBudgets}
            />
          )}

          {activeTab === 'REPORTS' && (
            <ReportsView
              transactions={transactions}
              budgets={budgets}
              wallets={walletBalances}
              currency={currency}
            />
          )}

          {activeTab === 'NOMI' && (
            <NomiView
              transactions={transactions}
              wallets={walletBalances}
              categories={categories}
              budgets={budgets}
              currency={currency}
              onConfirm={handleAddTransaction}
              messages={nomiMessages}
              setMessages={setNomiMessages}
            />
          )}

          {activeTab === 'LEDGER' && (
            <LedgerView
              transactions={transactions}
              currency={currency}
              onDeleteTx={handleDeleteTransaction}
            />
          )}

          {activeTab === 'RECURRING' && (
            <RecurringView
              recurring={recurring}
              currency={currency}
              onToggleActive={handleToggleRecurring}
              onLogNow={handleLogRecurringNow}
              onAddRecurring={handleAddRecurring}
              expenseCategories={expenseCategoryNames}
              incomeCategories={incomeCategoryNames}
              defaultAccount={activeWallets[0]?.name ?? 'UNASSIGNED'}
            />
          )}

          {activeTab === 'PLANNED' && (
            <PlannedView
              planned={planned}
              currency={currency}
              onAllocate={handleAllocatePlan}
              onExecute={handleExecutePlan}
              onAddPlanned={handleAddPlanned}
              expenseCategories={expenseCategoryNames}
            />
          )}

          {activeTab === 'FAMILY' && (
            <FamilyVaultsView
              wallets={activeWallets}
              transactions={monthTransactions}
              vaults={vaults}
              currency={currency}
              onDepositVault={handleDepositVault}
              onCreateVault={handleCreateVault}
            />
          )}
        </main>
      </div>

      {activeTab !== 'NOMI' && (
        <div className="fixed right-5 bottom-5 z-60 flex flex-col items-end gap-2.5 pointer-events-none [&>*]:pointer-events-auto mobile:right-3 mobile:bottom-[72px] print:hidden">
          {nomiOpen && (
            <NomiView
              variant="float"
              transactions={transactions}
              wallets={walletBalances}
              categories={categories}
              budgets={budgets}
              currency={currency}
              onConfirm={handleAddTransaction}
              messages={nomiMessages}
              setMessages={setNomiMessages}
              onClose={() => setNomiOpen(false)}
            />
          )}
          <button
            type="button"
            className={`inline-flex items-center gap-2 h-11 py-0 px-3.5 bg-volt text-volt-ink border border-volt font-mono text-[11px] font-bold tracking-[0.1em] cursor-pointer [box-shadow:0_10px_28px_rgba(0,0,0,0.35)] [transition:background_0.14s] hover:bg-volt-hover [&.open]:bg-surface [&.open]:text-ink [&.open]:border-border-strong mobile:w-11 mobile:p-0 mobile:justify-center ${nomiOpen ? 'open' : ''}`}
            aria-label={nomiOpen ? 'Close Nomimin' : 'Ask Nomimin'}
            aria-expanded={nomiOpen}
            onClick={() => setNomiOpen((v) => !v)}
          >
            {nomiOpen ? <X size={18} /> : <Sparkles size={18} />}
            <span className="mobile:hidden">NOMIMIN</span>
          </button>
        </div>
      )}

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        onSubmit={handleAddTransaction}
        currency={currency}
        wallets={activeWallets}
        expenseCategories={expenseCategoryNames}
        incomeCategories={incomeCategoryNames}
      />

      {profileOpen && (
        <ProfileModal
          me={me}
          onClose={() => setProfileOpen(false)}
          onSaved={(patch, message) => {
            setMe((prev) => ({ ...prev, ...patch }));
            setProfileOpen(false);
            showToast(message);
          }}
        />
      )}

      {signOutOpen && (
        <div className="modal-backdrop" onClick={() => !signingOut && setSignOutOpen(false)}>
          <div
            className="drawer max-w-[420px]"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="signout-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="drawer-head">
                <div>
                  <div className="font-mono tabular-nums text-vermilion" style={{ fontSize: 10, letterSpacing: '0.14em' }}>
                    SESSION // {me.email.toUpperCase()}
                  </div>
                  <div
                    id="signout-title"
                    className="font-display uppercase tracking-[0.03em]"
                    style={{ fontSize: 24, fontWeight: 800 }}
                  >
                    SIGN OUT?
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSignOutOpen(false)}
                  disabled={signingOut}
                  aria-label="Close"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="drawer-body">
                <p className="font-mono tabular-nums text-ink-2" style={{ fontSize: 12, lineHeight: 1.6 }}>
                  You will need your email and password to sign in again on this device.
                </p>
              </div>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setSignOutOpen(false)} disabled={signingOut} autoFocus>
                CANCEL
              </button>
              <button type="button" className="btn btn-danger" onClick={() => void handleSignOut()} disabled={signingOut}>
                <LogOut size={13} /> {signingOut ? 'SIGNING OUT…' : 'SIGN OUT'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5.5 right-6 bg-surface-2 border border-volt py-2.75 px-4 font-mono text-[11px] text-ink flex items-center gap-2.5 z-150 mobile:left-4 mobile:right-4 mobile:bottom-[70px] print:hidden!">
          <span className="w-2 h-2 bg-volt inline-block" />
          <span>{toast}</span>
        </div>
      )}
    </div>
    </SessionContext.Provider>
  );
};

export default App;
