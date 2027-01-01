import React, { useState } from 'react';
import { Plus, Scale, Shield, Users, Wallet, X } from 'lucide-react';
import { CurrencyCode, Transaction, Vault, WalletWithBalance } from '../types';
import { useI18n } from '../i18n';
import { formatMoney } from '../utils/format';
import { CURRENT_MONTH, monthLabel } from '../utils/finance';
import { useSession } from '../session';
import { SegmentedBar } from './SegmentedBar';

interface FamilyVaultsViewProps {
  wallets: WalletWithBalance[];
  transactions: Transaction[];
  vaults: Vault[];
  currency: CurrencyCode;
  onDepositVault: (vaultId: string, deltaIDR: number) => void;
  onCreateVault: (v: { name: string; target: number; note?: string }) => Promise<string | null>;
}

const EMPTY_NOTE: React.CSSProperties = { fontSize: 11, padding: '6px 0' };

export const FamilyVaultsView: React.FC<FamilyVaultsViewProps> = ({
  wallets,
  transactions,
  vaults,
  currency,
  onDepositVault,
  onCreateVault,
}) => {
  const { locale, t } = useI18n();
  const { members, household } = useSession();
  const people = members.filter((m) => !m.joint);
  const pair = people.length === 2;

  // Share of the first person when exactly two people split; otherwise the split is equal.
  const [firstRatio, setFirstRatio] = useState<number>(50);
  const [showVault, setShowVault] = useState(false);
  const [vaultName, setVaultName] = useState('');
  const [vaultTarget, setVaultTarget] = useState('');
  const [vaultNote, setVaultNote] = useState('');

  const familyExpenses = transactions.filter((t) => t.type === 'EXPENSE');
  const totalFamilySpend = familyExpenses.reduce((acc, t) => acc + t.amount, 0);
  const paidBy = (name: string) =>
    familyExpenses.filter((t) => t.member === name).reduce((acc, t) => acc + t.amount, 0);

  const jointNames = new Set(members.filter((m) => m.joint).map((m) => m.name));
  const jointPoolPaid = familyExpenses
    .filter((t) => jointNames.has(t.member))
    .reduce((acc, t) => acc + t.amount, 0);

  // Direct out-of-pocket shared expenses, excluding the joint pool.
  const directShared = people.reduce((acc, m) => acc + paidBy(m.name), 0);
  let allotted = 0;
  const rows = people.map((m, i) => {
    const percent = pair ? (i === 0 ? firstRatio : 100 - firstRatio) : 100 / people.length;
    // The last person takes the rounding remainder so targets always add up to the total.
    const target = i === people.length - 1 ? directShared - allotted : Math.round((directShared * percent) / 100);
    allotted += target;
    const paid = paidBy(m.name);
    return { name: m.name, percent: Math.round(percent), paid, target, delta: paid - target };
  });
  const settlement = rows.length ? Math.max(...rows.map((r) => r.delta)) : 0;

  const depositStep = 1_000_000;

  const submitVault = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Math.round(Number(vaultTarget));
    if (!vaultName.trim() || !target || target <= 0) return;
    const error = await onCreateVault({ name: vaultName.trim(), target, note: vaultNote.trim() || undefined });
    if (error) return;
    setVaultName('');
    setVaultTarget('');
    setVaultNote('');
    setShowVault(false);
  };

  return (
    <>
      {/* HOUSEHOLD SPLIT & SETTLEMENT ENGINE */}
      <section className="panel corner-ticks">
        <div className="panel-header">
          <div className="panel-title">
            <Scale size={14} className="text-cyan" />
            <span>{t('family.splitTitle')}</span>
          </div>
          {pair ? (
            <div className="pill-group">
              {[
                { label: t('family.ratio6040'), val: 60 },
                { label: t('family.ratio5050'), val: 50 },
                { label: t('family.ratio7030'), val: 70 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  className={`pill-btn ${firstRatio === opt.val ? 'active' : ''}`}
                  onClick={() => setFirstRatio(opt.val)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="panel-tag">{people.length > 1 ? t('family.equalSplit') : t('family.oneMember')}</span>
          )}
        </div>

        <div className="panel-body">
          <div className="grid grid-cols-[repeat(3,1fr)] gap-3.5 [&>*]:min-w-0 tablet:grid-cols-[1fr]">
            {rows.map((r) => (
              <div
                key={r.name}
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', padding: 16 }}
              >
                <div className="font-mono tabular-nums text-ink-2" style={{ fontSize: 10, letterSpacing: '0.12em' }}>
                  {t('family.shareHeader', { name: r.name, pct: r.percent })}
                </div>
                <div className="font-mono tabular-nums" style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>
                  {formatMoney(r.paid, currency)}
                </div>
                <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11, marginTop: 6 }}>
                  {t('family.targetShare', { amount: formatMoney(r.target, currency) })}
                </div>
              </div>
            ))}

            <div
              style={{
                background: 'var(--settlement-bg)',
                border: '1px solid var(--settlement-border)',
                padding: 16,
              }}
            >
              <div className="font-mono tabular-nums text-cyan" style={{ fontSize: 10, letterSpacing: '0.12em' }}>
                {t('family.netSettlement')}
              </div>
              {people.length < 2 ? (
                <div className="font-mono tabular-nums" style={{ fontSize: 11, marginTop: 8, color: 'var(--ink)', lineHeight: 1.5 }}>
                  {t('family.needTwoPeople')}
                </div>
              ) : pair ? (
                <>
                  <div className="font-mono tabular-nums text-cyan" style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>
                    {formatMoney(settlement, currency)}
                  </div>
                  <div className="font-mono tabular-nums" style={{ fontSize: 11, marginTop: 6, color: 'var(--ink)' }}>
                    {settlement === 0
                      ? t('family.allBalanced')
                      : rows[0].delta > 0
                        ? t('family.settleArrow', { from: rows[1].name, to: rows[0].name })
                        : t('family.settleArrow', { from: rows[0].name, to: rows[1].name })}
                  </div>
                </>
              ) : (
                <div className="font-mono tabular-nums" style={{ fontSize: 11, marginTop: 8, color: 'var(--ink)', lineHeight: 1.7 }}>
                  {rows.every((r) => r.delta === 0)
                    ? t('family.allBalanced')
                    : rows.map((r) => (
                        <div key={r.name}>
                          {r.delta >= 0
                            ? t('family.receives', { name: r.name, amount: formatMoney(Math.abs(r.delta), currency) })
                            : t('family.pays', { name: r.name, amount: formatMoney(Math.abs(r.delta), currency) })}
                        </div>
                      ))}
                </div>
              )}
            </div>
          </div>

          <div
            className="font-mono tabular-nums text-ink-3"
            style={{
              marginTop: 12,
              padding: '10px 12px',
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              fontSize: 11,
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <span>
              {t('family.totalSpend', { month: monthLabel(CURRENT_MONTH, locale), amount: formatMoney(totalFamilySpend, currency) })}
            </span>
            <span>{t('family.paidJoint', { amount: formatMoney(jointPoolPaid, currency) })}</span>
            <span>{t('family.directOut', { amount: formatMoney(directShared, currency) })}</span>
          </div>
        </div>
      </section>

      {/* HOUSEHOLD ACCESS */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Users size={14} />
            <span>{t('family.accessTitle')}</span>
          </div>
          <span className="panel-tag">{household.name.toUpperCase()}</span>
        </div>
        <div className="panel-body grid grid-cols-[1fr_1fr] gap-6 mobile:grid-cols-[1fr]">
          <div>
            <div className="field-label">{t('family.membersLogin')}</div>
            <div className="font-mono tabular-nums" style={{ fontSize: 12, marginTop: 6, lineHeight: 1.7 }}>
              {people.map((m) => (
                <div key={m.name}>
                  {m.name} <span className="text-ink-3">— {m.fullName}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="field-label">{t('family.inviteCode')}</div>
            <div className="font-mono tabular-nums text-volt text-[22px] font-bold tracking-[0.18em] mt-1.5 select-all">{household.inviteCode}</div>
            <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10, marginTop: 6, lineHeight: 1.5 }}>
              {t('family.inviteDesc')}
            </div>
          </div>
        </div>
      </section>

      {/* RING-FENCED VAULTS & EMERGENCY RUNWAY */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Shield size={14} className="text-volt" />
            <span>{t('family.vaultsTitle')}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="panel-tag">
              {t('family.totalReserved', {
                amount: formatMoney(
                  vaults.reduce((acc, v) => acc + v.balance, 0),
                  currency
                ),
              })}
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowVault(true)}>
              <Plus size={11} /> {t('family.newVault')}
            </button>
          </div>
        </div>

        <div className="panel-body">
          {vaults.length === 0 && (
            <div className="font-mono tabular-nums text-ink-3" style={EMPTY_NOTE}>
              {t('family.emptyVaults')}
            </div>
          )}
          <div className="grid grid-cols-[repeat(3,1fr)] gap-3.5 [&>*]:min-w-0 tablet:grid-cols-[1fr]">
            {vaults.map((v) => {
              const pct = Math.min(100, Math.round((v.balance / v.target) * 100));
              const accentClass =
                v.accent === 'volt'
                  ? 't-volt'
                  : v.accent === 'cyan'
                    ? 't-cyan'
                    : 't-amber';

              return (
                <div
                  key={v.id}
                  style={{
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border-strong)',
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 14,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10 }}>
                        {v.code}
                      </span>
                      <span className={`font-mono tabular-nums ${accentClass}`} style={{ fontSize: 11, fontWeight: 700 }}>
                        {pct}%
                      </span>
                    </div>
                    <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 22, fontWeight: 800 }}>
                      {v.name}
                    </div>
                    <div className={`font-mono tabular-nums ${accentClass}`} style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>
                      {formatMoney(v.balance, currency)}
                    </div>
                    <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11, marginTop: 2 }}>
                      {t('family.targetMeta', { amount: formatMoney(v.target, currency) })}
                    </div>

                    <div style={{ marginTop: 12 }}>
                      <SegmentedBar percent={pct} accent={v.accent} segments={20} />
                    </div>
                    <p className="text-ink-2" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.45 }}>
                      {v.note}
                    </p>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderTop: '1px solid var(--border)',
                      paddingTop: 12,
                    }}
                  >
                    <span className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10 }}>
                      {t('family.autoMeta', { amount: formatMoney(v.monthlyContribution, currency, true, locale) })}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onDepositVault(v.id, depositStep)}
                    >
                      <Plus size={11} /> {t('family.deposit', { amount: formatMoney(depositStep, currency, true, locale) })}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CONNECTED OPERATING ACCOUNTS */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Wallet size={14} />
            <span>{t('family.walletsDirectory')}</span>
          </div>
          <span className="panel-tag">{t('family.walletsTracked', { count: wallets.length })}</span>
        </div>
        <div className="panel-body">
          {wallets.length === 0 && (
            <div className="font-mono tabular-nums text-ink-3" style={EMPTY_NOTE}>
              {t('family.emptyWallets')}
            </div>
          )}
          <div className="grid-equal-2">
            {wallets.map((acc) => (
              <div
                key={acc.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 14px',
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border)',
                }}
              >
                <div>
                  <div className="font-mono tabular-nums" style={{ fontWeight: 600, fontSize: 12 }}>
                    {acc.name}
                  </div>
                  <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10, marginTop: 3 }}>
                    {t('family.walletMeta', { institution: acc.institution, kind: acc.kind, owner: acc.owner })}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="font-mono tabular-nums" style={{ fontWeight: 700, fontSize: 15 }}>
                    {formatMoney(acc.balance, currency)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {showVault && (
        <div className="modal-backdrop" onClick={() => setShowVault(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div>
              <div className="drawer-head">
                <div>
                  <div className="font-mono tabular-nums text-volt" style={{ fontSize: 10, letterSpacing: '0.14em' }}>
                    {t('family.drawerTag')}
                  </div>
                  <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800 }}>
                    {t('family.newVault')}
                  </div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowVault(false)} aria-label={t('common.close')}>
                  <X size={14} />
                </button>
              </div>
              <form id="vault-form" className="drawer-body" onSubmit={submitVault}>
                <div className="field">
                  <label className="field-label">{t('family.vaultName')}</label>
                  <input
                    className="input"
                    placeholder={t('family.vaultNamePlaceholder')}
                    value={vaultName}
                    onChange={(e) => setVaultName(e.target.value)}
                    maxLength={80}
                    required
                    autoFocus
                  />
                </div>
                <div className="field">
                  <label className="field-label">{t('family.targetAmount', { currency })}</label>
                  <input
                    className="input input-mono"
                    type="number"
                    min="1"
                    step="1"
                    value={vaultTarget}
                    onChange={(e) => setVaultTarget(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">{t('family.noteOptional')}</label>
                  <input
                    className="input"
                    value={vaultNote}
                    onChange={(e) => setVaultNote(e.target.value)}
                    maxLength={200}
                  />
                </div>
              </form>
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setShowVault(false)}>
                {t('common.cancel')}
              </button>
              <button type="submit" form="vault-form" className="btn btn-primary">
                {t('family.createVault')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
