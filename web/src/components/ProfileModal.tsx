import React, { useRef, useState } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import { ApiError, api } from '../api';
import { useI18n } from '../i18n';
import { Session } from '../session';

type Me = Session['me'];

const AVATAR_PX = 160;

/** Centre-crops the picked image to a small square JPEG so it fits in one request. */
async function toAvatar(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = AVATAR_PX;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS UNAVAILABLE');
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, AVATAR_PX, AVATAR_PX);
  return canvas.toDataURL('image/jpeg', 0.85);
}

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase() || '?';

export const Avatar: React.FC<{ name: string; src: string | null; size: number }> = ({ name, src, size }) =>
  src ? (
    <img
      src={src}
      alt=""
      className="block shrink-0 object-cover border border-border-strong"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center bg-volt-dim border border-volt text-volt font-mono font-bold"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.36)) }}
    >
      {initials(name)}
    </span>
  );

interface ProfileModalProps {
  me: Me;
  onClose: () => void;
  onSaved: (patch: Pick<Me, 'name' | 'avatar'>, message: string) => void;
}

const errorText = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : 'UNEXPECTED ERROR');

export const ProfileModal: React.FC<ProfileModalProps> = ({ me, onClose, onSaved }) => {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(me.name);
  const [avatar, setAvatar] = useState(me.avatar);
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const dirty = name.trim() !== me.name || avatar !== me.avatar;

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileError('');
    try {
      setAvatar(await toAvatar(file));
    } catch {
      setProfileError(t('profile.invalidImage'));
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const patch: { name?: string; avatar?: string | null } = {};
      if (name.trim() !== me.name) patch.name = name.trim();
      if (avatar !== me.avatar) patch.avatar = avatar;
      onSaved(await api.updateProfile(patch), t('profile.updated'));
      if (!current && !next && !confirm) onClose();
    } catch (err) {
      setProfileError(errorText(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next !== confirm) {
      setPasswordError(t('profile.passwordMismatch'));
      return;
    }
    setPasswordError('');
    setSavingPassword(true);
    try {
      await api.changePassword({ currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      setConfirm('');
      onSaved({ name: me.name, avatar: me.avatar }, t('profile.passwordChanged'));
      if (!dirty) onClose();
    } catch (err) {
      setPasswordError(errorText(err));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="drawer" role="dialog" aria-modal="true" aria-label={t('profile.aria')} onClick={(e) => e.stopPropagation()}>
        <div>
          <div className="drawer-head">
            <div>
              <div className="font-mono tabular-nums text-volt" style={{ fontSize: 10, letterSpacing: '0.14em' }}>
                {t('profile.headerTag', { member: me.member })}
              </div>
              <div className="font-display uppercase tracking-[0.03em]" style={{ fontSize: 24, fontWeight: 800 }}>
                {t('profile.title')}
              </div>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t('common.close')}>
              <X size={14} />
            </button>
          </div>

          <div className="drawer-body">
            <form onSubmit={saveProfile} className="flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <Avatar name={name || me.name} src={avatar} size={72} />
                <div className="flex flex-wrap gap-2">
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void pickPhoto(e)} />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
                    <Camera size={13} /> {avatar ? t('profile.changePhoto') : t('profile.uploadPhoto')}
                  </button>
                  {avatar && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAvatar(null)}>
                      <Trash2 size={13} /> {t('profile.remove')}
                    </button>
                  )}
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="profile-name">
                  {t('profile.name')}
                </label>
                <input
                  id="profile-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="profile-email">
                  {t('profile.email')}
                </label>
                <input id="profile-email" className="input input-mono" value={me.email} disabled />
              </div>
              {profileError && <div className="notice notice-vermilion font-mono tabular-nums">{profileError}</div>}
              <button type="submit" className="btn btn-primary self-start" disabled={!dirty || savingProfile || !name.trim()}>
                {savingProfile ? t('common.saving') : t('profile.saveProfile')}
              </button>
            </form>

            <form onSubmit={savePassword} className="flex flex-col gap-4 pt-5 border-t border-t-border">
              <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 10, letterSpacing: '0.14em' }}>
                {t('profile.changePassword')}
              </div>
              <div className="field">
                <label className="field-label" htmlFor="profile-current">
                  {t('profile.currentPassword')}
                </label>
                <input
                  id="profile-current"
                  className="input"
                  type="password"
                  autoComplete="current-password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  required
                />
              </div>
              <div className="field-row">
                <div className="field">
                  <label className="field-label" htmlFor="profile-new">
                    {t('profile.newPassword')}
                  </label>
                  <input
                    id="profile-new"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    value={next}
                    onChange={(e) => setNext(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="profile-confirm">
                    {t('profile.confirmNew')}
                  </label>
                  <input
                    id="profile-confirm"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                  />
                </div>
              </div>
              {passwordError && <div className="notice notice-vermilion font-mono tabular-nums">{passwordError}</div>}
              <button type="submit" className="btn btn-ghost self-start" disabled={savingPassword}>
                {savingPassword ? t('common.saving') : t('profile.changePassword')}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
