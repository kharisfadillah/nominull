import { Select } from './ui/Select';
import { DateInput } from './ui/DateInput';
import React, { useState } from 'react';
import { X, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { CurrencyCode, MemberId, Transaction, TransactionType, WalletWithBalance } from '../types';
import { useI18n } from '../i18n';
import { formatMoney, parseInputToIDR } from '../utils/format';
import { TODAY } from '../utils/finance';
import { memberLabel, useSession } from '../session';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (tx: Omit<Transaction, 'id'>) => Promise<string | null>;
  wallets: WalletWithBalance[];
  expenseCategories: string[];
  incomeCategories: string[];
  currency: CurrencyCode;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  onClose,
  onSubmit,
  currency,
  wallets,
  expenseCategories: EXPENSE_CATEGORIES,
  incomeCategories: INCOME_CATEGORIES,
}) => {
  const { locale, t } = useI18n();
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0] ?? '');
  const { members, me } = useSession();
  const [member, setMember] = useState<MemberId>(me.member);
  const [busy, setBusy] = useState(false);
  const [account, setAccount] = useState(wallets[0]?.name ?? '');
  const [date, setDate] = useState(TODAY);
  const [notes, setNotes] = useState('');

  if (!open) return null;

  const categories = type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const wallet = wallets.find((w) => w.name === account) ?? wallets[0];
  const numericAmount = Number(amountInput) || 0;
  const projected = wallet
    ? wallet.balance - (type === 'EXPENSE' ? parseInputToIDR(numericAmount, currency) : 0)
    : 0;
  const goesNegative = Boolean(wallet) && type === 'EXPENSE' && numericAmount > 0 && projected < 0;
  const hardBlocked = goesNegative && wallet?.negativePolicy === 'BLOCK';

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    setCategory(next === 'INCOME' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput.replace(/[^0-9.]/g, ''));
    if (!title.trim() || !numeric || numeric <= 0 || !wallet || hardBlocked || busy) return;
    setBusy(true);

    const error = await onSubmit({
      date,
      title: title.trim(),
      category,
      type,
      amount: parseInputToIDR(numeric, currency),
      member,
      account: wallet.name,
      notes: notes.trim() || undefined,
    });
    setBusy(false);
    if (error) return;

    setTitle('');
    setAmountInput('');
    setNotes('');
    handleTypeChange('EXPENSE');
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div>
          <div className="drawer-head">
            <div>
              <div className="font-mono tabular-nums" style={{ fontSize: 10, color: 'var(--volt)', letterSpacing: '0.14em' }}>
                {t('tx.headerTag')}
              </div>
              <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>
                {t('tx.title')}
              </div>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t('common.close')}>
              <X size={14} />
            </button>
          </div>

          <form id="tx-form" className="drawer-body" onSubmit={handleSubmit}>
            <div className="field">
              <label className="field-label">{t('tx.flowDirection')}</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 }}>
                <button
                  type="button"
                  className={`btn ${type === 'EXPENSE' ? 'btn-danger' : 'btn-ghost'}`}
                  style={{
                    justifyContent: 'center',
                    borderColor: type === 'EXPENSE' ? 'var(--vermilion)' : undefined,
                    background: type === 'EXPENSE' ? 'var(--vermilion-dim)' : undefined,
                  }}
                  onClick={() => handleTypeChange('EXPENSE')}
                >
                  <ArrowUpRight size={14} /> {t('tx.outflowLabel')} <span className="xs:hidden">{t('tx.expenseParen')}</span>
                </button>
                <button
                  type="button"
                  className={`btn ${type === 'INCOME' ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ justifyContent: 'center' }}
                  onClick={() => handleTypeChange('INCOME')}
                >
                  <ArrowDownLeft size={14} /> {t('tx.inflowLabel')} <span className="xs:hidden">{t('tx.incomeParen')}</span>
                </button>
              </div>
            </div>

            <div className="field">
              <label className="field-label">{t('common.description')}</label>
              <input
                className="input"
                placeholder={type === 'INCOME' ? t('tx.placeholderIncome') : t('tx.placeholderExpense')}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="field-row">
              <div className="field">
                <label className="field-label">{t('tx.amount', { currency })}</label>
                <input
                  className="input input-mono"
                  type="number"
                  min="1"
                  step="any"
                  placeholder={currency === 'IDR' ? '450000' : '35'}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label className="field-label">{t('common.date')}</label>
                <DateInput
                  className="input input-mono"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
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
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label className="field-label">{t('tx.member')}</label>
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
                <label className="field-label">{t('common.wallet')}</label>
                <Select
                  className="select input-mono"
                  value={wallet?.name ?? ''}
                  onChange={(e) => setAccount(e.target.value)}
                >
                  {wallets.map((acc) => (
                    <option key={acc.id} value={acc.name}>
                      {acc.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {wallet && (
              <div
                className={`font-mono tabular-nums notice ${hardBlocked ? 'notice-vermilion' : goesNegative ? 'notice-amber' : ''}`}
              >
                {hardBlocked
                  ? t('tx.blocked', { wallet: wallet.name, balance: formatMoney(wallet.balance, currency) })
                  : goesNegative
                    ? t('tx.warning', { wallet: wallet.name, projected: formatMoney(projected, currency) })
                    : t('tx.walletBalance', { wallet: wallet.name, balance: formatMoney(wallet.balance, currency) })}
              </div>
            )}

            <div className="field">
              <label className="field-label">{t('tx.notes')}</label>
              <input
                className="input"
                placeholder={t('tx.notesPlaceholder')}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </form>
        </div>

        <div className="drawer-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="tx-form" className="btn btn-primary" disabled={hardBlocked}>
            {t('tx.commit')}
          </button>
        </div>
      </div>
    </div>
  );
};
