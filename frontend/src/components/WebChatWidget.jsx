import { useState } from 'react';
import { MessageSquare, Send, X, Loader2, CheckCircle2 } from 'lucide-react';
import { sendPublicChatMessage } from '../api';

export default function WebChatWidget({ propertyName = 'Kambelleh' }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentMessages, setSentMessages] = useState([]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!message.trim() || sending) return;
    setSending(true);
    try {
      const sessionId = localStorage.getItem('km_web_chat_id') || `web-${Date.now()}`;
      localStorage.setItem('km_web_chat_id', sessionId);
      const { data } = await sendPublicChatMessage({
        sessionId,
        contactName: name.trim() || 'Visitante Web',
        message: message.trim(),
      });
      setSentMessages((prev) => [
        ...prev,
        { id: data.message?.id || Date.now(), text: message.trim(), from: 'guest' },
        ...(data.agentMessage
          ? [{ id: data.agentMessage.id, text: data.agentMessage.content, from: 'agent' }]
          : []),
      ]);
      setMessage('');
    } catch {
      setSentMessages((prev) => [
        ...prev,
        { id: Date.now(), text: 'No pudimos enviar el mensaje. Intenta de nuevo.', from: 'system' },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {open ? (
        <div className="km-card w-80 overflow-hidden shadow-2xl sm:w-96">
          <div className="flex items-center justify-between bg-gradient-to-b from-emerald-600 to-emerald-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              <span className="text-sm font-bold">{propertyName} · Chat</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar chat"
              className="rounded-full p-1 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-60 space-y-2 overflow-y-auto p-3 text-xs">
            {sentMessages.length === 0 ? (
              <p className="text-emerald-800/70 dark:text-emerald-200/70">
                Escríbenos aquí y tu mensaje llegará directo al panel de recepción.
              </p>
            ) : (
              sentMessages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl px-3 py-2 ${
                    m.from === 'guest'
                      ? 'ml-auto max-w-[85%] bg-emerald-700 text-white'
                      : 'mr-auto max-w-[85%] bg-emerald-50 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-50'
                  }`}
                >
                  {m.text}
                </div>
              ))
            )}
            {sentMessages.some((m) => m.from === 'guest') && (
              <p className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" /> Recibido por el equipo
              </p>
            )}
          </div>

          <form onSubmit={handleSend} className="space-y-2 border-t border-emerald-900/10 p-3 dark:border-emerald-500/20">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tu nombre (opcional)"
              className="km-input py-1.5 text-xs"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Escribe tu consulta..."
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
          aria-label="Abrir chat web"
          className="km-btn-primary h-12 w-12 rounded-full p-0 shadow-xl"
        >
          <MessageSquare className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
