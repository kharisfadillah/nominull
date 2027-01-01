import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../../i18n';
import { usePopover } from './usePopover';

interface DateInputProps {
  /** ISO date, YYYY-MM-DD */
  value: string;
  onChange: (e: { target: { value: string } }) => void;
  className?: string;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
}

const MONTHS_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTHS_ID = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
const DOW_KEYS = [
  'date.dow.0',
  'date.dow.1',
  'date.dow.2',
  'date.dow.3',
  'date.dow.4',
  'date.dow.5',
  'date.dow.6',
] as const;

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function parse(v: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
}

function todayIso() {
  const t = new Date();
  return iso(t.getFullYear(), t.getMonth(), t.getDate());
}

export function DateInput({ value, onChange, className = '', disabled, min, max }: DateInputProps) {
  const { locale, t } = useI18n();
  const months = locale === 'ID' ? MONTHS_ID : MONTHS_EN;
  const { open, setOpen, close, style, triggerRef, popRef } = usePopover(264, 330);
  const sel = parse(value);
  const today = todayIso();
  const [view, setView] = useState(() => {
    const p = sel ?? parse(today)!;
    return { y: p.y, m: p.m };
  });

  useEffect(() => {
    if (!open) return;
    const p = parse(value) ?? parse(todayIso())!;
    setView({ y: p.y, m: p.m });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const shift = (delta: number) =>
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const lead = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const cells: { date: string; day: number; outside: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(view.y, view.m, 1 - lead + i);
    cells.push({
      date: iso(d.getFullYear(), d.getMonth(), d.getDate()),
      day: d.getDate(),
      outside: d.getMonth() !== view.m,
    });
  }
  const blocked = (d: string) => Boolean((min && d < min) || (max && d > max));

  const pick = (d: string) => {
    if (blocked(d)) return;
    onChange({ target: { value: d } });
    close();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        className={`input date-trigger ${className} ${open ? 'open' : ''}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={sel ? '' : 'date-placeholder'}>
          {sel ? `${pad(sel.d)} ${months[sel.m]} ${sel.y}` : t('date.pick')}
        </span>
        <CalendarDays size={14} />
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            className="fixed z-300 [box-sizing:border-box] flex flex-col bg-surface border border-border-strong border-t-2 border-t-volt [box-shadow:0_16px_40px_rgba(0,0,0,0.35)] animate-[modal-in_0.12s_ease-out] p-2.5 overflow-y-auto"
            role="dialog"
            aria-label={t('date.choose')}
            style={style}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                close();
              }
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <button type="button" className="inline-flex items-center justify-center w-7 h-7 [background:none] border border-border-strong text-ink-2 cursor-pointer hover:text-ink hover:border-volt" aria-label={t('date.prevMonth')} onClick={() => shift(-1)}>
                <ChevronLeft size={14} />
              </button>
              <div className="font-display text-[17px] font-bold tracking-[0.06em] text-ink [&_span]:text-ink-3">
                {months[view.m]} <span>{view.y}</span>
              </div>
              <button type="button" className="inline-flex items-center justify-center w-7 h-7 [background:none] border border-border-strong text-ink-2 cursor-pointer hover:text-ink hover:border-volt" aria-label={t('date.nextMonth')} onClick={() => shift(1)}>
                <ChevronRight size={14} />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {DOW_KEYS.map((key) => (
                <div key={key} className="h-5.5 flex items-center justify-center font-mono text-[9px] tracking-[0.08em] text-ink-3">
                  {t(key)}
                </div>
              ))}
              {cells.map((c) => (
                <button
                  key={c.date}
                  type="button"
                  disabled={blocked(c.date)}
                  className={`h-8 [background:none] border border-transparent text-ink font-mono text-[12px] cursor-pointer [&.outside:not(.today):not(.selected)]:text-ink-3 [&.outside:not(.selected):not(:disabled)]:opacity-60 [&:hover:not(:disabled)]:bg-surface-3 [&:hover:not(:disabled)]:border-border-strong [&.today]:border-volt [&.today:not(.selected)]:text-volt [&.selected]:bg-volt [&.selected]:border-volt [&.selected]:text-volt-ink [&.selected]:font-bold [&.selected:not(:disabled)]:opacity-100 [&.selected:hover:not(:disabled)]:!bg-volt [&.selected:hover:not(:disabled)]:!border-volt [&.selected:hover:not(:disabled)]:text-volt-ink [&.selected:hover:not(:disabled)]:font-bold [&.selected:hover:not(:disabled)]:opacity-100 disabled:opacity-25 disabled:cursor-not-allowed ${c.outside ? 'outside' : ''} ${c.date === today ? 'today' : ''} ${
                    c.date === value ? 'selected' : ''
                  }`}
                  onClick={() => pick(c.date)}
                >
                  {c.day}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-t-border font-mono text-[10px] tracking-[0.06em] text-ink-3">
              <span>{sel ? value : t('date.noDate')}</span>
              <button type="button" className="[background:none] border-0 py-1 px-0 text-volt font-mono text-[10px] font-semibold tracking-[0.1em] cursor-pointer" disabled={blocked(today)} onClick={() => pick(today)}>
                {t('date.today')}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
