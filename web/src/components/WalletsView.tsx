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
import { useI18n } from '../i18n';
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

const KIND_FALLBACK: Record<WalletKind, string> = {
  CASH: 'CASH',
  BANK: 'BANK ACCOUNT',
  EWALLET: 'E-WALLET',
  CARD: 'CREDIT CARD',
};

const KIND_KEY: Record<WalletKind, 'wallets.kind.CASH' | 'wallets.kind.BANK' | 'wallets.kind.EWALLET' | 'wallets.kind.CARD'> = {
  CASH: 'wallets.kind.CASH',
  BANK: 'wallets.kind.BANK',
  EWALLET: 'wallets.kind.EWALLET',
  CARD: 'wallets.kind.CARD',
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
  const { locale, t } = useI18n();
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
        institution: (form.institution.trim() || KIND_FALLBACK[form.kind]).toUpperCase(),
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
            <span>{t('wallets.combinedBalance')}</span>
            <span className="chip chip-volt">{t('wallets.activeCount', { count: active.length })}</span>
          </div>
          <div className="kpi-value">{formatMoney(totalBalance, currency)}</div>
          <div className="kpi-foot">
            <span>{t('wallets.openingPlusMutations')}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('wallets.bankCard')}</span>
          </div>
          <div className="kpi-value">{formatMoney(bankLike, currency)}</div>
          <div className="kpi-foot">
            <span>{t('wallets.walletsCount', { count: active.filter((w) => w.kind === 'BANK' || w.kind === 'CARD').length })}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('wallets.cashEwallet')}</span>
          </div>
          <div className="kpi-value text-cyan">{formatMoney(cashLike, currency)}</div>
          <div className="kpi-foot">
            <span>{t('wallets.walletsCount', { count: active.filter((w) => w.kind === 'CASH' || w.kind === 'EWALLET').length })}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t('wallets.internalTransfers')}</span>
            <ArrowRightLeft size={14} className="text-cyan" />
          </div>
          <div className="kpi-value">{transfers.length}</div>
          <div className="kpi-foot">
            <span>{t('wallets.excludedNote')}</span>
          </div>
        </div>
      </section>

      <section className="panel corner-ticks">
        <div className="panel-header">
          <div className="panel-title">{t('wallets.panelTitle', { count: visible.length })}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {archived.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowArchived((v) => !v)}
              >
                <Archive size={12} /> {showArchived ? t('wallets.hideArchived', { count: archived.length }) : t('wallets.showArchived', { count: archived.length })}
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => openTransfer()}
              disabled={active.length < 2}
            >
              <ArrowRightLeft size={12} /> {t('wallets.transfer')}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
              <Plus size={13} /> {t('wallets.newWallet')}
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
                      {t('wallets.ownerMeta', { institution: w.institution, owner: w.owner })}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <span className={`chip ${KIND_CHIP[w.kind]}`}>{t(KIND_KEY[w.kind])}</span>
                  </div>
                </div>

                <div
                  className={`font-display uppercase tracking-[0.03em] wallet-balance ${w.balance < 0 ? 't-vermilion' : ''}`}
                >
                  {formatMoney(w.balance, currency)}
                </div>

                <div className="font-mono tabular-nums flex flex-wrap gap-y-1 gap-x-3.5 text-[10px] text-ink-3">
                  <span>{t('wallets.opening', { amount: formatMoney(w.openingBalance, currency, true, locale) })}</span>
                  <span className="text-volt">{t('wallets.in', { amount: formatMoney(w.inflow, currency, true, locale) })}</span>
                  <span className="text-vermilion">{t('wallets.out', { amount: formatMoney(w.outflow, currency, true, locale) })}</span>
                </div>

                <div className="flex justify-between items-center gap-2 pt-2.5 border-t border-t-border mobile:flex-col mobile:items-start">
                  <span className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10 }}>
                    {t('wallets.entriesPolicy', {
                      count: w.entryCount,
                      policy: w.negativePolicy === 'BLOCK' ? t('wallets.hardBlock') : t('wallets.softWarning'),
                    })}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {!w.archived && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        title={t('wallets.transferFromTitle')}
                        onClick={() => openTransfer(w.name)}
                      >
                        <ArrowRightLeft size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      title={t('wallets.editTitle')}
                      onClick={() => openEdit(w)}
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      title={w.archived ? t('wallets.restoreTitle') : t('wallets.archiveTitle')}
                      onClick={() => onToggleArchive(w.id)}
                    >
                      <Archive size={12} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      title={t('wallets.deleteTitle')}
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
          <div className="panel-title">{t('wallets.transferLog')}</div>
          <span className="panel-tag">{t('wallets.netWorthNeutral')}</span>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {transfers.length === 0 && (
            <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11 }}>
              {t('wallets.noTransfers')}
            </div>
          )}
          {transfers.map((trf) => (
            <div key={trf.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5 px-3 bg-surface-2 border border-border">
              <span className="font-mono tabular-nums text-ink-2" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
                {formatShortDate(trf.date, locale)}
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="font-mono tabular-nums flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  <span>{trf.from}</span>
                  <ArrowRight size={12} className="text-cyan" />
                  <span>{trf.to}</span>
                </div>
                {trf.note && (
                  <div className="text-ink-3" style={{ fontSize: 12, marginTop: 2 }}>
                    {trf.note}
                  </div>
                )}
              </div>
              <span className="font-mono tabular-nums text-cyan" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                {formatMoney(trf.amount, currency)}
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
                    {editingId ? t('wallets.drawerEditTag') : t('wallets.drawerNewTag')}
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>
                    {editingId ? t('wallets.drawerEditTitle') : t('wallets.drawerCreateTitle')}
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDrawer(null)} aria-label={t('common.close')}>
                  <X size={14} />
                </button>
              </div>
              <form id="wallet-form" className="drawer-body" onSubmit={submitWallet}>
                <div className="field">
                  <label className="field-label">{t('wallets.walletName')}</label>
                  <input
                    className="input"
                    placeholder={t('wallets.walletNamePlaceholder')}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    autoFocus
                  />
                </div>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">{t('common.type')}</label>
                    <Select
                      className="select input-mono"
                      value={form.kind}
                      onChange={(e) => setForm({ ...form, kind: e.target.value as WalletKind })}
                    >
                      {(Object.keys(KIND_KEY) as WalletKind[]).map((k) => (
                        <option key={k} value={k}>
                          {t(KIND_KEY[k])}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="field">
                    <label className="field-label">{t('wallets.institution')}</label>
                    <input
                      className="input"
                      placeholder={t('wallets.institutionPlaceholder')}
                      value={form.institution}
                      onChange={(e) => setForm({ ...form, institution: e.target.value })}
                    />
                  </div>
                </div>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">{t('common.owner')}</label>
                    <Select
                      className="select input-mono"
                      value={form.owner}
                      onChange={(e) => setForm({ ...form, owner: e.target.value as MemberId })}
                    >
                      {members.map((m) => (
                        <option key={m.name} value={m.name}>{memberLabel(m, locale)}</option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">{t('wallets.openingBalance', { currency })}</label>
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
                    <label className="field-label">{t('wallets.negativePolicy')}</label>
                    <Select
                      className="select input-mono"
                      value={form.negativePolicy}
                      onChange={(e) => setForm({ ...form, negativePolicy: e.target.value as NegativePolicy })}
                    >
                      <option value="WARN">{t('wallets.softWarning')}</option>
                      <option value="BLOCK">{t('wallets.hardBlock')}</option>
                    </Select>
                  </div>
                </div>
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setDrawer(null)}>
                {t('common.cancel')}
              </button>
              <button type="submit" form="wallet-form" className="btn btn-primary">
                {editingId ? t('wallets.saveWallet') : t('wallets.createWallet')}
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
                    {t('wallets.transferTag')}
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>
                    {t('wallets.transferTitle')}
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDrawer(null)} aria-label={t('common.close')}>
                  <X size={14} />
                </button>
              </div>
              <form id="transfer-form" className="drawer-body" onSubmit={submitTransfer}>
                <div className="field">
                  <label className="field-label">{t('wallets.fromWallet')}</label>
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
                        {w.name} — {formatMoney(w.balance, currency, true, locale)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="field">
                  <label className="field-label">{t('wallets.toWallet')}</label>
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
                          {w.name} — {formatMoney(w.balance, currency, true, locale)}
                        </option>
                      ))}
                  </Select>
                </div>
                <div className="field-row">
                  <div className="field">
                    <label className="field-label">{t('wallets.amount', { currency })}</label>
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
                    <label className="field-label">{t('common.date')}</label>
                    <DateInput
                      className="input input-mono"
                      value={trfDate}
                      onChange={(e) => setTrfDate(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="field">
                  <label className="field-label">{t('wallets.noteOptional')}</label>
                  <input
                    className="input"
                    placeholder={t('wallets.notePlaceholder')}
                    value={trfNote}
                    onChange={(e) => setTrfNote(e.target.value)}
                  />
                </div>
                <div className="notice font-mono tabular-nums border-l-cyan">
                  {t('wallets.transferNotice')}
                </div>
                {trfError && <div className="notice notice-vermilion font-mono tabular-nums">{trfError}</div>}
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setDrawer(null)}>
                {t('common.cancel')}
              </button>
              <button type="submit" form="transfer-form" className="btn btn-primary">
                {t('wallets.executeTransfer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
