import { Select } from './ui/Select';
import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2, X } from 'lucide-react';
import { Budget, Category, CurrencyCode, Transaction, TransactionType } from '../types';
import { formatMoney, parseInputToIDR } from '../utils/format';
import { BudgetLine, CURRENT_MONTH, budgetLines, monthLabel, shiftMonth } from '../utils/finance';
import { SegmentedBar } from './SegmentedBar';

interface BudgetsViewProps {
  budgets: Budget[];
  transactions: Transaction[];
  categories: Category[];
  currency: CurrencyCode;
  onSaveBudget: (b: Omit<Budget, 'id'>) => void;
  onDeleteBudget: (id: string) => void;
  onCopyPrevious: (month: string) => void;
}

const STATUS_LABEL = { volt: 'ON TRACK', amber: 'NEAR LIMIT', vermilion: 'OVER LIMIT', cyan: 'IN PROGRESS' };

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  budgets,
  transactions,
  categories,
  currency,
  onSaveBudget,
  onDeleteBudget,
  onCopyPrevious,
}) => {
  const [month, setMonth] = useState(CURRENT_MONTH);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState('');

  const lines = budgetLines(budgets, transactions, month);
  const expenseLines = lines.filter((l) => l.type === 'EXPENSE').sort((a, b) => b.percent - a.percent);
  const incomeLines = lines.filter((l) => l.type === 'INCOME');

  const totalCap = expenseLines.reduce((acc, l) => acc + l.limit, 0);
  const totalSpent = expenseLines.reduce((acc, l) => acc + l.actual, 0);
  const totalTarget = incomeLines.reduce((acc, l) => acc + l.limit, 0);
  const totalEarned = incomeLines.reduce((acc, l) => acc + l.actual, 0);
  const overCount = expenseLines.filter((l) => l.percent >= 100).length;
  const nearCount = expenseLines.filter((l) => l.percent >= 75 && l.percent < 100).length;
  const capPct = totalCap > 0 ? Math.round((totalSpent / totalCap) * 100) : 0;

  const prevMonth = shiftMonth(month, -1);
  const prevHasBudgets = budgets.some((b) => b.month === prevMonth);

  const selectable = categories.filter((c) => c.active && c.type === type);

  const openCreate = (t: TransactionType, preset?: BudgetLine) => {
    setType(t);
    setCategory(preset?.category ?? categories.find((c) => c.active && c.type === t)?.name ?? '');
    setLimit(preset ? String(currency === 'USD' ? Math.round(preset.limit / 16000) : preset.limit) : '');
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(limit);
    if (!category || !numeric || numeric <= 0) return;
    onSaveBudget({ month, category, type, limit: parseInputToIDR(numeric, currency) });
    setOpen(false);
  };

  const renderLine = (l: BudgetLine) => (
    <div key={l.id} className="flex flex-col gap-2 p-3 bg-surface-2 border border-border min-w-0">
      <div className="flex justify-between items-center gap-2 flex-wrap">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span className="font-mono tabular-nums" style={{ fontWeight: 600, fontSize: 12 }}>
            {l.category}
          </span>
          <span className={`chip chip-${l.status}`}>{STATUS_LABEL[l.status]}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className={`font-mono tabular-nums t-${l.status}`} style={{ fontWeight: 700, fontSize: 13 }}>
            {l.percent}%
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '4px 6px' }}
            title="Edit limit"
            onClick={() => openCreate(l.type, l)}
          >
            EDIT
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '4px 6px' }}
            title="Remove budget"
            onClick={() => onDeleteBudget(l.id)}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
      <SegmentedBar percent={l.percent} accent={l.status} segments={30} />
      <div className="font-mono tabular-nums flex justify-between flex-wrap gap-y-1 gap-x-3 text-[10px] text-ink-3">
        <span>
          {l.type === 'EXPENSE' ? 'SPENT' : 'RECEIVED'} {formatMoney(l.actual, currency)} /{' '}
          {formatMoney(l.limit, currency)}
        </span>
        <span className={l.variance < 0 && l.type === 'EXPENSE' ? 't-vermilion' : 't-muted'}>
          {l.type === 'EXPENSE'
            ? l.variance >= 0
              ? `LEFT ${formatMoney(l.variance, currency)}`
              : `OVER ${formatMoney(-l.variance, currency)}`
            : l.variance > 0
              ? `SHORT ${formatMoney(l.variance, currency)}`
              : `ABOVE TARGET ${formatMoney(-l.variance, currency)}`}
        </span>
      </div>
    </div>
  );

  return (
    <>
      <div className="flex justify-between items-center gap-2.5 mb-4 mobile:flex-col mobile:items-start">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMonth(prevMonth)}>
            <ChevronLeft size={13} />
          </button>
          <span className="font-display uppercase text-[22px] font-extrabold tracking-[0.04em] min-w-[96px] text-center">{monthLabel(month)}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMonth(shiftMonth(month, 1))}>
            <ChevronRight size={13} />
          </button>
          {month === CURRENT_MONTH && <span className="chip chip-volt">CURRENT</span>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={!prevHasBudgets}
            title={prevHasBudgets ? `Copy budgets from ${monthLabel(prevMonth)}` : 'No budgets in previous month'}
            onClick={() => onCopyPrevious(month)}
          >
            <Copy size={12} /> COPY FROM {monthLabel(prevMonth)}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openCreate('EXPENSE')}>
            <Plus size={13} /> SET BUDGET
          </button>
        </div>
      </div>

      <section className="kpi-strip">
        <div className="kpi-card hero corner-ticks">
          <div className="kpi-label">
            <span>SPENDING CAP USED</span>
            <span className={`chip chip-${capPct >= 100 ? 'vermilion' : capPct >= 75 ? 'amber' : 'volt'}`}>
              {capPct}%
            </span>
          </div>
          <div className="kpi-value">{formatMoney(totalSpent, currency)}</div>
          <div className="kpi-foot">
            <span>OF {formatMoney(totalCap, currency)} BUDGETED</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>REMAINING TO SPEND</span>
          </div>
          <div className={`kpi-value ${totalCap - totalSpent < 0 ? 't-vermilion' : ''}`}>
            {formatMoney(totalCap - totalSpent, currency)}
          </div>
          <div className="kpi-foot">
            <span>{expenseLines.length} CATEGORIES CAPPED</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>INCOME VS TARGET</span>
          </div>
          <div className="kpi-value text-volt">{formatMoney(totalEarned, currency)}</div>
          <div className="kpi-foot">
            <span>TARGET {formatMoney(totalTarget, currency)}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>ALERTS</span>
          </div>
          <div className="kpi-value">
            <span className="text-vermilion">{overCount}</span>
            <span className="text-ink-3"> / </span>
            <span className="text-amber">{nearCount}</span>
          </div>
          <div className="kpi-foot">
            <span>OVER LIMIT / NEAR LIMIT</span>
          </div>
        </div>
      </section>

      <div className="grid-2">
        <section className="panel corner-ticks">
          <div className="panel-header">
            <div className="panel-title">SPENDING BUDGETS</div>
            <div className="font-mono tabular-nums flex gap-3 text-[10px] text-ink-2 [&_i]:inline-block [&_i]:w-2 [&_i]:h-2 [&_i]:mr-1.25">
              <span><i className="swatch-volt" /> &lt; 75%</span>
              <span><i className="swatch-amber" /> 75–99%</span>
              <span><i className="swatch-vermilion" /> ≥ 100%</span>
            </div>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {expenseLines.length === 0 && (
              <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11 }}>
                NO SPENDING BUDGETS FOR {monthLabel(month)}. SET ONE OR COPY FROM THE PREVIOUS MONTH.
              </div>
            )}
            {expenseLines.map(renderLine)}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title">INCOME TARGETS</div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => openCreate('INCOME')}>
              <Plus size={12} /> ADD
            </button>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {incomeLines.length === 0 && (
              <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11 }}>
                NO INCOME TARGETS FOR {monthLabel(month)}.
              </div>
            )}
            {incomeLines.map(renderLine)}
          </div>
        </section>
      </div>

      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div>
              <div className="drawer-head">
                <div>
                  <div className="font-mono tabular-nums" style={{ fontSize: 10, color: 'var(--volt)', letterSpacing: '0.14em' }}>
                    BUDGETS // {monthLabel(month)}
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>
                    {type === 'EXPENSE' ? 'SET SPENDING CAP' : 'SET INCOME TARGET'}
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                  <X size={14} />
                </button>
              </div>
              <form id="budget-form" className="drawer-body" onSubmit={submit}>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">FLOW</label>
                    <Select
                      className="select input-mono"
                      value={type}
                      onChange={(e) => {
                        const next = e.target.value as TransactionType;
                        setType(next);
                        setCategory(categories.find((c) => c.active && c.type === next)?.name ?? '');
                      }}
                    >
                      <option value="EXPENSE">SPENDING CAP</option>
                      <option value="INCOME">INCOME TARGET</option>
                    </Select>
                  </div>
                  <div className="field">
                    <label className="field-label">CATEGORY</label>
                    <Select
                      className="select input-mono"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      {selectable.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="field">
                  <label className="field-label">
                    {type === 'EXPENSE' ? 'MONTHLY LIMIT' : 'MONTHLY TARGET'} ({currency})
                  </label>
                  <input
                    className="input input-mono"
                    type="number"
                    min="1"
                    step="any"
                    value={limit}
                    onChange={(e) => setLimit(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="notice font-mono tabular-nums">
                  SAVING A CATEGORY THAT ALREADY HAS A BUDGET THIS MONTH REPLACES ITS LIMIT.
                </div>
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
                CANCEL
              </button>
              <button type="submit" form="budget-form" className="btn btn-primary">
                SAVE BUDGET
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface BudgetWidgetProps {
  budgets: Budget[];
  transactions: Transaction[];
  currency: CurrencyCode;
  onOpenBudgets: () => void;
}

export const BudgetWidget: React.FC<BudgetWidgetProps> = ({
  budgets,
  transactions,
  currency,
  onOpenBudgets,
}) => {
  const top = budgetLines(budgets, transactions, CURRENT_MONTH)
    .filter((l) => l.type === 'EXPENSE')
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 4);
  if (top.length === 0) return null;
  return (
    <section className="panel" style={{ marginTop: 16 }}>
      <div className="panel-header">
        <div className="panel-title">BUDGET ABSORPTION — TOP {top.length}</div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenBudgets}>
          BUDGETS <ChevronRight size={12} />
        </button>
      </div>
      <div className="panel-body">
        <div className="grid-equal-2">
          {top.map((l) => (
            <div key={l.id} className="flex flex-col gap-2 p-3 bg-surface-2 border border-border min-w-0">
              <div className="flex justify-between items-center gap-2 flex-wrap">
                <span className="font-mono tabular-nums" style={{ fontWeight: 600, fontSize: 12 }}>
                  {l.category}
                </span>
                <span className={`font-mono tabular-nums t-${l.status}`} style={{ fontWeight: 700, fontSize: 13 }}>
                  {l.percent}%
                </span>
              </div>
              <SegmentedBar percent={l.percent} accent={l.status} segments={24} />
              <div className="font-mono tabular-nums flex justify-between flex-wrap gap-y-1 gap-x-3 text-[10px] text-ink-3">
                <span>
                  {formatMoney(l.actual, currency, true)} / {formatMoney(l.limit, currency, true)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
