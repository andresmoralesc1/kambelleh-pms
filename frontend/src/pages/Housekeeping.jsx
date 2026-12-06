import { useState, useEffect } from 'react';
import { SprayCan, CheckCircle, AlertCircle, Clock, Wrench, ChevronDown, ChevronUp } from 'lucide-react';
import { useRooms, useRoomCleaningLogs, useUpdateRoomCleaningStatus, useCreateCleaningLog, useUsers } from '../hooks/useQueries';
import { formatDateShort } from '../utils/currency';
import { useToast } from '../components/ToastProvider';
import { useLanguage } from '../context/LanguageContext';

const cleaningStatusConfig = {
  CLEANED: { key: 'housekeeping.cleanedSingle', bg: 'bg-emerald-100', text: 'text-emerald-700', icon: CheckCircle, dot: 'bg-emerald-500' },
  NEEDS_CLEANING: { key: 'housekeeping.needsCleaningSingle', bg: 'bg-red-100', text: 'text-red-700', icon: AlertCircle, dot: 'bg-red-500' },
  IN_CLEANING: { key: 'housekeeping.inCleaningSingle', bg: 'bg-yellow-100', text: 'text-yellow-700', icon: Clock, dot: 'bg-yellow-500' },
  MAINTENANCE: { key: 'rooms.maintenance', bg: 'bg-gray-100', text: 'text-gray-700', icon: Wrench, dot: 'bg-gray-500' },
};

