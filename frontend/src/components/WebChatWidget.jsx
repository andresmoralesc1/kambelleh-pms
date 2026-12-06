import { useState, useRef, useEffect } from 'react';
import { Bot, MessageSquare, Send, X, Loader2, CheckCircle2, Sparkles } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { sendPublicChatMessage, sendAgentCommand } from '../api';
import { useAuth } from '../context/AuthContext';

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

    const userMsg = { id: `u-${Date.now()}`, text: clean, from: 'user' };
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
        const sessionId = localStorage.getItem('km_web_chat_id') || `web-${Date.now()}`;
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
              text: 'Mensaje recibido. Nuestro equipo de recepción te responderá pronto.',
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
        <div className="km-card flex w-80 flex-col overflow-hidden shadow-2xl sm:w-96">
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-b from-emerald-600 to-emerald-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              {isStaffAgent ? <Bot className="h-4 w-4 text-emerald-200" /> : <MessageSquare className="h-4 w-4" />}
              <div>
                <p className="text-sm font-bold leading-tight">
                  {isStaffAgent ? `Agente ${propertyName}` : `${propertyName} · Chat`}
                </p>
                <p className="text-[10px] text-emerald-100/80">
                  {isStaffAgent ? 'Modo operativo · Control en lenguaje natural' : 'Asistente de reservas'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar chat"
              className="rounded-full p-1.5 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Quick command chips for Staff Agent */}
          {isStaffAgent && (
            <div className="flex flex-wrap gap-1.5 border-b border-emerald-900/10 bg-emerald-50/70 px-3 py-2 dark:border-emerald-500/20 dark:bg-emerald-950/50">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => sendText(cmd)}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-700/20 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-900/50 dark:text-emerald-100"
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  {cmd}
                </button>
              ))}
            </div>
          )}

          {/* Messages */}
          <div className="max-h-72 min-h-[180px] space-y-2.5 overflow-y-auto p-3 text-xs">
            {messages.length === 0 ? (
              <p className="leading-relaxed text-emerald-800/75 dark:text-emerald-200/75">
                {isStaffAgent
                  ? 'Hola. Pídeme en lenguaje natural organizar el hotel: cambiar horarios o moneda, ver ocupación, cambiar limpieza de habitaciones o confirmar reservas.'
                  : '¡Hola! Escríbenos tus dudas sobre habitaciones, horarios o disponibilidad y te ayudamos al instante.'}
              </p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="space-y-1">
                  <div
                    className={`whitespace-pre-line rounded-xl px-3 py-2 leading-relaxed ${
                      m.from === 'user'
                        ? 'ml-auto max-w-[85%] bg-emerald-700 text-white'
                        : 'mr-auto max-w-[88%] bg-emerald-50 text-emerald-950 dark:bg-emerald-950/70 dark:text-emerald-50'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.actions && m.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {m.actions.map((act, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200"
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

          {/* Input */}
          <form onSubmit={handleSubmit} className="space-y-2 border-t border-emerald-900/10 p-3 dark:border-emerald-500/20">
            {!isStaffAgent && (
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre (opcional)"
                className="km-input py-1.5 text-xs"
              />
            )}
            <div className="flex gap-2">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={isStaffAgent ? 'Ordena al agente (ej. Cambia check-in a 15:00)...' : 'Escribe tu consulta...'}
                className="km-input flex-1 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={!message.trim() || sending}
                className="km-btn-primary px-3 py-1.5 text-xs"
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
          aria-label={isStaffAgent ? 'Abrir Agente IA' : 'Abrir chat web'}
          className="km-btn-primary h-12 w-12 rounded-full p-0 shadow-xl"
          title={isStaffAgent ? 'Agente IA con poderes' : 'Chat'}
        >
          {isStaffAgent ? <Bot className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
        </button>
      )}
    </div>
  );
}
