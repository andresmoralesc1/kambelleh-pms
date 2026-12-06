import express from 'express';
import compress from 'compression';
import { startOfDay, endOfDay, addDays } from 'date-fns';
import { Decimal } from '@prisma/client/runtime/library';
import prisma from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { sendReservationConfirmation, sendCheckinReminder, sendCheckoutReminder, sendInvoice, sendNoShowNotification, sendCancellationConfirmation, sendDepositConfirmation } from '../services/email.js';
import { logActivity } from '../utils/logActivity.js';
import { cache } from '../utils/cache.js';
import { generateInvoicePdf } from '../utils/pdfInvoice.js';

// Helper: notify waitlist when room becomes available
async function notifyWaitlistForRoom(roomType, checkIn, checkOut) {
  const entries = await prisma.waitlist.findMany({
    where: {
      roomType,
      status: 'WAITING',
      checkIn: { lte: checkOut },
      checkOut: { gte: checkIn },
    },
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    take: 1,
    include: { guest: true },
  });

  if (entries.length > 0) {
    const entry = entries[0];
    const expiresAt = addHours(new Date(), 24);
    await prisma.waitlist.update({
      where: { id: entry.id },
      data: { status: 'NOTIFIED', expiresAt },
    });
    sendWaitlistAvailable(entry.guest, roomType, { checkIn, checkOut });
  }
}

const router = express.Router();

// GET /api/reservations
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, roomId, from, to, guestId, page = 1, limit = 20 } = req.query;
    const where = {};

    // GUEST role: only see their own reservations
    if (req.user.role === 'GUEST') {
      const user = await prisma.user.findUnique({ where: { id: req.user.id } });
      if (!user?.guestId) return res.json({ reservations: [], total: 0, page: 1, limit: 20, totalPages: 0 });
      where.guestId = user.guestId;
    } else {
      if (status) where.status = status;
      if (roomId) where.roomId = roomId;
      if (guestId) where.guestId = guestId;
    }

    if (from || to) {
      where.checkIn = {};
      if (from) where.checkIn.gte = new Date(from);
      if (to) where.checkIn.lte = new Date(to);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const cacheKey = `reservations:list:${pageNum}:${limitNum}:${JSON.stringify(where)}`;
    const cached = await cache.get(cacheKey);
    if (cached) return res.json(cached);

    const [total, reservations] = await Promise.all([
      prisma.reservation.count({ where }),
      prisma.reservation.findMany({
        where,
        include: {
          guest: { select: { id: true, name: true, email: true, phone: true } },
          room: { select: { id: true, number: true, name: true } },
        },
        orderBy: { checkIn: 'desc' },
        skip,
        take: limitNum,
      }),
    ]);

    const totalPages = Math.ceil(total / limitNum);
    const result = { reservations, total, page: pageNum, limit: limitNum, totalPages };
    await cache.set(cacheKey, result, 30);
    res.json(result);

    cache.invalidatePattern('reservations:list:*').catch(() => {});
  } catch (err) {
    next(err);
  }
});

// GET /api/reservations/:id
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: req.params.id },
      include: {
        guest: true,
        room: true,
        payments: true,
        createdBy: { select: { name: true } },
      },
    });

    if (!reservation) return res.status(404).json({ error: 'Reserva no encontrada' });

    // IDOR fix: GUEST can only view their own reservations
    if (req.user.role === 'GUEST') {
      const user = await prisma.user.findUnique({ where: { id: req.user.id } });
      if (user?.guestId !== reservation.guestId) {
        return res.status(403).json({ error: 'No tienes permisos para ver esta reserva' });
      }
    } else if (req.user.role !== 'ADMIN' && req.user.role !== 'MANAGER' && req.user.role !== 'RECEPCIONIST') {
      return res.status(403).json({ error: 'No tienes permisos para ver esta reserva' });
    }

    res.json({ reservation });
  } catch (err) {
    next(err);
  }
});

