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
import { formatMoney, parseInputToIDR } from '../utils/format';
import { CURRENT_MONTH, DAY_OF_MONTH, monthLabel } from '../utils/finance';
import { memberLabel, useSession } from '../session';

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
            <span>RECURRING INFLOW / MO</span>
            <ArrowDownLeft size={14} className="text-volt" />
          </div>
          <div className="kpi-value text-volt">+{formatMoney(activeInflow, currency)}</div>
          <div className="kpi-foot">
            <span>{inflows.filter((r) => r.active).length} ACTIVE STREAMS</span>
            <span>FIXED BASELINE</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>RECURRING OUTFLOW / MO</span>
            <ArrowUpRight size={14} className="text-vermilion" />
          </div>
          <div className="kpi-value text-vermilion">-{formatMoney(activeOutflow, currency)}</div>
          <div className="kpi-foot">
            <span>{outflows.filter((r) => r.active).length} ACTIVE OBLIGATIONS</span>
            <span>FIXED BURN</span>
          </div>
        </div>

        <div className="kpi-card hero">
          <div className="kpi-label">
            <span>STRUCTURAL SURPLUS</span>
            <span className="chip chip-volt">MONTHLY</span>
          </div>
          <div className="kpi-value">{formatMoney(netSurplus, currency)}</div>
          <div className="kpi-foot">
            <span>AVAILABLE FOR VARIABLE + VAULTS</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>FIXED-TO-INCOME RATIO</span>
          </div>
          <div className="kpi-value">{burnRatio}%</div>
          <div className="kpi-foot">
            <span>TARGET BENCHMARK: &lt; 55%</span>
            <span className={burnRatio <= 55 ? 't-volt' : 't-amber'}>
              {burnRatio <= 55 ? 'HEALTHY' : 'TIGHT'}
            </span>
          </div>
        </div>
      </section>

      {/* 31-Day Cashflow Timeline Strip */}
      <section className="panel corner-ticks">
        <div className="panel-header">
          <div className="panel-title">31-DAY CASHFLOW SCHEDULE // {monthLabel(CURRENT_MONTH)}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="font-mono tabular-nums" style={{ fontSize: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="cal-pip in" /> INFLOW DAY
            </span>
            <span className="font-mono tabular-nums" style={{ fontSize: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
              <span className="cal-pip out" /> BILL DAY
            </span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
              <Plus size={12} /> NEW RECURRING RULE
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
                      : `Day ${day}`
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
            <div className="panel-title">RECURRING INCOME ({inflows.length})</div>
            <span className="panel-tag">INFLOW STREAMS</span>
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
                    DAY {String(item.dayOfMonth).padStart(2, '0')} • {item.frequency} • {item.member} •{' '}
                    {item.autoDebit ? 'AUTO-CREDIT' : 'MANUAL'}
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
                      title="Post to transaction ledger now"
                    >
                      <Send size={10} /> LOG NOW
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onToggleActive(item.id)}
                      title={item.active ? 'Pause rule' : 'Resume rule'}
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
            <div className="panel-title">RECURRING EXPENSES ({outflows.length})</div>
            <span className="panel-tag">FIXED OBLIGATIONS</span>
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
                    DAY {String(item.dayOfMonth).padStart(2, '0')} • {item.category} • {item.member} •{' '}
                    {item.autoDebit ? 'AUTO-DEBIT' : 'MANUAL'}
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
                      title="Post to transaction ledger now"
                    >
                      <Send size={10} /> LOG NOW
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onToggleActive(item.id)}
                      title={item.active ? 'Pause rule' : 'Resume rule'}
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
                    AUTOMATION // RULE
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800 }}>
                    NEW RECURRING CASHFLOW
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAdd(false)}>
                  <X size={14} />
                </button>
              </div>
              <form id="rec-form" className="drawer-body" onSubmit={handleSubmit}>
                <div className="field">
                  <label className="field-label">RULE TYPE</label>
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
                      RECURRING EXPENSE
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
                      RECURRING INCOME
                    </button>
                  </div>
                </div>

                <div className="field">
                  <label className="field-label">TITLE</label>
                  <input
                    className="input"
                    placeholder="e.g. Home Fiber Internet or Monthly Retainer"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    autoFocus
                  />
                </div>

                <div className="field-row">
                  <div className="field">
                    <label className="field-label">MONTHLY AMOUNT ({currency})</label>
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
                    <label className="field-label">BILLING DAY (1-31)</label>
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
                    <label className="field-label">CATEGORY</label>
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
                    <label className="field-label">MEMBER</label>
                    <Select
                      className="select input-mono"
                      value={member}
                      onChange={(e) => setMember(e.target.value as MemberId)}
                    >
{members.map((m) => (
                      <option key={m.name} value={m.name}>{memberLabel(m)}</option>
                    ))}
                    </Select>
                  </div>
                  <div className="field">
                    <label className="field-label">EXECUTION MODE</label>
                    <Select
                      className="select input-mono"
                      value={autoDebit ? 'AUTO' : 'MANUAL'}
                      onChange={(e) => setAutoDebit(e.target.value === 'AUTO')}
                    >
                      <option value="AUTO">AUTO-DEBIT / CREDIT</option>
                      <option value="MANUAL">MANUAL REMINDER</option>
                    </Select>
                  </div>
                </div>
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>
                CANCEL
              </button>
              <button type="submit" form="rec-form" className="btn btn-primary">
                SAVE RULE
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
