import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '../api';
import { toast } from '../components/ToastProvider';
import { useLanguage } from '../context/LanguageContext';

// Keys factory
export const keys = {
  rooms: () => ['rooms'],
  room: (id) => ['rooms', id],
  reservations: (params) => ['reservations', params],
  reservation: (id) => ['reservations', id],
  guests: (params) => ['guests', params],
  guest: (id) => ['guests', id],
  dashboard: () => ['dashboard'],
  calendar: (month) => ['dashboard', 'calendar', month],
  cancellationPolicies: () => ['cancellation-policies'],
  waitlist: (params) => ['waitlist', params],
};

// Rooms
export function useRooms(params) {
  return useQuery({ queryKey: keys.rooms(), queryFn: () => api.getRooms(params).then(r => r.data) });
}
export function useRoom(id) {
  return useQuery({ queryKey: keys.room(id), queryFn: () => api.getRoom(id).then(r => r.data), enabled: !!id });
}
export function useCreateRoom() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.createRoom,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.rooms() });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      qc.invalidateQueries({ queryKey: keys.calendar() });
      toast.success(t('toasts.roomCreated'));
    },
    onError: () => {
      toast.error(t('toasts.roomCreateError'));
    },
  });
}
export function useUpdateRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => api.updateRoom(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: keys.room(id) });
      qc.invalidateQueries({ queryKey: keys.rooms() });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
    }
  });
}
export function useDeleteRoom() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.deleteRoom,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.rooms() });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      qc.invalidateQueries({ queryKey: keys.calendar() });
      toast.success(t('toasts.roomDeleted'));
    },
    onError: () => {
      toast.error(t('toasts.roomDeleteError'));
    },
  });
}

// Reservations
export function useReservations(params) {
  return useQuery({ queryKey: keys.reservations(params), queryFn: () => api.getReservations(params).then(r => r.data) });
}
export function useReservation(id) {
  return useQuery({ queryKey: keys.reservation(id), queryFn: () => api.getReservation(id).then(r => r.data), enabled: !!id });
}
export function useCreateReservation() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.createReservation,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reservations'], refetchType: 'all' });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      qc.invalidateQueries({ queryKey: keys.calendar() });
      qc.invalidateQueries({ queryKey: keys.rooms() });
      toast.success(t('toasts.reservationCreated'));
    },
    onError: () => {
      toast.error(t('toasts.reservationCreateError'));
    },
  });
}
export function useUpdateReservation() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: ({ id, data }) => api.updateReservation(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: keys.reservation(id) });
      qc.invalidateQueries({ queryKey: ['reservations'], refetchType: 'all' });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      qc.invalidateQueries({ queryKey: keys.calendar() });
      qc.invalidateQueries({ queryKey: keys.rooms() });
      toast.success(t('toasts.reservationUpdated'));
    },
    onError: () => {
      toast.error(t('toasts.reservationUpdateError'));
    },
  });
}
export function useUpdateReservationStatus() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: ({ id, status, cancellationReason }) => api.updateReservationStatus(id, status, cancellationReason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reservations'], refetchType: 'all' });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      qc.invalidateQueries({ queryKey: keys.calendar() });
      qc.invalidateQueries({ queryKey: keys.rooms() });
      toast.success(t('toasts.reservationStatusUpdated'));
    },
    onError: () => {
      toast.error(t('toasts.reservationStatusError'));
    },
  });
}
export function useDeleteReservation() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.deleteReservation,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reservations'], refetchType: 'all' });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      qc.invalidateQueries({ queryKey: keys.calendar() });
      qc.invalidateQueries({ queryKey: keys.rooms() });
      toast.success(t('toasts.reservationDeleted'));
    },
    onError: () => {
      toast.error(t('toasts.reservationDeleteError'));
    },
  });
}

// Guests
export function useGuests(params) {
  return useQuery({ queryKey: keys.guests(params), queryFn: () => api.getGuests(params).then(r => r.data), placeholderData: { guests: [] } });
}
export function useGuest(id) {
  return useQuery({ queryKey: keys.guest(id), queryFn: () => api.getGuest(id).then(r => r.data), enabled: !!id });
}
export function useCreateGuest() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.createGuest,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['guests'] });
      toast.success(t('toasts.guestCreated'));
    },
    onError: () => {
      toast.error(t('toasts.guestCreateError'));
    },
  });
}
export function useUpdateGuest() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: ({ id, data }) => api.updateGuest(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['guests'] });
      toast.success(t('toasts.guestUpdated'));
    },
    onError: () => {
      toast.error(t('toasts.guestUpdateError'));
    },
  });
}
export function useDeleteGuest() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.deleteGuest,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['guests'] });
      toast.success(t('toasts.guestDeleted'));
    },
    onError: () => {
      toast.error(t('toasts.guestDeleteError'));
    },
  });
}

