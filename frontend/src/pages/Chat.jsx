import { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageSquare, Send, Bot, Sparkles, Search, Settings2, Plus,
  CheckCircle2, Globe, Phone, Camera, Share2, Music2, Home as HomeIcon,
  Copy, Check, X, Loader2, RefreshCw, ArrowLeft
} from 'lucide-react';
import * as api from '../api';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { toast } from '../components/ToastProvider';

const CHANNELS = [
  { id: 'ALL', label: 'Todos', icon: MessageSquare, badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200' },
  { id: 'WEB', label: 'Web', icon: Globe, badge: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200' },
  { id: 'WHATSAPP', label: 'WhatsApp', icon: Phone, badge: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200' },
  { id: 'INSTAGRAM', label: 'Instagram', icon: Camera, badge: 'bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-200' },
  { id: 'FACEBOOK', label: 'Facebook', icon: Share2, badge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200' },
  { id: 'TIKTOK', label: 'TikTok', icon: Music2, badge: 'bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100' },
  { id: 'AIRBNB', label: 'Airbnb', icon: HomeIcon, badge: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200' },
];

const CHANNEL_MAP = Object.fromEntries(CHANNELS.map((c) => [c.id, c]));

function formatTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function Chat() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const isAdmin = user?.role === 'ADMIN';

  const [conversations, setConversations] = useState([]);
  const [channelStats, setChannelStats] = useState({});
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loadingList, setLoadingList] = useState(true);

  const [selectedId, setSelectedId] = useState(null);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [agentThinking, setAgentThinking] = useState(false);

  // Modals
  const [showConfig, setShowConfig] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [integrations, setIntegrations] = useState({
    chat_web_enabled: true,
    chat_whatsapp_enabled: false,
    chat_whatsapp_phone_id: '',
    chat_whatsapp_token: '',
    chat_whatsapp_verify_token: 'kambelleh_verify',
    chat_instagram_enabled: false,
    chat_instagram_account_id: '',
    chat_facebook_enabled: false,
    chat_facebook_page_id: '',
    chat_tiktok_enabled: false,
    chat_tiktok_webhook_secret: '',
    chat_airbnb_enabled: true,
    chat_airbnb_agent_auto_reply: true,
    chat_agent_prompt: '',
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState('');

  const [testForm, setTestForm] = useState({
    channel: 'AIRBNB',
    contactName: 'Laura Gómez',
    contactHandle: '@laurag_viajes',
    message: 'Hola! ¿A qué hora es el check-in y qué habitaciones tienen disponibles?',
    agentEnabled: true,
  });

  const bottomRef = useRef(null);

  useEffect(() => {
    document.title = 'Chat Omnicanal — Kambelleh PMS';
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      const { data } = await api.getChatConversations({
        channel: channelFilter,
        status: statusFilter,
        search: search || undefined,
      });
      setConversations(data.conversations || []);
      setChannelStats(data.channelStats || {});
    } catch {
      toast.error('Error al cargar conversaciones');
    } finally {
      setLoadingList(false);
    }
  }, [channelFilter, statusFilter, search]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadMessages = useCallback(async (id) => {
    if (!id) return;
    setLoadingMsgs(true);
    try {
      const { data } = await api.getChatMessages(id);
      setActiveConv(data.conversation);
      setMessages(data.messages || []);
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c))
      );
    } catch {
      toast.error('No se pudieron cargar los mensajes');
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) loadMessages(selectedId);
  }, [selectedId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowConfig(false);
        setShowTestModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Real-time Socket.IO updates
  useEffect(() => {
    if (!socket) return;
    const onMessage = ({ conversationId, message }) => {
      if (conversationId === selectedId) {
        setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      }
    };
    const onConversation = (conv) => {
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === conv.id);
        const updated = exists ? prev.map((c) => (c.id === conv.id ? conv : c)) : [conv, ...prev];
        return updated.sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt));
      });
      if (conv.id === selectedId) setActiveConv(conv);
    };
    socket.on('chat:message', onMessage);
    socket.on('chat:conversation', onConversation);
    return () => {
      socket.off('chat:message', onMessage);
      socket.off('chat:conversation', onConversation);
    };
  }, [socket, selectedId]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !selectedId || sending) return;
    setSending(true);
    try {
      const { data } = await api.sendChatMessage(selectedId, draft.trim());
      setDraft('');
      setActiveConv(data.conversation);
      setMessages((prev) => (prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]));
      loadConversations();
    } catch {
      toast.error('No se pudo enviar el mensaje');
    } finally {
      setSending(false);
    }
  };

  const handleToggleAgent = async () => {
    if (!activeConv) return;
    try {
      const next = !activeConv.agentEnabled;
      const { data } = await api.updateChatConversation(activeConv.id, { agentEnabled: next });
      setActiveConv(data);
      setConversations((prev) => prev.map((c) => (c.id === data.id ? data : c)));
      toast.success(next ? 'Agente IA conectado a este chat' : 'Agente IA pausado');
    } catch {
      toast.error('No se pudo actualizar el agente');
    }
  };

  const handleStatusChange = async (status) => {
    if (!activeConv) return;
    try {
      const { data } = await api.updateChatConversation(activeConv.id, { status });
      setActiveConv(data);
      setConversations((prev) => prev.map((c) => (c.id === data.id ? data : c)));
    } catch {
      toast.error('No se pudo cambiar el estado');
    }
  };

  const handleTriggerAgent = async () => {
    if (!activeConv || agentThinking) return;
    setAgentThinking(true);
    try {
      const { data } = await api.triggerChatAgentReply(activeConv.id);
      setActiveConv(data.conversation);
      setMessages((prev) => (prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]));
      loadConversations();
    } catch {
      toast.error('Error al generar respuesta del agente');
    } finally {
      setAgentThinking(false);
    }
  };

  const openConfigModal = async () => {
    setShowConfig(true);
    try {
      const { data } = await api.getChatIntegrations();
      setIntegrations((prev) => ({ ...prev, ...data }));
    } catch {
      // keep defaults
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await api.updateChatIntegrations(integrations);
      toast.success('Integraciones y Agente guardados');
      setShowConfig(false);
    } catch {
      toast.error('Error al guardar integraciones');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSimulateInbound = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.createChatConversation(testForm);
      toast.success(`Mensaje recibido de ${testForm.channel}`);
      setShowTestModal(false);
      await loadConversations();
      setSelectedId(data.conversation.id);
    } catch {
      toast.error('No se pudo simular el mensaje');
    }
  };

  const copyWebhook = (channel) => {
    const url = `${window.location.origin}/api/webhooks/chat/${channel.toLowerCase()}`;
    navigator.clipboard.writeText(url);
    setCopiedUrl(channel);
    setTimeout(() => setCopiedUrl(''), 2000);
  };

  const totalUnread = Object.values(channelStats).reduce((acc, s) => acc + (s?.unread || 0), 0);

  return (
    <div className="km-page space-y-4">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-900/50">
            <MessageSquare className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="km-title">Chat Omnicanal</h1>
              {totalUnread > 0 && (
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                  {totalUnread} nuevos
                </span>
              )}
            </div>
            <p className="km-subtitle">
              Web, WhatsApp, Instagram, Facebook, TikTok y Airbnb con Agente IA
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTestModal(true)}
            className="km-btn-ghost text-xs"
          >
            <Plus className="h-4 w-4" />
            Probar / Nuevo chat
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openConfigModal}
              className="km-btn-primary text-xs"
            >
              <Settings2 className="h-4 w-4" />
              Canales y Agente Airbnb
            </button>
          )}
        </div>
      </header>

      {/* Channel Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="km-pill-group">
          {CHANNELS.map((ch) => {
            const Icon = ch.icon;
            const active = channelFilter === ch.id;
            const unread = ch.id === 'ALL' ? totalUnread : channelStats[ch.id]?.unread || 0;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setChannelFilter(ch.id)}
                className={`${active ? 'km-pill-active' : 'km-pill'} inline-flex items-center gap-1.5`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{ch.label}</span>
                {unread > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Inbox Split Layout */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Conversation List */}
        <div className={`km-card h-[560px] flex-col overflow-hidden lg:col-span-4 ${selectedId ? 'hidden lg:flex' : 'flex'}`}>
          <div className="space-y-2.5 border-b border-emerald-900/10 p-3.5 dark:border-emerald-500/15">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700/50" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar contacto o mensaje..."
                className="km-input pl-9 py-2 text-xs"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="km-input py-1.5 text-xs"
              >
                <option value="ALL">Todos los estados</option>
                <option value="OPEN">Abiertos</option>
                <option value="PENDING">Pendientes</option>
                <option value="RESOLVED">Resueltos</option>
              </select>
              <button
                type="button"
                onClick={loadConversations}
                className="rounded-xl border border-emerald-900/10 p-2 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-500/20 dark:text-emerald-200 dark:hover:bg-emerald-900/40"
                title="Actualizar"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-emerald-900/5 dark:divide-emerald-500/10">
            {loadingList ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <MessageSquare className="h-9 w-9 text-emerald-700/30" />
                <p className="mt-2 text-sm font-medium text-emerald-900/70 dark:text-emerald-100/70">
                  No hay conversaciones en este canal
                </p>
                <button
                  type="button"
                  onClick={() => setShowTestModal(true)}
                  className="mt-3 text-xs font-semibold text-emerald-700 underline dark:text-emerald-300"
                >
                  Simular mensaje entrante
                </button>
              </div>
            ) : (
              conversations.map((c) => {
                const meta = CHANNEL_MAP[c.channel] || CHANNEL_MAP.WEB;
                const Icon = meta.icon;
                const isSelected = c.id === selectedId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/90 dark:bg-emerald-900/40'
                        : 'hover:bg-emerald-50/50 dark:hover:bg-emerald-900/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-emerald-950 dark:text-emerald-50">
                            {c.contactName}
                          </span>
                          {c.agentEnabled && (
                            <Bot className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-300" title="Agente IA activo" />
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                            <Icon className="h-2.5 w-2.5" />
                            {meta.label}
                          </span>
                          {c.contactHandle && (
                            <span className="truncate text-[11px] text-emerald-800/60 dark:text-emerald-200/60">
                              {c.contactHandle}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-[10px] text-emerald-800/55 dark:text-emerald-200/55">
                          {formatTime(c.lastMessageAt)}
                        </span>
                        {c.unreadCount > 0 && (
                          <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {c.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                    {c.lastMessagePreview && (
                      <p className="mt-1.5 truncate text-xs text-emerald-900/65 dark:text-emerald-100/65">
                        {c.lastMessagePreview}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation Thread */}
        <div className={`km-card h-[560px] flex-col overflow-hidden lg:col-span-8 ${selectedId ? 'flex' : 'hidden lg:flex'}`}>
          {!activeConv ? (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/60">
                <Bot className="h-7 w-7 text-emerald-600 dark:text-emerald-300" />
              </div>
              <h2 className="mt-4 text-lg font-bold">Selecciona una conversación</h2>
              <p className="mt-1 max-w-sm text-sm text-emerald-800/70 dark:text-emerald-200/70">
                Aquí llegan los mensajes de Web, WhatsApp, Instagram, Facebook, TikTok y Airbnb. Puedes responder manualmente o activar el Agente IA.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-900/10 px-4 py-3 dark:border-emerald-500/15">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => { setSelectedId(null); setActiveConv(null); }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-900/10 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-500/20 dark:text-emerald-200 lg:hidden"
                    aria-label="Volver a conversaciones"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-emerald-950 dark:text-emerald-50">
                        {activeConv.contactName}
                      </h2>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${(CHANNEL_MAP[activeConv.channel] || CHANNEL_MAP.WEB).badge}`}>
                        {activeConv.channel}
                      </span>
                    </div>
                    {activeConv.contactHandle && (
                      <p className="text-xs text-emerald-800/60 dark:text-emerald-200/60">
                        {activeConv.contactHandle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleAgent}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      activeConv.agentEnabled
                        ? 'bg-emerald-600 text-white'
                        : 'border border-emerald-900/15 bg-white text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-100'
                    }`}
                  >
                    <Bot className="h-3.5 w-3.5" />
                    {activeConv.agentEnabled ? 'Agente IA: ON' : 'Agente IA: OFF'}
                  </button>

                  <button
                    type="button"
                    onClick={handleTriggerAgent}
                    disabled={agentThinking}
                    className="km-btn-ghost py-1.5 px-3 text-xs"
                  >
                    {agentThinking ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    Responder con Agente
                  </button>

                  <select
                    value={activeConv.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="km-input w-auto py-1.5 px-3 text-xs"
                  >
                    <option value="OPEN">Abierto</option>
                    <option value="PENDING">Pendiente</option>
                    <option value="RESOLVED">Resuelto</option>
                  </select>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-emerald-50/40 p-4 dark:bg-[#022c22]/50">
                {loadingMsgs ? (
                  <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
                  </div>
                ) : (
                  messages.map((m) => {
                    const isGuest = m.senderType === 'GUEST';
                    const isAgent = m.senderType === 'AGENT';
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isGuest ? 'items-start' : 'items-end'}`}
                      >
                        <div className="mb-1 flex items-center gap-1.5 px-1 text-[11px] font-semibold text-emerald-800/65 dark:text-emerald-200/65">
                          {isAgent && <Bot className="h-3 w-3 text-emerald-600 dark:text-emerald-300" />}
                          <span>{m.senderName || m.senderType}</span>
                          <span>·</span>
                          <span>{formatTime(m.createdAt)}</span>
                        </div>
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                            isGuest
                              ? 'rounded-tl-sm bg-white text-emerald-950 dark:bg-[#064e3b] dark:text-emerald-50'
                              : isAgent
                              ? 'rounded-tr-sm border border-emerald-400/30 bg-emerald-800 text-emerald-50'
                              : 'rounded-tr-sm bg-gradient-to-b from-emerald-600 to-emerald-900 text-white'
                          }`}
                        >
                          {m.content}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Quick replies + Composer */}
              <div className="border-t border-emerald-900/10 dark:border-emerald-500/15">
                <div className="flex flex-wrap gap-1.5 px-3 pt-2.5">
                  {[
                    '¡Hola! El check-in es desde las 14:00 y check-out hasta las 10:00.',
                    'Claro, dime tus fechas y número de huéspedes para verificar disponibilidad.',
                    'Con gusto, ya mismo reviso tu reserva.',
                  ].map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => setDraft(tpl)}
                      className="rounded-full border border-emerald-900/10 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500/20 dark:bg-emerald-950/50 dark:text-emerald-100"
                    >
                      {tpl.slice(0, 34)}…
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-2 p-3"
                >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Responder a ${activeConv.contactName} por ${activeConv.channel}...`}
                  className="km-input flex-1 py-2.5 text-sm"
                />
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    className="km-btn-primary px-4 py-2.5"
                  >
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Enviar
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal: Channel Integrations & Airbnb AI Agent */}
      {showConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="km-modal max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6">
            <div className="flex items-center justify-between border-b border-emerald-900/10 pb-4 dark:border-emerald-500/20">
              <div>
                <h2 className="text-lg font-bold">Canales Omnicanal y Agente Airbnb</h2>
                <p className="text-xs text-emerald-800/70 dark:text-emerald-200/70">
                  Conecta webhooks de Web, WhatsApp, Instagram, Facebook, TikTok y Airbnb
                </p>
              </div>
              <button type="button" onClick={() => setShowConfig(false)} className="rounded-full p-2 hover:bg-emerald-50 dark:hover:bg-emerald-900/50">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveConfig} className="mt-4 space-y-5">
              {/* Airbnb Agent */}
              <div className="rounded-2xl border border-rose-500/20 bg-rose-50/50 p-4 dark:bg-rose-950/20">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <HomeIcon className="h-4 w-4 text-rose-600" />
                    <span className="font-bold text-sm">Agente IA para Airbnb</span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={!!integrations.chat_airbnb_agent_auto_reply}
                      onChange={(e) =>
                        setIntegrations((p) => ({ ...p, chat_airbnb_agent_auto_reply: e.target.checked }))
                      }
                    />
                    Auto-responder mensajes de Airbnb
                  </label>
                </div>
                <textarea
                  rows={2}
                  value={integrations.chat_agent_prompt}
                  onChange={(e) => setIntegrations((p) => ({ ...p, chat_agent_prompt: e.target.value }))}
                  placeholder="Instrucciones del agente (ej. Tono cálido, ofrecer traslado desde aeropuerto, mencionar WiFi de alta velocidad...)"
                  className="km-input mt-3 text-xs"
                />
              </div>

              {/* WhatsApp Cloud API */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">WhatsApp Phone Number ID</label>
                  <input
                    type="text"
                    value={integrations.chat_whatsapp_phone_id}
                    onChange={(e) => setIntegrations((p) => ({ ...p, chat_whatsapp_phone_id: e.target.value }))}
                    className="km-input text-xs"
                    placeholder="1092837465..."
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">WhatsApp Access Token</label>
                  <input
                    type="password"
                    value={integrations.chat_whatsapp_token}
                    onChange={(e) => setIntegrations((p) => ({ ...p, chat_whatsapp_token: e.target.value }))}
                    className="km-input text-xs"
                    placeholder="EAAG..."
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Instagram Account ID</label>
                  <input
                    type="text"
                    value={integrations.chat_instagram_account_id}
                    onChange={(e) => setIntegrations((p) => ({ ...p, chat_instagram_account_id: e.target.value }))}
                    className="km-input text-xs"
                    placeholder="178414..."
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Facebook Page ID</label>
                  <input
                    type="text"
                    value={integrations.chat_facebook_page_id}
                    onChange={(e) => setIntegrations((p) => ({ ...p, chat_facebook_page_id: e.target.value }))}
                    className="km-input text-xs"
                    placeholder="10293847..."
                  />
                </div>
              </div>

              {/* Webhook URLs */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-800/70 dark:text-emerald-200/70">
                  URLs de Webhook para conectar tus canales
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {['WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'AIRBNB'].map((ch) => (
                    <div
                      key={ch}
                      className="flex items-center justify-between rounded-xl border border-emerald-900/10 bg-emerald-50/50 px-3 py-2 text-xs dark:border-emerald-500/20 dark:bg-emerald-950/40"
                    >
                      <span className="font-semibold">{ch}</span>
                      <button
                        type="button"
                        onClick={() => copyWebhook(ch)}
                        className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300"
                      >
                        {copiedUrl === ch ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedUrl === ch ? 'Copiada' : 'Copiar URL'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowConfig(false)} className="km-btn-ghost text-xs">
                  Cancelar
                </button>
                <button type="submit" disabled={savingConfig} className="km-btn-primary text-xs">
                  {savingConfig ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Guardar configuración
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Test / Simulate Inbound Message */}
      {showTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="km-modal w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-lg font-bold">Simular / Nuevo mensaje</h2>
              <button type="button" onClick={() => setShowTestModal(false)} className="rounded-full p-2 hover:bg-emerald-50 dark:hover:bg-emerald-900/50">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSimulateInbound} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Canal</label>
                <select
                  value={testForm.channel}
                  onChange={(e) => setTestForm((p) => ({ ...p, channel: e.target.value }))}
                  className="km-input text-sm"
                >
                  <option value="WEB">Web</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="INSTAGRAM">Instagram</option>
                  <option value="FACEBOOK">Facebook</option>
                  <option value="TIKTOK">TikTok</option>
                  <option value="AIRBNB">Airbnb</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Nombre del contacto</label>
                <input
                  type="text"
                  required
                  value={testForm.contactName}
                  onChange={(e) => setTestForm((p) => ({ ...p, contactName: e.target.value }))}
                  className="km-input text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Usuario / Teléfono</label>
                <input
                  type="text"
                  value={testForm.contactHandle}
                  onChange={(e) => setTestForm((p) => ({ ...p, contactHandle: e.target.value }))}
                  className="km-input text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Mensaje</label>
                <textarea
                  rows={3}
                  required
                  value={testForm.message}
                  onChange={(e) => setTestForm((p) => ({ ...p, message: e.target.value }))}
                  className="km-input text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={testForm.agentEnabled}
                  onChange={(e) => setTestForm((p) => ({ ...p, agentEnabled: e.target.checked }))}
                />
                Activar Agente IA (auto-respuesta)
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowTestModal(false)} className="km-btn-ghost text-xs">
                  Cancelar
                </button>
                <button type="submit" className="km-btn-primary text-xs">
                  Enviar a Inbox
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
