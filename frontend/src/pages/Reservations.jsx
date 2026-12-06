import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, X, CheckCircle, XCircle, Clock, AlertCircle, CalendarDays, Download, StickyNote, Trash2, FileDown, MessageCircle } from 'lucide-react';
import DOMPurify from 'dompurify';
import { useReservations, useUpdateReservationStatus, useNotes, useCreateNote, useDeleteNote } from '../hooks/useQueries';
import { downloadReservationInvoice } from '../api';
import { useExportReservations } from '../hooks/useExport';
import { useSocket } from '../context/SocketContext';
import { formatCurrencyCompact } from '../utils/currency';
import { useToast } from '../components/ToastProvider';
import { useLanguage } from '../context/LanguageContext';
import { useQueryClient } from '@tanstack/react-query';

const statusConfig = {
  PENDING: { labelKey: 'reservations.pending', bg: 'bg-amber-100 dark:bg-amber-900/40', text: 'text-amber-700 dark:text-amber-300', icon: Clock },
  CONFIRMED: { labelKey: 'reservations.confirmed', bg: 'bg-blue-100 dark:bg-blue-900/40', text: 'text-blue-700 dark:text-blue-300', icon: CheckCircle },
  CHECKED_IN: { labelKey: 'reservations.checkedIn', bg: 'bg-emerald-100 dark:bg-emerald-900/40', text: 'text-emerald-700 dark:text-emerald-300', icon: CheckCircle },
  CHECKED_OUT: { labelKey: 'reservations.checkedOut', bg: 'bg-surface-200 dark:bg-surface-700', text: 'text-surface-500 dark:text-surface-400', icon: XCircle },
  CANCELLED: { labelKey: 'reservations.cancelled', bg: 'bg-red-100 dark:bg-red-900/40', text: 'text-red-700 dark:text-red-300', icon: XCircle },
  NO_SHOW: { labelKey: 'reservations.noShow', bg: 'bg-purple-100 dark:bg-purple-900/40', text: 'text-purple-700 dark:text-purple-300', icon: AlertCircle },
};

function StatusBadge({ status }) {
  const { t } = useLanguage();
  const cfg = statusConfig[status] || statusConfig.PENDING;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
      <cfg.icon className="w-3 h-3" /> {t(cfg.labelKey)}
    </span>
  );
}

