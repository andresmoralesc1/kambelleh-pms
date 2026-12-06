import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGES } from '../i18n/translations';

export default function LanguageSwitcher({ compact = false, className = '' }) {
  const { lang, setLang, t } = useLanguage();

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-full bg-emerald-50/90 dark:bg-emerald-950/80 border border-emerald-900/10 dark:border-emerald-500/25 p-0.5 ${className}`}
      role="group"
      aria-label={t('common.language')}
    >
      {!compact && (
        <Globe className="w-3.5 h-3.5 text-emerald-700/70 dark:text-emerald-300/70 ml-2 mr-1 flex-shrink-0" aria-hidden="true" />
      )}
      {LANGUAGES.map((item) => {
        const active = lang === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLang(item.code)}
            aria-pressed={active}
            title={item.name}
            className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide transition-all ${
              active
                ? 'bg-gradient-to-b from-emerald-600 to-emerald-900 text-[#f2f8f4] shadow-sm'
                : 'text-emerald-900/70 dark:text-emerald-200/75 hover:text-emerald-950 dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