// Users / Staff
export function useUsers() {
  return useQuery({ queryKey: ['users'], queryFn: () => api.getUsers().then(r => r.data), placeholderData: { users: [] } });
}
export function useCreateUser() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.createUser,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('toasts.userCreated'));
    },
    onError: () => {
      toast.error(t('toasts.userCreateError'));
    },
  });
}
export function useUpdateUser() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: ({ id, data }) => api.updateUser(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('toasts.userUpdated'));
    },
    onError: () => {
      toast.error(t('toasts.userUpdateError'));
    },
  });
}
export function useDeleteUser() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.deleteUser,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('toasts.userDeleted'));
    },
    onError: () => {
      toast.error(t('toasts.userDeleteError'));
    },
  });
}
export function useChangePassword() {
  const { t } = useLanguage();
  return useMutation({
    mutationFn: ({ id, data }) => api.changePassword(id, data),
    onSuccess: () => {
      toast.success(t('toasts.passwordUpdated'));
    },
    onError: () => {
      toast.error(t('toasts.passwordError'));
    },
  });
}

// Dashboard
export function useDashboardStats() {
  return useQuery({ queryKey: keys.dashboard(), queryFn: () => api.getDashboardStats().then(r => r.data), refetchInterval: 60000 });
}
export function useDashboardCalendar(month, roomId, status) {
  return useQuery({
    queryKey: keys.calendar(month),
    queryFn: () => api.getDashboardCalendar({ month, ...(roomId && { roomId }), ...(status && { status }) }).then(r => r.data),
    enabled: !!month,
  });
}

// Payments
export function useCreatePaymentIntent() {
  return useMutation({ mutationFn: api.createPaymentIntent });
}

// Cleaning
export function useRoomCleaningLogs(roomId) {
  return useQuery({
    queryKey: ['rooms', roomId, 'cleaning-logs'],
    queryFn: () => api.getRoomCleaningLogs(roomId).then(r => r.data),
    enabled: !!roomId,
  });
}
export function useUpdateRoomCleaningStatus() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: ({ roomId, status }) => api.updateRoomCleaningStatus(roomId, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.rooms() });
      toast.success(t('toasts.cleaningUpdated'));
    },
    onError: () => {
      toast.error(t('toasts.cleaningError'));
    },
  });
}
export function useCreateCleaningLog() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: ({ roomId, data }) => api.createCleaningLog(roomId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.rooms() });
      toast.success(t('toasts.cleaningLogCreated'));
    },
    onError: () => {
      toast.error(t('toasts.cleaningLogError'));
    },
  });
}

// Internal Notes
export function useNotes(params) {
  return useQuery({
    queryKey: ['notes', params],
    queryFn: () => api.getNotes(params).then(r => r.data),
    enabled: !!params.guestId || !!params.reservationId,
  });
}
export function useCreateNote() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.createNote,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notes'] });
      toast.success(t('toasts.noteCreated'));
    },
    onError: () => {
      toast.error(t('toasts.noteCreateError'));
    },
  });
}
export function useDeleteNote() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.deleteNote,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notes'] });
      toast.success(t('toasts.noteDeleted'));
    },
    onError: () => {
      toast.error(t('toasts.noteDeleteError'));
    },
  });
}

// Settings
export function useSettings() {
  return useQuery({
    queryKey: ['settings'],
    queryFn: () => api.getSettings().then(r => r.data),
  });
}
export function usePublicSettings() {
  return useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api.getPublicSettings().then(r => r.data),
    staleTime: 60000,
  });
}
export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.updateSettings,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      qc.invalidateQueries({ queryKey: ['public-settings'] });
    },
  });
}

// Channel Manager - Airbnb
export function useChannelStatus() {
  return useQuery({
    queryKey: ['channel', 'airbnb', 'status'],
    queryFn: () => api.getChannelStatus().then(r => r.data),
  });
}
export function useConnectChannel() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.connectAirbnbChannel,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['channel', 'airbnb', 'status'] });
      toast.success(t('channels.airbnbConnected'));
    },
    onError: () => {
      toast.error(t('channels.airbnbConnectError'));
    },
  });
}
export function useDisconnectChannel() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.disconnectAirbnbChannel,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['channel', 'airbnb', 'status'] });
      toast.success(t('channels.airbnbDisconnected'));
    },
    onError: () => {
      toast.error(t('channels.airbnbDisconnectError'));
    },
  });
}
export function useSyncChannel() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.syncAirbnbChannel,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reservations'], refetchType: 'all' });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      qc.invalidateQueries({ queryKey: keys.calendar() });
      qc.invalidateQueries({ queryKey: keys.rooms() });
      toast.success(t('channels.airbnbSynced'));
    },
    onError: () => {
      toast.error(t('channels.airbnbSyncError'));
    },
  });
}

// Google Calendar hooks
export function useGoogleCalendarStatus() {
  return useQuery({
    queryKey: ['channel', 'google', 'status'],
    queryFn: () => api.getGoogleCalendarStatus().then(r => r.data),
  });
}

export function useConnectGoogleCalendar() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.connectGoogleCalendar,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['channel', 'google', 'status'] });
      toast.success(t('channels.googleConnected'));
    },
    onError: () => {
      toast.error(t('channels.googleConnectError'));
    },
  });
}

