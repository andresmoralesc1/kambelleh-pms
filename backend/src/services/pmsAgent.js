import axios from 'axios';
import { startOfDay, endOfDay } from 'date-fns';
import prisma from '../config/database.js';

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';

const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'get_overview',
      description: 'Obtiene resumen en vivo del hotel: ocupación, habitaciones, reservas pendientes, llegadas/salidas de hoy y chats sin leer.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_arrivals_today',
      description: 'Lista los huéspedes y reservas que llegan hoy (check-in de hoy).',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_departures_today',
      description: 'Lista los huéspedes y reservas que salen hoy (check-out de hoy).',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_in_house_guests',
      description: 'Lista los huéspedes actualmente hospedados (CHECKED_IN).',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_rooms',
      description: 'Lista todas las habitaciones con su tipo, capacidad, precio por noche y estado de limpieza.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_setting',
      description: 'Actualiza una configuración del hotel (property_name, property_address, property_phone, property_email, check_in_time, check_out_time, currency, cancellation_policy, services_included).',
      parameters: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          value: { type: 'string' },
        },
        required: ['key', 'value'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_room_cleaning',
      description: 'Cambia el estado de limpieza de una habitación por nombre o número.',
      parameters: {
        type: 'object',
        properties: {
          roomQuery: { type: 'string', description: 'Nombre o número de habitación' },
          cleaningStatus: {
            type: 'string',
            enum: ['CLEANED', 'NEEDS_CLEANING', 'IN_CLEANING', 'MAINTENANCE'],
          },
        },
        required: ['roomQuery', 'cleaningStatus'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_room_price',
      description: 'Actualiza el precio por noche de una habitación.',
      parameters: {
        type: 'object',
        properties: {
          roomQuery: { type: 'string' },
          pricePerNight: { type: 'number' },
        },
        required: ['roomQuery', 'pricePerNight'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_room',
      description: 'Crea una nueva habitación en el inventario.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          type: { type: 'string', enum: ['PRIVATE', 'SHARED', 'DORM'] },
          capacity: { type: 'number' },
          pricePerNight: { type: 'number' },
          description: { type: 'string' },
        },
        required: ['name', 'pricePerNight'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_reservation_status',
      description: 'Actualiza el estado de una reserva buscándola por nombre del huésped o ID/código.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Nombre del huésped o ID de reserva' },
          status: {
            type: 'string',
            enum: ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED'],
          },
        },
        required: ['query', 'status'],
      },
    },
  },
];

