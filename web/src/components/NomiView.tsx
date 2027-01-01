import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Send, Sparkles, TriangleAlert, X } from 'lucide-react';
import { Transaction } from '../types';
import { useI18n } from '../i18n';
import { formatMoney } from '../utils/format';
import { NomiContext, askNomi, buildInsights } from '../utils/nomi';
import { TODAY } from '../utils/finance';
import { api } from '../api';
import { useSession } from '../session';

interface NomiViewProps extends NomiContext {
  onConfirm: (tx: Omit<Transaction, 'id'>) => Promise<string | null>;
  messages: NomiMessage[];
  setMessages: React.Dispatch<React.SetStateAction<NomiMessage[]>>;
  /** 'float' renders only the chat, sized for the floating panel */
  variant?: 'page' | 'float';
  onClose?: () => void;
}

export interface NomiMessage {
  id: number;
  from: 'USER' | 'NOMI';
  text: string;
  refs?: string[];
  draft?: Omit<Transaction, 'id'>;
  draftState?: 'PENDING' | 'SAVED' | 'DISCARDED';
}

const SUGGESTION_KEYS = [
  'nomi.suggestion.1',
  'nomi.suggestion.2',
  'nomi.suggestion.3',
  'nomi.suggestion.4',
  'nomi.suggestion.5',
] as const;

export const NOMI_GREETING: NomiMessage[] = [
  {
    id: 0,
    from: 'NOMI',
    text: '',
  },
];

const nextId = { current: 1 };

