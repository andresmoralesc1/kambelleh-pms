import { useState, useEffect } from 'react';
import { LogIn, Eye, EyeOff, Palmtree } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';

export default function Login() {
  const { t } = useLanguage();
  useEffect(() => { document.title = t('login.title'); }, [t]);
  const expired = new URLSearchParams(window.location.search).get('expired') === '1';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(expired ? t('login.expired') : '');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || t('login.loginError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0fdf4] to-[#d1fae5] dark:from-[#022c22] dark:to-[#064e3b] flex items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-600/30 group hover:rotate-12 transition-transform duration-300">
            <Palmtree className="w-8 h-8 text-emerald-100" />
          </div>
          <h1 className="text-2xl font-extrabold text-emerald-950 dark:text-emerald-50 flex items-center justify-center gap-1.5 tracking-[-0.02em]">
            Kambelleh PMS <span className="text-xl">🌴</span>
          </h1>
          <p className="text-emerald-800/70 dark:text-emerald-200/70 mt-1 text-xs font-medium">{t('common.hostelName')}</p>
        </div>

        <div className="km-card p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1.5">{t('login.email')}</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={t('login.emailPlaceholder')}
                className="km-input"
                required
                aria-required="true"
                aria-describedby={error ? 'login-error' : undefined}
                autoComplete="email"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1.5">{t('login.password')}</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="km-input pr-12"
                  required
                  aria-required="true"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-xl text-surface-500 dark:text-surface-400 hover:text-surface-700 dark:hover:text-surface-200 transition-colors"
                  aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div id="login-error" className="px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="km-btn-primary w-full"
              aria-disabled={loading}
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <><LogIn className="w-4 h-4" /> {t('login.submit')}</>
              )}
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-surface-200 dark:border-surface-700"></div>
              <span className="flex-shrink mx-3 text-xs text-surface-400">{t('login.or')}</span>
              <div className="flex-grow border-t border-surface-200 dark:border-surface-700"></div>
            </div>

            <button
              type="button"
              onClick={async () => {
                setEmail('admin@kambelleh.com');
                setPassword('Kambelleh2026!');
                setError('');
                setLoading(true);
                try {
                  await login('admin@kambelleh.com', 'Kambelleh2026!');
                  navigate('/dashboard');
                } catch (err) {
                  setError(err.response?.data?.error || t('login.loginError'));
                } finally {
                  setLoading(false);
                }
              }}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-sm shadow-md shadow-amber-500/20 transition-all hover:scale-[1.01]"
            >
              {t('login.demoAccess')}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-emerald-800/70 dark:text-emerald-200/70 mt-6">
          {t('login.footer')}
        </p>
      </div>
    </div>
  );
}
