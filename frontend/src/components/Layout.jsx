import { useState, useEffect } from 'react';
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, MotionConfig } from 'framer-motion';
import {
  LayoutDashboard, Calendar, DoorOpen, BookCheck, Users, LogOut,
  Palmtree, Menu, X, Sun, Moon, BarChart2, SprayCan, Settings, Link as LinkIcon, Plus, MessageSquare, History, Search
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useDashboardStats, useSettings } from '../hooks/useQueries';
import LanguageSwitcher from './LanguageSwitcher';
import WebChatWidget from './WebChatWidget';
import CommandPalette from './CommandPalette';

export default function Layout() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const { data: statsData } = useDashboardStats();
  const { data: settings } = useSettings();
  const brandName = settings?.property_name || t('common.brand');
  const stats = statsData?.stats || {};
  const occupiedToday = stats.occupiedToday ?? 0;
  const totalRooms = stats.totalRooms ?? 0;
  const occupancyRate = stats.occupancyRate ?? 0;
  const pendingReservations = stats.pendingReservations ?? 0;

  // Role-based visibility
  const canSeeAnalytics = ['ADMIN', 'MANAGER'].includes(user?.role);
  const canSeeChannels = user?.role === 'ADMIN';
  const canSeeActivity = ['ADMIN', 'MANAGER'].includes(user?.role);
  const canSeeSettings = user?.role === 'ADMIN';
  const canSeeStaff = user?.role === 'ADMIN';

  const roleLabels = {
    ADMIN: t('staff.roleAdmin'),
    MANAGER: t('staff.roleManager'),
    RECEPCIONIST: t('staff.roleReceptionist'),
  };
  const roleLabel = roleLabels[user?.role] || t('common.admin');

  const navGroups = [
    {
      id: 'operations',
      label: t('nav.groupOperations'),
      items: [
        { to: '/dashboard', icon: LayoutDashboard, label: t('nav.dashboard') },
        ...(canSeeAnalytics ? [{ to: '/analytics', icon: BarChart2, label: t('nav.analytics') }] : []),
        { to: '/calendar', icon: Calendar, label: t('nav.calendar') },
        {
          to: '/reservations',
          icon: BookCheck,
          label: t('nav.reservations'),
          badge: pendingReservations > 0 ? pendingReservations : null,
        },
        { to: '/guests', icon: Users, label: t('nav.guests') },
        { to: '/chat', icon: MessageSquare, label: t('nav.chat') },
      ],
    },
    {
      id: 'property',
      label: t('nav.groupProperty'),
      items: [
        { to: '/rooms', icon: DoorOpen, label: t('nav.rooms') },
        { to: '/housekeeping', icon: SprayCan, label: t('nav.housekeeping') },
      ],
    },
    ...(canSeeChannels || canSeeActivity || canSeeSettings || canSeeStaff
      ? [
          {
            id: 'system',
            label: t('nav.groupSystem'),
            items: [
              ...(canSeeChannels ? [{ to: '/channels', icon: LinkIcon, label: t('nav.channels') }] : []),
              ...(canSeeActivity ? [{ to: '/activity', icon: History, label: t('nav.activity') }] : []),
              ...(canSeeSettings ? [{ to: '/settings', icon: Settings, label: t('nav.settings') }] : []),
              ...(canSeeStaff ? [{ to: '/staff', icon: Users, label: t('nav.staff') }] : []),
            ],
          },
        ]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen bg-[#f0fdf4] dark:bg-[#022c22]">
        {/* Skip link for keyboard navigation */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary-600 focus:text-white focus:rounded-full focus:text-sm focus:font-medium"
        >
          {t('common.skipToMain')}
        </a>

        {/* Mobile overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-emerald-950/40 backdrop-blur-[2px] z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Single unified white sidebar */}
        <aside
          aria-label={t('common.mainNav')}
          className={`
            fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-[#04241b] border-r border-emerald-950/10 dark:border-emerald-500/20
            shadow-[2px_0_24px_-16px_rgba(6,78,59,0.14)]
            flex flex-col transform transition-transform duration-200 ease-in-out
            lg:relative lg:translate-x-0 lg:z-auto
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          `}
        >
          {/* Brand Header */}
          <div className="px-5 pt-5 pb-4 border-b border-emerald-950/10 dark:border-emerald-500/15 flex items-center justify-between">
            <div className="group flex items-center gap-3 cursor-default">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 flex items-center justify-center shadow-md shadow-emerald-600/25 group-hover:scale-105 transition-all duration-300">
                <Palmtree className="w-5 h-5 text-emerald-100 group-hover:rotate-12 transition-transform duration-300" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="font-extrabold text-emerald-950 dark:text-white text-lg tracking-tight leading-none">{brandName}</h1>
                  <span className="text-sm">🌴</span>
                </div>
                <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mt-0.5">{t('common.boutiquePms')}</p>
              </div>
            </div>

            <button
              onClick={() => setSidebarOpen(false)}
              className="p-1.5 rounded-full hover:bg-emerald-50 dark:hover:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 lg:hidden focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
              aria-label={t('common.closeNav')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Search / Command Palette Trigger */}
          <div className="px-3.5 pt-3">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex w-full items-center justify-between rounded-xl border border-emerald-950/10 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-900/70 transition-colors hover:bg-emerald-50 dark:border-emerald-500/20 dark:bg-emerald-950/40 dark:text-emerald-200/75"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                {t('common.search')}
              </span>
              <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-emerald-800/70 shadow-sm dark:bg-emerald-900 dark:text-emerald-200">
                Ctrl+K
              </kbd>
            </button>
          </div>

          {/* Grouped Navigation with Fernly sliding emerald rail */}
          <nav aria-label={t('common.mainNav')} className="flex-1 py-4 overflow-y-auto overscroll-contain space-y-5">
            {navGroups.map((group) => (
              <div key={group.id}>
                <p className="px-6 pb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-800/50 dark:text-emerald-300/55">
                  {group.label}
                </p>
                <ul className="space-y-0.5 px-2.5">
                  {group.items.map(({ to, icon: Icon, label, badge }) => {
                    const active = location.pathname === to || (to !== '/dashboard' && location.pathname.startsWith(to + '/'));
                    return (
                      <li key={to} className="relative">
                        {active && (
                          <motion.span
                            layoutId="km-sidebar-rail"
                            aria-hidden="true"
                            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                            className="absolute -left-2.5 top-1.5 bottom-1.5 w-[5px] rounded-r-md bg-emerald-600 dark:bg-emerald-400"
                          />
                        )}
                        <NavLink
                          to={to}
                          end={to === '/dashboard'}
                          onClick={() => setSidebarOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14.5px] transition-colors duration-200 ${
                              isActive
                                ? 'bg-emerald-50/90 dark:bg-emerald-900/45 text-emerald-950 dark:text-white font-semibold'
                                : 'text-emerald-900/65 dark:text-emerald-100/70 font-medium hover:bg-emerald-50/55 dark:hover:bg-emerald-900/30 hover:text-emerald-950 dark:hover:text-white'
                            }`
                          }
                        >
                          <Icon
                            className={`w-[19px] h-[19px] flex-shrink-0 transition-colors ${
                              active ? 'text-emerald-700 dark:text-emerald-300' : 'text-emerald-800/55 dark:text-emerald-200/60'
                            }`}
                            strokeWidth={1.8}
                          />
                          <span className="truncate">{label}</span>
                          {badge !== null && badge !== undefined && (
                            <motion.span
                              key={badge}
                              initial={{ scale: 0.7 }}
                              animate={{ scale: 1 }}
                              transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
                              className="ml-auto rounded-md bg-emerald-950 dark:bg-emerald-500 px-[7px] py-0.5 text-[10.5px] font-semibold text-[#f0f7f2] dark:text-emerald-950"
                            >
                              {badge}
                            </motion.span>
                          )}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          {/* Botanical Live Occupancy Card (inspired by Fernly menu card) */}
          <div className="px-3.5 pb-3">
            <div className="km-swirl rounded-[18px] p-3.5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[#eef6f1] text-[#071a10]">
                  <Palmtree className="h-3.5 w-3.5" />
                </span>
                <Link
                  to="/reservations/new"
                  onClick={() => setSidebarOpen(false)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#eef6f1] px-2.5 py-1 text-[11px] font-bold text-[#064e3b] hover:bg-white transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  {t('nav.quickNewReservation')}
                </Link>
              </div>
              <p className="mt-2.5 text-[15px] font-semibold leading-snug tracking-[-0.015em] text-white">
                {t('nav.seasonActive')}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#b9d4c3]">
                {t('nav.occupancyRatio', { occupied: occupiedToday, total: totalRooms, rate: occupancyRate })}
              </p>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(4, occupancyRate))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Language & User Footer */}
          <div className="p-4 border-t border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#04241b] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-emerald-900/60 dark:text-emerald-200/60 uppercase tracking-wider">{t('common.language')}</span>
              <LanguageSwitcher compact />
            </div>
            <div className="flex items-center gap-3">
              <div className="relative flex-shrink-0">
                <img
                  src="https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=300"
                  alt={user?.name || 'Admin'}
                  className="w-10 h-10 rounded-full object-cover border-2 border-emerald-500 shadow-sm"
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white dark:border-[#04241b] rounded-full" title={t('common.online')} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-emerald-950 dark:text-emerald-50 truncate">{user?.name || t('common.admin')}</p>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {roleLabel}
                  </span>
                  <span className="text-[10px] text-emerald-500">🌴</span>
                </div>
              </div>
              <button
                onClick={toggle}
                className="p-1.5 rounded-full hover:bg-emerald-50 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 transition-colors focus-visible:ring-2 focus-visible:ring-primary-500"
                aria-label={dark ? t('common.switchToLight') : t('common.switchToDark')}
                title={dark ? t('common.lightMode') : t('common.darkMode')}
              >
                {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-emerald-700" />}
              </button>
              <button
                onClick={handleLogout}
                className="p-1.5 rounded-full hover:bg-rose-50 dark:hover:bg-rose-900/30 text-emerald-700/70 dark:text-emerald-200/70 hover:text-rose-600 dark:hover:text-rose-400 transition-colors focus-visible:ring-2 focus-visible:ring-rose-500"
                aria-label={t('common.logout')}
                title={t('common.logout')}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile header */}
          <div className="lg:hidden flex items-center justify-between p-3.5 bg-white dark:bg-[#04241b] border-b border-emerald-950/10 dark:border-emerald-500/15 shadow-sm">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2 rounded-full hover:bg-emerald-50 dark:hover:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 focus-visible:ring-2 focus-visible:ring-primary-500"
                aria-label={t('common.openNav')}
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-sm">
                  <Palmtree className="w-4 h-4 text-white" />
                </div>
                <div className="flex items-center gap-1">
                  <span className="font-extrabold text-emerald-950 dark:text-white text-base">{brandName}</span>
                  <span className="text-xs">🌴</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSwitcher compact />
              <img
                src="https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=300"
                alt={user?.name || 'Admin'}
                className="w-8 h-8 rounded-full object-cover border border-emerald-500/50"
              />
            </div>
          </div>

          {/* Main content */}
          <main id="main-content" className="flex-1 overflow-y-auto bg-[#f0fdf4] dark:bg-[#022c22]" tabIndex="-1">
            <Outlet />
          </main>
        </div>
        <WebChatWidget propertyName={brandName} />
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} userRole={user?.role} />
      </div>
    </MotionConfig>
  );
}