export const NomiView: React.FC<NomiViewProps> = ({
  onConfirm,
  messages,
  setMessages,
  variant = 'page',
  onClose,
  ...ctx
}) => {
  const { t } = useI18n();
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const { aiEnabled, me } = useSession();
  const endRef = useRef<HTMLDivElement>(null);

  const insights = useMemo(
    () => buildInsights(ctx),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx.transactions, ctx.budgets, ctx.currency, ctx.locale]
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  // Built-in keyword rules: used when the server has no AI key or the AI provider fails.
  const localReply = (text: string): Omit<NomiMessage, 'id'> => {
    const reply = askNomi(text, ctx);
    return {
      from: 'NOMI',
      text: reply.text,
      refs: reply.kind === 'ANSWER' ? reply.refs : undefined,
      draft: reply.kind === 'DRAFT' ? { ...reply.draft, member: me.member } : undefined,
      draftState: reply.kind === 'DRAFT' ? 'PENDING' : undefined,
    };
  };

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || thinking) return;
    setInput('');
    setMessages((prev) => [...prev, { id: nextId.current++, from: 'USER', text }]);

    let answer: Omit<NomiMessage, 'id'>;
    if (!aiEnabled) {
      answer = localReply(text);
    } else {
      setThinking(true);
      try {
        const history = [...messages.slice(1), { from: 'USER' as const, text }].slice(-12).map((m) => ({
          role: m.from === 'USER' ? ('user' as const) : ('assistant' as const),
          content: m.text.slice(0, 2000),
        }));
        const reply = await api.nomiChat(TODAY, history);
        answer =
          reply.kind === 'FALLBACK'
            ? localReply(text)
            : {
                from: 'NOMI',
                text: reply.text,
                draft: reply.kind === 'DRAFT' ? reply.draft : undefined,
                draftState: reply.kind === 'DRAFT' ? 'PENDING' : undefined,
              };
      } catch {
        answer = localReply(text);
      }
      setThinking(false);
    }
    setMessages((prev) => [...prev, { ...answer, id: nextId.current++ }]);
  };

  const resolveDraft = async (id: number, save: boolean) => {
    const msg = messages.find((m) => m.id === id);
    if (!msg?.draft) return;
    const error = save ? await onConfirm(msg.draft) : null;
    setMessages((prev) => [
      ...prev.map((m) =>
        m.id === id ? { ...m, draftState: error ? 'PENDING' : save ? 'SAVED' : 'DISCARDED' } : m
      ) as NomiMessage[],
      ...(error ? [{ id: nextId.current++, from: 'NOMI' as const, text: error }] : []),
    ]);
  };

  const chat = (
      <section className={`panel nomi-chat ${variant === 'float' ? 'nomi-float' : 'corner-ticks'}`}>
        <div className="panel-header">
          <div className="panel-title">
            <Sparkles size={14} className="text-volt" />
            <span>{t('nomi.assistantTitle')}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="panel-tag">
              {aiEnabled ? t('nomi.aiModel') : variant === 'float' ? t('nomi.rulesShort') : t('nomi.rulesLong')}
            </span>
            {onClose && (
              <button type="button" className="btn btn-ghost btn-sm w-(--control-h-sm) pl-0 pr-0" aria-label={t('nomi.closeAria')} onClick={onClose}>
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        <div className="h-[52vh] overflow-y-auto p-4 flex flex-col gap-3.5 mobile:h-[46vh] [.nomi-float_&]:flex-1 [.nomi-float_&]:h-auto [.nomi-float_&]:min-h-0">
          {messages.map((m) => {
            const text = m.id === 0 ? t('nomi.greeting') : m.text;
            return (
              <div key={m.id} className={`flex flex-col gap-1 max-w-[86%] [&.from-user]:self-end [&.from-user]:items-end ${m.from === 'USER' ? 'from-user' : 'from-nomi'}`}>
                <div className="font-mono tabular-nums text-[9px] tracking-[0.14em] text-ink-3">{m.from === 'USER' ? t('nomi.you') : t('nomi.nomimin')}</div>
                <div className="py-2.5 px-3 border border-border bg-surface-2 text-[13px] leading-[1.5] flex flex-col gap-2 [&_p]:m-0 [.from-user_&]:border-volt [.from-user_&]:bg-surface-3">
                  {text.split('\n').map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                  {m.refs && m.refs.length > 0 && (
                    <div className="font-mono tabular-nums flex flex-wrap gap-1 text-[10px] text-ink-2 [&_span]:py-0.5 [&_span]:px-1.5 [&_span]:border [&_span]:border-border">
                      {m.refs.map((r) => (
                        <span key={r}>{r}</span>
                      ))}
                    </div>
                  )}
                  {m.draft && (
                    <div className="flex flex-col gap-2.5 p-3 border border-border-strong bg-bg">
                      <div className="font-mono tabular-nums flex justify-between items-center text-[15px] font-bold">
                        <span className={`chip ${m.draft.type === 'INCOME' ? 'chip-volt' : 'chip-vermilion'}`}>
                          {m.draft.type === 'INCOME' ? t('common.income') : t('common.expense')}
                        </span>
                        <span className={m.draft.type === 'INCOME' ? 't-volt' : 't-vermilion'}>
                          {m.draft.type === 'INCOME' ? '+' : '-'}
                          {formatMoney(m.draft.amount, ctx.currency)}
                        </span>
                      </div>
                      <dl className="font-mono tabular-nums grid grid-cols-[auto_minmax(0,1fr)] gap-y-1 gap-x-3.5 m-0 text-[11px] [&_dt]:text-ink-3 [&_dt]:text-[10px] [&_dt]:tracking-[0.08em] [&_dd]:m-0">
                        <dt>{t('common.description')}</dt>
                        <dd>{m.draft.title}</dd>
                        <dt>{t('common.category')}</dt>
                        <dd>{m.draft.category}</dd>
                        <dt>{t('common.wallet')}</dt>
                        <dd>{m.draft.account}</dd>
                        <dt>{t('common.date')}</dt>
                        <dd>{m.draft.date}</dd>
                      </dl>
                      {m.draftState === 'PENDING' ? (
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => resolveDraft(m.id, true)}>
                            <Check size={12} /> {t('nomi.confirmSave')}
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => resolveDraft(m.id, false)}>
                            <X size={12} /> {t('nomi.discard')}
                          </button>
                        </div>
                      ) : (
                        <span className={`chip ${m.draftState === 'SAVED' ? 'chip-volt' : ''}`}>
                          {m.draftState === 'SAVED' ? t('nomi.savedToLedger') : t('nomi.discarded')}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {thinking && (
            <div className="from-nomi flex flex-col gap-1 max-w-[86%] [&.from-user]:self-end [&.from-user]:items-end">
              <div className="font-mono tabular-nums text-[9px] tracking-[0.14em] text-ink-3">{t('nomi.nomimin')}</div>
              <div className="font-mono tabular-nums text-ink-3 py-2.5 px-3 border border-border bg-surface-2 text-[13px] leading-[1.5] flex flex-col gap-2 [&_p]:m-0 [.from-user_&]:border-volt [.from-user_&]:bg-surface-3">{t('nomi.thinking')}</div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="flex gap-1.5 py-2.5 px-4 overflow-x-auto border-t border-t-border [.nomi-float_&]:flex-nowrap [.nomi-float_&]:overflow-x-auto [.nomi-float_&]:[scrollbar-width:none]">
          {SUGGESTION_KEYS.map((key) => {
            const s = t(key);
            return (
              <button key={key} type="button" className="font-mono tabular-nums shrink-0 py-1.5 px-2.25 text-[10px] bg-transparent border border-border-strong text-ink-2 cursor-pointer whitespace-nowrap hover:text-volt hover:border-volt [.nomi-float_&]:shrink-0 [.nomi-float_&]:whitespace-nowrap" onClick={() => send(s)}>
                {s}
              </button>
            );
          })}
        </div>

        <form
          className="nomi-input flex gap-2 py-3 px-4 border-t border-t-border"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input
            className="input"
            placeholder={t('nomi.placeholder')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" aria-label={t('nomi.sendAria')} disabled={thinking}>
            <Send size={14} />
          </button>
        </form>
      </section>
  );

  if (variant === 'float') return chat;

  return (
    <div className="grid-2 nomi-layout">
      {chat}

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title">
            <TriangleAlert size={14} className="text-amber" />
            <span>{t('nomi.insightsTitle')}</span>
          </div>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {insights.length === 0 && (
            <div className="font-mono tabular-nums text-ink-3" style={{ fontSize: 11 }}>
              {t('nomi.notEnoughData')}
            </div>
          )}
          {insights.map((insight, idx) => (
            <div
              key={`${insight.level}-${idx}`}
              className={`notice ${insight.level === 'vermilion' ? 'notice-vermilion' : insight.level === 'amber' ? 'notice-amber' : ''}`}
            >
              {insight.text}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
