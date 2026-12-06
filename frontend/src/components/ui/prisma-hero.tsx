import { motion, useInView, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useRef, type CSSProperties, type ReactNode } from "react";

/* ---------------- WordsPullUp ---------------- */
interface WordsPullUpProps {
  text: string;
  className?: string;
  showAsterisk?: boolean;
  style?: CSSProperties;
}

export const WordsPullUp = ({
  text,
  className = "",
  showAsterisk = false,
  style,
}: WordsPullUpProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });
  const words = text.split(" ");

  return (
    <div ref={ref} className={`inline-flex flex-wrap ${className}`} style={style}>
      {words.map((word, i) => {
        const isLast = i === words.length - 1;
        return (
          <motion.span
            key={i}
            initial={{ y: 20, opacity: 0 }}
            animate={isInView ? { y: 0, opacity: 1 } : {}}
            transition={{
              duration: 0.6,
              delay: i * 0.08,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative inline-block"
            style={{ marginRight: isLast ? 0 : "0.25em" }}
          >
            {word}
            {showAsterisk && isLast && (
              <span className="absolute -right-[0.3em] top-[0.65em] text-[0.31em] text-emerald-300">
                *
              </span>
            )}
          </motion.span>
        );
      })}
    </div>
  );
};

/* ---------------- WordsPullUpMultiStyle ---------------- */
interface Segment {
  text: string;
  className?: string;
}

interface WordsPullUpMultiStyleProps {
  segments: Segment[];
  className?: string;
  style?: CSSProperties;
}

export const WordsPullUpMultiStyle = ({
  segments,
  className = "",
  style,
}: WordsPullUpMultiStyleProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });

  const words: { word: string; className?: string }[] = [];
  segments.forEach((seg) => {
    seg.text.split(" ").forEach((w) => {
      if (w) words.push({ word: w, className: seg.className });
    });
  });

  return (
    <div
      ref={ref}
      className={`inline-flex flex-wrap justify-center ${className}`}
      style={style}
    >
      {words.map((w, i) => (
        <motion.span
          key={i}
          initial={{ y: 20, opacity: 0 }}
          animate={isInView ? { y: 0, opacity: 1 } : {}}
          transition={{
            duration: 0.6,
            delay: i * 0.08,
            ease: [0.16, 1, 0.3, 1],
          }}
          className={`inline-block ${w.className ?? ""}`}
          style={{ marginRight: "0.25em" }}
        >
          {w.word}
        </motion.span>
      ))}
    </div>
  );
};

/* ---------------- Hero ---------------- */
export interface HeroNavItem {
  label: string;
  href: string;
}

export interface PrismaHeroProps {
  title?: string;
  showAsterisk?: boolean;
  description?: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
  secondaryCtaLabel?: string;
  onSecondaryCtaClick?: () => void;
  navItems?: HeroNavItem[];
  activeHref?: string;
  topRightControls?: ReactNode;
  backgroundImageUrl?: string;
  backgroundVideoUrl?: string;
  eyebrow?: string;
}

const DEFAULT_HERO_IMAGE =
  "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=2000&q=80";