// GUEST: Request cancellation (applies policy, sends confirmation email)
router.post('/guest-cancel/:id', authenticate, async (req, res, next) => {
  try {
    if (req.user.role !== 'GUEST') {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const reservation = await prisma.reservation.findUnique({
      where: { id: req.params.id },
      include: { cancellationPolicy: true },
    });

    if (!reservation) return res.status(404).json({ error: 'Reserva no encontrada' });
    if (user?.guestId !== reservation.guestId) {
      return res.status(403).json({ error: 'No tienes permisos para cancelar esta reserva' });
    }

    if (['CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW'].includes(reservation.status)) {
      return res.status(400).json({ error: 'No se puede cancelar esta reserva en su estado actual' });
    }

    // Calculate refund
    const checkIn = new Date(reservation.checkIn);
    const now = new Date();
    const hoursUntilCheckIn = Math.max(0, (checkIn - now) / (1000 * 60 * 60));

    const policies = await prisma.cancellationPolicy.findMany({ orderBy: { hoursBeforeCheckIn: 'desc' } });
    const policy = policies.find(p => p.hoursBeforeCheckIn <= hoursUntilCheckIn) || policies[policies.length - 1];
    const refundPercentage = policy ? policy.refundPercentage : 0;
    const refundAmount = Number(reservation.totalAmount) * (refundPercentage / 100);

    if (reservation.depositPaid && refundAmount > 0) {
      await prisma.payment.create({
        data: {
          reservationId: reservation.id,
          amount: -refundAmount,
          currency: 'eur',
          status: 'COMPLETED',
          type: 'REFUND',
          notes: `Cancellation refund: ${refundPercentage}% (${policy?.name || 'default policy'})`,
        },
      });
    }

    const updated = await prisma.reservation.update({
      where: { id: req.params.id },
      data: {
        status: 'CANCELLED',
        cancellationReason: 'Cancelled by guest via self-service portal',
        cancellationPolicyId: policy?.id,
      },
      include: { guest: true, room: true },
    });

    await prisma.room.update({ where: { id: reservation.roomId }, data: { status: 'AVAILABLE' } });

    const io = req.app.get('io');
    if (io) io.emit('reservation:updated', updated);

    sendCancellationConfirmation(updated.guest, updated, refundAmount);

    res.json({ reservation: updated, refundAmount, refundPercentage });
  } catch (err) {
    next(err);
  }
});

// GUEST: Request date change (becomes PENDING until staff approves)
router.post('/guest-change-dates/:id', authenticate, async (req, res, next) => {
  try {
    if (req.user.role !== 'GUEST') {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const reservation = await prisma.reservation.findUnique({
      where: { id: req.params.id },
      include: { guest: true, room: true },
    });

    if (!reservation) return res.status(404).json({ error: 'Reserva no encontrada' });
    if (user?.guestId !== reservation.guestId) {
      return res.status(403).json({ error: 'No tienes permisos para modificar esta reserva' });
    }

    if (['CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW'].includes(reservation.status)) {
      return res.status(400).json({ error: 'No se puede modificar esta reserva en su estado actual' });
    }

    const { checkIn, checkOut } = req.body;
    if (!checkIn || !checkOut) {
      return res.status(400).json({ error: 'checkIn y checkOut son requeridos' });
    }

    const newCheckIn = new Date(checkIn);
    const newCheckOut = new Date(checkOut);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (newCheckIn < today) {
      return res.status(400).json({ error: 'La fecha de entrada no puede ser en el pasado' });
    }
    if (newCheckOut <= newCheckIn) {
      return res.status(400).json({ error: 'La fecha de salida debe ser posterior a la de entrada' });
    }

    // Validate availability (no overlapping reservations)
    const overlap = await prisma.reservation.findFirst({
      where: {
        roomId: reservation.roomId,
        id: { not: reservation.id },
        status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
        AND: [
          { checkIn: { lt: newCheckOut } },
          { checkOut: { gt: newCheckIn } },
        ],
      },
    });

    if (overlap) {
      return res.status(409).json({ error: 'La habitación no está disponible para estas fechas' });
    }

    // Create date change request — update to PENDING and note the requested dates
    const updated = await prisma.reservation.update({
      where: { id: req.params.id },
      data: {
        status: 'PENDING',
        checkIn: newCheckIn,
        checkOut: newCheckOut,
        specialRequests: `Solicitud de cambio de fechas por el huésped. ${reservation.specialRequests || ''}`.trim(),
      },
      include: { guest: true, room: true },
    });

    const io = req.app.get('io');
    if (io) io.emit('reservation:updated', updated);

    res.json({ reservation: updated });
  } catch (err) {
    next(err);
  }
});

// POST /api/reservations
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { guestId, roomId, checkIn, checkOut, adults = 1, children = 0, specialRequests, depositAmount, cancellationPolicyId } = req.body;

    if (!guestId || !roomId || !checkIn || !checkOut) {
      return res.status(400).json({ error: 'Huésped, habitación, fecha de entrada y salida son obligatorios' });
    }

    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Past date validation
    if (checkInDate < today) {
      return res.status(400).json({ error: 'La fecha de entrada no puede ser en el pasado' });
    }

    if (checkOutDate <= checkInDate) {
      return res.status(400).json({ error: 'La fecha de salida debe ser posterior a la de entrada' });
    }

    // Race condition fix: use transaction for atomic availability check + booking
    const reservation = await prisma.$transaction(async (tx) => {
      // Check reservation overlap within transaction
      const overlap = await tx.reservation.findFirst({
        where: {
          roomId,
          status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
          AND: [
            { checkIn: { lt: checkOutDate } },
            { checkOut: { gt: checkInDate } },
          ],
        },
      });

      if (overlap) {
        throw Object.assign(new Error('La habitación no está disponible para estas fechas'), { status: 409 });
      }

      // Also check blocked dates for this room/period
      const blockedOverlap = await tx.blockedDate.findFirst({
        where: {
          roomId,
          date: { gte: checkInDate, lt: checkOutDate },
        },
      });

      if (blockedOverlap) {
        throw Object.assign(new Error('La habitación está bloqueada para estas fechas'), { status: 409 });
      }

      // Calculate total
      const room = await tx.room.findUnique({ where: { id: roomId } });
      if (!room) {
        throw Object.assign(new Error('Habitación no encontrada'), { status: 404 });
      }

      const nights = Math.ceil((checkOutDate - checkInDate) / (1000 * 60 * 60 * 24));
      const totalAmount = Number(room.pricePerNight) * nights;

      const created = await tx.reservation.create({
        data: {
          guestId,
          roomId,
          checkIn: checkInDate,
          checkOut: checkOutDate,
          totalAmount,
          adults,
          children,
          specialRequests,
          createdById: req.user.id,
          status: 'PENDING',
          depositAmount: depositAmount ? new Decimal(depositAmount) : null,
          cancellationPolicyId,
        },
        include: { guest: true, room: true },
      });

      return created;
    });

    res.status(201).json({ reservation });

    cache.invalidateDashboard().catch(() => {});

    // Emit socket event for real-time sync
    const io = req.app.get('io');
    if (io) io.emit('reservation:created', reservation);

    // Enviar email de confirmación (no-bloqueante)
    sendReservationConfirmation(reservation.guest, reservation, reservation.room);

    logActivity({ userId: req.user.id, action: 'CREATED', resource: 'RESERVATION', resourceId: reservation.id, details: { guestId, roomId, checkIn, checkOut }, ipAddress: req.ip });
  } catch (err) {
    next(err);
  }
});

