import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Send, Sparkles, TriangleAlert, X } from 'lucide-react';
import { Transaction } from '../types';
import { formatMoney } from '../utils/format';
import { NomiContext, askNomi, buildInsights } from '../utils/nomi';

interface NomiViewProps extends NomiContext {
  onConfirm: (tx: Omit<Transaction, 'id'>) => string | null;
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

const SUGGESTIONS = [
  'Catat makan siang 35rb pakai GoPay',
  'Berapa total pengeluaran kopi bulan ini?',
  'Sisa budget dining tinggal berapa?',
  'Saldo BCA berapa?',
  'Insight bulan ini',
];

export const NOMI_GREETING: NomiMessage[] = [
  {
    id: 0,
    from: 'NOMI',
    text: 'I am Nomimin. Ask about your numbers or tell me a transaction to record. I understand Indonesian and English.',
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
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const insights = useMemo(
    () => buildInsights(ctx),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx.transactions, ctx.budgets, ctx.currency]
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const reply = askNomi(text, ctx);
    setMessages((prev) => [
      ...prev,
      { id: nextId.current++, from: 'USER', text },
      {
        id: nextId.current++,
        from: 'NOMI',
        text: reply.text,
        refs: reply.kind === 'ANSWER' ? reply.refs : undefined,
        draft: reply.kind === 'DRAFT' ? reply.draft : undefined,
        draftState: reply.kind === 'DRAFT' ? 'PENDING' : undefined,
      },
    ]);
    setInput('');
  };

  const resolveDraft = (id: number, save: boolean) => {
    const msg = messages.find((m) => m.id === id);
    if (!msg?.draft) return;
    const error = save ? onConfirm(msg.draft) : null;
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
            <Sparkles size={14} className="t-volt" />
            <span>NOMIMIN // ASSISTANT</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="panel-tag">{variant === 'float' ? 'DEMO' : 'DESIGN DEMO — LOCAL RULES'}</span>
            {onClose && (
              <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Close Nomimin" onClick={onClose}>
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        <div className="nomi-thread">
          {messages.map((m) => (
            <div key={m.id} className={`nomi-msg ${m.from === 'USER' ? 'from-user' : 'from-nomi'}`}>
              <div className="font-mono nomi-msg-who">{m.from === 'USER' ? 'YOU' : 'NOMIMIN'}</div>
              <div className="nomi-bubble">
                {m.text.split('\n').map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
                {m.refs && m.refs.length > 0 && (
                  <div className="nomi-refs font-mono">
                    {m.refs.map((r) => (
                      <span key={r}>{r}</span>
                    ))}
                  </div>
                )}
                {m.draft && (
                  <div className="nomi-draft">
                    <div className="nomi-draft-head font-mono">
                      <span className={`chip ${m.draft.type === 'INCOME' ? 'chip-volt' : 'chip-vermilion'}`}>
                        {m.draft.type}
                      </span>
                      <span className={m.draft.type === 'INCOME' ? 't-volt' : 't-vermilion'}>
                        {m.draft.type === 'INCOME' ? '+' : '-'}
                        {formatMoney(m.draft.amount, ctx.currency)}
                      </span>
                    </div>
                    <dl className="nomi-draft-grid font-mono">
                      <dt>DESCRIPTION</dt>
                      <dd>{m.draft.title}</dd>
                      <dt>CATEGORY</dt>
                      <dd>{m.draft.category}</dd>
                      <dt>WALLET</dt>
                      <dd>{m.draft.account}</dd>
                      <dt>DATE</dt>
                      <dd>{m.draft.date}</dd>
                    </dl>
                    {m.draftState === 'PENDING' ? (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => resolveDraft(m.id, true)}>
                          <Check size={12} /> CONFIRM &amp; SAVE
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => resolveDraft(m.id, false)}>
                          <X size={12} /> DISCARD
                        </button>
                      </div>
                    ) : (
                      <span className={`chip ${m.draftState === 'SAVED' ? 'chip-volt' : ''}`}>
                        {m.draftState === 'SAVED' ? 'SAVED TO LEDGER' : 'DISCARDED'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <div className="nomi-suggestions">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" className="nomi-chip font-mono" onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>

        <form
          className="nomi-input"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input
            className="input"
            placeholder='Ask or record, e.g. "Catat bensin 150rb tunai"'
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" aria-label="Send">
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
            <TriangleAlert size={14} className="t-amber" />
            <span>INSIGHTS &amp; EARLY WARNINGS</span>
          </div>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {insights.length === 0 && (
            <div className="font-mono t-dim" style={{ fontSize: 11 }}>
              NOT ENOUGH DATA YET
            </div>
          )}
          {insights.map((line) => (
            <div
              key={line}
              className={`notice ${line.startsWith('EARLY WARNING') || line.startsWith('Over') ? 'notice-vermilion' : line.startsWith('Near') ? 'notice-amber' : ''}`}
            >
              {line}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
