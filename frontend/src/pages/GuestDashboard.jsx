import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { LogOut, CalendarDays, FileDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import WebChatWidget from '../components/WebChatWidget';
import { useReservations, useGuestCancelReservation, usePublicSettings } from '../hooks/useQueries';
import { downloadReservationInvoice } from '../api';
import { formatCurrencyCompact } from '../utils/currency';
import { useToast } from '../components/ToastProvider';

const statusConfig = {
  PENDING: { key: 'reservations.pending', bg: 'bg-amber-100 dark:bg-amber-900/40', text: 'text-amber-700 dark:text-amber-300' },
  CONFIRMED: { key: 'reservations.confirmed', bg: 'bg-blue-100 dark:bg-blue-900/40', text: 'text-blue-700 dark:text-blue-300' },
  CHECKED_IN: { key: 'reservations.checkedIn', bg: 'bg-emerald-100 dark:bg-emerald-900/40', text: 'text-emerald-700 dark:text-emerald-300' },
  CHECKED_OUT: { key: 'reservations.checkedOut', bg: 'bg-surface-200 dark:bg-surface-700', text: 'text-surface-500 dark:text-surface-400' },
  CANCELLED: { key: 'reservations.cancelled', bg: 'bg-red-100 dark:bg-red-900/40', text: 'text-red-700 dark:text-red-300' },
  NO_SHOW: { key: 'reservations.noShow', bg: 'bg-purple-100 dark:bg-purple-900/40', text: 'text-purple-700 dark:text-purple-300' },
};

function StatusBadge({ status }) {
  const { t } = useLanguage();
  const cfg = statusConfig[status] || statusConfig.PENDING;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
      {t(cfg.key)}
    </span>
  );
}

