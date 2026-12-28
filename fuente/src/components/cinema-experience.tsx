import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cinemaBackgrounds, cinemaSrcSet, dailyBackgroundQueue, ROTATION_MS, type CinemaBackground } from "@/lib/cinema-backgrounds";

type CinemaExperienceValue = {
  scenes: CinemaBackground[];
  activeIndex: number;
  current: CinemaBackground | undefined;
  paused: boolean;
  move: (direction: number) => void;
  select: (index: number) => void;
};

const CinemaExperience = createContext<CinemaExperienceValue | null>(null);

export function CinemaExperienceProvider({ children }: { children: ReactNode }) {
  const [dayStart, setDayStart] = useState(() => new Date().setHours(0, 0, 0, 0));
  const scenes = useMemo(() => dailyBackgroundQueue(cinemaBackgrounds, new Date(dayStart)), [dayStart]);
  const [index, setIndex] = useState(0);
  const [heroVisible, setHeroVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const dayRef = useRef(new Date().toDateString());
  const activeIndex = scenes.length ? index % scenes.length : 0;
  const paused = !heroVisible || !pageVisible || reducedMotion;

  useEffect(() => {
    const hero = document.getElementById("inicio");
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => setHeroVisible(Boolean(entry?.isIntersecting)), { threshold: 0.01 });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setPageVisible(!document.hidden);
      setReducedMotion(reduce.matches);
    };
    update();
    document.addEventListener("visibilitychange", update);
    reduce.addEventListener("change", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      reduce.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (paused || scenes.length < 2) return;
    const timer = window.setInterval(() => {
      const now = new Date();
      if (dayRef.current !== now.toDateString()) {
        dayRef.current = now.toDateString();
        setDayStart(new Date(now).setHours(0, 0, 0, 0));
        setIndex(0);
      } else {
        setIndex((value) => (value + 1) % scenes.length);
      }
    }, ROTATION_MS);
    return () => window.clearInterval(timer);
  }, [paused, scenes.length]);

  useEffect(() => {
    if (paused) return;
    const next = scenes[(activeIndex + 1) % scenes.length];
    if (!next) return;
    const image = new Image();
    image.srcset = cinemaSrcSet(next);
    image.sizes = "100vw";
    image.src = next.url;
  }, [activeIndex, paused, scenes]);

  const move = useCallback((direction: number) => {
    setIndex((value) => (value + direction + scenes.length) % scenes.length);
  }, [scenes.length]);
  const select = useCallback((next: number) => setIndex(next), []);
  const value = useMemo(() => ({ scenes, activeIndex, current: scenes[activeIndex], paused, move, select }), [scenes, activeIndex, paused, move, select]);

  return <CinemaExperience.Provider value={value}>{children}</CinemaExperience.Provider>;
}

export function useCinemaExperience() {
  const value = useContext(CinemaExperience);
  if (!value) throw new Error("CinemaExperienceProvider is required");
  return value;
}

export function CinemaBackground() {
  const { scenes, activeIndex, paused } = useCinemaExperience();
  const [failed, setFailed] = useState<Set<string>>(() => new Set());

  return <div className={`cinema-backdrop ${paused ? "cinema-paused" : ""}`} aria-hidden="true">
    {scenes.map((slide, index) => {
      const near = index === activeIndex || index === (activeIndex + 1) % scenes.length || index === (activeIndex - 1 + scenes.length) % scenes.length;
      if (failed.has(slide.id) || !near) return null;
      return <img
        key={slide.id}
        src={slide.url}
        srcSet={cinemaSrcSet(slide)}
        sizes="100vw"
        alt=""
        width={3840}
        height={2160}
        loading="lazy"
        decoding="async"
        fetchPriority="low"
        data-active={index === activeIndex}
        className="cinema-slide"
        onError={() => setFailed((previous) => new Set(previous).add(slide.id))}
      />;
    })}
    <div className="cinema-glow" />
  </div>;
}
