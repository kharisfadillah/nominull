import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../api';
import { useI18n } from '../i18n';
import { BrandMark } from './BrandMark';

interface AuthScreenProps {
  onAuthenticated: () => void | Promise<void>;
}

type Mode = 'SIGN_IN' | 'REGISTER';

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const { locale, setLocale, t } = useI18n();
  const [mode, setMode] = useState<Mode>('SIGN_IN');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === 'SIGN_IN') await api.login({ email, password });
      else await api.register({ name, email, password, inviteCode: inviteCode.trim() || undefined });
      await onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.unexpectedError'));
      setBusy(false);
    }
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
  };

  return (
    <div className="min-h-dvh flex items-center justify-center py-6 px-4">
      <div className="corner-ticks relative w-full max-w-[400px] bg-surface border border-border-strong pt-7 px-6 pb-6">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <BrandMark size={40} />
            <span className="font-display text-[28px] font-extrabold leading-none tracking-[0.08em] text-ink" style={{ textTransform: 'none', letterSpacing: '0.02em' }}>
              Nomi<span className="text-volt">Null</span>
            </span>
          </div>
          <div className="grid grid-cols-[1fr_1fr] border border-border bg-surface-2 w-[72px] shrink-0" role="group" aria-label={t('nav.language')}>
            <button
              type="button"
              className={`py-1 px-0 font-mono text-[10px] font-semibold bg-transparent border-0 text-ink-2 cursor-pointer [&.active]:bg-surface-3 [&.active]:text-volt ${locale === 'EN' ? 'active' : ''}`}
              onClick={() => setLocale('EN')}
              aria-pressed={locale === 'EN'}
            >
              EN
            </button>
            <button
              type="button"
              className={`py-1 px-0 font-mono text-[10px] font-semibold bg-transparent border-0 text-ink-2 cursor-pointer [&.active]:bg-surface-3 [&.active]:text-volt ${locale === 'ID' ? 'active' : ''}`}
              onClick={() => setLocale('ID')}
              aria-pressed={locale === 'ID'}
            >
              ID
            </button>
          </div>
        </div>

        <div className="pill-group auth-tabs flex mb-5">
          <button
            type="button"
            className={`pill-btn ${mode === 'SIGN_IN' ? 'active' : ''}`}
            onClick={() => switchMode('SIGN_IN')}
          >
            {t('auth.signIn')}
          </button>
          <button
            type="button"
            className={`pill-btn ${mode === 'REGISTER' ? 'active' : ''}`}
            onClick={() => switchMode('REGISTER')}
          >
            {t('auth.createAccount')}
          </button>
        </div>

        <form className="flex flex-col gap-3.5" onSubmit={submit}>
          {mode === 'REGISTER' && (
            <div className="field">
              <label className="field-label" htmlFor="auth-name">{t('auth.yourName')}</label>
              <input
                id="auth-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                maxLength={60}
                required
                autoFocus
              />
            </div>
          )}
          <div className="field">
            <label className="field-label" htmlFor="auth-email">{t('auth.email')}</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              autoFocus={mode === 'SIGN_IN'}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="auth-password">
              {t('auth.password')}{mode === 'REGISTER' ? t('auth.passwordMin') : ''}
            </label>
            <input
              id="auth-password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'SIGN_IN' ? 'current-password' : 'new-password'}
              minLength={mode === 'REGISTER' ? 8 : undefined}
              required
            />
          </div>
          {mode === 'REGISTER' && (
            <div className="field">
              <label className="field-label" htmlFor="auth-invite">{t('auth.inviteCode')}</label>
              <input
                id="auth-invite"
                className="input input-mono"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                autoComplete="off"
                maxLength={32}
                placeholder={t('auth.invitePlaceholder')}
              />
            </div>
          )}

          {error && <div className="notice notice-vermilion font-mono tabular-nums" role="alert">{error}</div>}

          <button type="submit" className="btn btn-primary justify-center mt-1" disabled={busy}>
            {busy ? t('auth.pleaseWait') : mode === 'SIGN_IN' ? t('auth.signIn') : t('auth.createAccount')}
            {!busy && <ArrowRight size={14} />}
          </button>
        </form>
      </div>
    </div>
  );
};
