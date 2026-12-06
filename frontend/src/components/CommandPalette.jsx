import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, LayoutDashboard, Calendar, BookCheck, Users, DoorOpen,
  SprayCan, MessageSquare, BarChart2, Settings, History, Plus, Home as HomeIcon, X
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function CommandPalette({ open, onClose, userRole }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const items = useMemo(() => {
    const base = [
      { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard, group: t('nav.groupOperations') },
      { to: '/chat', label: t('nav.chat'), icon: MessageSquare, group: t('nav.groupOperations') },
      { to: '/reservations/new', label: t('reservations.newReservation'), icon: Plus, group: t('nav.groupOperations') },
      { to: '/reservations', label: t('nav.reservations'), icon: BookCheck, group: t('nav.groupOperations') },
      { to: '/calendar', label: t('nav.calendar'), icon: Calendar, group: t('nav.groupOperations') },
      { to: '/guests', label: t('nav.guests'), icon: Users, group: t('nav.groupOperations') },
      { to: '/rooms', label: t('nav.rooms'), icon: DoorOpen, group: t('nav.groupProperty') },
      { to: '/housekeeping', label: t('nav.housekeeping'), icon: SprayCan, group: t('nav.groupProperty') },
      { to: '/', label: 'Home', icon: HomeIcon, group: 'Web' },
    ];
    if (['ADMIN', 'MANAGER'].includes(userRole)) {
      base.push({ to: '/analytics', label: t('nav.analytics'), icon: BarChart2, group: t('nav.groupOperations') });
      base.push({ to: '/activity', label: t('nav.activity'), icon: History, group: t('nav.groupSystem') });
    }
    if (userRole === 'ADMIN') {
      base.push({ to: '/settings', label: t('nav.settings'), icon: Settings, group: t('nav.groupSystem') });
    }
    return base;
  }, [t, userRole]);

  const filtered = items.filter((item) =>
    `${item.label} ${item.group}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-black/45 p-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="km-card w-full max-w-lg overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-emerald-900/10 px-4 py-3 dark:border-emerald-500/20">
          <Search className="h-4 w-4 text-emerald-700/60 dark:text-emerald-300/60" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('dashboard.searchPlaceholder')}
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-emerald-800/45 dark:placeholder:text-emerald-200/45"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-emerald-800/60 hover:bg-emerald-50 dark:text-emerald-200/60 dark:hover:bg-emerald-900/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-emerald-800/60 dark:text-emerald-200/60">
              {t('common.noResults')}
            </p>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    setQuery('');
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-emerald-50 dark:hover:bg-emerald-900/40"
                >
                  <span className="flex items-center gap-3 font-medium">
                    <Icon className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
                    {item.label}
                  </span>
                  <span className="text-[11px] text-emerald-800/55 dark:text-emerald-200/55">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
