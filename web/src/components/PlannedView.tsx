import { Select } from './ui/Select';
import { DateInput } from './ui/DateInput';
import React, { useState } from 'react';
import { CheckCircle2, Plus, Sparkles, X } from 'lucide-react';
import { CurrencyCode, MemberId, PlannedExpense, PlanPriority } from '../types';
import { useI18n } from '../i18n';
import { daysUntil, formatMoney, parseInputToIDR } from '../utils/format';
import { SegmentedBar } from './SegmentedBar';
import { CURRENT_MONTH, shiftMonth } from '../utils/finance';
import { memberLabel, useSession } from '../session';

const PRIORITY_KEY = {
  ALL: 'planned.priority.ALL',
  ESSENTIAL: 'planned.priority.ESSENTIAL',
  SCHEDULED: 'planned.priority.SCHEDULED',
  ASPIRATIONAL: 'planned.priority.ASPIRATIONAL',
} as const;

interface PlannedViewProps {
  planned: PlannedExpense[];
  currency: CurrencyCode;
  onAllocate: (id: string, deltaIDR: number) => void;
  onExecute: (item: PlannedExpense) => void;
  onAddPlanned: (item: Omit<PlannedExpense, 'id'>) => void;
  expenseCategories: string[];
}

export const PlannedView: React.FC<PlannedViewProps> = ({
  planned,
  currency,
  onAllocate,
  onExecute,
  onAddPlanned,
  expenseCategories: EXPENSE_CATEGORIES,
}) => {
  const { locale, t } = useI18n();
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PlanPriority>('ALL');
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0] ?? '');
  const [targetInput, setTargetInput] = useState('');
  const [fundedInput, setFundedInput] = useState('0');
  const [targetDate, setTargetDate] = useState(`${shiftMonth(CURRENT_MONTH, 2)}-01`);
  const [priority, setPriority] = useState<PlanPriority>('SCHEDULED');
  const { members, me } = useSession();
  const [owner, setOwner] = useState<MemberId>(me.member);
  const [notes, setNotes] = useState('');

  const activePlans = planned.filter((p) => !p.executed);
  const totalTarget = activePlans.reduce((acc, p) => acc + p.targetAmount, 0);
  const totalFunded = activePlans.reduce((acc, p) => acc + p.fundedAmount, 0);
  const remainingGap = Math.max(0, totalTarget - totalFunded);
  const overallPct = totalTarget > 0 ? Math.round((totalFunded / totalTarget) * 100) : 0;

  const filtered = planned.filter((p) =>
    priorityFilter === 'ALL' ? true : p.priority === priorityFilter
  );

  const quickStepIDR = currency === 'IDR' ? 1_000_000 : 1_600_000; // Rp 1M or $100

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(targetInput.replace(/[^0-9.]/g, ''));
    const fundedNum = Number(fundedInput.replace(/[^0-9.]/g, '')) || 0;
    if (!title.trim() || !targetNum || targetNum <= 0) return;

    onAddPlanned({
      title: title.trim(),
      category,
      targetAmount: parseInputToIDR(targetNum, currency),
      fundedAmount: Math.min(
        parseInputToIDR(targetNum, currency),
        parseInputToIDR(fundedNum, currency)
      ),
      targetDate,
      priority,
      owner,
      notes: notes.trim() || undefined,
      executed: false,
    });

    setTitle('');
    setTargetInput('');
    setFundedInput('0');
    setNotes('');
    setShowAdd(false);
  };

  return (
    <>
      <section className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('planned.commitments')}</span>
            <span className="chip chip-amber">{t('planned.activeCount', { count: activePlans.length })}</span>
          </div>
          <div className="kpi-value">{formatMoney(totalTarget, currency)}</div>
          <div className="kpi-foot">
            <span>{t('planned.upcomingSpend')}</span>
          </div>
        </div>

        <div className="kpi-card hero">
          <div className="kpi-label">
            <span>{t('planned.ringFenced')}</span>
            <span className="chip chip-volt">{overallPct}%</span>
          </div>
          <div className="kpi-value">{formatMoney(totalFunded, currency)}</div>
          <div className="kpi-foot">
            <span>{t('planned.reservedAcross')}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('planned.fundingGap')}</span>
          </div>
          <div className="kpi-value text-amber">{formatMoney(remainingGap, currency)}</div>
          <div className="kpi-foot">
            <span>{t('planned.stillToAllocate')}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('planned.readyToExecute')}</span>
          </div>
          <div className="kpi-value text-cyan">
            {activePlans.filter((p) => p.fundedAmount >= p.targetAmount).length}
          </div>
          <div className="kpi-foot">
            <span>{t('planned.fundedActionable')}</span>
          </div>
        </div>
      </section>

      <div className="panel corner-ticks">
        <div className="panel-header">
          <div className="panel-title">{t('planned.roadmapTitle')}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="pill-group">
              {(['ALL', 'ESSENTIAL', 'SCHEDULED', 'ASPIRATIONAL'] as const).map((pr) => (
                <button
                  key={pr}
                  type="button"
                  className={`pill-btn ${priorityFilter === pr ? 'active' : ''}`}
                  onClick={() => setPriorityFilter(pr)}
                >
                  {t(PRIORITY_KEY[pr])}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
              <Plus size={12} /> {t('planned.addBtn')}
            </button>
          </div>
        </div>

        <div className="panel-body">
          <div className="grid-equal-2">
            {filtered.map((plan) => {
              const pct = Math.min(100, Math.round((plan.fundedAmount / plan.targetAmount) * 100));
              const dLeft = daysUntil(plan.targetDate);
              const isReady = plan.fundedAmount >= plan.targetAmount;
              const priorityChip =
                plan.priority === 'ESSENTIAL'
                  ? 'chip-vermilion'
                  : plan.priority === 'SCHEDULED'
                    ? 'chip-amber'
                    : 'chip-cyan';

              return (
                <div
                  key={plan.id}
                  style={{
                    background: 'var(--surface-2)',
                    border: `1px solid ${
                      plan.executed
                        ? 'var(--border)'
                        : isReady
                          ? 'rgba(200, 241, 53, 0.55)'
                          : 'var(--border-strong)'
                    }`,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 14,
                    opacity: plan.executed ? 0.55 : 1,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                          <span className={`chip ${priorityChip}`}>{t(PRIORITY_KEY[plan.priority])}</span>
                          <span className="chip">{plan.category}</span>
                        </div>
                        <div style={{ fontSize: 16, fontWeight: 700 }}>{plan.title}</div>
                        {plan.notes && (
                          <div className="text-ink-2" style={{ fontSize: 12, marginTop: 4 }}>
                            {plan.notes}
                          </div>
                        )}
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="font-mono tabular-nums" style={{ fontSize: 17, fontWeight: 700 }}>
                          {formatMoney(plan.targetAmount, currency)}
                        </div>
                        <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10, marginTop: 3 }}>
                          {plan.executed
                            ? t('planned.executed')
                            : dLeft >= 0
                              ? t('planned.dueIn', { days: dLeft, date: plan.targetDate })
                              : t('planned.overdue', { date: plan.targetDate })}
                        </div>
                      </div>
                    </div>

                    <div style={{ marginTop: 14 }}>
                      <div
                        className="font-mono tabular-nums"
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 11,
                          marginBottom: 6,
                        }}
                      >
                        <span className={isReady ? 't-volt' : 't-amber'}>
                          {t('planned.funded', { amount: formatMoney(plan.fundedAmount, currency), pct })}
                        </span>
                        <span className="text-ink-3">
                          {t('planned.gap', { amount: formatMoney(Math.max(0, plan.targetAmount - plan.fundedAmount), currency) })}
                        </span>
                      </div>
                      <SegmentedBar
                        percent={pct}
                        accent={isReady ? 'volt' : 'amber'}
                        segments={24}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderTop: '1px solid var(--border)',
                      paddingTop: 12,
                      gap: 8,
                    }}
                  >
                    <span className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10 }}>
                      {t('planned.ownerPrefix', { owner: plan.owner })}
                    </span>

                    {plan.executed ? (
                      <span className="chip chip-volt">
                        <CheckCircle2 size={11} /> {t('planned.loggedToLedger')}
                      </span>
                    ) : (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {!isReady && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => onAllocate(plan.id, quickStepIDR)}
                          >
                            {t('planned.allocate', { amount: formatMoney(quickStepIDR, currency, true, locale) })}
                          </button>
                        )}
                        <button
                          type="button"
                          className={`btn btn-sm ${isReady ? 'btn-primary' : 'btn-ghost'}`}
                          onClick={() => onExecute(plan)}
                        >
                          <Sparkles size={11} /> {t('planned.execute')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Add Planned Drawer */}
      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div>
              <div className="drawer-head">
                <div>
                  <div className="font-mono tabular-nums text-amber" style={{ fontSize: 10, letterSpacing: '0.14em' }}>
                    {t('planned.drawerTag')}
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800 }}>
                    {t('planned.drawerTitle')}
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAdd(false)} aria-label={t('common.close')}>
                  <X size={14} />
                </button>
              </div>
              <form id="plan-form" className="drawer-body" onSubmit={handleSubmit}>
                <div className="field">
                  <label className="field-label">{t('planned.planTitle')}</label>
                  <input
                    className="input"
                    placeholder={t('planned.planTitlePlaceholder')}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    autoFocus
                  />
                </div>

                <div className="field-row">
                  <div className="field">
                    <label className="field-label">{t('planned.targetAmount', { currency })}</label>
                    <input
                      className="input input-mono"
                      type="number"
                      min="1"
                      value={targetInput}
                      onChange={(e) => setTargetInput(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">{t('planned.alreadyFunded', { currency })}</label>
                    <input
                      className="input input-mono"
                      type="number"
                      min="0"
                      value={fundedInput}
                      onChange={(e) => setFundedInput(e.target.value)}
                    />
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label className="field-label">{t('planned.targetDate')}</label>
                    <DateInput
                      className="input input-mono"
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">{t('planned.priority')}</label>
                    <Select
                      className="select input-mono"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as PlanPriority)}
                    >
                      <option value="ESSENTIAL">{t('planned.priority.ESSENTIAL')}</option>
                      <option value="SCHEDULED">{t('planned.priority.SCHEDULED')}</option>
                      <option value="ASPIRATIONAL">{t('planned.priority.ASPIRATIONAL')}</option>
                    </Select>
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
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="field">
                  <label className="field-label">{t('common.owner')}</label>
                  <Select
                    className="select input-mono"
                    value={owner}
                    onChange={(e) => setOwner(e.target.value as MemberId)}
                  >
                    {members.map((m) => (
                      <option key={m.name} value={m.name}>{memberLabel(m, locale)}</option>
                    ))}
                  </Select>
                </div>

                <div className="field">
                  <label className="field-label">{t('planned.notes')}</label>
                  <input
                    className="input"
                    placeholder={t('planned.notesPlaceholder')}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>
                {t('common.cancel')}
              </button>
              <button type="submit" form="plan-form" className="btn btn-primary">
                {t('planned.createPlan')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
