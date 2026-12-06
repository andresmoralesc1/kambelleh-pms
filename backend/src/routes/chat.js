import express from 'express';
import axios from 'axios';
import prisma from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { runPmsAgent } from '../services/pmsAgent.js';

const router = express.Router();
export const chatWebhookRouter = express.Router();

const VALID_CHANNELS = new Set([
  'WEB',
  'WHATSAPP',
  'INSTAGRAM',
  'FACEBOOK',
  'TIKTOK',
  'AIRBNB',
]);

const INTEGRATION_KEYS = [
  'chat_web_enabled',
  'chat_whatsapp_enabled',
  'chat_whatsapp_phone_id',
  'chat_whatsapp_token',
  'chat_whatsapp_verify_token',
  'chat_instagram_enabled',
  'chat_instagram_account_id',
  'chat_facebook_enabled',
  'chat_facebook_page_id',
  'chat_tiktok_enabled',
  'chat_tiktok_webhook_secret',
  'chat_airbnb_enabled',
  'chat_airbnb_agent_auto_reply',
  'chat_airbnb_agent_webhook_url',
  'chat_agent_prompt',
];

async function getSettingsMap() {
  const rows = await prisma.setting.findMany();
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';

function checkGuestQuickReply(text, ctx) {
  const lower = (text || '').trim().toLowerCase();
  if (!lower) return null;

  // 1. Thanks / closing
  if (/^(muchas gracias|mil gracias|gracias|ok gracias|dale gracias|thank you|thanks|obrigad[oa])[!.\s]*$/.test(lower)) {
    return `¡Con todo el gusto, ${ctx.contactName}! En ${ctx.propertyName} quedamos muy atentos a cualquier otra consulta.`;
  }

  // 2. Simple greeting
  if (/^(hola|buenas|buenos d[ií]as|buenas tardes|buenas noches|hi|hello|hey|oi|ol[aá])[!.\s]*$/.test(lower)) {
    return `¡Hola ${ctx.contactName}! Soy Coco, el asistente de ${ctx.propertyName}${ctx.address ? ` (${ctx.address})` : ''}. Check-in ${ctx.checkIn} · Check-out ${ctx.checkOut}. ¿En qué te ayudamos hoy?`;
  }

  // 3. Check-in / Check-out times
  if (/(check-?in|check-?out|hora de entrada|hora de salida|a qu[eé] hora)/.test(lower)) {
    return `En ${ctx.propertyName} el check-in es desde las **${ctx.checkIn}** y el check-out hasta las **${ctx.checkOut}**. ¿A qué hora estimas llegar?`;
  }

  // 4. Location / directions
  if (/(ubicaci[oó]n|direcci[oó]n|d[oó]nde quedan|c[oó]mo llegar|address|where are you)/.test(lower)) {
    return `Estamos ubicados en **${ctx.address || ctx.propertyName}**. Escríbenos desde dónde viajas y te orientamos con el trayecto.`;
  }

  // 5. Cancellation policy
  if (/(pol[ií]tica de cancelaci[oó]n|reembolso|puedo cancelar|cancellation policy)/.test(lower)) {
    return `Nuestra política de cancelación en ${ctx.propertyName} es: **${ctx.policy}**.`;
  }

  return null;
}

export async function generateAgentReply(conversation, latestGuestText) {
  const [settings, rooms] = await Promise.all([
    getSettingsMap(),
    prisma.room.findMany({
      select: { name: true, type: true, pricePerNight: true, capacity: true },
      orderBy: { pricePerNight: 'asc' },
      take: 8,
    }),
  ]);

  const propertyName = settings.property_name || 'Kambelleh';
  const address = settings.property_address || '';
  const checkIn = settings.check_in_time || '14:00';
  const checkOut = settings.check_out_time || '10:00';
  const currency = settings.currency || 'COP';
  const services = settings.services_included || 'WiFi';
  const policy = settings.cancellation_policy || 'Flexible';
  const customPrompt = settings.chat_agent_prompt || '';

  const roomSummary = rooms.length
    ? rooms.map((r) => `${r.name} (${r.type}, cap. ${r.capacity}, ${currency} ${r.pricePerNight}/noche)`).join('; ')
    : 'habitaciones disponibles';

  // Layer 1: Deterministic fast-path quick reply (0ms)
  const quick = checkGuestQuickReply(latestGuestText, {
    propertyName,
    address,
    checkIn,
    checkOut,
    currency,
    services,
    policy,
    roomSummary,
    contactName: conversation.contactName,
    channel: conversation.channel,
  });
  if (quick) return quick;

  const history = await prisma.chatMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: 'desc' },
    take: 8,
  });

  const systemPrompt =
    `Eres Coco, el asistente virtual de ${propertyName}${address ? ` (${address})` : ''}. ` +
    `Canal: ${conversation.channel}. Check-in: ${checkIn}, Check-out: ${checkOut}. ` +
    `Moneda: ${currency}. Servicios: ${services}. Política de cancelación: ${policy}. ` +
    `Habitaciones: ${roomSummary}. ${customPrompt} ` +
    `Responde de forma cálida, breve y útil en el idioma del huésped.`;

  // Layer 2: Google Gemini API takeover
  if (process.env.GEMINI_API_KEY) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${process.env.GEMINI_API_KEY}`;
      const contents = history.reverse().map((m) => ({
        role: m.senderType === 'GUEST' ? 'user' : 'model',
        parts: [{ text: m.content }],
      }));
      const resp = await axios.post(
        url,
        {
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 280 },
        },
        { timeout: 12000 }
      );
      const geminiText = resp.data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      if (geminiText) return geminiText;
    } catch (err) {
      console.error('Gemini chat agent fallback:', err.response?.data || err.message);
    }
  }

  // Layer 3: OpenAI fallback if configured
  if (process.env.OPENAI_API_KEY) {
    try {
      const messages = [
        { role: 'system', content: systemPrompt },
        ...history.slice().reverse().map((m) => ({
          role: m.senderType === 'GUEST' ? 'user' : 'assistant',
          content: m.content,
        })),
      ];
      const resp = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        { model: 'gpt-4o-mini', messages, max_tokens: 260, temperature: 0.6 },
        {
          headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
          timeout: 10000,
        }
      );
      const aiText = resp.data?.choices?.[0]?.message?.content?.trim();
      if (aiText) return aiText;
    } catch (err) {
      console.error('OpenAI agent fallback:', err.message);
    }
  }

  // Layer 4: Context-aware local fallback
  const text = (latestGuestText || '').toLowerCase();
  if (/precio|tarifa|disponib|habitaci|cuarto|reserv|price|room|book/.test(text)) {
    return `¡Hola ${conversation.contactName}! Contamos con: ${roomSummary}. Incluye ${services}. Dime tus fechas y número de huéspedes para ayudarte.`;
  }

  return `¡Hola ${conversation.contactName}! Gracias por escribir a ${propertyName}${conversation.channel === 'AIRBNB' ? ' vía Airbnb' : ''}. Check-in ${checkIn} · Check-out ${checkOut}. ¿En qué podemos ayudarte?`;
}

export async function ingestInboundMessage(req, {
  channel,
  externalId,
  contactName,
  contactHandle,
  content,
  externalMsgId,
  metadata,
}) {
  const normalizedChannel = String(channel || 'WEB').toUpperCase();
  if (!VALID_CHANNELS.has(normalizedChannel)) {
    throw new Error(`Canal inválido: ${channel}`);
  }

  const extId = externalId || `${normalizedChannel.toLowerCase()}-${Date.now()}`;
  const settings = await getSettingsMap();
  const autoAgent =
    (normalizedChannel === 'AIRBNB' && settings.chat_airbnb_agent_auto_reply !== 'false') ||
    normalizedChannel === 'WEB';

  let conversation = await prisma.chatConversation.findFirst({
    where: { channel: normalizedChannel, externalId: extId },
  });

  if (!conversation) {
    conversation = await prisma.chatConversation.create({
      data: {
        channel: normalizedChannel,
        externalId: extId,
        contactName: contactName || `Huésped ${normalizedChannel}`,
        contactHandle: contactHandle || null,
        agentEnabled: autoAgent,
        unreadCount: 1,
        lastMessageAt: new Date(),
        lastMessagePreview: content.slice(0, 140),
      },
    });
  } else {
    conversation = await prisma.chatConversation.update({
      where: { id: conversation.id },
      data: {
        contactName: contactName || conversation.contactName,
        contactHandle: contactHandle || conversation.contactHandle,
        unreadCount: { increment: 1 },
        status: 'OPEN',
        lastMessageAt: new Date(),
        lastMessagePreview: content.slice(0, 140),
      },
    });
  }

  const message = await prisma.chatMessage.create({
    data: {
      conversationId: conversation.id,
      senderType: 'GUEST',
      senderName: conversation.contactName,
      content,
      externalMsgId: externalMsgId || null,
      metadata: metadata || undefined,
    },
  });

  const io = req.app?.get('io');
  if (io) {
    io.emit('chat:message', { conversationId: conversation.id, message });
    io.emit('chat:conversation', conversation);
  }

  let agentMessage = null;
  if (conversation.agentEnabled) {
    const replyText = await generateAgentReply(conversation, content);
    agentMessage = await prisma.chatMessage.create({
      data: {
        conversationId: conversation.id,
        senderType: 'AGENT',
        senderName: normalizedChannel === 'AIRBNB' ? 'Agente Airbnb IA' : 'Agente IA',
        content: replyText,
      },
    });
    conversation = await prisma.chatConversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageAt: new Date(),
        lastMessagePreview: replyText.slice(0, 140),
      },
    });
    if (io) {
      io.emit('chat:message', { conversationId: conversation.id, message: agentMessage });
      io.emit('chat:conversation', conversation);
    }
  }

  return { conversation, message, agentMessage };
}

// ================== AUTHENTICATED STAFF ROUTES ==================

// POST /api/chat/agent-command (Natural language platform control for Staff/Admin)
router.post('/agent-command', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const { message, history } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'El comando no puede estar vacío' });
    }
    const io = req.app?.get('io');
    const result = await runPmsAgent({
      message: String(message).trim(),
      history: Array.isArray(history) ? history : [],
      user: req.user,
      io,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/conversations
router.get('/conversations', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const { channel, status, search } = req.query;
    const where = {};
    if (channel && channel !== 'ALL' && VALID_CHANNELS.has(channel.toUpperCase())) {
      where.channel = channel.toUpperCase();
    }
    if (status && status !== 'ALL') {
      where.status = status.toUpperCase();
    }
    if (search && search.trim()) {
      where.OR = [
        { contactName: { contains: search.trim(), mode: 'insensitive' } },
        { contactHandle: { contains: search.trim(), mode: 'insensitive' } },
        { lastMessagePreview: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }

    const [conversations, grouped] = await Promise.all([
      prisma.chatConversation.findMany({
        where,
        orderBy: { lastMessageAt: 'desc' },
        take: 100,
      }),
      prisma.chatConversation.groupBy({
        by: ['channel'],
        _count: { _all: true },
        _sum: { unreadCount: true },
      }),
    ]);

    const channelStats = {};
    for (const g of grouped) {
      channelStats[g.channel] = {
        total: g._count._all,
        unread: g._sum.unreadCount || 0,
      };
    }

    res.json({ conversations, channelStats });
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/conversations (create or simulate inbound message)
router.post('/conversations', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const { channel = 'WEB', contactName, contactHandle, externalId, message, agentEnabled } = req.body;
    if (!contactName || !message) {
      return res.status(400).json({ error: 'contactName y message son requeridos' });
    }

    const result = await ingestInboundMessage(req, {
      channel,
      externalId: externalId || `${String(channel).toLowerCase()}-${Date.now()}`,
      contactName,
      contactHandle,
      content: message,
    });

    if (typeof agentEnabled === 'boolean' && result.conversation.agentEnabled !== agentEnabled) {
      result.conversation = await prisma.chatConversation.update({
        where: { id: result.conversation.id },
        data: { agentEnabled },
      });
    }

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/agent-command (Natural language platform control for Staff/Admin)
router.post('/agent-command', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const { message, history } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'El comando no puede estar vacío' });
    }
    const io = req.app?.get('io');
    const result = await runPmsAgent({
      message: String(message).trim(),
      history: Array.isArray(history) ? history : [],
      user: req.user,
      io,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/conversations/:id/messages
router.get('/conversations/:id/messages', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const conversation = await prisma.chatConversation.findUnique({
      where: { id: req.params.id },
    });
    if (!conversation) {
      return res.status(404).json({ error: 'Conversación no encontrada' });
    }

    const [messages, updated] = await Promise.all([
      prisma.chatMessage.findMany({
        where: { conversationId: conversation.id },
        orderBy: { createdAt: 'asc' },
      }),
      conversation.unreadCount > 0
        ? prisma.chatConversation.update({
            where: { id: conversation.id },
            data: { unreadCount: 0 },
          })
        : Promise.resolve(conversation),
    ]);

    res.json({ conversation: updated, messages });
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/conversations/:id/messages (staff sends reply)
router.post('/conversations/:id/messages', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'El mensaje no puede estar vacío' });
    }

    const existing = await prisma.chatConversation.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Conversación no encontrada' });
    }

    const message = await prisma.chatMessage.create({
      data: {
        conversationId: existing.id,
        senderType: 'STAFF',
        senderName: req.user?.name || 'Staff',
        content: content.trim(),
      },
    });

    const conversation = await prisma.chatConversation.update({
      where: { id: existing.id },
      data: {
        unreadCount: 0,
        lastMessageAt: new Date(),
        lastMessagePreview: content.trim().slice(0, 140),
      },
    });

    // Optional outbound dispatch for WhatsApp Cloud API if configured
    if (existing.channel === 'WHATSAPP' && existing.externalId) {
      const settings = await getSettingsMap();
      if (settings.chat_whatsapp_token && settings.chat_whatsapp_phone_id) {
        axios.post(
          `https://graph.facebook.com/v19.0/${settings.chat_whatsapp_phone_id}/messages`,
          {
            messaging_product: 'whatsapp',
            to: existing.externalId,
            text: { body: content.trim() },
          },
          { headers: { Authorization: `Bearer ${settings.chat_whatsapp_token}` }, timeout: 5000 }
        ).catch((e) => console.error('WhatsApp outbound error:', e.message));
      }
    }

    const io = req.app?.get('io');
    if (io) {
      io.emit('chat:message', { conversationId: conversation.id, message });
      io.emit('chat:conversation', conversation);
    }

    res.status(201).json({ conversation, message });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/chat/conversations/:id (toggle agentEnabled or status)