// PUT /api/reservations/:id
router.put('/:id', authenticate, async (req, res, next) => {
  try {
    const { checkIn, checkOut, adults, children, specialRequests } = req.body;

    // Fetch reservation for authorization
    const current = await prisma.reservation.findUnique({ where: { id: req.params.id } });
    if (!current) return res.status(404).json({ error: 'Reserva no encontrada' });

    // IDOR: only ADMIN/MANAGER/RECEPCIONIST or the creator can modify
    if (req.user.role !== 'ADMIN' && req.user.role !== 'MANAGER' && req.user.role !== 'RECEPCIONIST' && current.createdById !== req.user.id) {
      return res.status(403).json({ error: 'No tienes permisos para modificar esta reserva' });
    }

    // If changing dates, check availability atomically
    if (checkIn || checkOut) {
      const newCheckIn = checkIn ? new Date(checkIn) : current.checkIn;
      const newCheckOut = checkOut ? new Date(checkOut) : current.checkOut;
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (newCheckIn < today) {
        return res.status(400).json({ error: 'La fecha de entrada no puede ser en el pasado' });
      }
      if (newCheckOut <= newCheckIn) {
        return res.status(400).json({ error: 'La fecha de salida debe ser posterior a la de entrada' });
      }

      // Atomic transaction for date change + availability check
      const reservation = await prisma.$transaction(async (tx) => {
        const overlap = await tx.reservation.findFirst({
          where: {
            roomId: current.roomId,
            id: { not: req.params.id },
            status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
            AND: [
              { checkIn: { lt: newCheckOut } },
              { checkOut: { gt: newCheckIn } },
            ],
          },
        });

        if (overlap) {
          throw Object.assign(new Error('La habitación no está disponible para estas fechas'), { status: 409 });
        }

        // Also check blocked dates
        const blockedOverlap = await tx.blockedDate.findFirst({
          where: {
            roomId: current.roomId,
            date: { gte: newCheckIn, lt: newCheckOut },
          },
        });

        if (blockedOverlap) {
          throw Object.assign(new Error('La habitación está bloqueada para estas fechas'), { status: 409 });
        }

        const room = await tx.room.findUnique({ where: { id: current.roomId } });
        const nights = Math.ceil((newCheckOut - newCheckIn) / (1000 * 60 * 60 * 24));
        const totalAmount = Number(room.pricePerNight) * nights;

        return tx.reservation.update({
          where: { id: req.params.id },
          data: { checkIn: newCheckIn, checkOut: newCheckOut, adults, children, specialRequests, totalAmount },
          include: { guest: true, room: true },
        });
      });

      const io = req.app.get('io');
      if (io) io.emit('reservation:updated', reservation);

      cache.invalidateDashboard().catch(() => {});
      return res.json({ reservation });
    }

    const reservation = await prisma.reservation.update({
      where: { id: req.params.id },
      data: { adults, children, specialRequests },
      include: { guest: true, room: true },
    });

    res.json({ reservation });

    cache.invalidateDashboard().catch(() => {});

    const io = req.app.get('io');
    if (io) io.emit('reservation:updated', reservation);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/reservations/:id/status
router.patch('/:id/status', authenticate, async (req, res, next) => {
  try {
    const { status, cancellationReason } = req.body;
    const validStatuses = ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }

    const reservation = await prisma.reservation.findUnique({ where: { id: req.params.id } });
    if (!reservation) return res.status(404).json({ error: 'Reserva no encontrada' });

    // IDOR: only ADMIN/MANAGER/RECEPCIONIST or the creator can change status
    if (req.user.role !== 'ADMIN' && req.user.role !== 'MANAGER' && req.user.role !== 'RECEPCIONIST' && reservation.createdById !== req.user.id) {
      return res.status(403).json({ error: 'No tienes permisos para cambiar el estado de esta reserva' });
    }

    // Update room status based on reservation status
    if (status === 'CHECKED_IN') {
      await prisma.room.update({ where: { id: reservation.roomId }, data: { status: 'OCCUPIED' } });
    } else if (status === 'CHECKED_OUT') {
      await prisma.room.update({ where: { id: reservation.roomId }, data: { status: 'AVAILABLE', cleaningStatus: 'NEEDS_CLEANING' } });
    } else if (status === 'CANCELLED' || status === 'NO_SHOW') {
      await prisma.room.update({ where: { id: reservation.roomId }, data: { status: 'AVAILABLE' } });
      // Notify waitlist for this room type
      notifyWaitlistForRoom(reservation.room?.type || 'PRIVATE', reservation.checkIn, reservation.checkOut).catch(err => {
        console.error('[reservations] Waitlist notification failed:', err.message);
      });
    }

    // Build update data
    const updateData = { status };
    if (status === 'CANCELLED' && cancellationReason) {
      updateData.cancellationReason = cancellationReason;
    }

    // NO_SHOW handling: auto-billing logic
    if (status === 'NO_SHOW') {
      const noShowFee = reservation.noShowFee ? Number(reservation.noShowFee) : 0;
      const depositPaid = reservation.depositPaid;
      const depositAmount = reservation.depositAmount ? Number(reservation.depositAmount) : 0;

      if (depositPaid && depositAmount >= noShowFee) {
        // Deposit covers no-show fee — mark as charged
        updateData.noShowFeeCharged = true;
        await prisma.payment.create({
          data: {
            reservationId: reservation.id,
            amount: noShowFee,
            currency: 'eur',
            status: 'COMPLETED',
            type: 'NO_SHOW_FEE',
            notes: 'No-show fee charged from deposit',
          },
        });
      } else if (depositPaid && depositAmount < noShowFee) {
        // Partial deposit, create unpaid invoice for difference
        const shortfall = noShowFee - depositAmount;
        updateData.noShowFeeCharged = false;
        await prisma.payment.create({
          data: {
            reservationId: reservation.id,
            amount: shortfall,
            currency: 'eur',
            status: 'PENDING',
            type: 'NO_SHOW_FEE',
            notes: `No-show fee shortfall (deposit ${depositAmount} € applied)`,
          },
        });
      } else if (!depositPaid && noShowFee > 0) {
        // No deposit, create unpaid no-show fee
        await prisma.payment.create({
          data: {
            reservationId: reservation.id,
            amount: noShowFee,
            currency: 'eur',
            status: 'PENDING',
            type: 'NO_SHOW_FEE',
            notes: 'No-show fee - no deposit paid',
          },
        });
      }
    }

    const updated = await prisma.reservation.update({
      where: { id: req.params.id },
      data: updateData,
      include: { guest: true, room: true },
    });

    res.json({ reservation: updated });

    cache.invalidateDashboard().catch(() => {});

    // Emit socket event for real-time sync
    const io = req.app.get('io');
    if (io) io.emit('reservation:updated', updated);

    // Also emit room:updated if status change affected room status
    if (status === 'CHECKED_IN' || status === 'CHECKED_OUT' || status === 'CANCELLED' || status === 'NO_SHOW') {
      const room = await prisma.room.findUnique({ where: { id: reservation.roomId } });
      if (room && io) io.emit('room:updated', room);
    }

    // Email triggers (fire-and-forget, no await)
    if (status === 'CHECKED_IN') {
      sendCheckinReminder(updated.guest, updated, updated.room);
    } else if (status === 'CHECKED_OUT') {
      const payment = await prisma.payment.findFirst({
        where: { reservationId: reservation.id, status: 'COMPLETED' },
        orderBy: { createdAt: 'desc' },
      });
      sendInvoice(updated.guest, updated, updated.room, payment);
      sendCheckoutReminder(updated.guest, updated, updated.room);
    } else if (status === 'NO_SHOW') {
      const noShowFee = reservation.noShowFee ? Number(reservation.noShowFee) : 0;
      sendNoShowNotification(updated.guest, updated, updated.room, noShowFee);
    }

    logActivity({ userId: req.user.id, action: `STATUS_CHANGED_TO_${status}`, resource: 'RESERVATION', resourceId: req.params.id, details: { previousStatus: reservation.status, newStatus: status }, ipAddress: req.ip });
  } catch (err) {
    next(err);
  }
});

// POST /api/reservations/:id/deposit - Record deposit payment
router.post('/:id/deposit', authenticate, async (req, res, next) => {
  try {
    const { amount, paid } = req.body;
    const reservation = await prisma.reservation.findUnique({ where: { id: req.params.id } });
    if (!reservation) return res.status(404).json({ error: 'Reserva no encontrada' });

    const updateData = {};
    if (amount != null) updateData.depositAmount = new Decimal(amount);
    if (paid != null) {
      updateData.depositPaid = paid;
      if (paid) updateData.depositPaidAt = new Date();
    }

    const updated = await prisma.reservation.update({
      where: { id: req.params.id },
      data: updateData,
      include: { guest: true, room: true },
    });

    if (paid && amount) {
      sendDepositConfirmation(updated.guest, updated, Number(amount));
    }

    res.json({ reservation: updated });
  } catch (err) {
    next(err);
  }
});

// POST /api/reservations/:id/cancel - Cancel with refund calculation
router.post('/:id/cancel', authenticate, async (req, res, next) => {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: req.params.id },
      include: { cancellationPolicy: true },
    });
    if (!reservation) return res.status(404).json({ error: 'Reserva no encontrada' });

    if (['CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW'].includes(reservation.status)) {
      return res.status(400).json({ error: 'No se puede cancelar esta reserva en su estado actual' });
    }

    // Calculate refund
    const checkIn = new Date(reservation.checkIn);
    const now = new Date();
    const hoursUntilCheckIn = Math.max(0, (checkIn - now) / (1000 * 60 * 60));

    const policies = await prisma.cancellationPolicy.findMany({ orderBy: { hoursBeforeCheckIn: 'desc' } });
    const policy = policies.find(p => p.hoursBeforeCheckIn <= hoursUntilCheckIn) || policies[policies.length - 1];
    const refundPercentage = policy ? policy.refundPercentage : 0;
    const refundAmount = Number(reservation.totalAmount) * (refundPercentage / 100);

    // If deposit was paid, record refund
    if (reservation.depositPaid && refundAmount > 0) {
      await prisma.payment.create({
        data: {
          reservationId: reservation.id,
          amount: -refundAmount,
          currency: 'eur',
          status: 'COMPLETED',
          type: 'REFUND',
          notes: `Cancellation refund: ${refundPercentage}% of total (${policy?.name || 'default policy'})`,
        },
      });
    }

    // Update reservation
    const updated = await prisma.reservation.update({
      where: { id: req.params.id },
      data: {
        status: 'CANCELLED',
        cancellationReason: 'Cancelled by guest or system',
        cancellationPolicyId: policy?.id,
      },
      include: { guest: true, room: true },
    });

    await prisma.room.update({ where: { id: reservation.roomId }, data: { status: 'AVAILABLE' } });

    const io = req.app.get('io');
    if (io) io.emit('reservation:updated', updated);
    const room = await prisma.room.findUnique({ where: { id: reservation.roomId } });
    if (room && io) io.emit('room:updated', room);

    sendCancellationConfirmation(updated.guest, updated, refundAmount);

    res.json({ reservation: updated, refundAmount, refundPercentage });
  } catch (err) {
    next(err);
  }
});

