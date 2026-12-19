import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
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

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DOW = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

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
          {sel ? `${pad(sel.d)} ${MONTHS[sel.m]} ${sel.y}` : 'PICK A DATE'}
        </span>
        <CalendarDays size={14} />
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            className="popover dp-pop"
            role="dialog"
            aria-label="Choose date"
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
            <div className="dp-head">
              <button type="button" className="dp-nav" aria-label="Previous month" onClick={() => shift(-1)}>
                <ChevronLeft size={14} />
              </button>
              <div className="dp-title">
                {MONTHS[view.m]} <span>{view.y}</span>
              </div>
              <button type="button" className="dp-nav" aria-label="Next month" onClick={() => shift(1)}>
                <ChevronRight size={14} />
              </button>
            </div>
            <div className="dp-grid">
              {DOW.map((d) => (
                <div key={d} className="dp-dow">
                  {d}
                </div>
              ))}
              {cells.map((c) => (
                <button
                  key={c.date}
                  type="button"
                  disabled={blocked(c.date)}
                  className={`dp-day ${c.outside ? 'outside' : ''} ${c.date === today ? 'today' : ''} ${
                    c.date === value ? 'selected' : ''
                  }`}
                  onClick={() => pick(c.date)}
                >
                  {c.day}
                </button>
              ))}
            </div>
            <div className="dp-foot">
              <span>{sel ? value : 'NO DATE'}</span>
              <button type="button" className="dp-today" disabled={blocked(today)} onClick={() => pick(today)}>
                TODAY
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