router.patch('/conversations/:id', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const { status, agentEnabled } = req.body;
    const data = {};
    if (status && ['OPEN', 'PENDING', 'RESOLVED'].includes(status)) data.status = status;
    if (typeof agentEnabled === 'boolean') data.agentEnabled = agentEnabled;

    const conversation = await prisma.chatConversation.update({
      where: { id: req.params.id },
      data,
    });

    const io = req.app?.get('io');
    if (io) io.emit('chat:conversation', conversation);

    res.json(conversation);
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/conversations/:id/agent-reply (trigger AI agent reply on demand)
router.post('/conversations/:id/agent-reply', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const conversation = await prisma.chatConversation.findUnique({ where: { id: req.params.id } });
    if (!conversation) {
      return res.status(404).json({ error: 'Conversación no encontrada' });
    }

    const lastGuestMsg = await prisma.chatMessage.findFirst({
      where: { conversationId: conversation.id, senderType: 'GUEST' },
      orderBy: { createdAt: 'desc' },
    });

    const replyText = await generateAgentReply(conversation, lastGuestMsg?.content || '');
    const message = await prisma.chatMessage.create({
      data: {
        conversationId: conversation.id,
        senderType: 'AGENT',
        senderName: conversation.channel === 'AIRBNB' ? 'Agente Airbnb IA' : 'Agente IA',
        content: replyText,
      },
    });

    const updated = await prisma.chatConversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageAt: new Date(),
        lastMessagePreview: replyText.slice(0, 140),
      },
    });

    const io = req.app?.get('io');
    if (io) {
      io.emit('chat:message', { conversationId: updated.id, message });
      io.emit('chat:conversation', updated);
    }

    res.status(201).json({ conversation: updated, message });
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/integrations
router.get('/integrations', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const map = await getSettingsMap();
    const result = {};
    for (const key of INTEGRATION_KEYS) {
      const val = map[key];
      if (val === 'true') result[key] = true;
      else if (val === 'false') result[key] = false;
      else result[key] = val ?? '';
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// PUT /api/chat/integrations
router.put('/integrations', authenticate, authorize('ADMIN'), async (req, res, next) => {
  try {
    const updates = req.body || {};
    const ops = [];
    for (const key of INTEGRATION_KEYS) {
      if (key in updates) {
        const value = updates[key] === null || updates[key] === undefined ? '' : String(updates[key]);
        ops.push(
          prisma.setting.upsert({
            where: { key },
            update: { value },
            create: { key, value },
          })
        );
      }
    }
    if (ops.length > 0) await prisma.$transaction(ops);

    const map = await getSettingsMap();
    const result = {};
    for (const key of INTEGRATION_KEYS) {
      const val = map[key];
      if (val === 'true') result[key] = true;
      else if (val === 'false') result[key] = false;
      else result[key] = val ?? '';
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// ================== PUBLIC / CHANNEL WEBHOOKS ==================

// GET /api/webhooks/chat/:channel (Meta/WhatsApp/IG/FB verification)
chatWebhookRouter.get('/:channel', async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const settings = await getSettingsMap();
  const expectedToken = settings.chat_whatsapp_verify_token || process.env.CHAT_VERIFY_TOKEN || 'kambelleh_verify';

  if (mode === 'subscribe' && token === expectedToken) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// POST /api/webhooks/chat/:channel (WhatsApp, Instagram, Facebook, TikTok, Airbnb, Web)
chatWebhookRouter.post('/:channel', async (req, res, next) => {
  try {
    const channel = req.params.channel.toUpperCase();
    if (!VALID_CHANNELS.has(channel)) {
      return res.status(400).json({ error: 'Canal no soportado' });
    }

    const body = req.body || {};

    // Support Meta Cloud API / Graph webhook shape (WhatsApp, Instagram, Facebook)
    const entry = body.entry?.[0];
    const changeVal = entry?.changes?.[0]?.value;
    const waMsg = changeVal?.messages?.[0];
    const messengerMsg = entry?.messaging?.[0];

    let externalId = body.externalId || body.senderId || body.threadId;
    let contactName = body.contactName || body.senderName;
    let contactHandle = body.contactHandle || body.handle;
    let content = body.message || body.text || body.content;
    let externalMsgId = body.messageId;

    if (waMsg) {
      externalId = waMsg.from;
      contactName = changeVal?.contacts?.[0]?.profile?.name || `WhatsApp ${waMsg.from}`;
      contactHandle = waMsg.from;
      content = waMsg.text?.body || waMsg.button?.text || '[Archivo adjunto]';
      externalMsgId = waMsg.id;
    } else if (messengerMsg?.message?.text) {
      externalId = messengerMsg.sender?.id;
      contactName = body.contactName || `${channel} ${messengerMsg.sender?.id}`;
      content = messengerMsg.message.text;
      externalMsgId = messengerMsg.message.mid;
    }

    if (!content) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const result = await ingestInboundMessage(req, {
      channel,
      externalId,
      contactName,
      contactHandle,
      content,
      externalMsgId,
      metadata: body,
    });

    res.status(200).json({ received: true, ...result });
  } catch (err) {
    next(err);
  }
});

export default router;
