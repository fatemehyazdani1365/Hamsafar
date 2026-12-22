'use client';

import { useState, useRef, useEffect } from 'react';
import { ChatIcon, SparkIcon } from './icons';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
}

export default function ChatWidget({ tripId, tripName }: { tripId?: string; tripName?: string }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([
        {
          role: 'assistant',
          content:
            tripName
              ? `سلام! من دستیار هوشمندِ همسفرم. درباره هزینه‌های «${tripName}»، بدهی هر نفر یا هر چیز دیگری بپرس.`
              : 'سلام! من دستیار هوشمندِ همسفرم. هر سؤالی درباره سفر یا تقسیم هزینه داری بپرس.',
        },
      ]);
    }
  }, [open, tripName]);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [messages, busy, open]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    const next = [...messages, { role: 'user' as const, content: text }];
    setMessages(next);
    setBusy(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          tripId: tripId || null,
          history: next.slice(0, -1).slice(-8),
        }),
      });
      const data = await res.json();
      setMessages([
        ...next,
        {
          role: 'assistant',
          content: data.reply || data.error || 'پاسخی دریافت نشد، دوباره تلاش کن.',
        },
      ]);
    } catch {
      setMessages([...next, { role: 'assistant', content: 'ارتباط با دستیار برقرار نشد. دوباره تلاش کن.' }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {open && (
        <div className="chat-panel">
          <div className="chat-head">
            <SparkIcon className="sh" />
            <div className="title">دستیار همسفر</div>
            <button onClick={() => setOpen(false)} aria-label="بستن" style={{ display: 'grid', placeItems: 'center' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="chat-body" ref={bodyRef}>
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role === 'user' ? 'user' : 'ai'}`}>
                {m.content}
              </div>
            ))}
            {busy && (
              <div className="typing">
                <span></span>
                <span></span>
                <span></span>
              </div>
            )}
          </div>
          <div className="chat-input-row">
            <input
              className="input"
              value={input}
              placeholder="سؤالت را بنویس..."
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
              disabled={busy}
            />
            <button className="btn btn-primary btn-sm" onClick={send} disabled={busy || !input.trim()}>
              ارسال
            </button>
          </div>
        </div>
      )}
      <button className="chat-fab" onClick={() => setOpen((o) => !o)} aria-label="دستیار هوشمند">
        <ChatIcon />
      </button>
    </>
  );
}
