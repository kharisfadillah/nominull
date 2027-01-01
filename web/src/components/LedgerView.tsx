import { Select } from './ui/Select';
import React, { useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { CurrencyCode, Transaction } from '../types';
import { useI18n } from '../i18n';
import { formatMoney, formatShortDate } from '../utils/format';

interface LedgerViewProps {
  transactions: Transaction[];
  currency: CurrencyCode;
  onDeleteTx: (id: string) => void;
}

export const LedgerView: React.FC<LedgerViewProps> = ({
  transactions,
  currency,
  onDeleteTx,
}) => {
  const { locale, t } = useI18n();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const categories = Array.from(new Set(transactions.map((tx) => tx.category))).sort();

  const filtered = transactions.filter((tx) => {
    if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
    if (categoryFilter !== 'ALL' && tx.category !== categoryFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        tx.title.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.member.toLowerCase().includes(q) ||
        tx.account.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const sumIn = filtered
    .filter((tx) => tx.type === 'INCOME')
    .reduce((acc, tx) => acc + tx.amount, 0);
  const sumOut = filtered
    .filter((tx) => tx.type === 'EXPENSE')
    .reduce((acc, tx) => acc + tx.amount, 0);

  return (
    <div className="panel corner-ticks">
      <div className="panel-header">
        <div className="panel-title">{t('ledger.title', { count: filtered.length })}</div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-2.5 py-3 px-4 border-b border-b-border bg-surface-2">
        <div className="filter-controls flex items-center gap-2.5 flex-wrap min-w-0 mobile:w-full!">
          <div className="filter-search relative flex items-center mobile:w-full!">
            <Search
              size={13}
              style={{ position: 'absolute', left: 10, color: 'var(--ink-3)', pointerEvents: 'none' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 32, width: 260 }}
              placeholder={t('ledger.searchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="pill-group">
            {(['ALL', 'INCOME', 'EXPENSE'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                className={`pill-btn ${typeFilter === tp ? 'active' : ''}`}
                onClick={() => setTypeFilter(tp)}
              >
                {tp === 'ALL' ? t('common.all') : tp === 'INCOME' ? t('common.income') : t('common.expense')}
              </button>
            ))}
          </div>

          <Select
            className="select select-caps"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="ALL">{t('ledger.allCategories')}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        <div className="font-mono tabular-nums" style={{ display: 'flex', gap: 16, fontSize: 11 }}>
          <span className="text-volt">{t('ledger.inSummary', { amount: formatMoney(sumIn, currency) })}</span>
          <span className="text-vermilion">{t('ledger.outSummary', { amount: formatMoney(sumOut, currency) })}</span>
          <span>{t('ledger.netSummary', { amount: formatMoney(sumIn - sumOut, currency) })}</span>
        </div>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table className="data-table mobile:[&_th:last-child]:pl-0 mobile:[&_td:last-child]:pl-0 mobile:[&_.num]:text-[12px] mobile:[&_th:nth-child(3)]:hidden mobile:[&_td:nth-child(3)]:hidden mobile:[&_th:nth-child(5)]:hidden mobile:[&_td:nth-child(5)]:hidden mobile:[&_th:first-child]:pl-2.5 mobile:[&_th:first-child]:pr-0.5 mobile:[&_td:first-child]:pl-2.5 mobile:[&_td:first-child]:pr-0.5 mobile:[&_.num]:pr-2.5">
          <thead>
            <tr>
              <th>{t('ledger.thDate')}</th>
              <th>{t('ledger.thDescription')}</th>
              <th>{t('ledger.thCategory')}</th>
              <th>{t('ledger.thMember')}</th>
              <th>{t('ledger.thAccount')}</th>
              <th style={{ textAlign: 'right' }}>{t('ledger.thAmount')}</th>
              <th style={{ width: 48 }} />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="font-mono tabular-nums text-ink-3" style={{ textAlign: 'center', padding: 32 }}>
                  {t('ledger.empty')}
                </td>
              </tr>
            ) : (
              filtered.map((tx) => (
                <tr key={tx.id}>
                  <td className="font-mono tabular-nums text-ink-2" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
                    {formatShortDate(tx.date, locale)}
                  </td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{tx.title}</div>
                    {tx.notes && (
                      <div className="text-ink-3" style={{ fontSize: 11, marginTop: 2 }}>
                        {tx.notes}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className="chip">{tx.category}</span>
                  </td>
                  <td>
                    <div className="flex gap-1.5 items-center mobile:flex-col mobile:items-start mobile:gap-1">
                      <span className="font-mono tabular-nums text-ink-2" style={{ fontSize: 10 }}>
                        {tx.member}
                      </span>
                    </div>
                  </td>
                  <td className="font-mono tabular-nums text-ink-2" style={{ fontSize: 11 }}>
                    {tx.account}
                  </td>
                  <td className={`num ${tx.type === 'INCOME' ? 't-volt' : 't-vermilion'}`}>
                    {tx.type === 'INCOME' ? '+' : '-'}
                    {formatMoney(tx.amount, currency)}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '4px 6px' }}
                      title={t('ledger.deleteTitle')}
                      onClick={() => onDeleteTx(tx.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
