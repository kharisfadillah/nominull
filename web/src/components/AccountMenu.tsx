import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, LogOut, UserRound } from 'lucide-react';
import { useI18n } from '../i18n';
import { Avatar } from './ProfileModal';
import { usePopover } from './ui/usePopover';

interface AccountMenuProps {
  me: { name: string; email: string; avatar: string | null };
  onProfile: () => void;
  onSignOut: () => void;
}

const ITEM =
  'flex items-center gap-2.5 w-full min-h-9 py-0 px-2 [background:none] border-0 border-l-2 border-l-transparent text-ink-2 font-mono text-[12px] tracking-[0.08em] text-left cursor-pointer outline-none hover:bg-surface-3 hover:text-ink hover:border-l-volt focus-visible:bg-surface-3 focus-visible:text-ink focus-visible:border-l-volt [&_svg]:shrink-0';

/** Header account button: opens a menu with the profile and sign-out actions. */
export function AccountMenu({ me, onProfile, onSignOut }: AccountMenuProps) {
  const { t } = useI18n();
  const { open, setOpen, close, style, triggerRef, popRef } = usePopover(220, 150, 'end');

  useEffect(() => {
    if (open) popRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
  }, [open, popRef]);

  const run = (action: () => void) => {
    close();
    action();
  };

  const onKey = (e: React.KeyboardEvent) => {
    const items = Array.from(popRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      items[(i + step + items.length) % items.length]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      // Not prevented: focus returns to the button first, so Tab continues from there.
      close();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        className={`btn btn-ghost pl-1.5 ${open ? 'border-volt' : ''}`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (!open && e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
          }
        }}
        title={t('account.title', { email: me.email })}
      >
        <Avatar name={me.name} src={me.avatar} size={22} />
        <span className="btn-label max-w-[140px] truncate">{me.name.toUpperCase()}</span>
        <ChevronDown size={12} className={`btn-label opacity-65 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            role="menu"
            aria-label={t('account.menuAria')}
            className="fixed z-300 [box-sizing:border-box] flex flex-col bg-surface border border-border-strong border-t-2 border-t-volt [box-shadow:0_16px_40px_rgba(0,0,0,0.35)] animate-[modal-in_0.12s_ease-out]"
            style={style}
            onKeyDown={onKey}
          >
            <div className="py-2.5 px-3 border-b border-b-border min-w-0">
              <div className="font-display text-[15px] font-bold tracking-[0.04em] uppercase text-ink truncate">{me.name}</div>
              <div className="font-mono text-[10px] tracking-[0.06em] text-ink-3 truncate">{me.email}</div>
            </div>
            <div className="p-1">
              <button type="button" role="menuitem" className={ITEM} onClick={() => run(onProfile)}>
                <UserRound size={13} /> {t('account.profile')}
              </button>
              <button
                type="button"
                role="menuitem"
                className={`${ITEM} hover:[&_svg]:text-vermilion focus-visible:[&_svg]:text-vermilion`}
                onClick={() => run(onSignOut)}
              >
                <LogOut size={13} /> {t('account.signOut')}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