async function executeTool(name, args, user, io) {
  switch (name) {
    case 'get_overview': {
      const today = new Date();
      const todayStart = startOfDay(today);
      const todayEnd = endOfDay(today);

      const [roomsCount, pendingRes, checkedInRes, arrivalsToday, unreadChats, settings] =
        await Promise.all([
          prisma.room.count(),
          prisma.reservation.count({ where: { status: 'PENDING' } }),
          prisma.reservation.count({ where: { status: 'CHECKED_IN' } }),
          prisma.reservation.count({
            where: { checkIn: { gte: todayStart, lte: todayEnd }, status: { in: ['PENDING', 'CONFIRMED'] } },
          }),
          prisma.chatConversation.aggregate({ _sum: { unreadCount: true } }),
          prisma.setting.findMany({ where: { key: { in: ['property_name', 'property_address', 'currency'] } } }),
        ]);

      const cfg = Object.fromEntries(settings.map((s) => [s.key, s.value]));
      const propName = cfg.property_name || 'Kambelleh';
      const propAddr = cfg.property_address || 'Sin dirección';
      return {
        ok: true,
        summary: `${propName} (${propAddr}) — ${roomsCount} habitaciones · ${checkedInRes} ocupadas · ${pendingRes} pendientes · ${arrivalsToday} llegadas hoy.`,
        cards: [
          {
            type: 'metrics',
            title: propName,
            subtitle: propAddr,
            items: [
              { label: 'Habitaciones', value: roomsCount },
              { label: 'Ocupadas', value: checkedInRes },
              { label: 'Pendientes', value: pendingRes },
              { label: 'Llegadas hoy', value: arrivalsToday },
            ],
          },
        ],
        data: { roomsCount, pendingRes, checkedInRes, arrivalsToday, unreadChats: unreadChats._sum.unreadCount || 0 },
      };
    }

    case 'get_arrivals_today': {
      const now = new Date();
      const todayStart = startOfDay(now);
      const todayEnd = endOfDay(now);
      const arrivals = await prisma.reservation.findMany({
        where: {
          checkIn: { gte: todayStart, lte: todayEnd },
          status: { in: ['PENDING', 'CONFIRMED'] },
        },
        include: {
          guest: { select: { name: true, phone: true } },
          room: { select: { number: true, name: true } },
        },
        orderBy: { checkIn: 'asc' },
      });

      const list = arrivals.length
        ? arrivals
        : await prisma.reservation.findMany({
            where: {
              checkIn: { gt: todayEnd },
              status: { in: ['PENDING', 'CONFIRMED'] },
            },
            include: {
              guest: { select: { name: true, phone: true } },
              room: { select: { number: true, name: true } },
            },
            orderBy: { checkIn: 'asc' },
            take: 5,
          });

      const isToday = arrivals.length > 0;
      const summary = list.length === 0
        ? 'No hay llegadas programadas por ahora.'
        : isToday
        ? `Hoy llegan **${list.length}** ${list.length === 1 ? 'huésped' : 'huéspedes'}:`
        : `No hay llegadas para hoy, pero estas son las **próximas ${list.length} llegadas**:`;

      return {
        ok: true,
        summary,
        cards: list.length
          ? [
              {
                type: 'reservations',
                items: list.map((r) => ({
                  id: r.id,
                  guest: r.guest?.name || 'Huésped',
                  room: `${r.room?.name || 'Habitación'} #${r.room?.number || ''}`,
                  status: r.status,
                  source: r.source,
                  date: new Date(r.checkIn).toISOString().slice(0, 10),
                })),
              },
            ]
          : [],
        data: list,
      };
    }

    case 'get_departures_today': {
      const now = new Date();
      const todayStart = startOfDay(now);
      const todayEnd = endOfDay(now);
      const departures = await prisma.reservation.findMany({
        where: {
          checkOut: { gte: todayStart, lte: todayEnd },
          status: 'CHECKED_IN',
        },
        include: {
          guest: { select: { name: true } },
          room: { select: { number: true, name: true } },
        },
        orderBy: { checkOut: 'asc' },
      });

      return {
        ok: true,
        summary: departures.length
          ? `Hoy salen **${departures.length}** ${departures.length === 1 ? 'huésped' : 'huéspedes'}:`
          : 'No hay salidas (check-out) programadas para hoy.',
        cards: departures.length
          ? [
              {
                type: 'reservations',
                items: departures.map((r) => ({
                  id: r.id,
                  guest: r.guest?.name || 'Huésped',
                  room: `${r.room?.name || 'Habitación'} #${r.room?.number || ''}`,
                  status: r.status,
                  source: r.source,
                  date: new Date(r.checkOut).toISOString().slice(0, 10),
                })),
              },
            ]
          : [],
        data: departures,
      };
    }

    case 'get_in_house_guests': {
      const inHouse = await prisma.reservation.findMany({
        where: { status: 'CHECKED_IN' },
        include: {
          guest: { select: { name: true } },
          room: { select: { number: true, name: true } },
        },
        orderBy: { checkOut: 'asc' },
        take: 10,
      });

      return {
        ok: true,
        summary: inHouse.length
          ? `Actualmente hay **${inHouse.length}** reservas en casa (Check-in activo):`
          : 'No hay huéspedes con check-in activo en este momento.',
        cards: inHouse.length
          ? [
              {
                type: 'reservations',
                items: inHouse.map((r) => ({
                  id: r.id,
                  guest: r.guest?.name || 'Huésped',
                  room: `${r.room?.name || 'Habitación'} #${r.room?.number || ''}`,
                  status: r.status,
                  source: r.source,
                  date: `Salida ${new Date(r.checkOut).toISOString().slice(0, 10)}`,
                })),
              },
            ]
          : [],
        data: inHouse,
      };
    }

    case 'list_rooms': {
      const rooms = await prisma.room.findMany({
        select: { id: true, number: true, name: true, type: true, capacity: true, pricePerNight: true, cleaningStatus: true },
        orderBy: { number: 'asc' },
      });
      return {
        ok: true,
        rooms,
        cards: [
          {
            type: 'rooms',
            items: rooms.slice(0, 8).map((r) => ({
              id: r.id,
              number: r.number,
              name: r.name,
              type: r.type,
              capacity: r.capacity,
              price: Number(r.pricePerNight || 0),
              cleaning: r.cleaningStatus,
            })),
          },
        ],
      };
    }

    case 'update_setting': {
      if (user.role !== 'ADMIN') {
        return { ok: false, error: 'Solo ADMIN puede modificar configuraciones.' };
      }
      const key = String(args.key || '').trim();
      const value = String(args.value ?? '');
      if (!key) return { ok: false, error: 'Falta la clave del setting.' };
      await prisma.setting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      });
      return { ok: true, action: `Setting ${key} = "${value}"` };
    }

    case 'update_room_cleaning': {
      const q = String(args.roomQuery || '').trim();
      const room = await prisma.room.findFirst({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { number: { contains: q, mode: 'insensitive' } },
          ],
        },
      });
      if (!room) return { ok: false, error: `No encontré la habitación "${args.roomQuery}".` };
      const updated = await prisma.room.update({
        where: { id: room.id },
        data: { cleaningStatus: args.cleaningStatus },
      });
      if (io) io.emit('room:updated', updated);
      return { ok: true, action: `${updated.name} (#${updated.number}) → ${updated.cleaningStatus}` };
    }

    case 'update_room_price': {
      if (!['ADMIN', 'MANAGER'].includes(user.role)) {
        return { ok: false, error: 'Se requiere rol ADMIN o MANAGER para cambiar tarifas.' };
      }
      const q = String(args.roomQuery || '').trim();
      const room = await prisma.room.findFirst({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { number: { contains: q, mode: 'insensitive' } },
          ],
        },
      });
      if (!room) return { ok: false, error: `No encontré la habitación "${args.roomQuery}".` };
      const updated = await prisma.room.update({
        where: { id: room.id },
        data: { pricePerNight: Number(args.pricePerNight) },
      });
      if (io) io.emit('room:updated', updated);
      return { ok: true, action: `Tarifa de ${updated.name} → ${updated.pricePerNight}` };
    }

    case 'create_room': {
      if (user.role !== 'ADMIN') {
        return { ok: false, error: 'Solo ADMIN puede crear habitaciones.' };
      }
      const created = await prisma.room.create({
        data: {
          name: String(args.name).trim(),
          type: args.type || 'PRIVATE',
          capacity: Number(args.capacity || 2),
          pricePerNight: Number(args.pricePerNight),
          description: args.description || null,
        },
      });
      if (io) io.emit('room:created', created);
      return { ok: true, action: `Habitación creada: ${created.name} (${created.pricePerNight}/noche)` };
    }

    case 'update_reservation_status': {
      const q = String(args.query || '').trim();
      const reservation = await prisma.reservation.findFirst({
        where: {
          OR: [
            { id: { contains: q, mode: 'insensitive' } },
            { guest: { name: { contains: q, mode: 'insensitive' } } },
          ],
        },
        include: { guest: true, room: true },
        orderBy: { createdAt: 'desc' },
      });
      if (!reservation) return { ok: false, error: `No encontré reserva para "${q}".` };
      const updated = await prisma.reservation.update({
        where: { id: reservation.id },
        data: { status: args.status },
      });
      if (io) io.emit('reservation:updated', updated);
      return {
        ok: true,
        action: `Reserva de ${reservation.guest?.name || reservation.id} (${reservation.room?.name}) → ${updated.status}`,
      };
    }

    default:
      return { ok: false, error: `Herramienta desconocida: ${name}` };
  }
}

