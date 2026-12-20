import { Select } from './ui/Select';
import { DateInput } from './ui/DateInput';
import React, { useState } from 'react';
import { Archive, ArrowRight, ArrowRightLeft, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  CurrencyCode,
  MemberId,
  NegativePolicy,
  Transfer,
  Wallet,
  WalletKind,
  WalletWithBalance,
} from '../types';
import { formatMoney, formatShortDate, parseInputToIDR } from '../utils/format';
import { TODAY } from '../utils/finance';
import { memberLabel, useSession } from '../session';

interface WalletsViewProps {
  wallets: WalletWithBalance[];
  transfers: Transfer[];
  currency: CurrencyCode;
  onSaveWallet: (wallet: Omit<Wallet, 'id'>, id?: string) => Promise<string | null>;
  onToggleArchive: (id: string) => void;
  onDeleteWallet: (id: string) => void;
  onTransfer: (t: Omit<Transfer, 'id'>) => Promise<string | null>;
}

const KIND_LABEL: Record<WalletKind, string> = {
  CASH: 'CASH',
  BANK: 'BANK ACCOUNT',
  EWALLET: 'E-WALLET',
  CARD: 'CREDIT CARD',
};

const KIND_CHIP: Record<WalletKind, string> = {
  CASH: 'chip-amber',
  BANK: 'chip-volt',
  EWALLET: 'chip-cyan',
  CARD: 'chip-vermilion',
};

const EMPTY_FORM = {
  name: '',
  institution: '',
  kind: 'BANK' as WalletKind,
  owner: '' as MemberId,
  opening: '',
  negativePolicy: 'WARN' as NegativePolicy,
};