export default function Housekeeping() {
  const { t } = useLanguage();
  useEffect(() => { document.title = t('housekeeping.pageTitle'); }, [t]);
  const filterOptions = [
    { key: 'ALL', label: t('housekeeping.all') },
    { key: 'CLEANED', label: t('housekeeping.cleaned') },
    { key: 'NEEDS_CLEANING', label: t('housekeeping.needsCleaning') },
    { key: 'IN_CLEANING', label: t('housekeeping.inCleaning') },
    { key: 'MAINTENANCE', label: t('rooms.maintenance') },
  ];
  const [filter, setFilter] = useState('ALL');
  const [expandedRoom, setExpandedRoom] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [cleaningNotes, setCleaningNotes] = useState('');
  const [pendingRoomId, setPendingRoomId] = useState(null);
  const toast = useToast();

  const { data, isLoading } = useRooms();
  const { data: usersData } = useUsers();
  const updateStatus = useUpdateRoomCleaningStatus();
  const createLog = useCreateCleaningLog();

  const rooms = data?.rooms || [];
  const users = usersData?.users || [];
  const filtered = filter === 'ALL' ? rooms : rooms.filter(r => r.cleaningStatus === filter);

  const handleStatusChange = async (room, newStatus) => {
    setPendingRoomId(room.id);
    try {
      await updateStatus.mutateAsync({ roomId: room.id, status: newStatus });
      toast.success(t('housekeeping.updatedToast'));
    } catch {
      toast.error(t('housekeeping.updateError'));
    } finally {
      setPendingRoomId(null);
    }
  };

  const handleMarkClean = (room) => {
    setSelectedStaffId('');
    setCleaningNotes('');
    setPendingRoomId(room.id);
    setConfirmState({
      room,
      title: t('housekeeping.registerCleaningTitle'),
      message: t('housekeeping.registerCleaningMsg', { number: room.number, name: room.name }),
      confirmLabel: t('housekeeping.confirmBtn'),
    });
  };

  const handleConfirm = async () => {
    const room = confirmState?.room;
    setConfirmState(null);
    if (!room) { setPendingRoomId(null); return; }
    try {
      const selectedUser = users.find(u => u.id === selectedStaffId);
      await createLog.mutateAsync({
        roomId: room.id,
        data: {
          performedBy: selectedUser ? selectedUser.name : t('housekeeping.staffLabel'),
          staffId: selectedStaffId || null,
          status: 'CLEANED',
          notes: cleaningNotes || t('housekeeping.cleanedSingle'),
        },
      });
      toast.success(t('housekeeping.updatedToast'));
    } catch {
      toast.error(t('housekeeping.updateError'));
    } finally {
      setPendingRoomId(null);
    }
  };
  const handleCancel = () => { setConfirmState(null); setPendingRoomId(null); };

  return (
    <div className="km-page space-y-5" role="main">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="km-title">{t('housekeeping.title')}</h1>
          <p className="km-subtitle">
            {t('housekeeping.summary', {
              needs: rooms.filter(r => r.cleaningStatus === 'NEEDS_CLEANING').length,
              inProgress: rooms.filter(r => r.cleaningStatus === 'IN_CLEANING').length,
            })}
          </p>
        </div>
      </header>

      {/* Filters */}
      <div className="km-pill-group">
        {filterOptions.map(opt => (
          <button key={opt.key} onClick={() => setFilter(opt.key)}
            className={filter === opt.key ? 'km-pill-active' : 'km-pill'}
            aria-pressed={filter === opt.key}>
            {opt.label}
          </button>
        ))}
      </div>

      {/* Loading skeleton */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-40 km-card animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="km-card flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-900/50 flex items-center justify-center mb-4">
            <SprayCan className="w-7 h-7 text-emerald-600 dark:text-emerald-300" />
          </div>
          <h3 className="font-semibold text-emerald-950 dark:text-emerald-100 mb-1">{t('housekeeping.emptyTitle')}</h3>
          <p className="text-sm text-emerald-800/70 dark:text-emerald-200/70">{t('housekeeping.emptyDesc')}</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(room => {
            const config = cleaningStatusConfig[room.cleaningStatus] || cleaningStatusConfig.CLEANED;
            const isExpanded = expandedRoom === room.id;
            return (
              <div key={room.id} className="km-card overflow-hidden hover:-translate-y-0.5 transition-all duration-200">
                {/* Card header */}
                <div className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${config.bg.replace('100', '50').replace('bg-emerald-100', 'bg-emerald-50 dark:bg-emerald-900/30').replace('bg-red-100', 'bg-red-50 dark:bg-red-900/30').replace('bg-yellow-100', 'bg-yellow-50 dark:bg-yellow-900/30').replace('bg-gray-100', 'bg-gray-100 dark:bg-gray-900/30')}`}>
                        <config.icon className={`w-5 h-5 ${config.text.replace('700', '600')}`} />
                      </div>
                      <div>
                        <p className="font-bold text-surface-900 dark:text-surface-100">#{room.number}</p>
                        <p className="text-xs text-surface-500 dark:text-surface-400">{room.name}</p>
                      </div>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium ${config.bg} ${config.text}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
                      {t(config.key)}
                    </span>
                  </div>

                  {/* Action buttons */}
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => handleMarkClean(room)}
                      disabled={pendingRoomId === room.id}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      aria-label={`${t('housekeeping.markClean')} ${room.number}`}
                      aria-disabled={pendingRoomId === room.id}>
                      {pendingRoomId === room.id ? (
                        <><span className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />{t('common.processing')}</>
                      ) : (
                        <><CheckCircle className="w-4 h-4" /> {t('housekeeping.markClean')}</>
                      )}
                    </button>
                    <button
                      onClick={() => handleStatusChange(room, room.cleaningStatus === 'NEEDS_CLEANING' ? 'CLEANED' : 'NEEDS_CLEANING')}
                      disabled={pendingRoomId === room.id}
                      className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                        room.cleaningStatus === 'NEEDS_CLEANING'
                          ? 'bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                          : 'bg-red-50 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-700 dark:text-red-300'
                      }`}
                      aria-label={room.cleaningStatus === 'NEEDS_CLEANING' ? t('housekeeping.markClean') : t('housekeeping.needsCleaningBtn')}
                      aria-disabled={pendingRoomId === room.id}>
                      {pendingRoomId === room.id ? (
                        <><span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />{t('common.processing')}</>
                      ) : room.cleaningStatus === 'NEEDS_CLEANING' ? (
                        <><CheckCircle className="w-4 h-4" /> {t('housekeeping.markClean')}</>
                      ) : (
                        <><AlertCircle className="w-4 h-4" /> {t('housekeeping.needsCleaningBtn')}</>
                      )}
                    </button>
                  </div>

                  <button
                    onClick={() => setExpandedRoom(isExpanded ? null : room.id)}
                    className="w-full mt-2 flex items-center justify-center gap-1 py-1 text-xs text-surface-500 dark:text-surface-400 hover:text-surface-700 dark:hover:text-surface-200 transition-colors"
                    aria-expanded={isExpanded}>
                    {isExpanded ? t('housekeeping.hideHistory') : t('housekeeping.showHistory')}
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Expanded cleaning history */}
                {isExpanded && (
                  <div className="border-t border-surface-100 dark:border-surface-700 bg-surface-50 dark:bg-surface-900 p-4 max-h-48 overflow-y-auto">
                    <CleaningHistorySection roomId={room.id} roomNumber={room.number} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm dialog */}
      {confirmState && (
        <div className="fixed inset-0 bg-emerald-950/40 backdrop-blur-[2px] flex items-center justify-center z-[90] p-4" role="dialog" aria-modal="true">
          <div className="km-modal w-full max-w-sm p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center">
                <SprayCan className="w-5 h-5 text-primary-600 dark:text-primary-300" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-surface-900 dark:text-surface-100">{confirmState.title}</h2>
              </div>
            </div>
            <p className="text-sm text-surface-600 dark:text-surface-400 mb-4">{confirmState.message}</p>

            {/* Staff selector for cleaning log */}
            <div className="space-y-3 mb-4">
              <div>
                <label className="block text-xs font-medium text-surface-600 dark:text-surface-400 mb-1">{t('housekeeping.staffLabel')}</label>
                <select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="km-input"
                >
                  <option value="">{t('housekeeping.unassigned')}</option>
                  {users.map(user => (
                    <option key={user.id} value={user.id}>{user.name} ({user.role})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-surface-600 dark:text-surface-400 mb-1">{t('housekeeping.notesLabel')}</label>
                <input
                  type="text"
                  value={cleaningNotes}
                  onChange={(e) => setCleaningNotes(e.target.value)}
                  placeholder={t('housekeeping.notesPlaceholder')}
                  className="km-input"
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <button onClick={handleCancel} className="km-btn-ghost px-4 py-2 text-sm">{t('common.cancel')}</button>
              <button onClick={handleConfirm} className="km-btn-primary px-4 py-2 text-sm">{confirmState.confirmLabel}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CleaningHistorySection({ roomId }) {
  const { t } = useLanguage();
  const { data, isLoading } = useRoomCleaningLogs(roomId);
  const logs = data?.logs || [];

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="h-12 bg-surface-200 dark:bg-surface-700 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <p className="text-xs text-surface-400 dark:text-surface-500 text-center py-2">{t('housekeeping.noLogs')}</p>
    );
  }

  const recentLogs = logs.slice(0, 5);

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-surface-500 dark:text-surface-400 mb-2">{t('housekeeping.recentLogs')}</p>
      {recentLogs.map(log => {
        const config = cleaningStatusConfig[log.status] || cleaningStatusConfig.CLEANED;
        return (
          <div key={log.id} className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
            <div className={`w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 ${config.bg}`}>
              <config.icon className={`w-3.5 h-3.5 ${config.text}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-surface-700 dark:text-surface-300 truncate">
                {log.staff ? log.staff.name : log.performedBy}
              </p>
              <p className="text-xs text-surface-400 dark:text-surface-500">{formatDateShort(log.createdAt)}</p>
            </div>
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${config.bg} ${config.text}`}>
              {t(config.key)}
            </span>
          </div>
        );
      })}
    </div>
  );
}