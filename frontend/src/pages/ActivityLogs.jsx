import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { History, Filter, RefreshCw, Loader2 } from 'lucide-react';
import { getActivityLogs } from '../api';
import { useLanguage } from '../context/LanguageContext';

export default function ActivityLogs() {
  const { t, dateLocale } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [resource, setResource] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = `${t('nav.activity')} — Kambelleh PMS`;
  }, [t]);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await getActivityLogs({ resource: resource || undefined, limit: 60 });
      setLogs(data.logs || []);
      setTotal(data.total || 0);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource]);

  return (
    <div className="km-page space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-900/50">
            <History className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
          </div>
          <div>
            <h1 className="km-title">{t('nav.activity')}</h1>
            <p className="km-subtitle">{total} registros recientes de auditoría y turnos</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-emerald-700/60" />
            <select
              value={resource}
              onChange={(e) => setResource(e.target.value)}
              className="km-input py-2 text-xs"
            >
              <option value="">Todos los recursos</option>
              <option value="SHIFT">Turnos recepción</option>
              <option value="RESERVATION">Reservas</option>
              <option value="ROOM">Habitaciones</option>
              <option value="GUEST">Huéspedes</option>
              <option value="USER">Personal</option>
            </select>
          </div>
          <button type="button" onClick={load} className="km-btn-ghost p-2.5" title={t('common.retry')}>
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="km-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center text-sm text-emerald-800/70 dark:text-emerald-200/70">
            {t('common.noResults')}
          </div>
        ) : (
          <div className="divide-y divide-emerald-900/10 dark:divide-emerald-500/15">
            {logs.map((log) => (
              <div key={log.id} className="flex flex-col gap-1.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">
                      {log.resource}
                    </span>
                    <span className="text-sm font-semibold text-emerald-950 dark:text-emerald-50">
                      {log.action}
                    </span>
                    {log.user?.name && (
                      <span className="text-xs text-emerald-800/70 dark:text-emerald-200/70">
                        por {log.user.name}
                      </span>
                    )}
                  </div>
                  {log.details && (
                    <p className="mt-1 truncate text-xs text-emerald-800/65 dark:text-emerald-200/65">
                      {typeof log.details === 'string' ? log.details : JSON.stringify(log.details)}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-xs text-emerald-800/60 dark:text-emerald-200/60">
                  {format(new Date(log.createdAt), 'dd MMM yyyy · HH:mm', { locale: dateLocale })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
