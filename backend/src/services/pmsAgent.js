import axios from 'axios';
import prisma from '../config/database.js';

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
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const [roomsCount, pendingRes, checkedInRes, arrivalsToday, unreadChats, settings] =
        await Promise.all([
          prisma.room.count(),
          prisma.reservation.count({ where: { status: 'PENDING' } }),
          prisma.reservation.count({ where: { status: 'CHECKED_IN' } }),
          prisma.reservation.count({
            where: { checkIn: { gte: today, lt: tomorrow }, status: { not: 'CANCELLED' } },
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

async function runFallbackNLU(message, user, io) {
  const text = message.trim();
  const lower = text.toLowerCase();
  const actions = [];

  // 1. Overview / summary
  if (/(resumen|estado|estad[ií]stica|ocupaci[oó]n|overview|status|c[oó]mo va)/i.test(lower)) {
    const res = await executeTool('get_overview', {}, user, io);
    return { reply: res.summary, actions: ['get_overview'], cards: res.cards || [] };
  }

  // 2. List rooms
  if (/(lista|ver|cu[aá]les|mostrar|show|list).*(habitaci|cuarto|room)/i.test(lower)) {
    const res = await executeTool('list_rooms', {}, user, io);
    return {
      reply: `Encontré ${res.rooms.length} habitaciones en tu inventario:`,
      actions: ['list_rooms'],
      cards: res.cards || [],
    };
  }

  // 3. Change check-in / check-out time
  const checkInMatch = text.match(/check-?in\s+(?:a|at|para|en)?\s*(\d{1,2}:\d{2})/i);
  if (checkInMatch) {
    const res = await executeTool('update_setting', { key: 'check_in_time', value: checkInMatch[1] }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Listo, actualicé la hora de check-in a ${checkInMatch[1]}.`, actions };
  }

  const checkOutMatch = text.match(/check-?out\s+(?:a|at|para|en)?\s*(\d{1,2}:\d{2})/i);
  if (checkOutMatch) {
    const res = await executeTool('update_setting', { key: 'check_out_time', value: checkOutMatch[1] }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Listo, actualicé la hora de check-out a ${checkOutMatch[1]}.`, actions };
  }

  // 4. Change currency
  const currMatch = text.match(/(?:moneda|currency)\s+(?:a|to|en)?\s*(ARS|COP|USD|EUR)/i);
  if (currMatch) {
    const res = await executeTool('update_setting', { key: 'currency', value: currMatch[1].toUpperCase() }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Moneda actualizada a ${currMatch[1].toUpperCase()}.`, actions };
  }

  // 5. Change property address / name
  const addrMatch = text.match(/(?:direcci[oó]n|ubicaci[oó]n|address)\s+(?:a|en|es|:)\s*(.+)$/i);
  if (addrMatch) {
    const res = await executeTool('update_setting', { key: 'property_address', value: addrMatch[1].trim() }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Dirección actualizada a "${addrMatch[1].trim()}".`, actions };
  }

  const nameMatch = text.match(/(?:nombre del hotel|nombre|property name)\s+(?:a|es|:)\s*(.+)$/i);
  if (nameMatch) {
    const res = await executeTool('update_setting', { key: 'property_name', value: nameMatch[1].trim() }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Nombre de la propiedad actualizado a "${nameMatch[1].trim()}".`, actions };
  }

  // 6. Cleaning status
  const cleanMatch = text.match(/(?:habitaci[oó]n|cuarto|suite|room)\s+["']?([^"']+?)["']?\s+(?:como|en|a)\s+(limpia|limpieza|sucia|mantenimiento|clean|cleaning|maintenance)/i);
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
    return { reply: `Actualizado: ${res.action}`, actions };
  }

  // 7. Room price
  const priceMatch = text.match(/(?:precio|tarifa)\s+(?:de\s+)?(?:la\s+)?(?:habitaci[oó]n\s+)?["']?(.+?)["']?\s+(?:a|en)\s+(\d+(?:\.\d+)?)/i);
  if (priceMatch) {
    const res = await executeTool('update_room_price', { roomQuery: priceMatch[1].trim(), pricePerNight: Number(priceMatch[2]) }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Tarifa actualizada: ${res.action}`, actions };
  }

  // 8. Reservation status
  const resMatch = text.match(/(?:confirma|confirmar|check-?in|check-?out|cancela|cancelar)\s+(?:la\s+)?(?:reserva\s+(?:de\s+)?)?(.+)$/i);
  if (resMatch) {
    let status = 'CONFIRMED';
    if (/check-?in/i.test(lower)) status = 'CHECKED_IN';
    else if (/check-?out/i.test(lower)) status = 'CHECKED_OUT';
    else if (/cancel/i.test(lower)) status = 'CANCELLED';
    const res = await executeTool('update_reservation_status', { query: resMatch[1].trim(), status }, user, io);
    if (!res.ok) return { reply: res.error, actions };
    actions.push(res.action);
    return { reply: `Reserva actualizada: ${res.action}`, actions };
  }

  return {
    reply:
      'Puedo ayudarte a organizar la plataforma en lenguaje natural. Prueba comandos como:\n' +
      '• "Resumen del hotel"\n' +
      '• "Listar habitaciones"\n' +
      '• "Cambia check-in a 15:00" o "Cambia moneda a COP"\n' +
      '• "Pon habitación 101 en limpieza" o "Marca habitación 101 como limpia"\n' +
      '• "Confirma reserva de Juan"',
    actions,
  };
}

export async function runPmsAgent({ message, history = [], user, io }) {
  if (process.env.OPENAI_API_KEY) {
    try {
      const messages = [
        {
          role: 'system',
          content:
            `Eres el Agente Operativo de Kambelleh PMS. Usuario actual: ${user.name} (rol: ${user.role}). ` +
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

  return runFallbackNLU(message, user, io);
}
