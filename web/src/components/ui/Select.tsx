import { Children, isValidElement, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search } from 'lucide-react';
import { useI18n } from '../../i18n';
import { usePopover } from './usePopover';

interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  onChange: (e: { target: { value: string } }) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  searchPlaceholder?: string;
}

function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

function collect(children: ReactNode, out: Option[]) {
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string; disabled?: boolean; children?: ReactNode }>(child)) return;
    if (child.type === 'option') {
      const label = textOf(child.props.children);
      out.push({ value: String(child.props.value ?? label), label, disabled: child.props.disabled });
    } else {
      collect(child.props.children, out);
    }
  });
}

/** Searchable combobox with the same contract as a native <select> with <option> children. */
export function Select({ value, onChange, children, className = '', disabled, searchPlaceholder }: SelectProps) {
  const { t } = useI18n();
  const options = useMemo(() => {
    const out: Option[] = [];
    collect(children, out);
    return out;
  }, [children]);

  const { open, setOpen, close, style, triggerRef, popRef } = usePopover(200, 280);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCursor(Math.max(0, options.findIndex((o) => o.value === value)));
    // options/value intentionally read only at open time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    listRef.current?.querySelector('[data-cursor="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [cursor, open]);

  const pick = (o: Option | undefined) => {
    if (!o || o.disabled) return;
    if (o.value !== value) onChange({ target: { value: o.value } });
    close();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(filtered.length - 1, c + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(filtered[cursor]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      close(false);
    }
  };

  const small = className.includes('select-sm');

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        className={`select combo-trigger ${className} ${open ? 'open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{selected?.label ?? '—'}</span>
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            className={`fixed z-300 [box-sizing:border-box] flex flex-col bg-surface border border-border-strong border-t-2 border-t-volt [box-shadow:0_16px_40px_rgba(0,0,0,0.35)] animate-[modal-in_0.12s_ease-out] combo-pop ${small ? 'combo-pop-sm' : ''}`}
            style={style}
            onKeyDown={onKey}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 py-0 px-2.75 h-(--control-h) shrink-0 border-b border-b-border text-ink-3 [&_input]:flex-1 [&_input]:min-w-0 [&_input]:[background:none] [&_input]:border-0 [&_input]:outline-none [&_input]:text-ink [&_input]:font-sans [&_input]:text-[13px] [&_input::placeholder]:text-ink-3">
              <Search size={13} />
              <input
                autoFocus
                value={query}
                placeholder={searchPlaceholder ?? t('select.search')}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCursor(0);
                }}
              />
            </div>
            <div className="overflow-y-auto max-h-[232px] p-1" role="listbox" ref={listRef}>
              {filtered.length === 0 && <div className="py-3.5 px-2 text-center font-mono text-[10px] tracking-[0.1em] text-ink-3">{t('select.noMatch')}</div>}
              {filtered.map((o, i) => (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={o.value === value}
                  data-cursor={i === cursor}
                  disabled={o.disabled}
                  className="flex items-center justify-between gap-2.5 w-full min-h-8 py-0 px-2 [background:none] border-0 border-l-2 border-l-transparent text-ink-2 font-mono text-[12px] text-left cursor-pointer data-[cursor=true]:bg-surface-3 data-[cursor=true]:text-ink data-[cursor=true]:border-l-volt aria-selected:text-ink [&_svg]:text-volt [&_svg]:shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                  onMouseEnter={() => setCursor(i)}
                  onClick={() => pick(o)}
                >
                  <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{o.label}</span>
                  {o.value === value && <Check size={13} />}
                </button>
              ))}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
