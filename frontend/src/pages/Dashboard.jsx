import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import FernlyDashboard from '../components/ui/fernly-project-dashboard';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useSettings } from '../hooks/useQueries';

// Deterministic room color by index (required by Calendar.jsx)
const ROOM_COLOR_CLASSES = [
  'bg-emerald-500', 'bg-teal-500', 'bg-amber-500', 'bg-rose-500',
  'bg-blue-500', 'bg-purple-500', 'bg-orange-500', 'bg-pink-500',
];
export function roomColor(index) {
  return ROOM_COLOR_CLASSES[index % ROOM_COLOR_CLASSES.length];
}

export default function Dashboard() {
  const { user } = useAuth();
  const { dark } = useTheme();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { data: settings } = useSettings();

  useEffect(() => {
    document.title = t('dashboard.pageTitle');
  }, [t]);

  return (
    <div className="w-full min-h-full">
      <FernlyDashboard
        workspaceName={settings?.property_name || "Kambelleh"}
        locationLabel={settings?.property_address || t('common.location')}
        userName={user?.name || "Andrés Morales"}
        theme={dark ? "dark" : "light"}
        onNavigate={(path) => navigate(path)}
      />
    </div>
  );
}