function NoteModal({ reservationId, onClose }) {
  const { t } = useLanguage();
  const [content, setContent] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [error, setError] = useState('');
  const createNote = useCreateNote();
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await createNote.mutateAsync({ content, authorName, reservationId });
      toast.success(t('reservations.noteAddedToast'));
      onClose();
    } catch (err) {
      const msg = err.response?.data?.error || t('common.errorGeneric');
      setError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="note-modal-title">
      <div className="km-modal w-full max-w-md p-6 modal-enter">
        <div className="flex items-center justify-between mb-4">
          <h2 id="note-modal-title" className="text-lg font-bold text-surface-900 dark:text-surface-100">{t('reservations.addNote')}</h2>
          <button onClick={onClose} aria-label={t('common.close')} className="p-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/40 text-surface-500 dark:text-surface-400"><X className="w-5 h-5" /></button>
        </div>

        {error && (
          <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">{t('reservations.noteAuthorLabel')} *</label>
            <input value={authorName} onChange={e => setAuthorName(e.target.value)}
              className="km-input"
              required placeholder={t('staff.roleReceptionist')} />
          </div>
          <div>
            <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">{t('reservations.noteContentLabel')}</label>
            <textarea value={content} onChange={e => setContent(e.target.value)} rows="4"
              className="km-input resize-none"
              required placeholder={t('reservations.notePlaceholder')} />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="km-btn-ghost flex-1">
              {t('common.cancel')}
            </button>
            <button type="submit" disabled={createNote.isPending} className="km-btn-primary flex-1 disabled:opacity-50">
              {createNote.isPending ? t('common.saving') : t('reservations.addNote')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ReservationModal({ reservation, onClose }) {
  const { t, dateLocale } = useLanguage();
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const updateStatus = useUpdateReservationStatus();
  const { data: notesData, isLoading: notesLoading } = useNotes({ reservationId: reservation.id });
  const deleteNote = useDeleteNote();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const notes = notesData?.notes || [];
  const guestPhone = (reservation.guest?.phone || '').replace(/[^\d]/g, '');
  const whatsappUrl = guestPhone
    ? `https://wa.me/${guestPhone}?text=${encodeURIComponent(
        `¡Hola ${reservation.guest?.name || ''}! Te contactamos por tu reserva en Hab. #${reservation.room?.number || ''} (${format(new Date(reservation.checkIn), 'dd/MM/yyyy')} - ${format(new Date(reservation.checkOut), 'dd/MM/yyyy')}).`
      )}`
    : null;

  const handleDownloadInvoice = async () => {
    try {
      const res = await downloadReservationInvoice(reservation.id);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `INV-${reservation.id.slice(0, 8).toUpperCase()}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error(t('common.errorGeneric'));
    }
  };

  const handleStatus = async (newStatus) => {
    if (newStatus === 'CANCELLED') {
      setShowCancelModal(true);
      return;
    }
    setLoading(true);
    setError('');
    try {
      await updateStatus.mutateAsync({ id: reservation.id, status: newStatus });
      toast.success(newStatus === 'NO_SHOW' ? t('reservations.noShowToast') : t('reservations.statusUpdatedToast'));
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || t('common.errorGeneric'));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      setError(t('reservations.cancelReasonPrompt'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      await updateStatus.mutateAsync({ id: reservation.id, status: 'CANCELLED', cancellationReason: cancelReason.trim() });
      toast.success(t('reservations.cancelledToast'));
      setShowCancelModal(false);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || t('common.errorGeneric'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteNote = (note) => {
    setConfirmState({
      title: t('common.delete'),
      message: t('common.confirmDefaultMessage'),
      confirmLabel: t('common.delete'),
      resolve: async (ok) => {
        if (!ok) return;
        try {
          await deleteNote.mutateAsync(note.id);
          toast.success(t('reservations.noteDeletedToast'));
        } catch (err) {
          toast.error(err.response?.data?.error || t('common.errorGeneric'));
        }
      },
    });
  };

  const handleConfirm = () => { confirmState?.resolve?.(true); setConfirmState(null); };
  const handleCancel = () => { confirmState?.resolve?.(false); setConfirmState(null); };

  const statusActions = {
    PENDING: [
      { label: t('reservations.confirmAction'), status: 'CONFIRMED', color: 'bg-blue-600 hover:bg-blue-700' },
      { label: t('reservations.noShowAction'), status: 'NO_SHOW', color: 'bg-purple-600 hover:bg-purple-700' },
      { label: t('reservations.cancelAction'), status: 'CANCELLED', color: 'bg-red-600 hover:bg-red-700 text-white' },
    ],
    CONFIRMED: [
      { label: t('reservations.checkinAction'), status: 'CHECKED_IN', color: 'bg-emerald-600 hover:bg-emerald-700' },
      { label: t('reservations.noShowAction'), status: 'NO_SHOW', color: 'bg-purple-600 hover:bg-purple-700' },
      { label: t('reservations.cancelAction'), status: 'CANCELLED', color: 'bg-red-600 hover:bg-red-700 text-white' },
    ],
    CHECKED_IN: [{ label: t('reservations.checkoutAction'), status: 'CHECKED_OUT', color: 'bg-surface-700 hover:bg-surface-800' }],
    NO_SHOW: [],
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="reservation-modal-title">
        <div className="km-modal w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto modal-enter">
          <div className="flex items-center justify-between mb-4">
            <h2 id="reservation-modal-title" className="text-lg font-bold text-surface-900 dark:text-surface-100">
              {t('reservations.modalTitle', { id: reservation.id.slice(0, 8) })}
            </h2>
            <button onClick={onClose} aria-label={t('common.close')} className="p-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/40 text-surface-500 dark:text-surface-400"><X className="w-5 h-5" /></button>
          </div>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">{error}</div>
          )}

          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs font-medium text-surface-500 dark:text-surface-400 mb-0.5">{t('reservations.colGuest')}</p>
                <p className="font-semibold text-surface-900 dark:text-surface-100">{reservation.guest?.name}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-surface-500 dark:text-surface-400 mb-0.5">{t('reservations.roomLabel')}</p>
                <p className="font-semibold text-surface-900 dark:text-surface-100">#{reservation.room?.number} — {reservation.room?.name}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs font-medium text-surface-500 dark:text-surface-400 mb-0.5">{t('components.checkInLabel')}</p>
                <p className="font-medium text-surface-700 dark:text-surface-300">{format(new Date(reservation.checkIn), 'dd MMM yyyy', { locale: dateLocale })}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-surface-500 dark:text-surface-400 mb-0.5">{t('components.checkOutLabel')}</p>
                <p className="font-medium text-surface-700 dark:text-surface-300">{format(new Date(reservation.checkOut), 'dd MMM yyyy', { locale: dateLocale })}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs font-medium text-surface-500 dark:text-surface-400 mb-0.5">{t('reservations.adultsLabel')}</p>
                <p className="font-medium text-surface-700 dark:text-surface-300">{reservation.adults}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-surface-500 dark:text-surface-400 mb-0.5">{t('reservations.childrenLabel')}</p>
                <p className="font-medium text-surface-700 dark:text-surface-300">{reservation.children}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-surface-500 dark:text-surface-400 mb-0.5">{t('reservations.colTotal')}</p>
                <p className="font-bold text-primary-600 dark:text-primary-400">{formatCurrencyCompact(reservation.totalAmount)}</p>
              </div>
            </div>
            {reservation.specialRequests && (
              <div>
                <p className="text-xs font-medium text-surface-500 dark:text-surface-400 mb-0.5">{t('reservations.specialRequestsLabel')}</p>
                <p className="text-surface-700 dark:text-surface-300">{DOMPurify.sanitize(reservation.specialRequests)}</p>
              </div>
            )}
            {reservation.depositPaid !== undefined && (
              <div>
                <p className="text-xs font-medium text-surface-500 dark:text-surface-400 mb-0.5">{t('reservations.depositLabel')}</p>
                {reservation.depositPaid ? (
                  <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400 text-sm font-medium">
                    <CheckCircle className="w-4 h-4" /> {formatCurrencyCompact(reservation.depositAmount)} {t('reservations.paid').toLowerCase()}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 text-sm font-medium">
                    <Clock className="w-4 h-4" /> {formatCurrencyCompact(reservation.depositAmount || 0)} {t('reservations.pendingBadge').toLowerCase()}
                  </span>
                )}
              </div>
            )}
            <div>
              <p className="text-xs font-medium text-surface-500 dark:text-surface-400 mb-0.5">{t('reservations.colStatus')}</p>
              <StatusBadge status={reservation.status} />
            </div>
          </div>

          {/* Internal notes */}
          <div className="mt-5 pt-4 border-t border-emerald-900/10 dark:border-emerald-500/20">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-surface-700 dark:text-surface-300">
                <StickyNote className="w-3.5 h-3.5" />
                <span>{t('reservations.notesTitle')}</span>
                <span className="text-surface-400 dark:text-surface-500">({notes.length})</span>
              </div>
              <button onClick={() => setShowNoteModal(true)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-medium transition-colors">
                <Plus className="w-3 h-3" /> {t('reservations.addNote')}
              </button>
            </div>

            {notesLoading ? (
              <div className="space-y-2">
                <div className="h-12 bg-surface-100 dark:bg-surface-700 rounded-lg animate-pulse" />
              </div>
            ) : notes.length === 0 ? (
              <p className="text-xs text-surface-400 dark:text-surface-500 italic">{t('reservations.noNotes')}</p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {notes.map(note => (
                  <div key={note.id} className="bg-emerald-50/60 dark:bg-emerald-950/50 rounded-xl p-2.5 text-xs group relative border border-emerald-900/10 dark:border-emerald-500/15">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-surface-700 dark:text-surface-300 line-clamp-2">{note.content}</p>
                        <p className="text-surface-400 dark:text-surface-500 mt-1">
                          {note.authorName} • {format(new Date(note.createdAt), 'dd MMM yyyy HH:mm', { locale: dateLocale })}
                        </p>
                      </div>
                      <button onClick={() => handleDeleteNote(note)}
                        aria-label={t('common.delete')}
                        className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/30 text-surface-400 dark:text-surface-500 hover:text-red-600 dark:hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Direct Guest & Invoice Actions */}
          <div className="mt-5 pt-4 border-t border-emerald-900/10 dark:border-emerald-500/20 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadInvoice}
              className="km-btn-ghost flex-1 py-2 text-xs"
            >
              <FileDown className="w-4 h-4" />
              PDF
            </button>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-green-700 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </a>
            )}
          </div>

          {/* Actions */}
          {(statusActions[reservation.status] || []).length > 0 && (
            <div className="mt-5 pt-4 border-t border-emerald-900/10 dark:border-emerald-500/20 space-y-2">
              <p className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wide mb-2">{t('reservations.quickActions')}</p>
              {statusActions[reservation.status].map(action => (
                <button key={action.status} onClick={() => handleStatus(action.status)} disabled={loading}
                  className={`w-full py-2.5 rounded-full text-white text-sm font-medium transition-colors disabled:opacity-50 ${action.color}`}>
                  {loading ? t('common.processing') : action.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {showNoteModal && <NoteModal reservationId={reservation.id} onClose={() => setShowNoteModal(false)} />}
      {showCancelModal && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-[90] p-4" role="dialog" aria-modal="true">
          <div className="km-modal w-full max-w-sm p-6 modal-enter">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <svg className="w-5 h-5 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
              </div>
              <h2 className="text-lg font-bold text-surface-900 dark:text-surface-100">{t('reservations.confirmCancelTitle')}</h2>
            </div>
            <p className="text-sm text-surface-600 dark:text-surface-400 mb-4">{t('reservations.cancelReasonPrompt')}</p>
            {error && <div className="mb-3 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">{error}</div>}
            <textarea
              value={cancelReason}
              onChange={e => setCancelReason(e.target.value)}
              rows="3"
              placeholder={t('reservations.cancelReasonPlaceholder')}
              className="km-input resize-none mb-4 focus:ring-red-500"
            />
            <div className="flex gap-3 justify-end">
              <button onClick={() => { setShowCancelModal(false); setCancelReason(''); setError(''); }} className="km-btn-ghost">
                {t('common.back')}
              </button>
              <button onClick={handleConfirmCancel} disabled={loading}
                className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-medium disabled:opacity-50 transition-colors">
                {loading ? t('guestDashboard.cancelling') : t('reservations.confirmCancelBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Generic confirm dialog */}
      {confirmState && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-[90] p-4" role="dialog" aria-modal="true">
          <div className="km-modal w-full max-w-sm p-6 modal-enter">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <svg className="w-5 h-5 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
              </div>
              <div>
                <h2 className="text-lg font-bold text-surface-900 dark:text-surface-100">{confirmState.title}</h2>
              </div>
            </div>
            <p className="text-sm text-surface-600 dark:text-surface-400 mb-6">{confirmState.message}</p>
            <div className="flex gap-3 justify-end">
              <button onClick={handleCancel} className="km-btn-ghost">{t('common.cancel')}</button>
              <button onClick={handleConfirm} className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors">{confirmState.confirmLabel}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function Reservations() {
  const { t, dateLocale } = useLanguage();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const LIMIT = 20;
  const { data, isLoading } = useReservations({
    page,
    limit: LIMIT,
    ...(statusFilter !== 'ALL' && { status: statusFilter }),
  });
  const exportReservations = useExportReservations();
  const { socket } = useSocket();
  const queryClient = useQueryClient();

  useEffect(() => { document.title = t('reservations.pageTitle'); }, [t]);

  // Listen for reservation events to refetch in real time
  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
    };
    socket.on('reservation:created', handleUpdate);
    socket.on('reservation:updated', handleUpdate);
    return () => {
      socket.off('reservation:created', handleUpdate);
      socket.off('reservation:updated', handleUpdate);
    };
  }, [socket, queryClient]);

  const reservations = data?.reservations || [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  // Search is still local since the API doesn't support text search on guests
  const filtered = reservations.filter(r => {
    const matchSearch = !search || r.guest?.name?.toLowerCase().includes(search.toLowerCase()) || r.room?.number?.includes(search);
    return matchSearch;
  });

  // Reset to page 1 when filters change
  const handleStatusFilter = (s) => { setStatusFilter(s); setPage(1); };
  const handleSearch = (e) => { setSearch(e.target.value); setPage(1); };

  const statusFilters = ['ALL', 'PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW'];
  const statusLabels = {
    ALL: t('reservations.all'),
    PENDING: t('reservations.pending'),
    CONFIRMED: t('reservations.confirmed'),
    CHECKED_IN: t('reservations.checkedIn'),
    CHECKED_OUT: t('reservations.checkedOut'),
    CANCELLED: t('reservations.cancelled'),
    NO_SHOW: t('reservations.noShow'),
  };

  return (
    <div className="km-page space-y-5" role="main">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="km-title">{t('reservations.title')}</h1>
          <p className="km-subtitle">{t('reservations.countLabel', { count: total })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button onClick={exportReservations}
            className="km-btn-ghost"
            aria-label={t('common.exportCsv')}>
            <Download className="w-4 h-4" aria-hidden="true" /> {t('common.exportCsv')}
          </button>
          <Link to="/reservations/new"
            className="km-btn-primary"
            aria-label={t('reservations.newReservation')}>
            <Plus className="w-4 h-4" aria-hidden="true" /> {t('reservations.newReservation')}
          </Link>
        </div>
      </header>

      {/* Search + filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="reservation-search" className="sr-only">{t('common.search')}</label>
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-700/60 dark:text-emerald-300/60" aria-hidden="true" />
          <input id="reservation-search" value={search} onChange={handleSearch}
            placeholder={t('reservations.searchPlaceholder')}
            className="km-input pl-10 rounded-full" />
        </div>
        <div className="km-pill-group" role="group" aria-label={t('reservations.colStatus')}>
          {statusFilters.map(s => (
            <button key={s} onClick={() => handleStatusFilter(s)}
              className={statusFilter === s ? 'km-pill-active' : 'km-pill'}
              aria-pressed={statusFilter === s}>
              {statusLabels[s]}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map(i => <div key={i} className="h-16 bg-emerald-100/60 dark:bg-emerald-950/50 rounded-2xl animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="km-card flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-900/50 flex items-center justify-center mb-4">
            <CalendarDays className="w-7 h-7 text-emerald-600 dark:text-emerald-300" />
          </div>
          <h3 className="font-semibold text-emerald-950 dark:text-emerald-100 mb-1">{t('reservations.emptyTitle')}</h3>
          <p className="text-sm text-emerald-800/70 dark:text-emerald-200/70 max-w-xs">
            {search ? t('reservations.emptySearch', { search }) : t('reservations.emptyFilter')}
          </p>
        </div>
      ) : (
        <>
          {/* Table */}
        <div className="km-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]" role="table" aria-label={t('reservations.title')}>
              <thead>
                <tr className="border-b border-emerald-900/10 dark:border-emerald-500/15 bg-emerald-50/60 dark:bg-emerald-950/50">
                  <th scope="col" className="text-left px-5 py-3 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wide">{t('reservations.colGuest')}</th>
                  <th scope="col" className="text-left px-5 py-3 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wide">{t('reservations.colRoom')}</th>
                  <th scope="col" className="text-left px-5 py-3 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wide">{t('reservations.colDates')}</th>
                  <th scope="col" className="text-left px-5 py-3 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wide">{t('reservations.colTotal')}</th>
                  <th scope="col" className="text-left px-5 py-3 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wide">{t('reservations.colStatus')}</th>
                  <th scope="col" className="text-right px-5 py-3 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wide">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(r => (
                  <tr key={r.id} className="border-b border-surface-100 dark:border-surface-700 last:border-0 hover:bg-emerald-50/40 dark:hover:bg-emerald-900/20 transition-all duration-150">
                    <td className="px-5 py-4">
                      <p className="font-medium text-surface-900 dark:text-surface-100 text-sm">{r.guest?.name}</p>
                      <p className="text-xs text-surface-500 dark:text-surface-400">{r.guest?.email}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-surface-700 dark:text-surface-300 text-sm">#{r.room?.number}</p>
                      <p className="text-xs text-surface-500 dark:text-surface-400">{r.room?.name}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm text-surface-700 dark:text-surface-300">
                        {format(new Date(r.checkIn), 'dd MMM', { locale: dateLocale })} → {format(new Date(r.checkOut), 'dd MMM yyyy', { locale: dateLocale })}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-primary-600 dark:text-primary-400 text-sm">{formatCurrencyCompact(r.totalAmount)}</p>
                    </td>
                    <td className="px-5 py-4"><StatusBadge status={r.status} /></td>
                    <td className="px-5 py-4 text-right">
                      <button onClick={() => setSelected(r)}
                        aria-label={`${t('reservations.viewDetails')} — ${r.guest?.name}`}
                        className="p-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/40 text-surface-500 dark:text-surface-400 hover:text-emerald-700 dark:hover:text-emerald-200 active:scale-[0.95] transition-all duration-150 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2">
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {!isLoading && totalPages > 1 && (
          <div className="km-card flex items-center justify-between px-4 py-3">
            <p className="text-sm text-surface-600 dark:text-surface-400">
              {t('reservations.showingPage', { page, totalPages, total })}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="km-btn-ghost py-1.5 px-3 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label={t('common.previous')}>
                {t('common.previous')}
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="km-btn-ghost py-1.5 px-3 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label={t('common.next')}>
                {t('common.next')}
              </button>
            </div>
          </div>
        )}
        </>
      )}

      {selected && <ReservationModal reservation={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