async function runDeterministicFastPath(message, user, io) {
  const text = message.trim();
  const lower = text.toLowerCase();
  const actions = [];

  // 1. Arrivals today ("quien viene hoy", "llegadas", "quien llega", "check-ins hoy")
  if (/(qui[eé]n\s+(viene|llega)|llegad[ao]s|arrivals|check-?ins?\s+(de\s+)?hoy|entradas?\s+hoy)/i.test(lower)) {
    const res = await executeTool('get_arrivals_today', {}, user, io);
    return { reply: res.summary, actions: ['get_arrivals_today'], cards: res.cards || [] };
  }

  // 2. Departures today ("quien sale hoy", "salidas", "check-outs hoy")
  if (/(qui[eé]n\s+(sale|se\s+va)|salidas|departures|check-?outs?\s+(de\s+)?hoy)/i.test(lower)) {
    const res = await executeTool('get_departures_today', {}, user, io);
    return { reply: res.summary, actions: ['get_departures_today'], cards: res.cards || [] };
  }

  // 3. Currently in-house guests ("quien esta hospedado", "huespedes actuales", "en casa", "ocupadas")
  if (/(qui[eé]n\s+est[aá]|hospedad|en\s+casa|in-?house|ocupad[ao]s|alojad[ao]s)/i.test(lower)) {
    const res = await executeTool('get_in_house_guests', {}, user, io);
    return { reply: res.summary, actions: ['get_in_house_guests'], cards: res.cards || [] };
  }

  // 4. Housekeeping / dirty rooms ("que hay que limpiar", "habitaciones sucias", "por limpiar")
  if (/(por\s+limpiar|sucias?|hay\s+que\s+limpiar|housekeeping|limpieza\s+pendiente)/i.test(lower)) {
    const dirty = await prisma.room.findMany({
      where: { cleaningStatus: { in: ['NEEDS_CLEANING', 'IN_CLEANING', 'MAINTENANCE'] } },
      orderBy: { number: 'asc' },
    });
    return {
      reply: dirty.length
        ? `Hay **${dirty.length}** habitaciones pendientes de limpieza o mantenimiento:`
        : '¡Todas las habitaciones están limpias (**CLEANED**)!',
      actions: ['list_rooms'],
      cards: dirty.length
        ? [{ type: 'rooms', items: dirty.map((r) => ({ id: r.id, number: r.number, name: r.name, type: r.type, capacity: r.capacity, price: Number(r.pricePerNight || 0), cleaning: r.cleaningStatus })) }]
        : [],
    };
  }

  // 5. Revenue / sales this month ("cuanto hemos vendido", "ingresos", "facturado", "pagos")
  if (/(ingresos|facturad|ventas|dinero|pagos|revenue)/i.test(lower)) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const [sumRes, countRes] = await Promise.all([
      prisma.payment.aggregate({
        where: { status: 'COMPLETED', createdAt: { gte: monthStart } },
        _sum: { amount: true },
      }),
      prisma.payment.count({ where: { status: 'COMPLETED', createdAt: { gte: monthStart } } }),
    ]);
    const total = Number(sumRes._sum.amount || 0);
    return {
      reply: `Ingresos completados este mes: **$${total.toLocaleString()}** (${countRes} pagos registrados).`,
      actions: ['get_overview'],
      cards: [
        {
          type: 'metrics',
          title: 'Finanzas del mes',
          items: [
            { label: 'Ingresos', value: `$${total.toLocaleString()}` },
            { label: 'Pagos', value: countRes },
          ],
        },
      ],
    };
  }

  // 6. Unread chats ("chats", "mensajes sin leer")
  if (/(mensajes\s+sin\s+leer|chats?\s+pendientes|cu[aá]ntos\s+chats|inbox)/i.test(lower)) {
    const convs = await prisma.chatConversation.findMany({
      where: { unreadCount: { gt: 0 } },
      orderBy: { lastMessageAt: 'desc' },
      take: 6,
    });
    return {
      reply: convs.length
        ? `Tienes **${convs.length}** conversaciones con mensajes sin leer:\n${convs.map((c) => `• **${c.contactName}** (${c.channel}): ${c.lastMessagePreview || ''}`).join('\n')}`
        : 'No tienes mensajes sin leer en la bandeja omnicanal.',
      actions: ['get_overview'],
    };
  }

  // 7. Overview / summary
  if (/(resumen|estado|estad[ií]stica|ocupaci[oó]n|overview|status|c[oó]mo va)/i.test(lower)) {
    const res = await executeTool('get_overview', {}, user, io);
    return { reply: res.summary, actions: ['get_overview'], cards: res.cards || [] };
  }

  // 8. List rooms
  if (/(lista|ver|cu[aá]les|mostrar|show|list).*(habitaci|cuarto|room)/i.test(lower)) {
    const res = await executeTool('list_rooms', {}, user, io);
    return {
      reply: `Encontré **${res.rooms.length}** habitaciones en tu inventario:`,
      actions: ['list_rooms'],
      cards: res.cards || [],
    };
  }

  // 9. Mutations: check-in / check-out / currency / address / name / cleaning / price / reservation status
  const checkInMatch = text.match(/check-?in\s+(?:a|at|para|en)?\s*(\d{1,2}:\d{2})/i);
  if (checkInMatch) {
    const res = await executeTool('update_setting', { key: 'check_in_time', value: checkInMatch[1] }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Listo, actualicé la hora de check-in a **${checkInMatch[1]}**.`, actions };
  }

  const checkOutMatch = text.match(/check-?out\s+(?:a|at|para|en)?\s*(\d{1,2}:\d{2})/i);
  if (checkOutMatch) {
    const res = await executeTool('update_setting', { key: 'check_out_time', value: checkOutMatch[1] }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Listo, actualicé la hora de check-out a **${checkOutMatch[1]}**.`, actions };
  }

  const currMatch = text.match(/(?:moneda|currency)\s+(?:a|to|en)?\s*(ARS|COP|USD|EUR)/i);
  if (currMatch) {
    const res = await executeTool('update_setting', { key: 'currency', value: currMatch[1].toUpperCase() }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Moneda actualizada a **${currMatch[1].toUpperCase()}**.`, actions };
  }

  const addrMatch = text.match(/(?:direcci[oó]n|ubicaci[oó]n|address)\s+(?:a|en|es|:)\s*(.+)$/i);
  if (addrMatch) {
    const res = await executeTool('update_setting', { key: 'property_address', value: addrMatch[1].trim() }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Dirección actualizada a **"${addrMatch[1].trim()}"**.`, actions };
  }

  const nameMatch = text.match(/(?:nombre del hotel|nombre|property name)\s+(?:a|es|:)\s*(.+)$/i);
  if (nameMatch) {
    const res = await executeTool('update_setting', { key: 'property_name', value: nameMatch[1].trim() }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Nombre de la propiedad actualizado a **"${nameMatch[1].trim()}"**.`, actions };
  }

  const cleanMatch = text.match(/(?:habitaci[oó]n|cuarto|suite|room)\s+["']?([^"']+?)["']?\s+(?:como|en|a)\s+(limpia|limpieza|sucia|mantenimiento|clean|cleaned|cleaning|maintenance)/i);
  if (cleanMatch) {
    const map = {
      limpia: 'CLEANED',
      clean: 'CLEANED',
      cleaned: 'CLEANED',
      limpieza: 'IN_CLEANING',
      cleaning: 'IN_CLEANING',
      sucia: 'NEEDS_CLEANING',
      mantenimiento: 'MAINTENANCE',
      maintenance: 'MAINTENANCE',
    };
    const status = map[cleanMatch[2].toLowerCase()] || 'NEEDS_CLEANING';
    const res = await executeTool('update_room_cleaning', { roomQuery: cleanMatch[1].trim(), cleaningStatus: status }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Actualizado: **${res.action}**`, actions };
  }

  const priceMatch = text.match(/(?:precio|tarifa)\s+(?:de\s+)?(?:la\s+)?(?:habitaci[oó]n\s+)?["']?(.+?)["']?\s+(?:a|en)\s+(\d+(?:\.\d+)?)/i);
  if (priceMatch) {
    const res = await executeTool('update_room_price', { roomQuery: priceMatch[1].trim(), pricePerNight: Number(priceMatch[2]) }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Tarifa actualizada: **${res.action}**`, actions };
  }

  const resMatch = text.match(/(?:confirma|confirmar|check-?in|check-?out|cancela|cancelar)\s+(?:la\s+)?(?:reserva\s+(?:de\s+)?)?(.+)$/i);
  if (resMatch) {
    let status = 'CONFIRMED';
    if (/check-?in/i.test(lower)) status = 'CHECKED_IN';
    else if (/check-?out/i.test(lower)) status = 'CHECKED_OUT';
    else if (/cancel/i.test(lower)) status = 'CANCELLED';
    const res = await executeTool('update_reservation_status', { query: resMatch[1].trim(), status }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Reserva actualizada: **${res.action}**`, actions };
  }

  return null;
}

async function runGeminiAgent({ message, history = [], user, io }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const geminiTools = [
    {
      functionDeclarations: TOOL_DEFINITIONS.map((t) => ({
        name: t.function.name,
        description: t.function.description,
        parameters: t.function.parameters,
      })),
    },
  ];

  const contents = [
    ...history.slice(-6).map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: String(m.content || '') }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ];

  const systemInstruction = {
    parts: [
      {
        text:
          `Eres Coco, el Agente Operativo IA de Kambelleh PMS. Usuario actual: ${user.name} (rol: ${user.role}). Fecha actual: ${new Date().toISOString().slice(0, 10)}. ` +
          `Usa las herramientas disponibles para consultar datos reales de PostgreSQL (llegadas de hoy, salidas, ocupación, habitaciones) u organizar el hotel en lenguaje natural. Responde de forma clara, breve y útil.`,
      },
    ],
  };

  const executedActions = [];
  const collectedCards = [];

  for (let step = 0; step < 4; step++) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;
    const resp = await axios.post(
      url,
      {
        systemInstruction,
        contents,
        tools: geminiTools,
        generationConfig: { temperature: 0.25, maxOutputTokens: 400 },
      },
      { timeout: 15000 }
    );

    const candidate = resp.data?.candidates?.[0]?.content;
    if (!candidate) break;
    contents.push(candidate);

    const fnCalls = (candidate.parts || []).filter((p) => p.functionCall);
    if (fnCalls.length === 0) {
      const text = (candidate.parts || []).map((p) => p.text || '').join('').trim();
      return {
        reply: text || 'Listo.',
        actions: executedActions,
        cards: collectedCards,
        modelUsed: GEMINI_MODEL,
      };
    }

    const fnResponses = [];
    for (const part of fnCalls) {
      const { name, args } = part.functionCall;
      const result = await executeTool(name, args || {}, user, io);
      if (result.ok && result.action) executedActions.push(result.action);
      else if (result.ok) executedActions.push(name);
      if (Array.isArray(result.cards)) collectedCards.push(...result.cards);
      fnResponses.push({
        functionResponse: {
          name,
          response: result,
        },
      });
    }
    contents.push({ role: 'user', parts: fnResponses });
  }

  return null;
}

