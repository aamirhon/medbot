import { useEffect, useState, useRef } from 'react';
import { StaffBottomNav } from '../StaffPanel';
import { apiFetch } from '../../api';

interface StaffEscalationsProps {
  telegramId: number;
}

interface Escalation {
  id: number;
  client_telegram_id: number;
  client_username: string;
  original_message: string;
  ai_summary: string;
  created_at: string;
  status: string;
}

export function StaffEscalations({ telegramId }: StaffEscalationsProps) {
  const [escalations, setEscalations] = useState<Escalation[] | null>(null);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const load = () => {
    apiFetch('/staff/escalations')
      .then(r => r.json())
      .catch(() => [])
      .then(setEscalations);
  };

  useEffect(() => { load(); }, [telegramId]);

  const openReply = (id: number) => {
    setReplyingTo(id);
    setReplyText('');
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const cancelReply = () => {
    setReplyingTo(null);
    setReplyText('');
  };

  const sendReply = async (esc: Escalation) => {
    if (!replyText.trim() || sending) return;
    setSending(true);
    try {
      const res = await apiFetch(`/staff/escalations/${esc.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reply: replyText.trim(),
          operator_telegram_id: telegramId,
        }),
      });
      if (res.ok) {
        setReplyingTo(null);
        setReplyText('');
        load(); // refresh list
      }
    } catch {
      // silently fail
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="app">
      <div className="header">
        <span className="header-title">Вопросы</span>
        {escalations != null && escalations.length > 0 && (
          <span style={{
            fontSize: 13, fontWeight: 700, color: '#fff',
            background: 'var(--warning)', padding: '2px 9px', borderRadius: 99,
          }}>
            {escalations.length}
          </span>
        )}
      </div>

      <div className="page" style={{ paddingTop: 12, paddingBottom: 90 }}>
        {escalations == null && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>
            Загрузка...
          </div>
        )}
        {escalations != null && escalations.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
            Нет вопросов
          </div>
        )}

        {escalations?.map(esc => {
          const client = esc.client_username ? `@${esc.client_username}` : String(esc.client_telegram_id);
          const date = esc.created_at ? esc.created_at.slice(0, 16).replace('T', ' ') : '';
          const isReplying = replyingTo === esc.id;

          return (
            <div
              key={esc.id}
              style={{
                background: 'var(--surface)', borderRadius: 'var(--radius)',
                border: `1.5px solid ${isReplying ? 'var(--blue)' : 'var(--warning)'}`,
                padding: '13px 14px', marginBottom: 10,
              }}
            >
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--navy)' }}>
                  {client}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{date}</span>
              </div>

              {/* Original message */}
              <div style={{
                fontSize: 13, color: 'var(--text)',
                background: '#fff', borderRadius: 'var(--radius-sm)',
                padding: '8px 10px', marginBottom: 6,
                border: '1px solid var(--border)',
              }}>
                {esc.original_message}
              </div>

              {/* AI summary */}
              {esc.ai_summary && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                  ИИ: {esc.ai_summary}
                </div>
              )}

              {/* Reply area */}
              {isReplying ? (
                <div>
                  <textarea
                    ref={textareaRef}
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    placeholder="Введите ответ клиенту..."
                    rows={3}
                    style={{
                      width: '100%', padding: '9px 10px', fontSize: 13,
                      border: '1.5px solid var(--blue)', borderRadius: 'var(--radius-sm)',
                      background: '#fff', color: 'var(--text)', resize: 'none', outline: 'none',
                      marginBottom: 8,
                    }}
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => sendReply(esc)}
                      disabled={!replyText.trim() || sending}
                      style={{
                        flex: 1, padding: '9px', borderRadius: 'var(--radius-sm)',
                        background: replyText.trim() && !sending ? 'var(--blue)' : 'var(--silver)',
                        color: '#fff', fontSize: 13, fontWeight: 700,
                      }}
                    >
                      {sending ? 'Отправка...' : 'Отправить'}
                    </button>
                    <button
                      onClick={cancelReply}
                      style={{
                        padding: '9px 16px', borderRadius: 'var(--radius-sm)',
                        border: '1.5px solid var(--border)', fontSize: 13,
                        color: 'var(--text-muted)', background: 'transparent',
                      }}
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => openReply(esc.id)}
                  style={{
                    width: '100%', padding: '9px', borderRadius: 'var(--radius-sm)',
                    background: 'var(--blue)', color: '#fff',
                    fontSize: 13, fontWeight: 700,
                  }}
                >
                  Ответить клиенту
                </button>
              )}
            </div>
          );
        })}
      </div>

      <StaffBottomNav />
    </div>
  );
}
