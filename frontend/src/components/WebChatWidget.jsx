import { useState, useRef, useEffect } from 'react';
import { Send, X, Loader2, CheckCircle2, Copy, Check } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { sendPublicChatMessage, sendAgentCommand } from '../api';
import { useAuth } from '../context/AuthContext';
import CoconutBotLogo from './CoconutBotLogo';

const STAFF_ROLES = new Set(['ADMIN', 'MANAGER', 'RECEPCIONIST']);

const QUICK_COMMANDS = [
  '¿Quién viene hoy?',
  'Resumen del hotel',
  'Listar habitaciones',
  '¿Qué hay que limpiar?',
];

const CLEANING_DOT = {
  CLEANED: 'bg-emerald-500',
  NEEDS_CLEANING: 'bg-amber-500',
  IN_CLEANING: 'bg-sky-500',
  MAINTENANCE: 'bg-rose-500',
};

const CLEANING_LABEL = {
  CLEANED: 'Limpia',
  NEEDS_CLEANING: 'Por limpiar',
  IN_CLEANING: 'En limpieza',
  MAINTENANCE: 'Mantenimiento',
};

function renderInlineBold(line) {
  const parts = String(line).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-semibold text-emerald-950 dark:text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    )
  );
}

function FormattedText({ text }) {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        if (/^[•\-*]\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span className="flex-1">{renderInlineBold(trimmed.replace(/^[•\-*]\s+/, ''))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

function AgentCards({ cards }) {
  if (!Array.isArray(cards) || cards.length === 0) return null;
  return (
    <div className="mt-2.5 space-y-2">
      {cards.map((card, idx) => {
        if (card.type === 'metrics') {
          return (
            <div
              key={idx}
              className="rounded-2xl border border-emerald-950/10 bg-white/85 p-3 shadow-sm dark:border-emerald-500/20 dark:bg-emerald-950/70"
            >
              {card.title && (
                <div className="mb-2">
                  <p className="text-xs font-bold text-emerald-950 dark:text-emerald-50">{card.title}</p>
                  {card.subtitle && (
                    <p className="text-[10px] text-emerald-800/65 dark:text-emerald-200/65">{card.subtitle}</p>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {card.items?.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl bg-emerald-50/75 px-2.5 py-2 dark:bg-emerald-900/40"
                  >
                    <p className="text-[10px] font-medium text-emerald-800/70 dark:text-emerald-200/70">
                      {item.label}
                    </p>
                    <p className="text-base font-bold tabular-nums text-emerald-950 dark:text-emerald-50">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (card.type === 'rooms') {
          return (
            <div
              key={idx}
              className="divide-y divide-emerald-950/10 rounded-2xl border border-emerald-950/10 bg-white/85 shadow-sm dark:divide-emerald-500/15 dark:border-emerald-500/20 dark:bg-emerald-950/70"
            >
              {card.items?.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-emerald-950 dark:text-emerald-50">
                      {r.name} <span className="font-normal text-emerald-800/60 dark:text-emerald-200/60">#{r.number}</span>
                    </p>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-emerald-800/70 dark:text-emerald-200/70">
                      <span className={`h-1.5 w-1.5 rounded-full ${CLEANING_DOT[r.cleaning] || 'bg-emerald-500'}`} />
                      <span>{CLEANING_LABEL[r.cleaning] || r.cleaning}</span>
                      <span>·</span>
                      <span>{r.capacity}p</span>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                    ${Number(r.price || 0).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          );
        }

        if (card.type === 'reservations') {
          return (
            <div
              key={idx}
              className="divide-y divide-emerald-950/10 rounded-2xl border border-emerald-950/10 bg-white/85 shadow-sm dark:divide-emerald-500/15 dark:border-emerald-500/20 dark:bg-emerald-950/70"
            >
              {card.items?.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-emerald-950 dark:text-emerald-50">
                      {r.guest}
                    </p>
                    <p className="truncate text-[10px] text-emerald-800/70 dark:text-emerald-200/70">
                      {r.room} · {r.date}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-100/80 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}

export default function WebChatWidget({ propertyName = 'Kambelleh' }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isStaffAgent = Boolean(user && STAFF_ROLES.has(user.role));

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const formatTime = (ts) => {
    try {
      return new Date(ts || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const sendText = async (textToSend) => {
    const clean = textToSend.trim();
    if (!clean || sending) return;

    const nowTs = Date.now();
    const userMsg = { id: `u-${nowTs}`, text: clean, from: 'user', ts: nowTs };
    setMessages((prev) => [...prev, userMsg]);
    setMessage('');
    setSending(true);

    try {
      if (isStaffAgent) {
        const history = messages.slice(-6).map((m) => ({
          role: m.from === 'user' ? 'user' : 'assistant',
          content: m.text,
        }));
        const { data } = await sendAgentCommand(clean, history);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            text: data.reply,
            from: 'agent',
            actions: data.actions || [],
            cards: data.cards || [],
            ts: Date.now(),
          },
        ]);
        if (data.actions?.length > 0) {
          qc.invalidateQueries({ queryKey: ['settings'] });
          qc.invalidateQueries({ queryKey: ['public-settings'] });
          qc.invalidateQueries({ queryKey: ['rooms'] });
          qc.invalidateQueries({ queryKey: ['cleaning'] });
          qc.invalidateQueries({ queryKey: ['reservations'] });
          qc.invalidateQueries({ queryKey: ['dashboard'] });
        }
      } else {
        const sessionId = localStorage.getItem('km_web_chat_id') || `web-${nowTs}`;
        localStorage.setItem('km_web_chat_id', sessionId);
        const { data } = await sendPublicChatMessage({
          sessionId,
          contactName: name.trim() || 'Visitante Web',
          message: clean,
        });
        if (data.agentMessage) {
          setMessages((prev) => [
            ...prev,
            { id: data.agentMessage.id, text: data.agentMessage.content, from: 'agent', ts: Date.now() },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: `sys-${Date.now()}`,
              text: 'Recibido. Te responderemos muy pronto.',
              from: 'agent',
              ts: Date.now(),
            },
          ]);
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, text: 'No pudimos procesar tu mensaje. Intenta de nuevo.', from: 'system', ts: Date.now() },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendText(message);
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {open ? (
        <div className="flex w-80 flex-col overflow-hidden rounded-3xl border border-emerald-950/10 bg-white/95 text-emerald-950 shadow-[0_24px_60px_-15px_rgba(2,44,34,0.3)] backdrop-blur-xl dark:border-emerald-500/20 dark:bg-[#04241b]/95 dark:text-emerald-50 sm:w-[390px]">
          {/* Minimalist Header */}
          <div className="flex items-center justify-between border-b border-emerald-950/10 px-4 py-3 dark:border-emerald-500/15">
            <div className="flex items-center gap-2.5">
              <CoconutBotLogo className="h-10 w-10 shrink-0 drop-shadow-sm md:h-11 md:w-11" />
              <div>
                <p className="text-sm font-semibold leading-tight">
                  {isStaffAgent ? `Coco · ${propertyName}` : propertyName}
                </p>
                <p className="flex items-center gap-1.5 text-[11px] text-emerald-700/75 dark:text-emerald-300/75">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {isStaffAgent ? 'Agente operativo' : 'Asistente en línea'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar chat"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-emerald-800/60 transition-colors hover:bg-emerald-50 hover:text-emerald-950 dark:text-emerald-200/70 dark:hover:bg-emerald-900/50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Subtle quick commands for Staff Agent */}
          {isStaffAgent && (
            <div className="flex gap-1.5 overflow-x-auto border-b border-emerald-950/5 px-3 py-2 dark:border-emerald-500/10">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => sendText(cmd)}
                  className="shrink-0 rounded-full border border-emerald-900/10 bg-emerald-50/60 px-2.5 py-1 text-[11px] font-medium text-emerald-900 transition-colors hover:bg-emerald-100 dark:border-emerald-500/20 dark:bg-emerald-950/50 dark:text-emerald-100"
                >
                  {cmd}
                </button>
              ))}
            </div>
          )}

          {/* Minimalist Messages Feed */}
          <div className="max-h-80 min-h-[210px] space-y-3 overflow-y-auto px-4 py-3.5 text-[13px]">
            {messages.length === 0 ? (
              <div className="flex items-start gap-2.5">
                <CoconutBotLogo className="mt-0.5 h-6 w-6 shrink-0" />
                <div className="rounded-2xl rounded-tl-sm border border-emerald-950/5 bg-emerald-50/65 px-3.5 py-2.5 leading-relaxed text-emerald-900/85 dark:border-emerald-500/15 dark:bg-emerald-950/50 dark:text-emerald-100/85">
                  {isStaffAgent
                    ? '¡Hola! Soy Coco. Pídeme en lenguaje natural organizar el hotel, revisar ocupación, cambiar horarios, tarifas o limpieza.'
                    : '¡Hola! Soy Coco. Cuéntanos tus dudas sobre disponibilidad, tarifas o check-in.'}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.from === 'user';
                return (
                  <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    {!isUser && (
                      <div className="mb-1 flex items-center gap-1.5 px-0.5 text-[10px] font-medium text-emerald-800/60 dark:text-emerald-200/60">
                        <CoconutBotLogo className="h-4 w-4" />
                        <span>Coco</span>
                        <span>·</span>
                        <span>{formatTime(m.ts)}</span>
                      </div>
                    )}

                    <div className={`group relative max-w-[88%] ${isUser ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                          isUser
                            ? 'rounded-br-sm bg-emerald-800 text-white shadow-sm dark:bg-emerald-600'
                            : 'rounded-tl-sm border border-emerald-950/5 bg-emerald-50/75 text-emerald-950 dark:border-emerald-500/15 dark:bg-emerald-950/55 dark:text-emerald-50'
                        }`}
                      >
                        <FormattedText text={m.text} />
                        <AgentCards cards={m.cards} />
                      </div>

                      {!isUser && m.text && (
                        <button
                          type="button"
                          onClick={() => handleCopy(m.id, m.text)}
                          aria-label="Copiar respuesta"
                          className="mt-1 inline-flex items-center gap-1 px-1 text-[10px] text-emerald-800/45 opacity-0 transition-opacity hover:text-emerald-900 group-hover:opacity-100 dark:text-emerald-200/45 dark:hover:text-emerald-100"
                        >
                          {copiedId === m.id ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                          {copiedId === m.id ? 'Copiado' : 'Copiar'}
                        </button>
                      )}
                    </div>

                    {m.actions && m.actions.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {m.actions.map((act, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-600/20 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"
                          >
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            {act}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex items-center gap-2">
                <CoconutBotLogo className="h-5 w-5 shrink-0" />
                <div className="inline-flex items-center gap-1 rounded-2xl rounded-tl-sm border border-emerald-950/5 bg-emerald-50/75 px-3.5 py-2.5 dark:border-emerald-500/15 dark:bg-emerald-950/55">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-600 [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-600 [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-600" />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Minimalist Input */}
          <form onSubmit={handleSubmit} className="space-y-2 border-t border-emerald-950/10 p-3 dark:border-emerald-500/15">
            {!isStaffAgent && (
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre (opcional)"
                className="w-full rounded-xl border border-emerald-950/10 bg-emerald-50/40 px-3 py-1.5 text-xs outline-none focus:border-emerald-600 dark:border-emerald-500/20 dark:bg-emerald-950/40"
              />
            )}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={isStaffAgent ? 'Escribe una orden para Coco...' : 'Escribe un mensaje...'}
                className="flex-1 rounded-full border border-emerald-950/10 bg-emerald-50/40 px-3.5 py-2 text-xs outline-none focus:border-emerald-600 dark:border-emerald-500/20 dark:bg-emerald-950/40"
              />
              <button
                type="submit"
                disabled={!message.trim() || sending}
                aria-label="Enviar"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-white transition-transform hover:scale-105 disabled:opacity-40 dark:bg-emerald-600"
              >
                {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={isStaffAgent ? 'Abrir Agente Coco IA' : 'Abrir chat'}
          title={isStaffAgent ? 'Coco · Agente con poderes' : 'Chat'}
          className="group inline-flex items-center justify-center bg-transparent p-0 transition-transform hover:scale-110 active:scale-95 focus:outline-none"
        >
          <CoconutBotLogo className="h-16 w-16 drop-shadow-[0_12px_26px_rgba(2,44,34,0.4)] transition-transform group-hover:rotate-6 sm:h-20 sm:w-20 md:h-24 md:w-24 lg:h-28 lg:w-28" />
        </button>
      )}
    </div>
  );
}