export async function runPmsAgent({ message, history = [], user, io }) {
  // 1. Fast-path deterministic queries & commands (0ms latency, exact DB answers)
  const fastResult = await runDeterministicFastPath(message, user, io);
  if (fastResult) return fastResult;

  // 2. Gemini Agent Takeover for open-ended / complex natural language
  if (process.env.GEMINI_API_KEY) {
    try {
      const geminiResult = await runGeminiAgent({ message, history, user, io });
      if (geminiResult) return geminiResult;
    } catch (err) {
      console.error('Gemini PMS Agent error:', err.response?.data || err.message);
    }
  }

  // 3. OpenAI Agent fallback if configured
  if (process.env.OPENAI_API_KEY) {
    try {
      const messages = [
        {
          role: 'system',
          content:
            `Eres Coco, el Agente Operativo de Kambelleh PMS. Usuario actual: ${user.name} (rol: ${user.role}). ` +
            `Usa las herramientas disponibles para consultar u organizar el hotel según lo que pida el usuario en lenguaje natural. ` +
            `Sé claro, conciso y confirma exactamente qué cambios realizaste.`,
        },
        ...history.slice(-6).map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: String(m.content || ''),
        })),
        { role: 'user', content: message },
      ];

      const executedActions = [];
      const collectedCards = [];
      for (let step = 0; step < 4; step++) {
        const resp = await axios.post(
          'https://api.openai.com/v1/chat/completions',
          {
            model: 'gpt-4o-mini',
            messages,
            tools: TOOL_DEFINITIONS,
            tool_choice: 'auto',
            temperature: 0.3,
          },
          { headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, timeout: 15000 }
        );

        const choice = resp.data?.choices?.[0]?.message;
        if (!choice) break;
        messages.push(choice);

        if (!choice.tool_calls || choice.tool_calls.length === 0) {
          return { reply: choice.content || 'Listo.', actions: executedActions, cards: collectedCards };
        }

        for (const call of choice.tool_calls) {
          const parsedArgs = JSON.parse(call.function.arguments || '{}');
          const result = await executeTool(call.function.name, parsedArgs, user, io);
          if (result.ok && result.action) executedActions.push(result.action);
          else if (result.ok) executedActions.push(call.function.name);
          if (Array.isArray(result.cards)) collectedCards.push(...result.cards);
          messages.push({
            role: 'tool',
            tool_call_id: call.id,
            content: JSON.stringify(result),
          });
        }
      }
    } catch (err) {
      console.error('OpenAI PMS Agent fallback:', err.message);
    }
  }

  return {
    reply:
      'Puedo responder al instante o ejecutar cambios en la plataforma. Prueba preguntarme:\n' +
      '• "¿Quién viene hoy?" o "¿Quién sale hoy?"\n' +
      '• "¿Quién está hospedado?" o "Resumen del hotel"\n' +
      '• "¿Qué hay que limpiar?" o "Ingresos del mes"\n' +
      '• "Cambia check-in a 15:00" o "Pon habitación 101 en limpieza"',
    actions: [],
  };
}
