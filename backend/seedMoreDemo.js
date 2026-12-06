import prisma from './src/config/database.js';

function addDays(base, days) {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(12, 0, 0, 0);
  return d;
}

function daysAgo(base, days) {
  return addDays(base, -days);
}

function hoursAgo(h) {
  return new Date(Date.now() - h * 3600 * 1000);
}

function minsAgo(m) {
  return new Date(Date.now() - m * 60 * 1000);
}

async function main() {
  const now = new Date();
  const [rooms, staffUsers] = await Promise.all([
    prisma.room.findMany({ orderBy: { number: 'asc' } }),
    prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'MANAGER', 'RECEPCIONIST'] } },
      orderBy: { createdAt: 'asc' },
    }),
  ]);

  if (rooms.length === 0) {
    throw new Error('No hay habitaciones en la BD para poblar reservas.');
  }
  const staff = staffUsers[0] || null;

  // 1. Additional Guests (idempotent by email)
  const guestProfiles = [
    { name: 'Juliana Ospina', email: 'juliana.ospina@gmail.com', phone: '+57 315 882 1140', nationality: 'Colombia', documentType: 'CC', documentNumber: '1144092831', vip: true },
    { name: 'Daniela Mosquera', email: 'daniela.mosquera@hotmail.com', phone: '+57 318 441 9023', nationality: 'Colombia', documentType: 'CC', documentNumber: '1088332190' },
    { name: 'Thomas Becker', email: 't.becker@web.de', phone: '+49 170 4412398', nationality: 'Alemania', documentType: 'PASSPORT', documentNumber: 'DE4412098' },
    { name: 'Hannah Brooks', email: 'hannah.brooks@gmail.com', phone: '+1 415 622 9811', nationality: 'Estados Unidos', documentType: 'PASSPORT', documentNumber: 'US9981204', vip: true },
    { name: 'Thiago Mendes', email: 'thiago.mendes@uol.com.br', phone: '+55 21 98122 3344', nationality: 'Brasil', documentType: 'PASSPORT', documentNumber: 'BR5541209' },
    { name: 'Claire Dubois', email: 'claire.dubois@orange.fr', phone: '+33 6 44 19 82 10', nationality: 'Francia', documentType: 'PASSPORT', documentNumber: 'FR2209841' },
    { name: 'Andrés Caicedo', email: 'andres.caicedo@cali.co', phone: '+57 316 550 7721', nationality: 'Colombia', documentType: 'CC', documentNumber: '1144123456' },
    { name: 'Megan Taylor', email: 'megan.t@icloud.com', phone: '+44 7700 900412', nationality: 'Reino Unido', documentType: 'PASSPORT', documentNumber: 'UK7712304' },
    { name: 'Sebastián Ortiz', email: 'sebas.ortiz@gmail.com', phone: '+57 300 712 8890', nationality: 'Colombia', documentType: 'CC', documentNumber: '1022987341' },
    { name: 'Laura Benavides', email: 'laura.benavides@gmail.com', phone: '+57 311 209 4412', nationality: 'Colombia', documentType: 'CC', documentNumber: '1014223987', vip: true },
    { name: 'Noah Lindqvist', email: 'noah.lind@gmail.com', phone: '+46 70 123 45 67', nationality: 'Suecia', documentType: 'PASSPORT', documentNumber: 'SE3390123' },
    { name: 'Paula Rincón', email: 'paula.rincon@yahoo.com', phone: '+57 314 908 1122', nationality: 'Colombia', documentType: 'CC', documentNumber: '1098331209' },
    { name: 'Gabriel Costa', email: 'gabriel.costa@gmail.com', phone: '+54 9 11 6612 9087', nationality: 'Argentina', documentType: 'DNI', documentNumber: '40123987' },
    { name: 'Emma Tremblay', email: 'emma.tremblay@rogers.ca', phone: '+1 514 788 2219', nationality: 'Canadá', documentType: 'PASSPORT', documentNumber: 'CA8812390' },
  ];

  const guests = [];
  for (const g of guestProfiles) {
    let found = await prisma.guest.findFirst({ where: { email: g.email } });
    if (!found) found = await prisma.guest.create({ data: g });
    guests.push(found);
  }

  // 2. Build 3-month reservation schedule (non-overlapping per room)
  const sources = ['AIRBNB', 'BOOKING', 'DIRECT', 'PUBLIC_WIDGET', 'WALKIN'];
  const specialReqPool = [
    'Llegada después de las 4 PM, lancha desde Buenaventura',
    'Alergia a mariscos en el desayuno',
    'Celebración de aniversario — vista al mar si es posible',
    'Necesita check-in temprano si hay disponibilidad',
    'Viaja con tabla de surf',
    null,
    null,
  ];

  // Plan staggered blocks per room from day -28 up to day +95 (Dec 2026 - Mar 2027)
  let createdReservations = 0;
  let createdPayments = 0;
  let createdNotes = 0;

  for (let rIdx = 0; rIdx < rooms.length; rIdx++) {
    const room = rooms[rIdx];
    const existingForRoom = await prisma.reservation.findMany({
      where: { roomId: room.id, status: { not: 'CANCELLED' } },
      select: { checkIn: true, checkOut: true },
    });

    const overlaps = (ci, co) =>
      existingForRoom.some((e) => ci < new Date(e.checkOut) && co > new Date(e.checkIn));

    let cursor = -25 + (rIdx % 3) * 2;
    let slotIdx = 0;
    while (cursor < 94) {
      const stayLen = 2 + ((rIdx + slotIdx) % 4); // 2 to 5 nights
      const gap = 1 + ((rIdx + slotIdx) % 3);     // 1 to 3 nights between stays
      const checkIn = addDays(now, cursor);
      const checkOut = addDays(now, cursor + stayLen);
      cursor += stayLen + gap;
      slotIdx++;

      if (overlaps(checkIn, checkOut)) continue;

      const guest = guests[(rIdx * 5 + slotIdx) % guests.length];
      const source = sources[(rIdx + slotIdx) % sources.length];
      const nights = stayLen;
      const totalAmount = Number(room.pricePerNight || 150000) * nights;

      let status = 'CONFIRMED';
      if (cursor - gap <= 0) {
        status = 'CHECKED_OUT';
      } else if (checkIn <= now && checkOut > now) {
        status = 'CHECKED_IN';
      } else if (slotIdx % 4 === 0) {
        status = 'PENDING';
      }

      const depositPaid = status === 'CHECKED_OUT' || status === 'CHECKED_IN' || slotIdx % 2 === 0;
      const depositAmount = Math.round(totalAmount * 0.3);

      const created = await prisma.reservation.create({
        data: {
          guestId: guest.id,
          roomId: room.id,
          checkIn,
          checkOut,
          status,
          totalAmount,
          adults: Math.min(room.capacity, 1 + ((rIdx + slotIdx) % 2)),
          children: slotIdx % 5 === 0 ? 1 : 0,
          specialRequests: specialReqPool[(rIdx + slotIdx) % specialReqPool.length],
          source,
          depositPaid,
          depositAmount,
          depositPaidAt: depositPaid ? checkIn : null,
          createdById: staff?.id || null,
          createdAt: daysAgo(checkIn, 7 + (slotIdx % 10)),
        },
      });
      existingForRoom.push({ checkIn, checkOut });
      createdReservations++;

      if (status === 'CHECKED_OUT') {
        await prisma.payment.create({
          data: {
            reservationId: created.id,
            amount: totalAmount,
            currency: 'cop',
            status: 'COMPLETED',
            type: 'FULL',
            method: source === 'AIRBNB' ? 'airbnb_payout' : 'transfer',
            notes: `Pago completo estadía ${nights} noches`,
            createdAt: checkOut,
          },
        });
        createdPayments++;
      } else if (depositPaid) {
        await prisma.payment.create({
          data: {
            reservationId: created.id,
            amount: depositAmount,
            currency: 'cop',
            status: 'COMPLETED',
            type: 'DEPOSIT',
            method: 'transfer',
            notes: 'Anticipo 30% confirmado',
            createdAt: daysAgo(checkIn, 3),
          },
        });
        createdPayments++;
      }

      if (slotIdx % 6 === 0 && staff) {
        await prisma.internalNote.create({
          data: {
            content: 'Huésped confirmó llegada en lancha de las 13:30 desde el muelle.',
            authorName: staff.name,
            reservationId: created.id,
            guestId: guest.id,
          },
        });
        createdNotes++;
      }
    }
  }

  // 3. Waitlist entries for high season (Dec-Feb)
  const existingWaitlist = await prisma.waitlist.count();
  let createdWaitlist = 0;
  if (existingWaitlist < 5) {
    const wlSamples = [
      { guest: guests[0], roomType: 'PRIVATE', offsetIn: 14, offsetOut: 18, priority: 2 },
      { guest: guests[3], roomType: 'PRIVATE', offsetIn: 25, offsetOut: 29, priority: 3 },
      { guest: guests[6], roomType: 'DORM', offsetIn: 32, offsetOut: 36, priority: 1 },
      { guest: guests[9], roomType: 'PRIVATE', offsetIn: 48, offsetOut: 52, priority: 2 },
    ];
    for (const w of wlSamples) {
      await prisma.waitlist.create({
        data: {
          guestId: w.guest.id,
          roomType: w.roomType,
          checkIn: addDays(now, w.offsetIn),
          checkOut: addDays(now, w.offsetOut),
          priority: w.priority,
          status: 'WAITING',
        },
      });
      createdWaitlist++;
    }
  }

  // 4. Cleaning logs history
  let createdCleaning = 0;
  if (staff) {
    for (let i = 0; i < Math.min(6, rooms.length); i++) {
      await prisma.cleaningLog.create({
        data: {
          roomId: rooms[i].id,
          staffId: staff.id,
          performedBy: staff.name,
          status: 'CLEANED',
          notes: 'Cambio completo de sábanas, toallas y revisión de aire/ventilador.',
          createdAt: hoursAgo(4 + i * 6),
          completedAt: hoursAgo(3 + i * 6),
        },
      });
      createdCleaning++;
    }
  }

  // 5. Rich Omnichannel Conversations (Web, WhatsApp, Instagram, Facebook, TikTok, Airbnb)
  const chatScenarios = [
    {
      channel: 'AIRBNB',
      externalId: 'demo-airbnb-101',
      contactName: 'Sophia Miller',
      contactHandle: 'Airbnb · Thread #AB-9821',
      status: 'OPEN',
      agentEnabled: true,
      unreadCount: 1,
      messages: [
        { senderType: 'GUEST', senderName: 'Sophia Miller', content: 'Hi! We arrive at Buenaventura dock at 1pm, how do we take the boat to La Barra?', at: minsAgo(48) },
        { senderType: 'AGENT', senderName: 'Agente Airbnb IA', content: 'Hi Sophia! Welcome to Kambelleh in La Barra, Buenaventura. Boats leave from the tourist dock around 1:00 PM – 2:00 PM (approx. 45 min). Check-in starts at 14:00. Would you like us to help coordinate your boat?', at: minsAgo(47) },
        { senderType: 'GUEST', senderName: 'Sophia Miller', content: 'Yes please! For 2 guests on Dec 20.', at: minsAgo(14) },
      ],
    },
    {
      channel: 'AIRBNB',
      externalId: 'demo-airbnb-102',
      contactName: 'Marc Lefèvre',
      contactHandle: 'Airbnb · Thread #AB-7740',
      status: 'OPEN',
      agentEnabled: true,
      unreadCount: 0,
      messages: [
        { senderType: 'GUEST', senderName: 'Marc Lefèvre', content: 'Bonjour! Est-ce que le petit-déjeuner est inclus dans la Suite Palmera?', at: hoursAgo(3) },
        { senderType: 'AGENT', senderName: 'Agente Airbnb IA', content: 'Bonjour Marc! Oui, el desayuno está incluido en Kambelleh junto con WiFi. Check-in 14:00 · Check-out 10:00.', at: hoursAgo(2.9) },
      ],
    },
    {
      channel: 'AIRBNB',
      externalId: 'demo-airbnb-103',
      contactName: 'Camila Andrade',
      contactHandle: 'Airbnb · Thread #AB-6502',
      status: 'RESOLVED',
      agentEnabled: true,
      unreadCount: 0,
      messages: [
        { senderType: 'GUEST', senderName: 'Camila Andrade', content: '¿Tienen disponibilidad para Año Nuevo del 30 de diciembre al 3 de enero?', at: hoursAgo(26) },
        { senderType: 'AGENT', senderName: 'Agente Airbnb IA', content: '¡Hola Camila! Tenemos cabañas disponibles para fin de año. Escríbenos cuántas personas viajan y te confirmamos tarifa exacta en COP.', at: hoursAgo(25.9) },
        { senderType: 'STAFF', senderName: staff?.name || 'Recepción', content: 'Camila, ya te enviamos la oferta especial por el hilo de Airbnb ¡Te esperamos!', at: hoursAgo(24) },
      ],
    },
    {
      channel: 'WHATSAPP',
      externalId: '573158821140',
      contactName: 'Juliana Ospina',
      contactHandle: '+57 315 882 1140',
      status: 'OPEN',
      agentEnabled: false,
      unreadCount: 2,
      messages: [
        { senderType: 'GUEST', senderName: 'Juliana Ospina', content: 'Hola! Vamos un grupo de 5 amigas para el puente de Reyes en enero.', at: minsAgo(35) },
        { senderType: 'GUEST', senderName: 'Juliana Ospina', content: '¿Nos pueden cotizar 2 cabañas privadas con desayuno?', at: minsAgo(32) },
      ],
    },
    {
      channel: 'WHATSAPP',
      externalId: '573165507721',
      contactName: 'Andrés Caicedo',
      contactHandle: '+57 316 550 7721',
      status: 'PENDING',
      agentEnabled: false,
      unreadCount: 0,
      messages: [
        { senderType: 'GUEST', senderName: 'Andrés Caicedo', content: 'Buenas tardes, ya hice la transferencia del 30% para la reserva de febrero.', at: hoursAgo(5) },
        { senderType: 'STAFF', senderName: staff?.name || 'Recepción', content: '¡Recibido Andrés! Ya registramos tu depósito y te enviamos la factura PDF al correo.', at: hoursAgo(4.5) },
      ],
    },
    {
      channel: 'WHATSAPP',
      externalId: '5521981223344',
      contactName: 'Thiago Mendes',
      contactHandle: '+55 21 98122 3344',
      status: 'OPEN',
      agentEnabled: true,
      unreadCount: 1,
      messages: [
        { senderType: 'GUEST', senderName: 'Thiago Mendes', content: 'Oi! Tem lugar pra guardar prancha de surf aí?', at: hoursAgo(1.5) },
        { senderType: 'AGENT', senderName: 'Agente IA', content: 'Oi Thiago! Sim, em Kambelleh temos espaço seguro para pranchas de surf sem custo adicional.', at: hoursAgo(1.4) },
        { senderType: 'GUEST', senderName: 'Thiago Mendes', content: 'Show! Fechando 4 noites agora.', at: minsAgo(22) },
      ],
    },
    {
      channel: 'INSTAGRAM',
      externalId: 'ig-vale-surf',
      contactName: 'Valentina Ruiz',
      contactHandle: '@valeruiz.surf',
      status: 'OPEN',
      agentEnabled: false,
      unreadCount: 1,
      messages: [
        { senderType: 'GUEST', senderName: 'Valentina Ruiz', content: 'Vi el reel de la playa en La Barra 😍 ¿Cuánto vale la noche para 2 personas en enero?', at: minsAgo(55) },
      ],
    },
    {
      channel: 'INSTAGRAM',
      externalId: 'ig-mateo-trip',
      contactName: 'Mateo Fernández',
      contactHandle: '@mateo.viaja',
      status: 'RESOLVED',
      agentEnabled: false,
      unreadCount: 0,
      messages: [
        { senderType: 'GUEST', senderName: 'Mateo Fernández', content: 'Hola! ¿Aceptan mascotas pequeñas en la Eco-Cabin?', at: hoursAgo(18) },
        { senderType: 'STAFF', senderName: staff?.name || 'Recepción', content: '¡Hola Mateo! Sí, en las cabañas privadas aceptamos mascotas pequeñas con previo aviso.', at: hoursAgo(17) },
      ],
    },
    {
      channel: 'FACEBOOK',
      externalId: 'fb-carlos-b',
      contactName: 'Carlos Benítez',
      contactHandle: 'fb.com/carlos.benitez',
      status: 'OPEN',
      agentEnabled: false,
      unreadCount: 1,
      messages: [
        { senderType: 'GUEST', senderName: 'Carlos Benítez', content: 'Hola, ¿tienen tours de avistamiento o caminata por los manglares?', at: hoursAgo(2) },
      ],
    },
    {
      channel: 'FACEBOOK',
      externalId: 'fb-paula-r',
      contactName: 'Paula Rincón',
      contactHandle: 'fb.com/paula.rincon',
      status: 'PENDING',
      agentEnabled: false,
      unreadCount: 0,
      messages: [
        { senderType: 'GUEST', senderName: 'Paula Rincón', content: '¿Tienen WiFi bueno para trabajar remoto unos días en febrero?', at: hoursAgo(9) },
        { senderType: 'STAFF', senderName: staff?.name || 'Recepción', content: 'Sí Paula, contamos con WiFi estable en zonas comunes y cabañas.', at: hoursAgo(8.5) },
      ],
    },
    {
      channel: 'TIKTOK',
      externalId: 'tt-dani-pacifico',
      contactName: 'Daniela Pacífico',
      contactHandle: '@danipacifico',
      status: 'OPEN',
      agentEnabled: false,
      unreadCount: 2,
      messages: [
        { senderType: 'GUEST', senderName: 'Daniela Pacífico', content: 'Me salió su video en Para Ti 🔥 ¿cómo reservo directo sin pagar comisiones?', at: minsAgo(19) },
        { senderType: 'GUEST', senderName: 'Daniela Pacífico', content: '¿Tienen enlace directo para el 15 al 19 de enero?', at: minsAgo(18) },
      ],
    },
    {
      channel: 'TIKTOK',
      externalId: 'tt-noah-travel',
      contactName: 'Noah Lindqvist',
      contactHandle: '@noahlind.travels',
      status: 'OPEN',
      agentEnabled: true,
      unreadCount: 0,
      messages: [
        { senderType: 'GUEST', senderName: 'Noah Lindqvist', content: 'Bro that sunset spot looks unreal!! Whats the check-in time?', at: hoursAgo(6) },
        { senderType: 'AGENT', senderName: 'Agente IA', content: 'Hi Noah! Check-in starts at 14:00 and check-out is at 10:00. You can book directly on our website!', at: hoursAgo(5.9) },
      ],
    },
    {
      channel: 'WEB',
      externalId: 'web-hannah-usa',
      contactName: 'Hannah Brooks',
      contactHandle: 'hannah.brooks@gmail.com',
      status: 'OPEN',
      agentEnabled: false,
      unreadCount: 1,
      messages: [
        { senderType: 'GUEST', senderName: 'Hannah Brooks', content: 'Hi! Looking at the Suite Mirador Tropical for 4 nights in February. Is breakfast included?', at: minsAgo(11) },
      ],
    },
    {
      channel: 'WEB',
      externalId: 'web-emma-ca',
      contactName: 'Emma Tremblay',
      contactHandle: 'emma.tremblay@rogers.ca',
      status: 'RESOLVED',
      agentEnabled: false,
      unreadCount: 0,
      messages: [
        { senderType: 'GUEST', senderName: 'Emma Tremblay', content: 'Just booked for March! Can I pay the deposit via bank transfer?', at: hoursAgo(30) },
        { senderType: 'STAFF', senderName: staff?.name || 'Recepción', content: 'Yes Emma! We sent the transfer details and your reservation confirmation by email.', at: hoursAgo(29) },
      ],
    },
  ];

  let createdChats = 0;
  for (const sc of chatScenarios) {
    const existing = await prisma.chatConversation.findFirst({
      where: { channel: sc.channel, externalId: sc.externalId },
    });
    if (existing) continue;

    const lastMsg = sc.messages[sc.messages.length - 1];
    const conv = await prisma.chatConversation.create({
      data: {
        channel: sc.channel,
        externalId: sc.externalId,
        contactName: sc.contactName,
        contactHandle: sc.contactHandle,
        status: sc.status,
        agentEnabled: sc.agentEnabled,
        unreadCount: sc.unreadCount,
        lastMessageAt: lastMsg.at,
        lastMessagePreview: lastMsg.content.slice(0, 140),
      },
    });

    for (const m of sc.messages) {
      await prisma.chatMessage.create({
        data: {
          conversationId: conv.id,
          senderType: m.senderType,
          senderName: m.senderName,
          content: m.content,
          createdAt: m.at,
        },
      });
    }
    createdChats++;
  }

  // 6. Seed recent ActivityLog entries (shifts + operations)
  let createdLogs = 0;
  if (staff) {
    const existingShifts = await prisma.activityLog.count({ where: { resource: 'SHIFT' } });
    if (existingShifts === 0) {
      const sampleLogs = [
        { action: 'SHIFT_CLOSED', resource: 'SHIFT', details: { durationSeconds: 28800, formatted: '08:00:00' }, createdAt: hoursAgo(16) },
        { action: 'SHIFT_CLOSED', resource: 'SHIFT', details: { durationSeconds: 27420, formatted: '07:37:00' }, createdAt: hoursAgo(40) },
        { action: 'RESERVATION_CONFIRMED', resource: 'RESERVATION', details: { source: 'AIRBNB', note: 'Confirmación automática temporada alta' }, createdAt: hoursAgo(6) },
        { action: 'ROOM_CLEANED', resource: 'ROOM', details: { room: '101', status: 'CLEANED' }, createdAt: hoursAgo(3) },
      ];
      for (const l of sampleLogs) {
        await prisma.activityLog.create({
          data: {
            userId: staff.id,
            action: l.action,
            resource: l.resource,
            details: l.details,
            createdAt: l.createdAt,
          },
        });
        createdLogs++;
      }
    }
  }

  console.log(JSON.stringify({
    guestsReady: guests.length,
    createdReservations,
    createdPayments,
    createdNotes,
    createdWaitlist,
    createdCleaning,
    createdChats,
    createdLogs,
  }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
