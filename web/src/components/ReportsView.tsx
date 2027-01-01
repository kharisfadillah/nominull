import { Select } from './ui/Select';
import { DateInput } from './ui/DateInput';
import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Budget, CurrencyCode, Transaction, WalletWithBalance } from '../types';
import { useI18n } from '../i18n';
import { formatMoney } from '../utils/format';
import { CURRENT_MONTH, TODAY, budgetLines, monthLabel, monthOf, shiftMonth } from '../utils/finance';

const OTHER_KEY = '__OTHER__';

interface ReportsViewProps {
  transactions: Transaction[];
  budgets: Budget[];
  wallets: WalletWithBalance[];
  currency: CurrencyCode;
}

const DONUT_COLORS = ['var(--volt)', 'var(--cyan)', 'var(--amber)', 'var(--vermilion)', 'var(--ink-2)', 'var(--ink-3)'];

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ReportsView: React.FC<ReportsViewProps> = ({ transactions, budgets, wallets, currency }) => {
  const { locale, t } = useI18n();
  const [from, setFrom] = useState(`${shiftMonth(CURRENT_MONTH, -2)}-01`);
  const [to, setTo] = useState(TODAY);
  const [wallet, setWallet] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [varianceMonth, setVarianceMonth] = useState(CURRENT_MONTH);

  const categoryOptions = useMemo(
    () => Array.from(new Set(transactions.map((t) => t.category))).sort(),
    [transactions]
  );

  const filtered = useMemo(
    () =>
      transactions.filter(
        (t) =>
          t.date >= from &&
          t.date <= to &&
          (wallet === 'ALL' || t.account === wallet) &&
          (category === 'ALL' || t.category === category)
      ),
    [transactions, from, to, wallet, category]
  );

  const totalIn = filtered.filter((t) => t.type === 'INCOME').reduce((a, t) => a + t.amount, 0);
  const totalOut = filtered.filter((t) => t.type === 'EXPENSE').reduce((a, t) => a + t.amount, 0);

  const trend = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();
    for (const t of filtered) {
      const m = monthOf(t.date);
      const row = map.get(m) ?? { income: 0, expense: 0 };
      if (t.type === 'INCOME') row.income += t.amount;
      else row.expense += t.amount;
      map.set(m, row);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);
  const trendMax = Math.max(1, ...trend.flatMap(([, r]) => [r.income, r.expense]));

  const distribution = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of filtered) {
      if (t.type !== 'EXPENSE') continue;
      map.set(t.category, (map.get(t.category) ?? 0) + t.amount);
    }
    const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    const head = sorted.slice(0, 5);
    const rest = sorted.slice(5).reduce((a, [, v]) => a + v, 0);
    return rest > 0 ? [...head, [OTHER_KEY, rest] as [string, number]] : head;
  }, [filtered]);

  const variance = budgetLines(budgets, transactions, varianceMonth);
  const budgetMonths = Array.from(new Set(budgets.map((b) => b.month))).sort();

  // Donut geometry
  const R = 54;
  const C = 2 * Math.PI * R;
  let offset = 0;

  const exportTransactions = () =>
    downloadCsv(`nominull-transactions-${from}-to-${to}.csv`, [
      ['Date', 'Description', 'Type', 'Category', 'Wallet', 'Member', 'Amount (IDR)'],
      ...filtered.map((t) => [t.date, t.title, t.type, t.category, t.account, t.member, t.amount]),
    ]);

  const exportVariance = () =>
    downloadCsv(`nominull-plan-vs-actual-${varianceMonth}.csv`, [
      ['Month', 'Category', 'Type', 'Plan (IDR)', 'Actual (IDR)', 'Variance (IDR)', 'Used %'],
      ...variance.map((l) => [l.month, l.category, l.type, l.limit, l.actual, l.variance, l.percent]),
    ]);

  return (
    <>
      <section className="panel no-print" style={{ marginBottom: 16 }}>
        <div className="report-filters items-center justify-between flex-wrap py-3 px-4 border-b border-b-border bg-surface-2 grid grid-cols-4 gap-3 mobile:grid-cols-[1fr_1fr]">
          <div className="field">
            <label className="field-label">{t('reports.from')}</label>
            <DateInput className="input input-mono" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label">{t('reports.to')}</label>
            <DateInput className="input input-mono" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label">{t('common.wallet')}</label>
            <Select className="select input-mono" value={wallet} onChange={(e) => setWallet(e.target.value)}>
              <option value="ALL">{t('reports.allWallets')}</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.name}>
                  {w.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="field">
            <label className="field-label">{t('common.category')}</label>
            <Select className="select input-mono" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="ALL">{t('reports.allCategories')}</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </section>

      <section className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-label"><span>{t('reports.incomeInRange')}</span></div>
          <div className="kpi-value text-volt">+{formatMoney(totalIn, currency)}</div>
          <div className="kpi-foot"><span>{t('reports.entriesCount', { count: filtered.filter((tx) => tx.type === 'INCOME').length })}</span></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label"><span>{t('reports.expenseInRange')}</span></div>
          <div className="kpi-value text-vermilion">-{formatMoney(totalOut, currency)}</div>
          <div className="kpi-foot"><span>{t('reports.entriesCount', { count: filtered.filter((tx) => tx.type === 'EXPENSE').length })}</span></div>
        </div>
        <div className="kpi-card hero">
          <div className="kpi-label"><span>{t('reports.netCashFlow')}</span></div>
          <div className="kpi-value">{formatMoney(totalIn - totalOut, currency)}</div>
          <div className="kpi-foot"><span>{from} → {to}</span></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label"><span>{t('reports.export')}</span></div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }} className="no-print">
            <button type="button" className="btn btn-ghost btn-sm" onClick={exportTransactions}>
              <Download size={12} /> CSV
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>
              <Printer size={12} /> PDF
            </button>
          </div>
          <div className="kpi-foot"><span>{t('reports.rowsInFilter', { count: filtered.length })}</span></div>
        </div>
      </section>

      <div className="grid-2">
        <section className="panel corner-ticks">
          <div className="panel-header">
            <div className="panel-title">{t('reports.trendTitle')}</div>
            <div className="font-mono tabular-nums flex gap-3 text-[10px] text-ink-2 [&_i]:inline-block [&_i]:w-2 [&_i]:h-2 [&_i]:mr-1.25">
              <span><i className="swatch-volt" /> {t('common.income')}</span>
              <span><i className="swatch-vermilion" /> {t('common.expense')}</span>
            </div>
          </div>
          <div className="panel-body">
            {trend.length === 0 ? (
              <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11 }}>{t('reports.noData')}</div>
            ) : (
              <div className="flex items-end gap-4.5 min-h-[240px]">
                {trend.map(([m, r]) => (
                  <div key={m} className="flex-1 min-w-0 flex flex-col gap-1.5 items-center">
                    <div className="flex items-end justify-center gap-1 h-[180px] w-full border-b border-b-border-strong">
                      <div
                        className="swatch-volt w-[min(34px,40%)] min-h-0.5"
                        style={{ height: `${(r.income / trendMax) * 100}%` }}
                        title={t('reports.incomeTooltip', { amount: formatMoney(r.income, currency) })}
                      />
                      <div
                        className="swatch-vermilion w-[min(34px,40%)] min-h-0.5"
                        style={{ height: `${(r.expense / trendMax) * 100}%` }}
                        title={t('reports.expenseTooltip', { amount: formatMoney(r.expense, currency) })}
                      />
                    </div>
                    <div className="font-mono tabular-nums text-[10px] tracking-[0.1em] text-ink-2">{monthLabel(m, locale)}</div>
                    <div className="font-mono tabular-nums flex flex-col items-center text-[10px]">
                      <span className="text-volt">+{formatMoney(r.income, currency, true, locale)}</span>
                      <span className="text-vermilion">-{formatMoney(r.expense, currency, true, locale)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title">{t('reports.distributionTitle')}</div>
          </div>
          <div className="panel-body flex items-center gap-4.5 mobile:flex-col mobile:items-stretch">
            {distribution.length === 0 ? (
              <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11 }}>{t('reports.noExpenses')}</div>
            ) : (
              <>
                <svg viewBox="0 0 140 140" className="w-[170px] shrink-0 mobile:self-center">
                  <circle cx="70" cy="70" r={R} fill="none" stroke="var(--border)" strokeWidth="18" />
                  {distribution.map(([name, value], i) => {
                    const len = (value / totalOut) * C;
                    const el = (
                      <circle
                        key={name}
                        cx="70"
                        cy="70"
                        r={R}
                        fill="none"
                        stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
                        strokeWidth="18"
                        strokeDasharray={`${Math.max(0, len - 1.5)} ${C - Math.max(0, len - 1.5)}`}
                        strokeDashoffset={-offset}
                        transform="rotate(-90 70 70)"
                      />
                    );
                    offset += len;
                    return el;
                  })}
                  <text x="70" y="66" textAnchor="middle" className="font-mono text-[7px] tracking-[0.12em] fill-ink-3">{t('reports.totalOut')}</text>
                  <text x="70" y="82" textAnchor="middle" className="font-mono text-[11px] font-bold fill-ink">
                    {formatMoney(totalOut, currency, true, locale)}
                  </text>
                </svg>
                <div className="flex-1 min-w-0 flex flex-col gap-1.75">
                  {distribution.map(([name, value], i) => (
                    <div key={name} className="font-mono tabular-nums grid grid-cols-[8px_minmax(0,1fr)_auto_auto] items-center gap-2 text-[11px] [&_i]:w-2 [&_i]:h-2">
                      <i style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                      <span>{name === OTHER_KEY ? t('reports.other') : name}</span>
                      <span className="text-ink-2">{Math.round((value / totalOut) * 100)}%</span>
                      <span>{formatMoney(value, currency, true, locale)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-header">
          <div className="panel-title">{t('reports.planVsActual', { month: monthLabel(varianceMonth, locale) })}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} className="no-print">
            <Select
              className="select input-mono select-caps select-sm"

              value={varianceMonth}
              onChange={(e) => setVarianceMonth(e.target.value)}
            >
              {budgetMonths.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m, locale)}
                </option>
              ))}
            </Select>
            <button type="button" className="btn btn-ghost btn-sm" onClick={exportVariance}>
              <Download size={12} /> CSV
            </button>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table mobile:[&_th:nth-child(2)]:hidden mobile:[&_td:nth-child(2)]:hidden">
            <thead>
              <tr>
                <th>{t('common.category')}</th>
                <th>{t('common.type')}</th>
                <th style={{ textAlign: 'right' }}>{t('reports.thPlan')}</th>
                <th style={{ textAlign: 'right' }}>{t('reports.thActual')}</th>
                <th style={{ textAlign: 'right' }}>{t('reports.thVariance')}</th>
                <th style={{ textAlign: 'right' }}>{t('reports.thUsed')}</th>
              </tr>
            </thead>
            <tbody>
              {variance.length === 0 && (
                <tr>
                  <td colSpan={6} className="font-mono tabular-nums text-ink-3" style={{ textAlign: 'center', padding: 24 }}>
                    {t('reports.noBudgets')}
                  </td>
                </tr>
              )}
              {variance.map((l) => {
                const good = l.type === 'EXPENSE' ? l.variance >= 0 : l.variance <= 0;
                return (
                  <tr key={l.id}>
                    <td className="font-mono tabular-nums" style={{ fontSize: 12, fontWeight: 600 }}>{l.category}</td>
                    <td>
                      <span className={`chip ${l.type === 'INCOME' ? 'chip-volt' : ''}`}>
                        {l.type === 'INCOME' ? t('reports.chipTarget') : t('reports.chipCap')}
                      </span>
                    </td>
                    <td className="num">{formatMoney(l.limit, currency)}</td>
                    <td className="num">{formatMoney(l.actual, currency)}</td>
                    <td className={`num ${good ? 't-volt' : 't-vermilion'}`}>
                      {l.variance >= 0 ? '+' : '-'}
                      {formatMoney(Math.abs(l.variance), currency)}
                    </td>
                    <td className={`num t-${l.status}`}>{l.percent}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
};
