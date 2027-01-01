import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  CurrencyCode,
  NavTab,
  PlannedExpense,
  RecurringItem,
  Transaction,
  Vault,
  WalletWithBalance,
} from '../types';
import { useI18n } from '../i18n';
import { formatMoney, formatShortDate } from '../utils/format';
import { SegmentedBar } from './SegmentedBar';
import { CURRENT_MONTH, DAYS_IN_MONTH, DAY_OF_MONTH, monthLabel, monthOf, shiftMonth } from '../utils/finance';

interface OverviewViewProps {
  wallets: WalletWithBalance[];
  transactions: Transaction[];
  recurring: RecurringItem[];
  planned: PlannedExpense[];
  vaults: Vault[];
  currency: CurrencyCode;
  onNavigate: (tab: NavTab) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  wallets,
  transactions,
  recurring,
  planned,
  vaults,
  currency,
  onNavigate,
}) => {
  const { locale, t } = useI18n();
  const monthTag = monthLabel(CURRENT_MONTH, locale).slice(0, 3);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const liquidBalance = wallets.reduce((acc, a) => acc + a.balance, 0);

  const totalInflow = transactions
    .filter((t) => t.type === 'INCOME')
    .reduce((acc, t) => acc + t.amount, 0);

  const totalOutflow = transactions
    .filter((t) => t.type === 'EXPENSE')
    .reduce((acc, t) => acc + t.amount, 0);

  // Recurring bills still due this month
  const upcomingRecurringOut = recurring
    .filter((r) => r.active && r.type === 'EXPENSE' && r.dayOfMonth > DAY_OF_MONTH)
    .reduce((acc, r) => acc + r.amount, 0);

  // Planned expenses due within next 30 days (remaining unfunded or ready to execute)
  const nearTermPlanned = planned
    .filter((p) => !p.executed && p.targetDate <= `${shiftMonth(CURRENT_MONTH, 1)}-31`)
    .reduce((acc, p) => acc + Math.max(0, p.targetAmount - p.fundedAmount), 0);

  const safeToSpend = Math.max(0, liquidBalance - upcomingRecurringOut - nearTermPlanned);
  const netSurplus = totalInflow - totalOutflow;
  const savingsRate = totalInflow > 0 ? Math.round((netSurplus / totalInflow) * 100) : 0;

  // Monthly Burn Velocity (comparing outflow to recurring monthly outflow cap)
  const monthlyRecIn = recurring
    .filter((r) => r.active && r.type === 'INCOME')
    .reduce((acc, r) => acc + r.amount, 0);
  const monthlyRecOut = recurring
    .filter((r) => r.active && r.type === 'EXPENSE')
    .reduce((acc, r) => acc + r.amount, 0);

  const monthlyBudgetCap = Math.max(monthlyRecOut * 1.25, 10_000_000);
  const burnPercent = Math.min(100, Math.round((totalOutflow / monthlyBudgetCap) * 100));
  const dayOfMonth = DAY_OF_MONTH;
  const monthProgress = Math.round((dayOfMonth / DAYS_IN_MONTH) * 100);

  // Outflow by category
  const catMap = new Map<string, number>();
  transactions
    .filter((t) => t.type === 'EXPENSE')
    .forEach((t) => {
      catMap.set(t.category, (catMap.get(t.category) || 0) + t.amount);
    });
  const topCategories = Array.from(catMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // 6-month forecast: this month uses actuals, later months use active recurring rules,
  // plus the unfunded part of planned expenses due in each month.
  const forecastMonths = Array.from({ length: 6 }, (_, i) => {
    const key = shiftMonth(CURRENT_MONTH, i);
    return {
      label: monthLabel(key, locale).slice(0, 3),
      key,
      inflow: i === 0 ? totalInflow : monthlyRecIn,
      outflow: i === 0 ? totalOutflow : monthlyRecOut,
      planned: planned
        .filter((p) => !p.executed && monthOf(p.targetDate) === key)
        .reduce((acc, p) => acc + Math.max(0, p.targetAmount - p.fundedAmount), 0),
    };
  });

  const maxForecastVal = Math.max(
    ...forecastMonths.map((m) => Math.max(m.inflow, m.outflow + m.planned)),
    1
  );

  const totalVaults = vaults.reduce((acc, v) => acc + v.balance, 0);

  return (
    <>
      {/* KPI TELEMETRY STRIP */}
      <section className="kpi-strip">
        <div className="kpi-card hero corner-ticks">
          <div className="kpi-label">
            <span>{t('overview.safeToSpend')}</span>
            <span className="chip chip-volt">{t('overview.freeCash')}</span>
          </div>
          <div className="kpi-value">{formatMoney(safeToSpend, currency)}</div>
          <div className="kpi-foot">
            <span>
              {t('overview.liquidFormula', {
                liquid: formatMoney(liquidBalance, currency, true, locale),
                bills: formatMoney(upcomingRecurringOut + nearTermPlanned, currency, true, locale),
              })}
            </span>
            <ShieldCheck size={14} className="text-volt" />
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('overview.inflows', { month: monthTag })}</span>
            <ArrowDownLeft size={14} className="text-volt" />
          </div>
          <div className="kpi-value text-volt">+{formatMoney(totalInflow, currency)}</div>
          <div className="kpi-foot">
            <span>{t('overview.entriesRecorded', { count: transactions.filter((tx) => tx.type === 'INCOME').length })}</span>
            <span className="text-ink-2">100%</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('overview.outflows', { month: monthTag })}</span>
            <ArrowUpRight size={14} className="text-vermilion" />
          </div>
          <div className="kpi-value text-vermilion">-{formatMoney(totalOutflow, currency)}</div>
          <div className="kpi-foot">
            <span>{t('overview.entriesRecorded', { count: transactions.filter((tx) => tx.type === 'EXPENSE').length })}</span>
            <span className="text-vermilion">
              {t('overview.ofInflow', { pct: totalInflow > 0 ? Math.round((totalOutflow / totalInflow) * 100) : 0 })}
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('overview.netSurplusVaults')}</span>
            <TrendingUp size={14} className="text-cyan" />
          </div>
          <div className="kpi-value">{formatMoney(netSurplus, currency)}</div>
          <div className="kpi-foot">
            <span>{t('overview.savingsRate', { pct: savingsRate })}</span>
            <span className="text-cyan">{t('overview.vaults', { amount: formatMoney(totalVaults, currency, true, locale) })}</span>
          </div>
        </div>
      </section>

      {/* CASHFLOW FORECAST + BURN VELOCITY */}
      <section className="grid-2">
        {/* 6-Month Cashflow Projection */}
        <div className="panel corner-ticks">
          <div className="panel-header">
            <div className="panel-title">
              <span>{t('overview.forecastTitle')}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="font-mono tabular-nums" style={{ fontSize: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 8, height: 8, background: 'var(--volt)', display: 'inline-block' }} />
                {t('overview.legendInflow')}
              </span>
              <span className="font-mono tabular-nums" style={{ fontSize: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 8, height: 8, background: 'var(--vermilion)', display: 'inline-block' }} />
                {t('overview.legendRecurring')}
              </span>
              <span className="font-mono tabular-nums" style={{ fontSize: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 8, height: 8, background: 'var(--amber)', display: 'inline-block' }} />
                {t('overview.legendPlanned')}
              </span>
            </div>
          </div>

          <div className="panel-body">
            {/* Hover Readout Strip */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 12px',
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                marginBottom: 16,
                minHeight: 36,
              }}
            >
              {hoveredMonth !== null ? (
                <>
                  <span className="font-mono tabular-nums" style={{ fontSize: 11, fontWeight: 700 }}>
                    {forecastMonths[hoveredMonth].label} {forecastMonths[hoveredMonth].key.slice(0, 4)}
                  </span>
                  <div className="font-mono tabular-nums" style={{ fontSize: 11, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    <span className="text-volt">
                      {t('overview.in', { amount: formatMoney(forecastMonths[hoveredMonth].inflow, currency, true, locale) })}
                    </span>
                    <span className="text-vermilion">
                      {t('overview.out', { amount: formatMoney(forecastMonths[hoveredMonth].outflow, currency, true, locale) })}
                    </span>
                    <span className="text-amber">
                      {t('overview.planned', { amount: formatMoney(forecastMonths[hoveredMonth].planned, currency, true, locale) })}
                    </span>
                    <span style={{ color: 'var(--ink)' }}>
                      {t('overview.net', {
                        amount: formatMoney(
                          forecastMonths[hoveredMonth].inflow -
                            forecastMonths[hoveredMonth].outflow -
                            forecastMonths[hoveredMonth].planned,
                          currency,
                          true,
                          locale
                        ),
                      })}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <span className="font-mono tabular-nums text-ink-2" style={{ fontSize: 11 }}>
                    {t('overview.hoverHint')}
                  </span>
                  <span className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10 }}>
                    {t('overview.includesHint')}
                  </span>
                </>
              )}
            </div>

            {/* Crisp Architectural Bar Chart */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(6, 1fr)',
                gap: 14,
                height: 210,
                alignItems: 'end',
                paddingTop: 12,
                borderBottom: '1px solid var(--border-strong)',
              }}
            >
              {forecastMonths.map((m, idx) => {
                const inH = Math.max(6, (m.inflow / maxForecastVal) * 175);
                const outH = Math.max(6, (m.outflow / maxForecastVal) * 175);
                const planH = Math.max(2, (m.planned / maxForecastVal) * 175);
                const isHovered = hoveredMonth === idx;

                return (
                  <div
                    key={m.key}
                    onMouseEnter={() => setHoveredMonth(idx)}
                    onMouseLeave={() => setHoveredMonth(null)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      height: '100%',
                      justifyContent: 'flex-end',
                      cursor: 'crosshair',
                      background: isHovered ? 'var(--row-hover)' : 'transparent',
                      padding: '0 4px',
                      transition: 'background 0.12s',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-end',
                        gap: 5,
                        width: '100%',
                        justifyContent: 'center',
                        height: 180,
                      }}
                    >
                      {/* Inflow Bar */}
                      <div
                        style={{
                          width: '36%',
                          height: inH,
                          background: isHovered ? 'var(--volt-hover)' : 'var(--volt)',
                          transition: 'height 0.25s ease',
                        }}
                      />
                      {/* Stacked Outflow + Planned Bar */}
                      <div
                        style={{
                          width: '36%',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'flex-end',
                          height: outH + planH,
                        }}
                      >
                        <div
                          style={{
                            width: '100%',
                            height: planH,
                            background: 'var(--amber)',
                            marginBottom: 2,
                          }}
                        />
                        <div
                          style={{
                            width: '100%',
                            height: outH,
                            background: 'var(--vermilion)',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(6, 1fr)',
                gap: 14,
                marginTop: 8,
              }}
            >
              {forecastMonths.map((m, idx) => (
                <div
                  key={m.key}
                  className="font-mono tabular-nums"
                  style={{
                    textAlign: 'center',
                    fontSize: 11,
                    color: hoveredMonth === idx ? 'var(--volt)' : 'var(--ink-2)',
                    fontWeight: hoveredMonth === idx ? 700 : 500,
                  }}
                >
                  {m.label}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Burn Radar & Category Breakdown */}
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">{t('overview.burnTitle')}</div>
            <span className="chip chip-volt">{t('overview.onTrack')}</span>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <div
                className="font-mono tabular-nums"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 11,
                  marginBottom: 8,
                }}
              >
                <span className="text-ink-2">{t('overview.dayProgress', { day: dayOfMonth, total: DAYS_IN_MONTH, pct: monthProgress })}</span>
                <span className="text-volt">{t('overview.capUsed', { pct: burnPercent })}</span>
              </div>
              <SegmentedBar
                percent={burnPercent}
                accent={burnPercent > monthProgress + 12 ? 'vermilion' : 'volt'}
                segments={28}
              />
              <div
                className="font-mono tabular-nums text-ink-3"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 10,
                  marginTop: 6,
                }}
              >
                <span>{t('overview.spent', { amount: formatMoney(totalOutflow, currency, true, locale) })}</span>
                <span>{t('overview.cap', { amount: formatMoney(monthlyBudgetCap, currency, true, locale) })}</span>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <div
                className="font-mono tabular-nums text-ink-3"
                style={{ fontSize: 10, letterSpacing: '0.12em', marginBottom: 12 }}
              >
                {t('overview.topOutflow', { month: monthTag })}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {topCategories.length === 0 ? (
                  <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11 }}>
                    {t('overview.noExpenseRecords')}
                  </div>
                ) : (
                  topCategories.map(([cat, amt]) => {
                    const pct = totalOutflow > 0 ? Math.round((amt / totalOutflow) * 100) : 0;
                    return (
                      <div key={cat}>
                        <div
                          className="font-mono tabular-nums"
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 11,
                            marginBottom: 5,
                          }}
                        >
                          <span>{cat}</span>
                          <span>
                            {formatMoney(amt, currency)}{' '}
                            <span className="text-ink-3">({pct}%)</span>
                          </span>
                        </div>
                        <div style={{ height: 4, background: 'var(--surface-3)', width: '100%' }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${pct}%`,
                              background: 'var(--vermilion)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* RECENT LEDGER + UPCOMING PLANNED / BILLS */}
      <section className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">{t('overview.recentLedger')}</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onNavigate('LEDGER')}
              >
                {t('overview.fullLedger')} <ChevronRight size={12} />
              </button>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table mobile:[&_th:nth-child(3)]:hidden mobile:[&_td:nth-child(3)]:hidden">
              <thead>
                <tr>
                  <th>{t('overview.thDate')}</th>
                  <th>{t('overview.thEntry')}</th>
                  <th style={{ textAlign: 'right' }}>{t('overview.thAmount')}</th>
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 6).map((tx) => (
                  <tr key={tx.id}>
                    <td className="font-mono tabular-nums text-ink-2" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
                      {formatShortDate(tx.date, locale)}
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{tx.title}</div>
                      <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10 }}>
                        {tx.category} // {tx.member}
                      </div>
                    </td>
                    <td className={`num ${tx.type === 'INCOME' ? 't-volt' : 't-vermilion'}`}>
                      {tx.type === 'INCOME' ? '+' : '-'}
                      {formatMoney(tx.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">{t('overview.upcomingTitle')}</div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('PLANNED')}
            >
              {t('overview.plannedBtn')} <ChevronRight size={12} />
            </button>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {recurring
              .filter((r) => r.active && r.type === 'EXPENSE' && r.dayOfMonth >= 16)
              .sort((a, b) => a.dayOfMonth - b.dayOfMonth)
              .slice(0, 3)
              .map((r) => (
                <div
                  key={r.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 500, fontSize: 13 }}>{r.title}</div>
                    <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10, marginTop: 2 }}>
                      {t('overview.recurringMeta', {
                        day: r.dayOfMonth,
                        mode: r.autoDebit ? t('overview.autoDebit') : t('overview.manual'),
                      })}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-vermilion" style={{ fontWeight: 600, whiteSpace: 'nowrap', marginLeft: 12 }}>
                    -{formatMoney(r.amount, currency)}
                  </div>
                </div>
              ))}

            <div
              className="font-mono tabular-nums text-ink-3"
              style={{ fontSize: 10, letterSpacing: '0.12em', marginTop: 4 }}
            >
              {t('overview.nextPlanned')}
            </div>

            {planned
              .filter((p) => !p.executed)
              .slice(0, 2)
              .map((p) => {
                const pct = Math.round((p.fundedAmount / p.targetAmount) * 100);
                return (
                  <div
                    key={p.id}
                    style={{
                      padding: '10px 12px',
                      background: 'var(--surface-2)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontWeight: 500, fontSize: 13 }}>{p.title}</span>
                      <span className="font-mono tabular-nums text-amber" style={{ fontSize: 12, fontWeight: 600 }}>
                        {formatMoney(p.targetAmount, currency, true, locale)}
                      </span>
                    </div>
                    <SegmentedBar percent={pct} accent="amber" segments={20} />
                    <div
                      className="font-mono tabular-nums text-ink-3"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 10,
                        marginTop: 5,
                      }}
                    >
                      <span>{t('overview.funded', { pct })}</span>
                      <span>{t('overview.target', { date: p.targetDate })}</span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </section>
    </>
  );
};