export const WalletsView: React.FC<WalletsViewProps> = ({
  wallets,
  transfers,
  currency,
  onSaveWallet,
  onToggleArchive,
  onDeleteWallet,
  onTransfer,
}) => {
  const [drawer, setDrawer] = useState<'WALLET' | 'TRANSFER' | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>();
  const { members, me } = useSession();
  const [form, setForm] = useState(EMPTY_FORM);
  const [showArchived, setShowArchived] = useState(false);

  const active = wallets.filter((w) => !w.archived);
  const archived = wallets.filter((w) => w.archived);
  const visible = showArchived ? wallets : active;

  const [trfFrom, setTrfFrom] = useState('');
  const [trfTo, setTrfTo] = useState('');
  const [trfAmount, setTrfAmount] = useState('');
  const [trfDate, setTrfDate] = useState(TODAY);
  const [trfNote, setTrfNote] = useState('');
  const [trfError, setTrfError] = useState<string | null>(null);

  const totalBalance = active.reduce((acc, w) => acc + w.balance, 0);
  const cashLike = active
    .filter((w) => w.kind === 'CASH' || w.kind === 'EWALLET')
    .reduce((acc, w) => acc + w.balance, 0);
  const bankLike = active
    .filter((w) => w.kind === 'BANK' || w.kind === 'CARD')
    .reduce((acc, w) => acc + w.balance, 0);

  const openCreate = () => {
    setEditingId(undefined);
    setForm({ ...EMPTY_FORM, owner: me.member });
    setDrawer('WALLET');
  };

  const openEdit = (w: WalletWithBalance) => {
    setEditingId(w.id);
    setForm({
      name: w.name,
      institution: w.institution,
      kind: w.kind,
      owner: w.owner,
      opening: String(currency === 'USD' ? Math.round(w.openingBalance / 16000) : w.openingBalance),
      negativePolicy: w.negativePolicy,
    });
    setDrawer('WALLET');
  };

  const openTransfer = (fromName?: string) => {
    const from = fromName ?? active[0]?.name ?? '';
    setTrfFrom(from);
    setTrfTo(active.find((w) => w.name !== from)?.name ?? '');
    setTrfAmount('');
    setTrfNote('');
    setTrfError(null);
    setDrawer('TRANSFER');
  };

  const submitWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const existing = wallets.find((w) => w.id === editingId);
    const error = await onSaveWallet(
      {
        name: form.name.trim().toUpperCase(),
        institution: (form.institution.trim() || KIND_LABEL[form.kind]).toUpperCase(),
        kind: form.kind,
        owner: form.owner,
        openingBalance: parseInputToIDR(Number(form.opening) || 0, currency),
        archived: existing?.archived ?? false,
        negativePolicy: form.negativePolicy,
      },
      editingId
    );
    if (error) return;
    setDrawer(null);
  };

  const submitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(trfAmount);
    if (!numeric || numeric <= 0) return;
    const error = await onTransfer({
      date: trfDate,
      from: trfFrom,
      to: trfTo,
      amount: parseInputToIDR(numeric, currency),
      note: trfNote.trim() || undefined,
    });
    if (error) {
      setTrfError(error);
      return;
    }
    setDrawer(null);
  };

  return (
    <>
      <section className="kpi-strip">
        <div className="kpi-card hero corner-ticks">
          <div className="kpi-label">
            <span>COMBINED WALLET BALANCE</span>
            <span className="chip chip-volt">{active.length} ACTIVE</span>
          </div>
          <div className="kpi-value">{formatMoney(totalBalance, currency)}</div>
          <div className="kpi-foot">
            <span>OPENING BALANCE + ALL MUTATIONS</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>BANK &amp; CARD</span>
          </div>
          <div className="kpi-value">{formatMoney(bankLike, currency)}</div>
          <div className="kpi-foot">
            <span>{active.filter((w) => w.kind === 'BANK' || w.kind === 'CARD').length} WALLETS</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>CASH &amp; E-WALLET</span>
          </div>
          <div className="kpi-value text-cyan">{formatMoney(cashLike, currency)}</div>
          <div className="kpi-foot">
            <span>{active.filter((w) => w.kind === 'CASH' || w.kind === 'EWALLET').length} WALLETS</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>INTERNAL TRANSFERS</span>
            <ArrowRightLeft size={14} className="text-cyan" />
          </div>
          <div className="kpi-value">{transfers.length}</div>
          <div className="kpi-foot">
            <span>EXCLUDED FROM INCOME / EXPENSE</span>
          </div>
        </div>
      </section>

      <section className="panel corner-ticks">
        <div className="panel-header">
          <div className="panel-title">WALLETS ({visible.length})</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {archived.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowArchived((v) => !v)}
              >
                <Archive size={12} /> {showArchived ? 'HIDE' : 'SHOW'} ARCHIVED ({archived.length})
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => openTransfer()}
              disabled={active.length < 2}
            >
              <ArrowRightLeft size={12} /> TRANSFER
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
              <Plus size={13} /> NEW WALLET
            </button>
          </div>
        </div>
        <div className="panel-body">
          <div className="grid-equal-2">
            {visible.map((w) => (
              <div key={w.id} className="flex flex-col gap-2.5 p-3.5 bg-surface-2 border border-border-strong min-w-0" style={{ opacity: w.archived ? 0.55 : 1 }}>
                <div className="flex justify-between items-start gap-2.5">
                  <div style={{ minWidth: 0 }}>
                    <div className="font-mono tabular-nums" style={{ fontWeight: 600, fontSize: 12 }}>
                      {w.name}
                    </div>
                    <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10, marginTop: 3 }}>
                      {w.institution} • OWNER: {w.owner}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <span className={`chip ${KIND_CHIP[w.kind]}`}>{KIND_LABEL[w.kind]}</span>
                  </div>
                </div>

                <div
                  className={`font-display uppercase tracking-[0.03em] wallet-balance ${w.balance < 0 ? 't-vermilion' : ''}`}
                >
                  {formatMoney(w.balance, currency)}
                </div>

                <div className="font-mono tabular-nums flex flex-wrap gap-y-1 gap-x-3.5 text-[10px] text-ink-3">
                  <span>OPENING {formatMoney(w.openingBalance, currency, true)}</span>
                  <span className="text-volt">IN +{formatMoney(w.inflow, currency, true)}</span>
                  <span className="text-vermilion">OUT -{formatMoney(w.outflow, currency, true)}</span>
                </div>

                <div className="flex justify-between items-center gap-2 pt-2.5 border-t border-t-border mobile:flex-col mobile:items-start">
                  <span className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10 }}>
                    {w.entryCount} ENTRIES • NEGATIVE: {w.negativePolicy === 'BLOCK' ? 'HARD BLOCK' : 'SOFT WARNING'}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {!w.archived && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        title="Transfer from this wallet"
                        onClick={() => openTransfer(w.name)}
                      >
                        <ArrowRightLeft size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      title="Edit wallet"
                      onClick={() => openEdit(w)}
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      title={w.archived ? 'Restore wallet' : 'Archive wallet'}
                      onClick={() => onToggleArchive(w.id)}
                    >
                      <Archive size={12} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      title="Delete wallet"
                      onClick={() => onDeleteWallet(w.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">TRANSFER LOG</div>
          <span className="panel-tag">NET WORTH NEUTRAL</span>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {transfers.length === 0 && (
            <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11 }}>
              NO TRANSFERS RECORDED
            </div>
          )}
          {transfers.map((t) => (
            <div key={t.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5 px-3 bg-surface-2 border border-border">
              <span className="font-mono tabular-nums text-ink-2" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
                {formatShortDate(t.date)}
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="font-mono tabular-nums flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  <span>{t.from}</span>
                  <ArrowRight size={12} className="text-cyan" />
                  <span>{t.to}</span>
                </div>
                {t.note && (
                  <div className="text-ink-3" style={{ fontSize: 12, marginTop: 2 }}>
                    {t.note}
                  </div>
                )}
              </div>
              <span className="font-mono tabular-nums text-cyan" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                {formatMoney(t.amount, currency)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {drawer === 'WALLET' && (
        <div className="modal-backdrop" onClick={() => setDrawer(null)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div>
              <div className="drawer-head">
                <div>
                  <div className="font-mono tabular-nums" style={{ fontSize: 10, color: 'var(--volt)', letterSpacing: '0.14em' }}>
                    WALLETS // {editingId ? 'EDIT' : 'NEW'}
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>
                    {editingId ? 'EDIT WALLET' : 'CREATE WALLET'}
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDrawer(null)}>
                  <X size={14} />
                </button>
              </div>
              <form id="wallet-form" className="drawer-body" onSubmit={submitWallet}>
                <div className="field">
                  <label className="field-label">WALLET NAME</label>
                  <input
                    className="input"
                    placeholder="e.g. BCA Tahapan, GoPay"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    autoFocus
                  />
                </div>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">TYPE</label>
                    <Select
                      className="select input-mono"
                      value={form.kind}
                      onChange={(e) => setForm({ ...form, kind: e.target.value as WalletKind })}
                    >
                      {(Object.keys(KIND_LABEL) as WalletKind[]).map((k) => (
                        <option key={k} value={k}>
                          {KIND_LABEL[k]}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="field">
                    <label className="field-label">INSTITUTION</label>
                    <input
                      className="input"
                      placeholder="e.g. OVO"
                      value={form.institution}
                      onChange={(e) => setForm({ ...form, institution: e.target.value })}
                    />
                  </div>
                </div>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">OWNER</label>
                    <Select
                      className="select input-mono"
                      value={form.owner}
                      onChange={(e) => setForm({ ...form, owner: e.target.value as MemberId })}
                    >
{members.map((m) => (
                      <option key={m.name} value={m.name}>{memberLabel(m)}</option>
                    ))}
                    </Select>
                  </div>
                </div>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">OPENING BALANCE ({currency})</label>
                    <input
                      className="input input-mono"
                      type="number"
                      step="any"
                      placeholder="0"
                      value={form.opening}
                      onChange={(e) => setForm({ ...form, opening: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">IF BALANCE GOES NEGATIVE</label>
                    <Select
                      className="select input-mono"
                      value={form.negativePolicy}
                      onChange={(e) => setForm({ ...form, negativePolicy: e.target.value as NegativePolicy })}
                    >
                      <option value="WARN">SOFT WARNING</option>
                      <option value="BLOCK">HARD BLOCK</option>
                    </Select>
                  </div>
                </div>
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setDrawer(null)}>
                CANCEL
              </button>
              <button type="submit" form="wallet-form" className="btn btn-primary">
                {editingId ? 'SAVE WALLET' : 'CREATE WALLET'}
              </button>
            </div>
          </div>
        </div>
      )}

      {drawer === 'TRANSFER' && (
        <div className="modal-backdrop" onClick={() => setDrawer(null)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div>
              <div className="drawer-head">
                <div>
                  <div className="font-mono tabular-nums" style={{ fontSize: 10, color: 'var(--cyan)', letterSpacing: '0.14em' }}>
                    WALLETS // INTERNAL MOVE
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>
                    TRANSFER BETWEEN WALLETS
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDrawer(null)}>
                  <X size={14} />
                </button>
              </div>
              <form id="transfer-form" className="drawer-body" onSubmit={submitTransfer}>
                <div className="field">
                  <label className="field-label">FROM WALLET</label>
                  <Select
                    className="select input-mono"
                    value={trfFrom}
                    onChange={(e) => {
                      setTrfFrom(e.target.value);
                      setTrfError(null);
                    }}
                  >
                    {active.map((w) => (
                      <option key={w.id} value={w.name}>
                        {w.name} — {formatMoney(w.balance, currency, true)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="field">
                  <label className="field-label">TO WALLET</label>
                  <Select
                    className="select input-mono"
                    value={trfTo}
                    onChange={(e) => {
                      setTrfTo(e.target.value);
                      setTrfError(null);
                    }}
                  >
                    {active
                      .filter((w) => w.name !== trfFrom)
                      .map((w) => (
                        <option key={w.id} value={w.name}>
                          {w.name} — {formatMoney(w.balance, currency, true)}
                        </option>
                      ))}
                  </Select>
                </div>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">AMOUNT ({currency})</label>
                    <input
                      className="input input-mono"
                      type="number"
                      min="1"
                      step="any"
                      value={trfAmount}
                      onChange={(e) => {
                        setTrfAmount(e.target.value);
                        setTrfError(null);
                      }}
                      required
                      autoFocus
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">DATE</label>
                    <DateInput
                      className="input input-mono"
                      value={trfDate}
                      onChange={(e) => setTrfDate(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="field">
                  <label className="field-label">NOTE (OPTIONAL)</label>
                  <input
                    className="input"
                    placeholder="e.g. Top up for daily spending"
                    value={trfNote}
                    onChange={(e) => setTrfNote(e.target.value)}
                  />
                </div>
                <div className="notice font-mono tabular-nums border-l-cyan">
                  TRANSFERS MOVE BALANCE ONLY. THEY DO NOT COUNT AS INCOME OR EXPENSE.
                </div>
                {trfError && <div className="notice notice-vermilion font-mono tabular-nums">{trfError}</div>}
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setDrawer(null)}>
                CANCEL
              </button>
              <button type="submit" form="transfer-form" className="btn btn-primary">
                EXECUTE TRANSFER
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