const PrismaHero = ({
  title = "Kambelleh",
  showAsterisk = true,
  description = "",
  ctaLabel = "Explore",
  onCtaClick,
  secondaryCtaLabel,
  onSecondaryCtaClick,
  navItems = [],
  activeHref,
  topRightControls,
  backgroundImageUrl = DEFAULT_HERO_IMAGE,
  backgroundVideoUrl,
  eyebrow,
}: PrismaHeroProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 220, damping: 28, restDelta: 0.001 });
  const { scrollYProgress: heroScroll } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const bgY = useTransform(heroScroll, [0, 1], ["0%", "14%"]);
  const bgScale = useTransform(heroScroll, [0, 1], [1, 1.08]);

  return (
    <section ref={sectionRef} className="h-[calc(100vh-1rem)] min-h-[640px] w-full p-2 sm:p-3 md:p-4">
      <div className="relative h-full w-full overflow-hidden rounded-[22px] border border-emerald-900/15 bg-[#022c22] shadow-[0_12px_40px_-16px_rgba(2,44,34,0.45)] dark:border-emerald-500/20 md:rounded-[2rem]">
        {/* Background media */}
        {backgroundVideoUrl ? (
          <video
            autoPlay
            loop
            muted
            playsInline
            poster={backgroundImageUrl}
            className="absolute inset-0 h-full w-full object-cover"
            src={backgroundVideoUrl}
          />
        ) : (
          <motion.img
            initial={shouldReduceMotion ? false : { scale: 1.06 }}
            animate={{ scale: 1 }}
            style={shouldReduceMotion ? undefined : { y: bgY, scale: bgScale }}
            transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }}
            src={backgroundImageUrl}
            alt="Kambelleh PMS"
            className="absolute inset-0 h-full w-full object-cover will-change-transform"
          />
        )}

        {/* Subtle grain overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20 mix-blend-overlay"
          style={{
            backgroundImage:
              "radial-gradient(rgba(238,246,241,0.35) 1px, transparent 0)",
            backgroundSize: "3px 3px",
          }}
        />

        {/* Botanical emerald gradient overlay */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#022c22]/65 via-[#022c22]/25 to-[#022c22]/95" />

        {/* Floating Header (Navbar + Language/Theme pills) */}
        <header className="pointer-events-none fixed inset-x-0 top-6 z-50 flex flex-col items-center gap-2.5 px-4 sm:top-7 sm:px-8 md:top-8 md:block">
          <nav className="pointer-events-auto relative mx-auto w-max max-w-full overflow-hidden rounded-full border border-emerald-900/15 bg-emerald-50/85 shadow-lg backdrop-blur-md dark:border-emerald-400/20 dark:bg-[#022c22]/85">
            <div className="flex flex-nowrap items-center gap-1 overflow-x-auto px-3 py-1 sm:gap-2 md:gap-4 md:px-4">
              {navItems.map((item) => {
                const isActive = activeHref === item.href;
                return (
                  <motion.a
                    key={item.href + item.label}
                    href={item.href}
                    whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                    className={`relative inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-full px-3 text-[11px] font-medium transition-colors sm:text-xs md:text-sm ${
                      isActive
                        ? "text-white dark:text-[#022c22]"
                        : "text-emerald-950/80 hover:text-emerald-950 dark:text-[#eef6f1]/85 dark:hover:text-[#eef6f1]"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="home-nav-active"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        className="absolute inset-0 -z-10 rounded-full bg-emerald-800 dark:bg-emerald-300"
                      />
                    )}
                    {item.label}
                  </motion.a>
                );
              })}
            </div>
            {/* Scroll progress bar */}
            <motion.div
              style={{ scaleX: smoothProgress, transformOrigin: "0% 50%" }}
              className="h-[2px] w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600"
            />
          </nav>

          {topRightControls && (
            <div className="pointer-events-auto flex items-center gap-2 self-end pr-2 sm:pr-4 md:absolute md:right-12 md:top-0 md:pr-0">
              {topRightControls}
            </div>
          )}
        </header>

        {/* Hero content */}
        <div className="absolute bottom-0 left-0 right-0 px-4 pb-5 sm:px-6 sm:pb-7 md:px-10 md:pb-9">
          <div className="grid grid-cols-12 items-end gap-6">
            <div className="col-span-12 lg:col-span-8">
              {eyebrow && (
                <motion.p
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="mb-3 inline-flex items-center rounded-full border border-emerald-300/25 bg-emerald-950/60 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-200 backdrop-blur-sm sm:text-xs"
                >
                  {eyebrow}
                </motion.p>
              )}
              <h1 className="font-medium leading-[0.85] tracking-[-0.07em] text-[#eef6f1] text-[18vw] sm:text-[16vw] md:text-[14vw] lg:text-[11vw] xl:text-[10.5vw]">
                <WordsPullUp text={title} showAsterisk={showAsterisk} />
              </h1>
            </div>

            <div className="col-span-12 flex flex-col gap-5 pb-1 lg:col-span-4 lg:pb-3">
              <motion.p
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{
                  duration: 0.8,
                  delay: 0.5,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="text-xs leading-relaxed text-[#eef6f1]/85 sm:text-sm md:text-base"
              >
                {description}
              </motion.p>

              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{
                  duration: 0.8,
                  delay: 0.7,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex flex-wrap items-center gap-3"
              >
                <motion.button
                  type="button"
                  onClick={onCtaClick}
                  whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                  className="group inline-flex min-h-[44px] items-center gap-2.5 self-start rounded-full bg-[#eef6f1] py-1 pl-5 pr-1 text-sm font-semibold text-[#022c22] shadow-sm transition-all hover:gap-3.5 hover:bg-white sm:text-base"
                >
                  {ctaLabel}
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-b from-emerald-600 to-emerald-900 transition-transform duration-300 group-hover:scale-110 group-hover:translate-x-0.5 sm:h-10 sm:w-10">
                    <ArrowRight className="h-4 w-4 text-[#eef6f1] transition-transform duration-300 group-hover:translate-x-0.5" />
                  </span>
                </motion.button>

                {secondaryCtaLabel && (
                  <motion.button
                    type="button"
                    onClick={onSecondaryCtaClick}
                    whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                    className="inline-flex min-h-[44px] items-center rounded-full border border-emerald-200/35 bg-[#022c22]/50 px-5 py-2.5 text-sm font-semibold text-[#eef6f1] backdrop-blur-sm transition-colors hover:border-emerald-200 hover:bg-[#064e3b]/70 sm:text-base"
                  >
                    {secondaryCtaLabel}
                  </motion.button>
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export { PrismaHero };
