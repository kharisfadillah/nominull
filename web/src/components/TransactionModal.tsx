import { Select } from './ui/Select';
import { DateInput } from './ui/DateInput';
import React, { useState } from 'react';
import { X, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { CurrencyCode, MemberId, Transaction, TransactionType, WalletWithBalance } from '../types';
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
                LEDGER // NEW ENTRY
              </div>
              <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>
                RECORD TRANSACTION
              </div>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              <X size={14} />
            </button>
          </div>

          <form id="tx-form" className="drawer-body" onSubmit={handleSubmit}>
            <div className="field">
              <label className="field-label">FLOW DIRECTION</label>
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
                  <ArrowUpRight size={14} /> OUTFLOW <span className="xs:hidden">(EXPENSE)</span>
                </button>
                <button
                  type="button"
                  className={`btn ${type === 'INCOME' ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ justifyContent: 'center' }}
                  onClick={() => handleTypeChange('INCOME')}
                >
                  <ArrowDownLeft size={14} /> INFLOW <span className="xs:hidden">(INCOME)</span>
                </button>
              </div>
            </div>

            <div className="field">
              <label className="field-label">DESCRIPTION</label>
              <input
                className="input"
                placeholder={type === 'INCOME' ? 'e.g. Client Retainer Payment' : 'e.g. Weekly Supermarket Run'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="field-row">
              <div className="field">
                <label className="field-label">AMOUNT ({currency})</label>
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
                <label className="field-label">DATE</label>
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
                <label className="field-label">CATEGORY</label>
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
                <label className="field-label">ATTRIBUTION / MEMBER</label>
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
                <label className="field-label">WALLET</label>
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
                  ? `BLOCKED: ${wallet.name} ONLY HOLDS ${formatMoney(wallet.balance, currency)}. THIS WALLET DOES NOT ALLOW A NEGATIVE BALANCE.`
                  : goesNegative
                    ? `WARNING: ${wallet.name} WILL DROP TO ${formatMoney(projected, currency)}.`
                    : `${wallet.name} BALANCE: ${formatMoney(wallet.balance, currency)}`}
              </div>
            )}

            <div className="field">
              <label className="field-label">NOTES (OPTIONAL)</label>
              <input
                className="input"
                placeholder="Receipt reference, split note, or context..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </form>
        </div>

        <div className="drawer-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            CANCEL
          </button>
          <button type="submit" form="tx-form" className="btn btn-primary" disabled={hardBlocked}>
            COMMIT TO LEDGER
          </button>
        </div>
      </div>
    </div>
  );
};
