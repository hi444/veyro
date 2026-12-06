"use client";
import { useEffect, useRef, useState } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* A burst of confetti over its parent. Change `fire` (e.g. a counter) to launch another burst. */
export function Confetti({ fire, count = 46 }: { fire: number; count?: number }) {
  const [pieces, setPieces] = useState<{ id: number; x: number; dx: number; r: number; d: number; c: string; s: number; delay: number }[]>([]);
  useEffect(() => {
    if (!fire || reduced()) return;
    const colors = ["#00e5ff", "#7a1dff", "#b42cff", "#ffffff", "#2fe0a0", "#ffd166"];
    const batch = Array.from({ length: count }, (_, i) => ({
      id: fire * 1000 + i,
      x: 35 + Math.random() * 30,
      dx: (Math.random() - 0.5) * 340,
      r: (Math.random() - 0.5) * 900,
      d: 1.1 + Math.random() * 0.9,
      c: colors[i % colors.length],
      s: 6 + Math.random() * 7,
      delay: Math.random() * 0.12,
    }));
    setPieces(batch);
    const t = setTimeout(() => setPieces([]), 2400);
    return () => clearTimeout(t);
  }, [fire, count]);
  if (!pieces.length) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p) => (
        <i
          key={p.id}
          style={{
            left: `${p.x}%`,
            width: p.s,
            height: p.s * 0.45,
            background: p.c,
            animationDuration: `${p.d}s`,
            animationDelay: `${p.delay}s`,
            ["--dx" as string]: `${p.dx}px`,
            ["--r" as string]: `${p.r}deg`,
          }}
        />
      ))}
    </div>
  );
}

/* Counts up to `value` (from its previous value) with an ease-out. */
export function CountUp({ value, suffix = "", ms = 900 }: { value: number; suffix?: string; ms?: number }) {
  const [shown, setShown] = useState(reduced() ? value : 0);
  const from = useRef(0);
  useEffect(() => {
    if (reduced()) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(a + (value - a) * e));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return (
    <>
      {shown}
      {suffix}
    </>
  );
}

/* Tilts its child toward the pointer, like holding a real card. */
export function Tilt({ children, max = 8 }: { children: React.ReactNode; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !window.matchMedia("(hover: hover)").matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateY(${x * max}deg) rotateX(${-y * max}deg)`;
      el.style.setProperty("--gx", `${(x + 0.5) * 100}%`);
      el.style.setProperty("--gy", `${(y + 0.5) * 100}%`);
    };
    const leave = () => (el.style.transform = "");
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [max]);
  return (
    <div ref={ref} className="tilt">
      {children}
    </div>
  );
}

export const buzz = (pattern: number | number[]) => {
  try {
    // browsers only allow vibration after the person has tapped the page
    const active = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
    if (!reduced() && active) navigator.vibrate?.(pattern);
  } catch {}
};
