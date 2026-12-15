"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** True once the element has scrolled into view (stays true). */
export function useInView<T extends Element>(threshold = 0.25) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

/** Fades its children up when they enter the screen. `delay` staggers siblings (ms). */
export function Reveal({ children, delay = 0, className = "", as: Tag = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "section" | "li" }) {
  const [ref, inView] = useInView<HTMLDivElement>(0.12);
  return (
    <Tag ref={ref as never} className={`reveal ${inView ? "is-in" : ""} ${className}`} style={{ "--delay": `${delay}ms` } as CSSProperties}>
      {children}
    </Tag>
  );
}

/** 0 → 1 over `ms` once `start` is true (ease-out). Jumps straight to 1 with reduced motion. */
export function useProgress(start: boolean, ms = 3500): number {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (!start) return;
    const duration = reducedMotion() ? 0 : ms;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const x = duration === 0 ? 1 : Math.min(1, (now - t0) / duration);
      setP(1 - Math.pow(1 - x, 3));
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, ms]);
  return p;
}

/** A number that counts up from 0 when it scrolls into view. */
export function CountUp({ value, format, ms = 3000, className = "" }: { value: number; format: (n: number) => string; ms?: number; className?: string }) {
  const [ref, inView] = useInView<HTMLSpanElement>(0.4);
  const p = useProgress(inView, ms);
  return (
    <span ref={ref} className={className} aria-label={format(value)}>
      <span aria-hidden="true">{format(value * p)}</span>
    </span>
  );
}

/** Thin gold line under the header that grows as the page scrolls. */
export function ScrollProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const on = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setP(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);
  return (
    <div aria-hidden="true" className="absolute inset-x-0 -bottom-px h-px">
      <div className="h-full bg-brass shadow-[0_0_12px_rgba(230,185,86,0.8)]" style={{ width: `${p * 100}%` }} />
    </div>
  );
}
