import { useState, useRef, useEffect } from 'react';
import { Send, X, Loader2, CheckCircle2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { sendPublicChatMessage, sendAgentCommand } from '../api';
import { useAuth } from '../context/AuthContext';
import CoconutBotLogo from './CoconutBotLogo';

const STAFF_ROLES = new Set(['ADMIN', 'MANAGER', 'RECEPCIONIST']);

const QUICK_COMMANDS = [
  'Resumen del hotel',
  'Listar habitaciones',
  'Cambia check-in a 15:00',
];

export default function WebChatWidget({ propertyName = 'Kambelleh' }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isStaffAgent = Boolean(user && STAFF_ROLES.has(user.role));

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const sendText = async (textToSend) => {
    const clean = textToSend.trim();
    if (!clean || sending) return;

    const nowId = Date.now();
    const userMsg = { id: `u-${nowId}`, text: clean, from: 'user' };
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
        const sessionId = localStorage.getItem('km_web_chat_id') || `web-${nowId}`;
        localStorage.setItem('km_web_chat_id', sessionId);
        const { data } = await sendPublicChatMessage({
          sessionId,
          contactName: name.trim() || 'Visitante Web',
          message: clean,
        });
        if (data.agentMessage) {
          setMessages((prev) => [
            ...prev,
            { id: data.agentMessage.id, text: data.agentMessage.content, from: 'agent' },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: `sys-${Date.now()}`,
              text: 'Recibido. Te responderemos muy pronto.',
              from: 'agent',
            },
          ]);
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, text: 'No pudimos procesar tu mensaje. Intenta de nuevo.', from: 'system' },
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
        <div className="flex w-80 flex-col overflow-hidden rounded-3xl border border-emerald-950/10 bg-white/95 text-emerald-950 shadow-[0_20px_50px_-15px_rgba(2,44,34,0.28)] backdrop-blur-xl dark:border-emerald-500/20 dark:bg-[#04241b]/95 dark:text-emerald-50 sm:w-[360px]">
          {/* Minimalist Header */}
          <div className="flex items-center justify-between border-b border-emerald-950/10 px-4 py-3 dark:border-emerald-500/15">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/70">
                <CoconutBotLogo className="h-7 w-7" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">
                  {isStaffAgent ? `Coco · ${propertyName}` : propertyName}
                </p>
                <p className="text-[11px] text-emerald-700/70 dark:text-emerald-300/70">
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
          <div className="max-h-72 min-h-[190px] space-y-2.5 overflow-y-auto px-4 py-3 text-[13px]">
            {messages.length === 0 ? (
              <p className="leading-relaxed text-emerald-900/65 dark:text-emerald-100/65">
                {isStaffAgent
                  ? 'Hola, soy Coco. Pídeme en lenguaje natural organizar el hotel, actualizar horarios, tarifas, limpieza o reservas.'
                  : '¡Hola! Soy Coco. Cuéntanos tus dudas sobre disponibilidad, tarifas o check-in.'}
              </p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="space-y-1">
                  <div
                    className={`whitespace-pre-line rounded-2xl px-3.5 py-2 leading-relaxed ${
                      m.from === 'user'
                        ? 'ml-auto max-w-[82%] rounded-br-sm bg-emerald-800 text-white dark:bg-emerald-600'
                        : 'mr-auto max-w-[86%] rounded-bl-sm bg-emerald-50/80 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-50'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.actions && m.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {m.actions.map((act, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-100/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200"
                        >
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          {act}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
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
          className="group inline-flex h-14 w-14 items-center justify-center rounded-full border border-emerald-900/15 bg-white/95 shadow-[0_12px_30px_-8px_rgba(2,44,34,0.35)] backdrop-blur-md transition-transform hover:scale-105 active:scale-95 dark:border-emerald-500/30 dark:bg-[#064e3b]"
        >
          <CoconutBotLogo className="h-10 w-10 transition-transform group-hover:rotate-6" />
        </button>
      )}
    </div>
  );
}
