import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  BedDouble,
  Bot,
  CalendarRange,
  CheckCircle2,
  Globe,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Palmtree,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import {
  PrismaHero,
  WordsPullUpMultiStyle,
  type HeroNavItem,
} from "@/components/ui/prisma-hero";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import WebChatWidget from "@/components/WebChatWidget";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { usePublicSettings } from "@/hooks/useQueries";

export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();
  const { dark, toggle } = useTheme();
  const { data: publicSettings } = usePublicSettings();
  const propertyName = publicSettings?.property_name || t("home.title");
  const shouldReduceMotion = useReducedMotion();
  const [activeSection, setActiveSection] = useState<string>("#programa");
  const todayStr = new Date().toISOString().slice(0, 10);
  const tomorrowStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [quickSearch, setQuickSearch] = useState({ checkIn: todayStr, checkOut: tomorrowStr, guests: 2 });

  useEffect(() => {
    document.title = t("home.pageTitle");
  }, [t]);

  useEffect(() => {
    const ids = ["programa", "modulos", "como-funciona", "portales"];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible?.target?.id) {
          setActiveSection(`#${visible.target.id}`);
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: 0.05 }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const navItems: HeroNavItem[] = [
    { label: t("home.nav.program"), href: "#programa" },
    { label: t("home.nav.modules"), href: "#modulos" },
    { label: t("home.nav.howItWorks"), href: "#como-funciona" },
    { label: t("home.nav.portals"), href: "#portales" },
    { label: t("home.nav.book"), href: "/booking" },
    {
      label: user ? t("home.nav.dashboard") : t("home.nav.login"),
      href: user ? "/dashboard" : "/login",
    },
  ];

  const highlights: string[] = t("home.highlights");
  const workflowSteps: Array<{ step: string; title: string; description: string }> =
    t("home.steps");

  const modules = [
    {
      icon: LayoutDashboard,
      tag: t("home.modules.dashboard.tag"),
      title: t("home.modules.dashboard.title"),
      description: t("home.modules.dashboard.description"),
    },
    {
      icon: CalendarRange,
      tag: t("home.modules.reservations.tag"),
      title: t("home.modules.reservations.title"),
      description: t("home.modules.reservations.description"),
    },
    {
      icon: BedDouble,
      tag: t("home.modules.rooms.tag"),
      title: t("home.modules.rooms.title"),
      description: t("home.modules.rooms.description"),
    },
    {
      icon: Users,
      tag: t("home.modules.guests.tag"),
      title: t("home.modules.guests.title"),
      description: t("home.modules.guests.description"),
    },
    {
      icon: Globe,
      tag: t("home.modules.channels.tag"),
      title: t("home.modules.channels.title"),
      description: t("home.modules.channels.description"),
    },
    {
      icon: BarChart3,
      tag: t("home.modules.analytics.tag"),
      title: t("home.modules.analytics.title"),
      description: t("home.modules.analytics.description"),
    },
    {
      icon: MessageSquare,
      tag: t("home.modules.omnichannelChat.tag"),
      title: t("home.modules.omnichannelChat.title"),
      description: t("home.modules.omnichannelChat.description"),
    },
    {
      icon: Bot,
      tag: t("home.modules.aiAgent.tag"),
      title: t("home.modules.aiAgent.title"),
      description: t("home.modules.aiAgent.description"),
    },
  ];

  const scrollToProgram = () => {
    document.getElementById("programa")?.scrollIntoView({ behavior: "smooth" });
  };

  const topRightControls = (
    <div className="flex items-center gap-2">
      <LanguageSwitcher compact />
      <motion.button
        type="button"
        onClick={toggle}
        whileHover={shouldReduceMotion ? undefined : { scale: 1.06 }}
        whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
        aria-label={dark ? t("common.switchToLight") : t("common.switchToDark")}
        title={dark ? t("common.lightMode") : t("common.darkMode")}
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-emerald-900/10 bg-emerald-50/90 text-emerald-900 shadow-sm backdrop-blur-md transition-colors hover:bg-white dark:border-emerald-500/25 dark:bg-emerald-950/80 dark:text-emerald-100 dark:hover:bg-emerald-900"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={dark ? "sun" : "moon"}
            initial={shouldReduceMotion ? false : { rotate: -90, opacity: 0, scale: 0.7 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={shouldReduceMotion ? undefined : { rotate: 90, opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.2 }}
            className="inline-flex"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent text-emerald-950 transition-colors selection:bg-emerald-700 selection:text-emerald-50 dark:text-emerald-50">
      {/* 1. Hero */}
      <PrismaHero
        eyebrow={t("home.eyebrow")}
        title={propertyName}
        showAsterisk
        description={t("home.heroDescription")}
        ctaLabel={t("home.ctaExplore")}
        onCtaClick={scrollToProgram}
        secondaryCtaLabel={user ? t("home.ctaDashboard") : t("home.ctaLogin")}
        onSecondaryCtaClick={() => navigate(user ? "/dashboard" : "/login")}
        navItems={navItems}
        activeHref={activeSection}
        topRightControls={topRightControls}
        backgroundImageUrl="https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=2000&q=80"
      />

      {/* 2. Qué es el programa */}
      <section
        id="programa"
        className="mx-auto max-w-7xl px-5 py-20 sm:px-8 md:py-28"
      >
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-900/10 bg-white px-3.5 py-1.5 text-xs font-semibold uppercase tracking-widest text-emerald-800 shadow-sm dark:border-emerald-500/25 dark:bg-[#064e3b] dark:text-emerald-200">
              <Palmtree className="h-3.5 w-3.5" />
              {t("home.programBadge")}
            </span>

            <h2 className="mt-6 text-3xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-5xl">
              <WordsPullUpMultiStyle
                className="justify-start"
                segments={[
                  {
                    text: t("home.programTitleStart"),
                    className: "text-emerald-950 dark:text-emerald-50",
                  },
                  {
                    text: t("home.programTitleHighlight"),
                    className: "text-emerald-600 dark:text-emerald-300",
                  },
                  {
                    text: t("home.programTitleEnd"),
                    className: "text-emerald-900/55 dark:text-emerald-100/60",
                  },
                ]}
              />
            </h2>
          </div>

          <div className="space-y-6 lg:col-span-5 lg:pt-8">
            <p className="text-base leading-relaxed text-emerald-900/80 dark:text-emerald-100/80 sm:text-lg">
              {t("home.programDescription")}
            </p>

            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Array.isArray(highlights) &&
                highlights.map((item, idx) => (
                  <motion.li
                    key={item}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.4, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    className="km-card flex items-start gap-2.5 p-3.5 text-sm font-medium text-emerald-950 transition-shadow hover:shadow-md dark:text-emerald-50"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
                    <span>{item}</span>
                  </motion.li>
                ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 3. Módulos del programa */}
      <section
        id="modulos"
        className="mx-auto max-w-7xl px-5 pb-20 sm:px-8 md:pb-28"
      >
        <div className="mb-12 flex flex-col justify-between gap-4 border-b border-emerald-900/10 pb-6 dark:border-emerald-500/20 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-300">
              {t("home.modulesEyebrow")}
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
              {t("home.modulesTitle")}
            </h2>
          </div>
          <p className="max-w-md text-sm text-emerald-800/75 dark:text-emerald-100/70 sm:text-base">
            {t("home.modulesSubtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {modules.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <motion.article
                key={mod.title}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                transition={{
                  duration: 0.5,
                  delay: idx * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="km-card group flex flex-col justify-between p-7 transition-shadow hover:border-emerald-500/40 hover:shadow-xl"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800 transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3 group-hover:bg-gradient-to-b group-hover:from-emerald-600 group-hover:to-emerald-900 group-hover:text-white dark:bg-emerald-950/70 dark:text-emerald-300">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-200">
                      {mod.tag}
                    </span>
                  </div>

                  <h3 className="mt-6 text-xl font-bold tracking-[-0.02em] text-emerald-950 dark:text-emerald-50">
                    {mod.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-emerald-900/70 dark:text-emerald-100/75">
                    {mod.description}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* 4. Cómo funciona (.km-swirl unified with Dashboard) */}
      <section id="como-funciona" className="px-2 sm:px-3 md:px-4">
        <div className="km-swirl mx-auto max-w-[1400px] rounded-[22px] px-6 py-16 sm:px-10 md:rounded-[2rem] md:px-14 md:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="space-y-8 lg:col-span-7">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
                  {t("home.workflowEyebrow")}
                </p>
                <h2 className="mt-3 text-3xl font-bold leading-tight tracking-[-0.03em] text-[#eef6f1] sm:text-5xl">
                  {t("home.workflowTitle")}
                </h2>
              </div>

              <div className="space-y-4">
                {Array.isArray(workflowSteps) &&
                  workflowSteps.map((item, idx) => (
                    <motion.div
                      key={item.step}
                      initial={shouldReduceMotion ? false : { opacity: 0, x: -12 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                      whileHover={shouldReduceMotion ? undefined : { x: 6 }}
                      className="flex gap-5 rounded-[20px] border border-emerald-200/15 bg-emerald-950/40 p-5 backdrop-blur-sm transition-colors hover:border-emerald-300/35 hover:bg-emerald-950/60"
                    >
                      <span className="font-mono text-sm font-bold text-emerald-300">
                        {item.step}
                      </span>
                      <div>
                        <h3 className="text-lg font-bold text-[#eef6f1]">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-emerald-100/75">
                          {item.description}
                        </p>
                      </div>
                    </motion.div>
                  ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-[22px] border border-emerald-200/20 shadow-2xl">
                <img
                  src="https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80"
                  alt="Kambelleh PMS"
                  className="h-[420px] w-full object-cover sm:h-[500px]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#022c22] via-transparent to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-emerald-200/20 bg-[#022c22]/80 p-4 backdrop-blur-md">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t("home.workflowBadge")}
                  </div>
                  <p className="mt-1 text-sm text-[#eef6f1]/90">
                    {t("home.workflowBadgeDesc")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Portales de acceso + Buscador rápido */}
      <section
        id="portales"
        className="mx-auto max-w-7xl px-5 py-20 sm:px-8 md:py-28"
      >
        {/* Quick Booking Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(
              `/booking?checkIn=${quickSearch.checkIn}&checkOut=${quickSearch.checkOut}&guests=${quickSearch.guests}`
            );
          }}
          className="km-card mb-14 grid grid-cols-1 items-end gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-emerald-800/75 dark:text-emerald-200/75">
              {t("reservations.colCheckIn")}
            </label>
            <input
              type="date"
              required
              min={todayStr}
              value={quickSearch.checkIn}
              onChange={(e) => setQuickSearch((p) => ({ ...p, checkIn: e.target.value }))}
              className="km-input text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-emerald-800/75 dark:text-emerald-200/75">
              {t("reservations.colCheckOut")}
            </label>
            <input
              type="date"
              required
              min={quickSearch.checkIn}
              value={quickSearch.checkOut}
              onChange={(e) => setQuickSearch((p) => ({ ...p, checkOut: e.target.value }))}
              className="km-input text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-emerald-800/75 dark:text-emerald-200/75">
              {t("booking.guestsLabel")}
            </label>
            <select
              value={quickSearch.guests}
              onChange={(e) => setQuickSearch((p) => ({ ...p, guests: Number(e.target.value) }))}
              className="km-input text-sm"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="km-btn-primary min-h-[44px] w-full justify-center">
            {t("booking.searchBtn")}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-300">
            {t("home.portalsEyebrow")}
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
            {t("home.portalsTitle")}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <Link
            to={user ? "/dashboard" : "/login"}
            className="km-card group flex flex-col justify-between p-7 transition-all hover:-translate-y-1 hover:border-emerald-600/50"
          >
            <div>
              <ShieldCheck className="h-7 w-7 text-emerald-700 dark:text-emerald-300" />
              <h3 className="mt-5 text-xl font-bold">
                {t("home.portals.staff.title")}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-emerald-900/70 dark:text-emerald-100/75">
                {t("home.portals.staff.description")}
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 transition-all group-hover:gap-3 dark:text-emerald-300">
              {user
                ? t("home.portals.staff.ctaLoggedIn")
                : t("home.portals.staff.cta")}
              <ArrowRight className="h-4 w-4" />
            </span>
          </Link>

          <Link
            to="/booking"
            className="km-card group flex flex-col justify-between p-7 transition-all hover:-translate-y-1 hover:border-emerald-600/50"
          >
            <div>
              <CalendarRange className="h-7 w-7 text-emerald-700 dark:text-emerald-300" />
              <h3 className="mt-5 text-xl font-bold">
                {t("home.portals.booking.title")}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-emerald-900/70 dark:text-emerald-100/75">
                {t("home.portals.booking.description")}
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 transition-all group-hover:gap-3 dark:text-emerald-300">
              {t("home.portals.booking.cta")}
              <ArrowRight className="h-4 w-4" />
            </span>
          </Link>

          <Link
            to="/guest-portal"
            className="km-card group flex flex-col justify-between p-7 transition-all hover:-translate-y-1 hover:border-emerald-600/50"
          >
            <div>
              <KeyRound className="h-7 w-7 text-emerald-700 dark:text-emerald-300" />
              <h3 className="mt-5 text-xl font-bold">
                {t("home.portals.guest.title")}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-emerald-900/70 dark:text-emerald-100/75">
                {t("home.portals.guest.description")}
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 transition-all group-hover:gap-3 dark:text-emerald-300">
              {t("home.portals.guest.cta")}
              <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </div>
      </section>

      {/* 6. Footer */}
      <footer className="border-t border-emerald-900/10 bg-transparent px-5 py-10 pb-24 dark:border-emerald-500/20 sm:px-8 sm:pb-10">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-b from-emerald-600 to-emerald-900 text-[#eef6f1] shadow-sm">
                <Palmtree className="h-5 w-5" />
              </span>
              <div>
                <p className="font-bold text-emerald-950 dark:text-emerald-50">
                  {propertyName} PMS
                </p>
                <p className="text-xs text-emerald-800/70 dark:text-emerald-200/70">
                  {t("home.footerTagline")}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-emerald-900/75 dark:text-emerald-100/75 sm:gap-4">
              <a
                href="#programa"
                className="inline-flex min-h-[40px] items-center px-2 hover:text-emerald-950 dark:hover:text-white"
              >
                {t("home.nav.program")}
              </a>
              <a
                href="#modulos"
                className="inline-flex min-h-[40px] items-center px-2 hover:text-emerald-950 dark:hover:text-white"
              >
                {t("home.nav.modules")}
              </a>
              <Link
                to="/booking"
                className="inline-flex min-h-[40px] items-center px-2 hover:text-emerald-950 dark:hover:text-white"
              >
                {t("home.nav.book")}
              </Link>
              <Link
                to="/guest-portal"
                className="inline-flex min-h-[40px] items-center px-2 hover:text-emerald-950 dark:hover:text-white"
              >
                {t("home.portals.guest.title")}
              </Link>
              <Link
                to={user ? "/dashboard" : "/login"}
                className="km-btn-primary min-h-[40px] py-2 text-xs"
              >
                {user ? t("home.nav.dashboard") : t("home.nav.login")}
              </Link>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-3 border-t border-emerald-900/10 pt-5 text-xs text-emerald-800/70 dark:border-emerald-500/15 dark:text-emerald-200/70 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} {propertyName} PMS</p>
            <nav aria-label="Legal" className="flex flex-wrap items-center gap-1 sm:gap-3">
              <Link
                to="/privacidad"
                className="inline-flex min-h-[40px] items-center px-2 hover:text-emerald-950 dark:hover:text-white"
              >
                {t("legal.links.privacy")}
              </Link>
              <Link
                to="/terminos"
                className="inline-flex min-h-[40px] items-center px-2 hover:text-emerald-950 dark:hover:text-white"
              >
                {t("legal.links.terms")}
              </Link>
              <Link
                to="/cookies"
                className="inline-flex min-h-[40px] items-center px-2 hover:text-emerald-950 dark:hover:text-white"
              >
                {t("legal.links.cookies")}
              </Link>
              <Link
                to="/aviso-legal"
                className="inline-flex min-h-[40px] items-center px-2 hover:text-emerald-950 dark:hover:text-white"
              >
                {t("legal.links.notice")}
              </Link>
            </nav>
          </div>
        </div>
      </footer>

      <WebChatWidget propertyName={propertyName} />
    </div>
  );
}
