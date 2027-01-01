import { Select } from './ui/Select';
import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2, X } from 'lucide-react';
import { Budget, Category, CurrencyCode, Transaction, TransactionType } from '../types';
import { useI18n } from '../i18n';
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

const STATUS_KEY = {
  volt: 'budgets.status.volt',
  amber: 'budgets.status.amber',
  vermilion: 'budgets.status.vermilion',
  cyan: 'budgets.status.cyan',
} as const;

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  budgets,
  transactions,
  categories,
  currency,
  onSaveBudget,
  onDeleteBudget,
  onCopyPrevious,
}) => {
  const { locale, t } = useI18n();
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

  const openCreate = (tp: TransactionType, preset?: BudgetLine) => {
    setType(tp);
    setCategory(preset?.category ?? categories.find((c) => c.active && c.type === tp)?.name ?? '');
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
          <span className={`chip chip-${l.status}`}>{t(STATUS_KEY[l.status])}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className={`font-mono tabular-nums t-${l.status}`} style={{ fontWeight: 700, fontSize: 13 }}>
            {l.percent}%
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '4px 6px' }}
            title={t('budgets.editLimitTitle')}
            onClick={() => openCreate(l.type, l)}
          >
            {t('common.edit')}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '4px 6px' }}
            title={t('budgets.removeBudgetTitle')}
            onClick={() => onDeleteBudget(l.id)}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
      <SegmentedBar percent={l.percent} accent={l.status} segments={30} />
      <div className="font-mono tabular-nums flex justify-between flex-wrap gap-y-1 gap-x-3 text-[10px] text-ink-3">
        <span>
          {l.type === 'EXPENSE' ? t('budgets.spent') : t('budgets.received')} {formatMoney(l.actual, currency)} /{' '}
          {formatMoney(l.limit, currency)}
        </span>
        <span className={l.variance < 0 && l.type === 'EXPENSE' ? 't-vermilion' : 't-muted'}>
          {l.type === 'EXPENSE'
            ? l.variance >= 0
              ? t('budgets.left', { amount: formatMoney(l.variance, currency) })
              : t('budgets.over', { amount: formatMoney(-l.variance, currency) })
            : l.variance > 0
              ? t('budgets.short', { amount: formatMoney(l.variance, currency) })
              : t('budgets.aboveTarget', { amount: formatMoney(-l.variance, currency) })}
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
          <span className="font-display uppercase text-[22px] font-extrabold tracking-[0.04em] min-w-[96px] text-center">{monthLabel(month, locale)}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMonth(shiftMonth(month, 1))}>
            <ChevronRight size={13} />
          </button>
          {month === CURRENT_MONTH && <span className="chip chip-volt">{t('common.current')}</span>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={!prevHasBudgets}
            title={prevHasBudgets ? t('budgets.copyTitle', { month: monthLabel(prevMonth, locale) }) : t('budgets.copyEmptyTitle')}
            onClick={() => onCopyPrevious(month)}
          >
            <Copy size={12} /> {t('budgets.copyFrom', { month: monthLabel(prevMonth, locale) })}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openCreate('EXPENSE')}>
            <Plus size={13} /> {t('budgets.setBudget')}
          </button>
        </div>
      </div>

      <section className="kpi-strip">
        <div className="kpi-card hero corner-ticks">
          <div className="kpi-label">
            <span>{t('budgets.capUsed')}</span>
            <span className={`chip chip-${capPct >= 100 ? 'vermilion' : capPct >= 75 ? 'amber' : 'volt'}`}>
              {capPct}%
            </span>
          </div>
          <div className="kpi-value">{formatMoney(totalSpent, currency)}</div>
          <div className="kpi-foot">
            <span>{t('budgets.ofBudgeted', { amount: formatMoney(totalCap, currency) })}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('budgets.remaining')}</span>
          </div>
          <div className={`kpi-value ${totalCap - totalSpent < 0 ? 't-vermilion' : ''}`}>
            {formatMoney(totalCap - totalSpent, currency)}
          </div>
          <div className="kpi-foot">
            <span>{t('budgets.categoriesCapped', { count: expenseLines.length })}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('budgets.incomeVsTarget')}</span>
          </div>
          <div className="kpi-value text-volt">{formatMoney(totalEarned, currency)}</div>
          <div className="kpi-foot">
            <span>{t('budgets.targetMeta', { amount: formatMoney(totalTarget, currency) })}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('budgets.alerts')}</span>
          </div>
          <div className="kpi-value">
            <span className="text-vermilion">{overCount}</span>
            <span className="text-ink-3"> / </span>
            <span className="text-amber">{nearCount}</span>
          </div>
          <div className="kpi-foot">
            <span>{t('budgets.overNear')}</span>
          </div>
        </div>
      </section>

      <div className="grid-2">
        <section className="panel corner-ticks">
          <div className="panel-header">
            <div className="panel-title">{t('budgets.spendingTitle')}</div>
            <div className="font-mono tabular-nums flex gap-3 text-[10px] text-ink-2 [&_i]:inline-block [&_i]:w-2 [&_i]:h-2 [&_i]:mr-1.25">
              <span><i className="swatch-volt" /> &lt; 75%</span>
              <span><i className="swatch-amber" /> 75–99%</span>
              <span><i className="swatch-vermilion" /> ≥ 100%</span>
            </div>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {expenseLines.length === 0 && (
              <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11 }}>
                {t('budgets.emptyExpense', { month: monthLabel(month, locale) })}
              </div>
            )}
            {expenseLines.map(renderLine)}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title">{t('budgets.incomeTitle')}</div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => openCreate('INCOME')}>
              <Plus size={12} /> {t('common.add')}
            </button>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {incomeLines.length === 0 && (
              <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11 }}>
                {t('budgets.emptyIncome', { month: monthLabel(month, locale) })}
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
                    {t('budgets.drawerTag', { month: monthLabel(month, locale) })}
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>
                    {type === 'EXPENSE' ? t('budgets.setCapTitle') : t('budgets.setTargetTitle')}
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label={t('common.close')}>
                  <X size={14} />
                </button>
              </div>
              <form id="budget-form" className="drawer-body" onSubmit={submit}>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">{t('common.flow')}</label>
                    <Select
                      className="select input-mono"
                      value={type}
                      onChange={(e) => {
                        const next = e.target.value as TransactionType;
                        setType(next);
                        setCategory(categories.find((c) => c.active && c.type === next)?.name ?? '');
                      }}
                    >
                      <option value="EXPENSE">{t('budgets.flowCap')}</option>
                      <option value="INCOME">{t('budgets.flowTarget')}</option>
                    </Select>
                  </div>
                  <div className="field">
                    <label className="field-label">{t('common.category')}</label>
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
                    {type === 'EXPENSE' ? t('budgets.monthlyLimit', { currency }) : t('budgets.monthlyTarget', { currency })}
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
                  {t('budgets.replaceNotice')}
                </div>
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
                {t('common.cancel')}
              </button>
              <button type="submit" form="budget-form" className="btn btn-primary">
                {t('budgets.saveBudget')}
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
  const { locale, t } = useI18n();
  const top = budgetLines(budgets, transactions, CURRENT_MONTH)
    .filter((l) => l.type === 'EXPENSE')
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 4);
  if (top.length === 0) return null;
  return (
    <section className="panel" style={{ marginTop: 16 }}>
      <div className="panel-header">
        <div className="panel-title">{t('budgets.widgetTitle', { count: top.length })}</div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenBudgets}>
          {t('budgets.widgetLink')} <ChevronRight size={12} />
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
                  {formatMoney(l.actual, currency, true, locale)} / {formatMoney(l.limit, currency, true, locale)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
