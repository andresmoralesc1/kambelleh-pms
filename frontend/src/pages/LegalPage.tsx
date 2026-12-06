import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Cookie, FileText, Moon, Palmtree, Scale, ShieldCheck, Sun } from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { usePublicSettings } from "@/hooks/useQueries";

export type LegalDocType = "privacy" | "terms" | "cookies" | "notice";

const LEGAL_TABS: Array<{ id: LegalDocType; to: string; icon: typeof ShieldCheck }> = [
  { id: "privacy", to: "/privacidad", icon: ShieldCheck },
  { id: "terms", to: "/terminos", icon: FileText },
  { id: "cookies", to: "/cookies", icon: Cookie },
  { id: "notice", to: "/aviso-legal", icon: Scale },
];

export default function LegalPage({ docType }: { docType: LegalDocType }) {
  const { t } = useLanguage();
  const { dark, toggle } = useTheme();
  const { data: settings } = usePublicSettings();

  const property = settings?.property_name || "Kambelleh";
  const address = settings?.property_address || t("common.location");
  const email = settings?.property_email || "reservas@kambelleh.com";
  const phone = settings?.property_phone || "+57 300 000 0000";
  const checkIn = settings?.check_in_time || "14:00";
  const checkOut = settings?.check_out_time || "10:00";
  const currency = settings?.currency || "COP";
  const policy = settings?.cancellation_policy || "Flexible";

  const interpolate = (text: string) =>
    String(text || "")
      .replaceAll("{property}", property)
      .replaceAll("{address}", address)
      .replaceAll("{email}", email)
      .replaceAll("{phone}", phone)
      .replaceAll("{checkIn}", checkIn)
      .replaceAll("{checkOut}", checkOut)
      .replaceAll("{currency}", currency)
      .replaceAll("{policy}", policy);

  const doc = t(`legal.docs.${docType}`) as {
    badge: string;
    title: string;
    intro: string;
    sections: Array<{ heading: string; body: string }>;
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.title = `${doc?.title || "Legal"} — ${property}`;
  }, [doc?.title, property, docType]);

  return (
    <div className="min-h-screen bg-[#f0fdf4] text-emerald-950 transition-colors dark:bg-[#022c22] dark:text-emerald-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-emerald-900/10 bg-[#f0fdf4]/85 backdrop-blur-md dark:border-emerald-500/20 dark:bg-[#022c22]/85">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-emerald-900/15 bg-white px-4 py-1.5 text-xs font-semibold text-emerald-900 shadow-sm transition-colors hover:bg-emerald-50 dark:border-emerald-500/25 dark:bg-[#064e3b] dark:text-emerald-50 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("legal.backHome")}
          </Link>

          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <button
              type="button"
              onClick={toggle}
              aria-label={dark ? t("common.switchToLight") : t("common.switchToDark")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-emerald-900/10 bg-white text-emerald-900 shadow-sm hover:bg-emerald-50 dark:border-emerald-500/25 dark:bg-[#064e3b] dark:text-emerald-100"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 md:py-14">
        {/* Legal Navigation Pills */}
        <nav aria-label="Legal" className="mb-8 flex flex-wrap gap-2">
          {LEGAL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === docType;
            return (
              <Link
                key={tab.id}
                to={tab.to}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  active
                    ? "bg-gradient-to-b from-emerald-600 to-emerald-900 text-[#f2f8f4] shadow-sm"
                    : "border border-emerald-900/10 bg-white text-emerald-900/80 hover:bg-emerald-50 dark:border-emerald-500/20 dark:bg-[#064e3b] dark:text-emerald-100/80"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t(`legal.links.${tab.id}`)}
              </Link>
            );
          })}
        </nav>

        {/* Document Card */}
        <article className="km-card p-6 sm:p-10">
          <div className="border-b border-emerald-900/10 pb-6 dark:border-emerald-500/20">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
              <Palmtree className="h-3.5 w-3.5" />
              {doc?.badge}
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
              {doc?.title}
            </h1>
            <p className="mt-2 text-xs font-medium text-emerald-800/65 dark:text-emerald-200/65">
              {property} · {address} · {t("legal.lastUpdated")}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-emerald-900/85 dark:text-emerald-100/85 sm:text-base">
              {interpolate(doc?.intro)}
            </p>
          </div>

          <div className="mt-8 space-y-7">
            {Array.isArray(doc?.sections) &&
              doc.sections.map((sec) => (
                <section key={sec.heading}>
                  <h2 className="text-lg font-bold text-emerald-950 dark:text-emerald-50">
                    {sec.heading}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-emerald-900/80 dark:text-emerald-100/80 sm:text-base">
                    {interpolate(sec.body)}
                  </p>
                </section>
              ))}
          </div>

          <div className="mt-10 rounded-2xl border border-emerald-900/10 bg-emerald-50/70 p-4 text-xs text-emerald-900/80 dark:border-emerald-500/20 dark:bg-emerald-950/50 dark:text-emerald-100/80 sm:text-sm">
            <strong className="font-semibold">{t("legal.contactTitle")}:</strong>{" "}
            {property} · {email} · {phone}
          </div>
        </article>
      </main>
    </div>
  );
}
