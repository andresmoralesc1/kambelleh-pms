import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import WebChatWidget from '../components/WebChatWidget';
import { usePublicSettings } from '../hooks/useQueries';
import { guestRegister } from '../api';
import { useToast } from '../components/ToastProvider';

export default function GuestPortal() {
  const [isLogin, setIsLogin] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', name: '', phone: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { login: authLogin } = useAuth();
  const { t } = useLanguage();
  const { data: publicSettings } = usePublicSettings();
  const propertyName = publicSettings?.property_name || 'Kambelleh';
  useEffect(() => { document.title = t('guestPortal.pageTitle'); }, [t]);
  const navigate = useNavigate();
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        const res = await authLogin({ email: form.email, password: form.password });
        if (res?.user?.role === 'GUEST') {
          navigate('/guest-dashboard');
        } else {
          navigate('/dashboard');
        }
      } else {
        await guestRegister(form);
        toast.success(t('guestPortal.accountCreated'));
        setIsLogin(true);
        setForm({ email: form.email, password: '', name: '', phone: '' });
      }
    } catch (err) {
      const msg = err.response?.data?.error || t('guestPortal.authError');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0fdf4] to-[#d1fae5] dark:from-[#022c22] dark:to-[#064e3b] flex items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-md km-card p-8">
        <div className="text-center mb-8">
          <h1 className="km-title">{t('guestPortal.title')}</h1>
          <p className="km-subtitle mt-2">
            {isLogin ? t('guestPortal.loginSubtitle') : t('guestPortal.registerSubtitle')}
          </p>
        </div>

        {error && (
          <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <div>
              <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('guestPortal.fullName')}</label>
              <input
                type="text"
                required
                className="km-input"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder={t('guestPortal.fullName')}
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('guestPortal.email')}</label>
            <input
              type="email"
              required
              className="km-input"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder={t('login.emailPlaceholder')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('guestPortal.password')}</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                className="km-input pr-12"
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-xl text-surface-500 dark:text-surface-400 hover:text-surface-700 dark:hover:text-surface-200 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          {!isLogin && (
            <div>
              <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1">{t('guestPortal.phoneOptional')}</label>
              <input
                type="tel"
                className="km-input"
                value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                placeholder="+57 300 000 0000"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="km-btn-primary w-full"
          >
            {loading ? t('common.loading') : isLogin ? t('guestPortal.loginBtn') : t('guestPortal.registerBtn')}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            onClick={() => setIsLogin(!isLogin)}
            className="text-sm text-emerald-700 dark:text-emerald-300 font-medium hover:underline"
          >
            {isLogin ? t('guestPortal.switchToRegister') : t('guestPortal.switchToLogin')}
          </button>
        </div>

        <div className="mt-6 pt-6 border-t border-emerald-900/10 dark:border-emerald-500/15 text-center">
          <Link to="/booking" className="text-sm text-emerald-800/70 dark:text-emerald-200/70 hover:text-emerald-700">
            {t('guestPortal.backToBooking')}
          </Link>
        </div>
      </div>
      <WebChatWidget propertyName={propertyName} />
    </div>
  );
}