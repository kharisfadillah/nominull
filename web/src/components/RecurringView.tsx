import { Select } from './ui/Select';
import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Pause,
  Play,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { CurrencyCode, MemberId, RecurringItem, TransactionType } from '../types';
import { useI18n } from '../i18n';
import { formatMoney, parseInputToIDR } from '../utils/format';
import { CURRENT_MONTH, DAY_OF_MONTH, monthLabel } from '../utils/finance';
import { memberLabel, useSession } from '../session';

const FREQ_KEY = {
  MONTHLY: 'recurring.freq.MONTHLY',
  BIWEEKLY: 'recurring.freq.BIWEEKLY',
  QUARTERLY: 'recurring.freq.QUARTERLY',
} as const;

interface RecurringViewProps {
  recurring: RecurringItem[];
  currency: CurrencyCode;
  onToggleActive: (id: string) => void;
  onLogNow: (item: RecurringItem) => void;
  onAddRecurring: (item: Omit<RecurringItem, 'id'>) => void;
  expenseCategories: string[];
  incomeCategories: string[];
  defaultAccount: string;
}

export const RecurringView: React.FC<RecurringViewProps> = ({
  recurring,
  currency,
  onToggleActive,
  onLogNow,
  onAddRecurring,
  expenseCategories: EXPENSE_CATEGORIES,
  incomeCategories: INCOME_CATEGORIES,
  defaultAccount,
}) => {
  const { locale, t } = useI18n();
  const [showAdd, setShowAdd] = useState(false);
  const [newType, setNewType] = useState<TransactionType>('EXPENSE');
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0] ?? '');
  const { members, me } = useSession();
  const [member, setMember] = useState<MemberId>(me.member);
  const [autoDebit, setAutoDebit] = useState(true);

  const inflows = recurring.filter((r) => r.type === 'INCOME');
  const outflows = recurring.filter((r) => r.type === 'EXPENSE');

  const activeInflow = inflows
    .filter((r) => r.active)
    .reduce((acc, r) => acc + r.amount, 0);
  const activeOutflow = outflows
    .filter((r) => r.active)
    .reduce((acc, r) => acc + r.amount, 0);
  const netSurplus = activeInflow - activeOutflow;
  const burnRatio = activeInflow > 0 ? Math.round((activeOutflow / activeInflow) * 100) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput.replace(/[^0-9.]/g, ''));
    if (!title.trim() || !numeric || numeric <= 0) return;

    onAddRecurring({
      title: title.trim(),
      category,
      type: newType,
      amount: parseInputToIDR(numeric, currency),
      dayOfMonth: Math.max(1, Math.min(31, Number(dayOfMonth) || 1)),
      frequency: 'MONTHLY',
      member,
      account: defaultAccount,
      active: true,
      autoDebit,
    });
    setTitle('');
    setAmountInput('');
    setShowAdd(false);
  };

  return (
    <>
      {/* Telemetry Strip */}
      <section className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('recurring.inflowMo')}</span>
            <ArrowDownLeft size={14} className="text-volt" />
          </div>
          <div className="kpi-value text-volt">+{formatMoney(activeInflow, currency)}</div>
          <div className="kpi-foot">
            <span>{t('recurring.activeStreams', { count: inflows.filter((r) => r.active).length })}</span>
            <span>{t('recurring.fixedBaseline')}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('recurring.outflowMo')}</span>
            <ArrowUpRight size={14} className="text-vermilion" />
          </div>
          <div className="kpi-value text-vermilion">-{formatMoney(activeOutflow, currency)}</div>
          <div className="kpi-foot">
            <span>{t('recurring.activeObligations', { count: outflows.filter((r) => r.active).length })}</span>
            <span>{t('recurring.fixedBurn')}</span>
          </div>
        </div>

        <div className="kpi-card hero">
          <div className="kpi-label">
            <span>{t('recurring.structuralSurplus')}</span>
            <span className="chip chip-volt">{t('recurring.monthly')}</span>
          </div>
          <div className="kpi-value">{formatMoney(netSurplus, currency)}</div>
          <div className="kpi-foot">
            <span>{t('recurring.availableFor')}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('recurring.fixedRatio')}</span>
          </div>
          <div className="kpi-value">{burnRatio}%</div>
          <div className="kpi-foot">
            <span>{t('recurring.targetBenchmark')}</span>
            <span className={burnRatio <= 55 ? 't-volt' : 't-amber'}>
              {burnRatio <= 55 ? t('recurring.healthy') : t('recurring.tight')}
            </span>
          </div>
        </div>
      </section>

      {/* 31-Day Cashflow Timeline Strip */}
      <section className="panel corner-ticks">
        <div className="panel-header">
          <div className="panel-title">{t('recurring.scheduleTitle', { month: monthLabel(CURRENT_MONTH, locale) })}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="font-mono tabular-nums" style={{ fontSize: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="cal-pip in" /> {t('recurring.inflowDay')}
            </span>
            <span className="font-mono tabular-nums" style={{ fontSize: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="cal-pip out" /> {t('recurring.billDay')}
            </span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
              <Plus size={12} /> {t('recurring.newRule')}
            </button>
          </div>
        </div>
        <div className="panel-body">
          <div className="grid grid-cols-31 gap-0.75 mobile:grid-cols-11">
            {Array.from({ length: 31 }).map((_, idx) => {
              const day = idx + 1;
              const dayItems = recurring.filter((r) => r.active && r.dayOfMonth === day);
              const isToday = day === DAY_OF_MONTH;
              return (
                <div
                  key={day}
                  className={`bg-surface-2 border border-border py-1.5 px-0.5 flex flex-col items-center gap-1 min-h-13.5 relative [&.today]:border-ink [&.today]:bg-surface-3 cal-day ${isToday ? 'today' : ''}`}
                  title={
                    dayItems.length
                      ? dayItems
                          .map(
                            (d) =>
                              `${d.type === 'INCOME' ? '+' : '-'}${formatMoney(d.amount, currency)} ${d.title}`
                          )
                          .join('\n')
                      : t('recurring.dayTooltip', { day })
                  }
                >
                  <span className="font-mono text-[9px] text-ink-3 [.cal-day.today_&]:text-ink [.cal-day.today_&]:font-bold">{String(day).padStart(2, '0')}</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {dayItems.map((item) => (
                      <span
                        key={item.id}
                        className={`cal-pip ${item.type === 'INCOME' ? 'in' : 'out'}`}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dual Matrix: Recurring Income vs Recurring Expenses */}
      <section className="grid-equal-2">
        {/* Recurring Inflows */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">{t('recurring.incomePanel', { count: inflows.length })}</div>
            <span className="panel-tag">{t('recurring.inflowStreams')}</span>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {inflows.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '12px 14px',
                  background: item.active ? 'var(--surface-2)' : 'var(--paused-bg)',
                  border: `1px solid ${item.active ? 'var(--border-strong)' : 'var(--border)'}`,
                  opacity: item.active ? 1 : 0.55,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>{item.title}</span>
                  </div>
                  <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10, marginTop: 4 }}>
                    {t('recurring.day', { day: String(item.dayOfMonth).padStart(2, '0') })} • {t(FREQ_KEY[item.frequency])} • {item.member} •{' '}
                    {item.autoDebit ? t('recurring.autoCredit') : t('recurring.manual')}
                  </div>
                </div>
                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                  <div className="font-mono tabular-nums text-volt" style={{ fontWeight: 700, fontSize: 15 }}>
                    +{formatMoney(item.amount, currency)}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onLogNow(item)}
                      title={t('recurring.logNowTitle')}
                    >
                      <Send size={10} /> {t('recurring.logNow')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onToggleActive(item.id)}
                      title={item.active ? t('recurring.pauseTitle') : t('recurring.resumeTitle')}
                    >
                      {item.active ? <Pause size={10} /> : <Play size={10} />}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recurring Outflows */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">{t('recurring.expensePanel', { count: outflows.length })}</div>
            <span className="panel-tag">{t('recurring.fixedObligations')}</span>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {outflows.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '12px 14px',
                  background: item.active ? 'var(--surface-2)' : 'var(--paused-bg)',
                  border: `1px solid ${item.active ? 'var(--border-strong)' : 'var(--border)'}`,
                  opacity: item.active ? 1 : 0.55,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>{item.title}</span>
                  </div>
                  <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10, marginTop: 4 }}>
                    {t('recurring.day', { day: String(item.dayOfMonth).padStart(2, '0') })} • {item.category} • {item.member} •{' '}
                    {item.autoDebit ? t('recurring.autoDebit') : t('recurring.manual')}
                  </div>
                </div>
                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                  <div className="font-mono tabular-nums text-vermilion" style={{ fontWeight: 700, fontSize: 15 }}>
                    -{formatMoney(item.amount, currency)}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onLogNow(item)}
                      title={t('recurring.logNowTitle')}
                    >
                      <Send size={10} /> {t('recurring.logNow')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onToggleActive(item.id)}
                      title={item.active ? t('recurring.pauseTitle') : t('recurring.resumeTitle')}
                    >
                      {item.active ? <Pause size={10} /> : <Play size={10} />}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Add Recurring Drawer */}
      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div>
              <div className="drawer-head">
                <div>
                  <div className="font-mono tabular-nums text-volt" style={{ fontSize: 10, letterSpacing: '0.14em' }}>
                    {t('recurring.drawerTag')}
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800 }}>
                    {t('recurring.drawerTitle')}
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAdd(false)} aria-label={t('common.close')}>
                  <X size={14} />
                </button>
              </div>
              <form id="rec-form" className="drawer-body" onSubmit={handleSubmit}>
                <div className="field">
                  <label className="field-label">{t('recurring.ruleType')}</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button
                      type="button"
                      className={`btn ${newType === 'EXPENSE' ? 'btn-danger' : 'btn-ghost'}`}
                      style={{ justifyContent: 'center' }}
                      onClick={() => {
                        setNewType('EXPENSE');
                        setCategory(EXPENSE_CATEGORIES[0]);
                      }}
                    >
                      {t('recurring.recurringExpense')}
                    </button>
                    <button
                      type="button"
                      className={`btn ${newType === 'INCOME' ? 'btn-primary' : 'btn-ghost'}`}
                      style={{ justifyContent: 'center' }}
                      onClick={() => {
                        setNewType('INCOME');
                        setCategory(INCOME_CATEGORIES[0]);
                      }}
                    >
                      {t('recurring.recurringIncome')}
                    </button>
                  </div>
                </div>

                <div className="field">
                  <label className="field-label">{t('recurring.title')}</label>
                  <input
                    className="input"
                    placeholder={t('recurring.titlePlaceholder')}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    autoFocus
                  />
                </div>

                <div className="field-row">
                  <div className="field">
                    <label className="field-label">{t('recurring.monthlyAmount', { currency })}</label>
                    <input
                      className="input input-mono"
                      type="number"
                      min="1"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">{t('recurring.billingDay')}</label>
                    <input
                      className="input input-mono"
                      type="number"
                      min="1"
                      max="31"
                      value={dayOfMonth}
                      onChange={(e) => setDayOfMonth(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label className="field-label">{t('common.category')}</label>
                    <Select
                      className="select input-mono"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      {(newType === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label className="field-label">{t('common.member')}</label>
                    <Select
                      className="select input-mono"
                      value={member}
                      onChange={(e) => setMember(e.target.value as MemberId)}
                    >
                      {members.map((m) => (
                        <option key={m.name} value={m.name}>{memberLabel(m, locale)}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="field">
                    <label className="field-label">{t('recurring.executionMode')}</label>
                    <Select
                      className="select input-mono"
                      value={autoDebit ? 'AUTO' : 'MANUAL'}
                      onChange={(e) => setAutoDebit(e.target.value === 'AUTO')}
                    >
                      <option value="AUTO">{t('recurring.modeAuto')}</option>
                      <option value="MANUAL">{t('recurring.modeManual')}</option>
                    </Select>
                  </div>
                </div>
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>
                {t('common.cancel')}
              </button>
              <button type="submit" form="rec-form" className="btn btn-primary">
                {t('recurring.saveRule')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