// GET /api/reservations/:id/invoice - Download PDF invoice (Staff or owning Guest)
router.get('/:id/invoice', authenticate, async (req, res, next) => {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: req.params.id },
      include: {
        guest: true,
        room: true,
        payments: { where: { status: 'COMPLETED' }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!reservation) return res.status(404).json({ error: 'Reserva no encontrada' });

    if (req.user.role === 'GUEST' && reservation.guest?.email !== req.user.email) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const pdfBuffer = await generateInvoicePdf({
      reservation,
      guest: reservation.guest,
      room: reservation.room,
      payment: reservation.payments?.[0] || null,
    });

    const filename = `INV-${reservation.id.slice(0, 8).toUpperCase()}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/reservations/:id
router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res, next) => {
  try {
    const reservation = await prisma.reservation.findUnique({ where: { id: req.params.id } });
    if (!reservation) return res.status(404).json({ error: 'Reserva no encontrada' });

    if (['CHECKED_IN', 'CHECKED_OUT'].includes(reservation.status)) {
      return res.status(409).json({ error: 'No se puede eliminar una reserva con estado check-in o check-out' });
    }

    await prisma.reservation.delete({ where: { id: req.params.id } });
    res.json({ message: 'Reserva eliminada' });
  } catch (err) {
    next(err);
  }
});

export default router;