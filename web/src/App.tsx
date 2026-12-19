import React, { useEffect, useMemo, useState } from 'react';
import { Moon, Plus, RotateCcw, Sparkles, Sun, X } from 'lucide-react';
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
import {
  INITIAL_BUDGETS,
  INITIAL_CATEGORIES,
  INITIAL_TRANSFERS,
  INITIAL_WALLETS,
  INITIAL_PLANNED,
  INITIAL_RECURRING,
  INITIAL_TRANSACTIONS,
  INITIAL_VAULTS,
} from './data/seedData';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { LedgerView } from './components/LedgerView';
import { RecurringView } from './components/RecurringView';
import { PlannedView } from './components/PlannedView';
import { FamilyVaultsView } from './components/FamilyVaultsView';
import { TransactionModal } from './components/TransactionModal';
import { WalletsView } from './components/WalletsView';
import { CategoriesView } from './components/CategoriesView';
import { BudgetsView, BudgetWidget } from './components/BudgetsView';
import { ReportsView } from './components/ReportsView';
import { NomiView, NOMI_GREETING, NomiMessage } from './components/NomiView';
import { CURRENT_MONTH, TODAY, monthOf, shiftMonth, withBalances } from './utils/finance';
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

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('OVERVIEW');
  const currency: CurrencyCode = 'IDR';
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('nominal-theme');
    return saved === 'LIGHT' ? 'LIGHT' : 'DARK';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme === 'LIGHT' ? 'light' : 'dark';
    localStorage.setItem('nominal-theme', theme);
  }, [theme]);

  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [recurring, setRecurring] = useState<RecurringItem[]>(INITIAL_RECURRING);
  const [planned, setPlanned] = useState<PlannedExpense[]>(INITIAL_PLANNED);
  const [vaults, setVaults] = useState<Vault[]>(INITIAL_VAULTS);
  const [wallets, setWallets] = useState<Wallet[]>(INITIAL_WALLETS);
  const [transfers, setTransfers] = useState<Transfer[]>(INITIAL_TRANSFERS);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [budgets, setBudgets] = useState<Budget[]>(INITIAL_BUDGETS);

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

  // Press 'n' to open quick transaction drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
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


  // Returns an error message when a hard-block wallet would go negative.
  const checkOverdraft = (walletName: string, outflow: number): string | null => {
    const w = walletBalances.find((x) => x.name === walletName);
    if (!w || w.negativePolicy !== 'BLOCK' || w.balance - outflow >= 0) return null;
    return `BLOCKED — ${w.name} ONLY HOLDS ${formatMoney(w.balance, currency)}`;
  };

  const handleAddTransaction = (tx: Omit<Transaction, 'id'>): string | null => {
    if (tx.type === 'EXPENSE') {
      const blocked = checkOverdraft(tx.account, tx.amount);
      if (blocked) {
        showToast(blocked);
        return blocked;
      }
    }
    const created: Transaction = { ...tx, id: `tx-${Date.now()}` };
    setTransactions((prev) => [created, ...prev]);
    const w = walletBalances.find((x) => x.name === tx.account);
    const negative = tx.type === 'EXPENSE' && w && w.balance - tx.amount < 0;
    showToast(
      negative
        ? `SAVED — WARNING: ${tx.account} IS NOW NEGATIVE`
        : `${tx.type} COMMITTED TO LEDGER — ${tx.title.toUpperCase()}`
    );
    return null;
  };

  const handleSaveWallet = (wallet: Omit<Wallet, 'id'>, id?: string) => {
    if (id) {
      const previous = wallets.find((w) => w.id === id);
      setWallets((prev) => prev.map((w) => (w.id === id ? { ...wallet, id } : w)));
      if (previous && previous.name !== wallet.name) {
        const rename = (n: string) => (n === previous.name ? wallet.name : n);
        setTransactions((prev) => prev.map((t) => ({ ...t, account: rename(t.account) })));
        setRecurring((prev) => prev.map((r) => ({ ...r, account: rename(r.account) })));
        setTransfers((prev) => prev.map((t) => ({ ...t, from: rename(t.from), to: rename(t.to) })));
      }
      showToast(`WALLET UPDATED — ${wallet.name}`);
    } else {
      if (wallets.some((w) => w.name === wallet.name)) {
        showToast('A WALLET WITH THAT NAME ALREADY EXISTS');
        return;
      }
      setWallets((prev) => [...prev, { ...wallet, id: `wal-${Date.now()}` }]);
      showToast(`WALLET CREATED — ${wallet.name}`);
    }
  };

  const handleToggleArchiveWallet = (id: string) => {
    setWallets((prev) => prev.map((w) => (w.id === id ? { ...w, archived: !w.archived } : w)));
    showToast('WALLET ARCHIVE STATUS UPDATED');
  };

  const handleDeleteWallet = (id: string) => {
    const w = walletBalances.find((x) => x.id === id);
    if (!w) return;
    const used =
      w.entryCount > 0 || transfers.some((t) => t.from === w.name || t.to === w.name);
    if (used) {
      showToast('WALLET HAS HISTORY — ARCHIVE IT INSTEAD OF DELETING');
      return;
    }
    setWallets((prev) => prev.filter((x) => x.id !== id));
    showToast(`WALLET DELETED — ${w.name}`);
  };

  const handleTransfer = (t: Omit<Transfer, 'id'>): string | null => {
    if (!t.from || !t.to || t.from === t.to) return 'CHOOSE TWO DIFFERENT WALLETS';
    const blocked = checkOverdraft(t.from, t.amount);
    if (blocked) return blocked;
    setTransfers((prev) => [{ ...t, id: `trf-${Date.now()}` }, ...prev]);
    showToast(`TRANSFERRED ${formatMoney(t.amount, currency)} — ${t.from} → ${t.to}`);
    return null;
  };

  const handleSaveCategory = (cat: Omit<Category, 'id'>, id?: string): string | null => {
    if (categories.some((c) => c.name === cat.name && c.type === cat.type && c.id !== id)) {
      return 'A CATEGORY WITH THAT NAME ALREADY EXISTS';
    }
    if (id) {
      const previous = categories.find((c) => c.id === id);
      setCategories((prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...cat, id }
            : previous && c.parent === previous.name
              ? { ...c, parent: cat.name }
              : c
        )
      );
      if (previous && previous.name !== cat.name) {
        const rename = (n: string) => (n === previous.name ? cat.name : n);
        setTransactions((prev) =>
          prev.map((t) => (t.type === cat.type ? { ...t, category: rename(t.category) } : t))
        );
        setRecurring((prev) =>
          prev.map((r) => (r.type === cat.type ? { ...r, category: rename(r.category) } : r))
        );
        setBudgets((prev) =>
          prev.map((b) => (b.type === cat.type ? { ...b, category: rename(b.category) } : b))
        );
      }
      showToast(`CATEGORY UPDATED — ${cat.name}`);
    } else {
      setCategories((prev) => [...prev, { ...cat, id: `cat-${Date.now()}` }]);
      showToast(`CATEGORY CREATED — ${cat.name}`);
    }
    return null;
  };

  const handleToggleCategory = (id: string) => {
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c)));
    showToast('CATEGORY STATUS UPDATED');
  };

  const handleSaveBudget = (b: Omit<Budget, 'id'>) => {
    setBudgets((prev) => [
      ...prev.filter((x) => !(x.month === b.month && x.category === b.category && x.type === b.type)),
      { ...b, id: `bud-${b.month}-${b.type}-${b.category}` },
    ]);
    showToast(`BUDGET SAVED — ${b.category}`);
  };

  const handleDeleteBudget = (id: string) => {
    setBudgets((prev) => prev.filter((b) => b.id !== id));
    showToast('BUDGET REMOVED');
  };

  const handleCopyBudgets = (month: string) => {
    const source = budgets.filter((b) => b.month === shiftMonth(month, -1));
    const missing = source.filter(
      (s) => !budgets.some((b) => b.month === month && b.category === s.category && b.type === s.type)
    );
    setBudgets((prev) => [
      ...prev,
      ...missing.map((s) => ({ ...s, month, id: `bud-${month}-${s.type}-${s.category}` })),
    ]);
    showToast(
      missing.length ? `${missing.length} BUDGETS COPIED FROM PREVIOUS MONTH` : 'NOTHING NEW TO COPY'
    );
  };

  const handleDeleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    showToast('ENTRY REMOVED FROM LEDGER');
  };

  const handleToggleRecurring = (id: string) => {
    setRecurring((prev) =>
      prev.map((r) => (r.id === id ? { ...r, active: !r.active } : r))
    );
    showToast('RECURRING RULE STATUS UPDATED');
  };

  const handleLogRecurringNow = (item: RecurringItem) => {
    const created: Transaction = {
      id: `tx-${Date.now()}`,
      date: TODAY,
      title: item.title,
      category: item.category,
      type: item.type,
      amount: item.amount,
      member: item.member,
      account: item.account,
      notes: `Logged from recurring rule (Day ${item.dayOfMonth})`,
      fromRecurringId: item.id,
    };
    setTransactions((prev) => [created, ...prev]);
    showToast(`POSTED TO LEDGER — ${item.title.toUpperCase()}`);
  };

  const handleAddRecurring = (item: Omit<RecurringItem, 'id'>) => {
    setRecurring((prev) => [{ ...item, id: `rec-${Date.now()}` }, ...prev]);
    showToast(`RECURRING ${item.type} RULE CREATED`);
  };

  const handleAllocatePlan = (id: string, deltaIDR: number) => {
    setPlanned((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, fundedAmount: Math.min(p.targetAmount, p.fundedAmount + deltaIDR) }
          : p
      )
    );
    showToast('ALLOCATION ADDED TO PLANNED EXPENSE');
  };

  const handleExecutePlan = (plan: PlannedExpense) => {
    setPlanned((prev) =>
      prev.map((p) =>
        p.id === plan.id ? { ...p, executed: true, fundedAmount: p.targetAmount } : p
      )
    );
    const created: Transaction = {
      id: `tx-${Date.now()}`,
      date: TODAY,
      title: plan.title,
      category: plan.category,
      type: 'EXPENSE',
      amount: plan.targetAmount,
      member: plan.owner,
      account: activeWallets[0]?.name ?? 'UNASSIGNED',
      notes: 'Executed from Planned Expenses roadmap',
      fromPlannedId: plan.id,
    };
    setTransactions((prev) => [created, ...prev]);
    showToast(`PLAN EXECUTED & LOGGED — ${plan.title.toUpperCase()}`);
  };

  const handleAddPlanned = (item: Omit<PlannedExpense, 'id'>) => {
    setPlanned((prev) => [{ ...item, id: `plan-${Date.now()}` }, ...prev]);
    showToast(`PLANNED EXPENSE ADDED — ${item.title.toUpperCase()}`);
  };

  const handleDepositVault = (vaultId: string, deltaIDR: number) => {
    setVaults((prev) =>
      prev.map((v) => (v.id === vaultId ? { ...v, balance: v.balance + deltaIDR } : v))
    );
    showToast('VAULT RESERVE TOPPED UP');
  };

  const handleResetDemo = () => {
    setTransactions(INITIAL_TRANSACTIONS);
    setRecurring(INITIAL_RECURRING);
    setPlanned(INITIAL_PLANNED);
    setVaults(INITIAL_VAULTS);
    setWallets(INITIAL_WALLETS);
    setTransfers(INITIAL_TRANSFERS);
    setCategories(INITIAL_CATEGORIES);
    setBudgets(INITIAL_BUDGETS);
    showToast('DEMO LEDGER RESET TO BASELINE');
  };

  const meta = TAB_META[activeTab];

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={theme}
        onSelectTheme={setTheme}
        onNewEntry={() => setTxModalOpen(true)}
      />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <h1 className="page-title">{meta.title}</h1>
            <span className="page-meta">
              {meta.subtitle}
            </span>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setTheme((t) => (t === 'DARK' ? 'LIGHT' : 'DARK'))}
              title="Switch light / dark theme"
            >
              {theme === 'DARK' ? <Sun size={13} /> : <Moon size={13} />}
              <span className="btn-label">{theme === 'DARK' ? 'LIGHT' : 'DARK'}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleResetDemo}
              title="Reset sample data"
            >
              <RotateCcw size={13} /> <span className="btn-label">RESET</span>
            </button>
            <button
              type="button"
              className="btn btn-primary topbar-new-entry"
              onClick={() => setTxModalOpen(true)}
            >
              <Plus size={14} /> NEW ENTRY <span className="kbd-hint">[N]</span>
            </button>
          </div>
        </header>

        <main className="page-body">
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
            />
          )}
        </main>
      </div>

      {activeTab !== 'NOMI' && (
        <div className="nomi-fab-wrap">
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
            className={`nomi-fab ${nomiOpen ? 'open' : ''}`}
            aria-label={nomiOpen ? 'Close Nomimin' : 'Ask Nomimin'}
            aria-expanded={nomiOpen}
            onClick={() => setNomiOpen((v) => !v)}
          >
            {nomiOpen ? <X size={18} /> : <Sparkles size={18} />}
            <span className="nomi-fab-label">NOMIMIN</span>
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

      {toast && (
        <div className="toast">
          <span className="brand-dot" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};

export default App;
