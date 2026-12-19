import React, { useState } from 'react';
import { Plus, Scale, Shield, Wallet } from 'lucide-react';
import { CurrencyCode, Transaction, Vault, WalletWithBalance } from '../types';
import { formatMoney } from '../utils/format';
import { SegmentedBar } from './SegmentedBar';

interface FamilyVaultsViewProps {
  wallets: WalletWithBalance[];
  transactions: Transaction[];
  vaults: Vault[];
  currency: CurrencyCode;
  onDepositVault: (vaultId: string, deltaIDR: number) => void;
}

export const FamilyVaultsView: React.FC<FamilyVaultsViewProps> = ({
  wallets,
  transactions,
  vaults,
  currency,
  onDepositVault,
}) => {
  // Proportional split ratio: Kharis % vs Nadia %
  const [kharisRatio, setKharisRatio] = useState<number>(60);
  const nadiaRatio = 100 - kharisRatio;

  const familyExpenses = transactions.filter(
    (t) => t.type === 'EXPENSE'
  );
  const totalFamilySpend = familyExpenses.reduce((acc, t) => acc + t.amount, 0);

  const kharisPaid = familyExpenses
    .filter((t) => t.member === 'KHARIS')
    .reduce((acc, t) => acc + t.amount, 0);
  const nadiaPaid = familyExpenses
    .filter((t) => t.member === 'NADIA')
    .reduce((acc, t) => acc + t.amount, 0);
  const jointPoolPaid = familyExpenses
    .filter((t) => t.member === 'JOINT')
    .reduce((acc, t) => acc + t.amount, 0);

  // Direct out-of-pocket shared expenses excluding joint pool
  const directShared = kharisPaid + nadiaPaid;
  const kharisTarget = Math.round((directShared * kharisRatio) / 100);
  const nadiaTarget = directShared - kharisTarget;
  const settlementDelta = kharisPaid - kharisTarget; // positive => Nadia owes Kharis

  const depositStep = currency === 'IDR' ? 1_000_000 : 1_600_000;

  return (
    <>
      {/* HOUSEHOLD SPLIT & SETTLEMENT ENGINE */}
      <section className="panel corner-ticks">
        <div className="panel-header">
          <div className="panel-title">
            <Scale size={14} className="t-cyan" />
            <span>HOUSEHOLD SHARED SPLIT &amp; SETTLEMENT ENGINE</span>
          </div>
          <div className="pill-group">
            {[
              { label: 'PROPORTIONAL 60/40', val: 60 },
              { label: 'EQUAL 50/50', val: 50 },
              { label: 'WEIGHTED 70/30', val: 70 },
            ].map((opt) => (
              <button
                key={opt.val}
                type="button"
                className={`pill-btn ${kharisRatio === opt.val ? 'active' : ''}`}
                onClick={() => setKharisRatio(opt.val)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="panel-body">
          <div className="grid-3">
            <div
              style={{
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                padding: 16,
              }}
            >
              <div className="font-mono t-muted" style={{ fontSize: 10, letterSpacing: '0.12em' }}>
                KHARIS // SHARE ({kharisRatio}%)
              </div>
              <div className="font-mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>
                {formatMoney(kharisPaid, currency)}
              </div>
              <div className="font-mono t-dim" style={{ fontSize: 11, marginTop: 6 }}>
                TARGET SHARE: {formatMoney(kharisTarget, currency)}
              </div>
            </div>

            <div
              style={{
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                padding: 16,
              }}
            >
              <div className="font-mono t-muted" style={{ fontSize: 10, letterSpacing: '0.12em' }}>
                NADIA // SHARE ({nadiaRatio}%)
              </div>
              <div className="font-mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>
                {formatMoney(nadiaPaid, currency)}
              </div>
              <div className="font-mono t-dim" style={{ fontSize: 11, marginTop: 6 }}>
                TARGET SHARE: {formatMoney(nadiaTarget, currency)}
              </div>
            </div>

            <div
              style={{
                background: 'var(--settlement-bg)',
                border: '1px solid var(--settlement-border)',
                padding: 16,
              }}
            >
              <div className="font-mono t-cyan" style={{ fontSize: 10, letterSpacing: '0.12em' }}>
                NET MONTHLY SETTLEMENT
              </div>
              <div className="font-mono t-cyan" style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>
                {formatMoney(Math.abs(settlementDelta), currency)}
              </div>
              <div className="font-mono" style={{ fontSize: 11, marginTop: 6, color: 'var(--ink)' }}>
                {settlementDelta === 0
                  ? 'ALL BALANCED — NO TRANSFER NEEDED'
                  : settlementDelta > 0
                    ? 'NADIA → KHARIS TO SETTLE DIRECT SPEND'
                    : 'KHARIS → NADIA TO SETTLE DIRECT SPEND'}
              </div>
            </div>
          </div>

          <div
            className="font-mono t-dim"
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
            <span>TOTAL HOUSEHOLD SPEND (DEC): {formatMoney(totalFamilySpend, currency)}</span>
            <span>PAID FROM JOINT POOL: {formatMoney(jointPoolPaid, currency)}</span>
            <span>DIRECT OUT-OF-POCKET: {formatMoney(directShared, currency)}</span>
          </div>
        </div>
      </section>

      {/* RING-FENCED VAULTS & EMERGENCY RUNWAY */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <Shield size={14} className="t-volt" />
            <span>RING-FENCED VAULTS &amp; EMERGENCY RUNWAY</span>
          </div>
          <span className="panel-tag">
            TOTAL RESERVED:{' '}
            {formatMoney(
              vaults.reduce((acc, v) => acc + v.balance, 0),
              currency
            )}
          </span>
        </div>

        <div className="panel-body">
          <div className="grid-3">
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
                      <span className="font-mono t-dim" style={{ fontSize: 10 }}>
                        {v.code}
                      </span>
                      <span className={`font-mono ${accentClass}`} style={{ fontSize: 11, fontWeight: 700 }}>
                        {pct}%
                      </span>
                    </div>
                    <div className="font-display" style={{ fontSize: 22, fontWeight: 800 }}>
                      {v.name}
                    </div>
                    <div className={`font-mono ${accentClass}`} style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>
                      {formatMoney(v.balance, currency)}
                    </div>
                    <div className="font-mono t-dim" style={{ fontSize: 11, marginTop: 2 }}>
                      TARGET: {formatMoney(v.target, currency)}
                    </div>

                    <div style={{ marginTop: 12 }}>
                      <SegmentedBar percent={pct} accent={v.accent} segments={20} />
                    </div>
                    <p className="t-muted" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.45 }}>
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
                    <span className="font-mono t-dim" style={{ fontSize: 10 }}>
                      AUTO: +{formatMoney(v.monthlyContribution, currency, true)}/MO
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onDepositVault(v.id, depositStep)}
                    >
                      <Plus size={11} /> DEPOSIT {formatMoney(depositStep, currency, true)}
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
            <span>WALLETS DIRECTORY</span>
          </div>
          <span className="panel-tag">{wallets.length} WALLETS TRACKED</span>
        </div>
        <div className="panel-body">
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
                  <div className="font-mono" style={{ fontWeight: 600, fontSize: 12 }}>
                    {acc.name}
                  </div>
                  <div className="font-mono t-dim" style={{ fontSize: 10, marginTop: 3 }}>
                    {acc.institution} • {acc.kind} • OWNER: {acc.owner}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="font-mono" style={{ fontWeight: 700, fontSize: 15 }}>
                    {formatMoney(acc.balance, currency)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};
