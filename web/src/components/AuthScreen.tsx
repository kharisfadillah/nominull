import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../api';
import { BrandMark } from './BrandMark';

interface AuthScreenProps {
  onAuthenticated: () => void | Promise<void>;
}

type Mode = 'SIGN_IN' | 'REGISTER';

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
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
      setError(err instanceof Error ? err.message : 'UNEXPECTED ERROR');
      setBusy(false);
    }
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
  };

  return (
    <div className="auth-screen">
      <div className="auth-card corner-ticks">
        <div className="auth-brand">
          <BrandMark size={40} />
          <span className="brand-title" style={{ textTransform: 'none', letterSpacing: '0.02em' }}>
            Nomi<span className="t-volt">Null</span>
          </span>
        </div>

        <div className="pill-group auth-tabs">
          <button
            type="button"
            className={`pill-btn ${mode === 'SIGN_IN' ? 'active' : ''}`}
            onClick={() => switchMode('SIGN_IN')}
          >
            SIGN IN
          </button>
          <button
            type="button"
            className={`pill-btn ${mode === 'REGISTER' ? 'active' : ''}`}
            onClick={() => switchMode('REGISTER')}
          >
            CREATE ACCOUNT
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {mode === 'REGISTER' && (
            <div className="field">
              <label className="field-label" htmlFor="auth-name">YOUR NAME</label>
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
            <label className="field-label" htmlFor="auth-email">EMAIL</label>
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
              PASSWORD{mode === 'REGISTER' ? ' (MIN. 8 CHARACTERS)' : ''}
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
              <label className="field-label" htmlFor="auth-invite">INVITE CODE (TO JOIN A HOUSEHOLD)</label>
              <input
                id="auth-invite"
                className="input input-mono"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                autoComplete="off"
                maxLength={32}
                placeholder="LEAVE EMPTY TO START A NEW HOUSEHOLD"
              />
            </div>
          )}

          {error && <div className="notice notice-vermilion font-mono" role="alert">{error}</div>}

          <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
            {busy ? 'PLEASE WAIT…' : mode === 'SIGN_IN' ? 'SIGN IN' : 'CREATE ACCOUNT'}
            {!busy && <ArrowRight size={14} />}
          </button>
        </form>
      </div>
    </div>
  );
};