export default function GuestDashboard() {
  const { user, logout } = useAuth();
  const { t, dateLocale } = useLanguage();
  const toast = useToast();
  const cancelReservation = useGuestCancelReservation();
  const { data: publicSettings } = usePublicSettings();
  const propertyName = publicSettings?.property_name || 'Kambelleh';

  const handleDownloadInvoice = async (id) => {
    try {
      const res = await downloadReservationInvoice(id);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `INV-${id.slice(0, 8).toUpperCase()}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error(t('common.errorGeneric'));
    }
  };
  const [cancelId, setCancelId] = useState(null);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const { data, isLoading } = useReservations({});

  useEffect(() => {
    document.title = t('guestDashboard.pageTitle');
  }, [t]);

  const handleLogout = async () => {
    await logout();
  };

  if (user?.role !== 'GUEST') {
    return (
      <div className="min-h-screen bg-[#f0fdf4] dark:bg-[#022c22] flex items-center justify-center">
        <div className="text-center">
          <p className="text-emerald-800/70 dark:text-emerald-200/70 mb-4">{t('guestDashboard.noAccess')}</p>
          <Link to="/guest-portal" className="text-emerald-700 dark:text-emerald-300 font-medium hover:underline">{t('guestDashboard.backToPortal')}</Link>
        </div>
      </div>
    );
  }

  const reservations = data?.reservations || [];

  const handleCancelClick = (id) => {
    setCancelId(id);
    setShowCancelConfirm(true);
  };

  const handleConfirmCancel = async () => {
    try {
      await cancelReservation.mutateAsync(cancelId);
      toast.success(t('guestDashboard.cancelSuccess'));
      setShowCancelConfirm(false);
      setCancelId(null);
    } catch (err) {
      toast.error(err.response?.data?.error || t('guestDashboard.cancelError'));
    }
  };

  return (
    <div className="min-h-screen bg-[#f0fdf4] dark:bg-[#022c22]">
      {/* Header */}
      <header className="bg-white dark:bg-[#04241b] border-b border-emerald-950/10 dark:border-emerald-500/20 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-emerald-950 dark:text-emerald-50">{t('guestDashboard.title')}</h1>
            <p className="text-sm text-emerald-800/70 dark:text-emerald-200/70">{user?.name}</p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher compact />
            <Link
              to="/booking"
              className="flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/40 transition-colors"
            >
              <CalendarDays className="w-4 h-4" />
              <span className="hidden sm:inline">{t('guestDashboard.newBooking')}</span>
            </Link>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/40 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">{t('guestDashboard.exit')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        {isLoading ? (
          <div className="space-y-4">{[...Array(3)].map((_, i) => <div key={i} className="h-36 km-card animate-pulse" />)}</div>
        ) : reservations.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-900/40 flex items-center justify-center mx-auto mb-4">
              <CalendarDays className="w-8 h-8 text-emerald-600 dark:text-emerald-300" />
            </div>
            <h3 className="font-semibold text-emerald-950 dark:text-emerald-100 mb-2">{t('guestDashboard.noReservations')}</h3>
            <p className="text-sm text-emerald-800/70 dark:text-emerald-200/70 mb-6">{t('guestDashboard.noActiveReservations')}</p>
            <Link
              to="/booking"
              className="km-btn-primary"
            >
              {t('guestDashboard.makeReservation')}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {reservations.map(r => (
              <div key={r.id} className="km-card p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-surface-900 dark:text-surface-100">#{r.room?.number} — {r.room?.name}</h3>
                    <p className="text-sm text-surface-500 dark:text-surface-400 mt-0.5">
                      {format(new Date(r.checkIn), 'dd MMM yyyy', { locale: dateLocale })} → {format(new Date(r.checkOut), 'dd MMM yyyy', { locale: dateLocale })}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>

                <div className="grid grid-cols-3 gap-4 text-sm mb-4">
                  <div>
                    <p className="text-xs text-surface-500 dark:text-surface-400">{t('guestDashboard.adults')}</p>
                    <p className="font-medium text-surface-700 dark:text-surface-300">{r.adults}</p>
                  </div>
                  <div>
                    <p className="text-xs text-surface-500 dark:text-surface-400">{t('guestDashboard.children')}</p>
                    <p className="font-medium text-surface-700 dark:text-surface-300">{r.children}</p>
                  </div>
                  <div>
                    <p className="text-xs text-surface-500 dark:text-surface-400">Total</p>
                    <p className="font-bold text-primary-600 dark:text-primary-400">{formatCurrencyCompact(r.totalAmount)}</p>
                  </div>
                </div>

                {r.specialRequests && (
                  <div className="mb-4">
                    <p className="text-xs text-surface-500 dark:text-surface-400">{t('guestDashboard.specialRequests')}</p>
                    <p className="text-sm text-surface-700 dark:text-surface-300">{r.specialRequests}</p>
                  </div>
                )}

                {r.depositPaid !== undefined && (
                  <div className="mb-4">
                    <p className="text-xs text-surface-500 dark:text-surface-400">{t('guestDashboard.deposit')}</p>
                    {r.depositPaid ? (
                      <p className="text-sm font-medium text-green-600 dark:text-green-400">
                        {formatCurrencyCompact(r.depositAmount)} {t('guestDashboard.paid')}
                      </p>
                    ) : (
                      <p className="text-sm font-medium text-amber-600 dark:text-amber-400">
                        {formatCurrencyCompact(r.depositAmount || 0)} {t('guestDashboard.pending')}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-3 border-t border-emerald-900/10 dark:border-emerald-500/15">
                  <button
                    type="button"
                    onClick={() => handleDownloadInvoice(r.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 text-sm font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                  >
                    <FileDown className="w-4 h-4" />
                    PDF
                  </button>
                  {['PENDING', 'CONFIRMED'].includes(r.status) && (
                    <button
                      onClick={() => handleCancelClick(r.id)}
                      className="px-4 py-2 rounded-full bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-sm font-medium hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
                    >
                      {t('guestDashboard.requestCancel')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Cancel confirmation dialog */}
      {showCancelConfirm && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="km-modal w-full max-w-sm p-6">
            <h2 className="text-lg font-bold text-surface-900 dark:text-surface-100 mb-2">{t('guestDashboard.confirmCancel')}</h2>
            <p className="text-sm text-surface-600 dark:text-surface-400 mb-4">
              {t('common.confirmDefaultMessage')}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => { setShowCancelConfirm(false); setCancelId(null); }}
                className="km-btn-ghost"
              >
                {t('guestDashboard.goBack')}
              </button>
              <button
                onClick={handleConfirmCancel}
                disabled={cancelReservation.isPending}
                className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-medium disabled:opacity-50"
              >
                {cancelReservation.isPending ? t('guestDashboard.cancelling') : t('guestDashboard.confirmCancel')}
              </button>
            </div>
          </div>
        </div>
      )}
      <WebChatWidget propertyName={propertyName} />
    </div>
  );
}