export function useDisconnectGoogleCalendar() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.disconnectGoogleCalendar,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['channel', 'google', 'status'] });
      toast.success(t('channels.googleDisconnected'));
    },
    onError: () => {
      toast.error(t('channels.googleDisconnectError'));
    },
  });
}

export function useSyncGoogleCalendar() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.syncGoogleCalendar,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reservations'], refetchType: 'all' });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      qc.invalidateQueries({ queryKey: keys.calendar() });
      qc.invalidateQueries({ queryKey: keys.rooms() });
      toast.success(t('channels.googleSynced'));
    },
    onError: () => {
      toast.error(t('channels.googleSyncError'));
    },
  });
}

// Cancel reservation (with refund calculation)
export function useCancelReservation() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: (id) => api.cancelReservation(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reservations'], refetchType: 'all' });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      qc.invalidateQueries({ queryKey: keys.calendar() });
      qc.invalidateQueries({ queryKey: keys.rooms() });
      toast.success(t('toasts.reservationCancelled'));
    },
    onError: () => {
      toast.error(t('toasts.reservationCancelError'));
    },
  });
}

// No-show reservation
export function useNoShowReservation() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: (id) => api.updateReservationStatus(id, 'NO_SHOW'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reservations'], refetchType: 'all' });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      qc.invalidateQueries({ queryKey: keys.calendar() });
      qc.invalidateQueries({ queryKey: keys.rooms() });
      toast.success(t('toasts.noShowRecorded'));
    },
    onError: () => {
      toast.error(t('toasts.noShowError'));
    },
  });
}

// Record deposit
export function useRecordDeposit() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: ({ id, amount, paid }) => api.recordDeposit(id, { amount, paid }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reservations'], refetchType: 'all' });
      qc.invalidateQueries({ queryKey: keys.dashboard() });
      toast.success(t('toasts.depositRecorded'));
    },
    onError: () => {
      toast.error(t('toasts.depositError'));
    },
  });
}

// Guest self-service
export function useGuestReservations() {
  return useQuery({ queryKey: ['reservations', {}], queryFn: () => api.getReservations({}).then(r => r.data) });
}
export function useGuestCancelReservation() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.guestCancelReservation,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reservations'] });
      toast.success(t('toasts.cancelRequested'));
    },
    onError: () => {
      toast.error(t('toasts.cancelRequestError'));
    },
  });
}

// Cancellation Policies
export function useCancellationPolicies() {
  return useQuery({
    queryKey: keys.cancellationPolicies(),
    queryFn: () => api.getCancellationPolicies().then(r => r.data),
  });
}
export function useCreateCancellationPolicy() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.createCancellationPolicy,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.cancellationPolicies() });
      toast.success(t('toasts.policyCreated'));
    },
    onError: () => {
      toast.error(t('toasts.policyCreateError'));
    },
  });
}
export function useUpdateCancellationPolicy() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: ({ id, data }) => api.updateCancellationPolicy(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.cancellationPolicies() });
      toast.success(t('toasts.policyUpdated'));
    },
    onError: () => {
      toast.error(t('toasts.policyUpdateError'));
    },
  });
}
export function useDeleteCancellationPolicy() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.deleteCancellationPolicy,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.cancellationPolicies() });
      toast.success(t('toasts.policyDeleted'));
    },
    onError: () => {
      toast.error(t('toasts.policyDeleteError'));
    },
  });
}
export function useCalculateRefund(reservationId) {
  return useQuery({
    queryKey: ['cancellation-policies', 'calculate-refund', reservationId],
    queryFn: () => api.calculateRefund(reservationId).then(r => r.data),
    enabled: !!reservationId,
  });
}

// Waitlist
export function useWaitlist(params) {
  return useQuery({
    queryKey: keys.waitlist(params),
    queryFn: () => api.getWaitlist(params).then(r => r.data),
  });
}
export function useWaitlistAvailability(params) {
  return useQuery({
    queryKey: ['waitlist', 'availability', params],
    queryFn: () => api.checkWaitlistAvailability(params).then(r => r.data),
    enabled: !!params.roomType && !!params.checkIn && !!params.checkOut,
  });
}
export function useCreateWaitlistEntry() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.createWaitlistEntry,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['waitlist'] });
      toast.success(t('toasts.waitlistAdded'));
    },
    onError: () => {
      toast.error(t('toasts.waitlistAddError'));
    },
  });
}
export function useUpdateWaitlistStatus() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: ({ id, status, expiresAt }) => api.updateWaitlistStatus(id, { status, expiresAt }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['waitlist'] });
      toast.success(t('toasts.waitlistUpdated'));
    },
    onError: () => {
      toast.error(t('toasts.waitlistUpdateError'));
    },
  });
}
export function useDeleteWaitlistEntry() {
  const qc = useQueryClient();
  const { t } = useLanguage();
  return useMutation({
    mutationFn: api.deleteWaitlistEntry,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['waitlist'] });
      toast.success(t('toasts.waitlistDeleted'));
    },
    onError: () => {
      toast.error(t('toasts.waitlistDeleteError'));
    },
  });
}