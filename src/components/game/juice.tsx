"use client";

// Efeitos de "game feel": tremor de tela por trauma, partículas e números que contam.
// Tudo respeita prefers-reduced-motion (sem tremor, sem partículas, contagem direta).

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

function subscribeMotion(callback: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

// ---------------------------------------------------------------------------
// Tremor: o trauma (0 a 1) sobe a cada impacto e decai em tempo real. O
// deslocamento usa trauma² com senos somados (não ruído aleatório, que "chia").

export function useShake<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const trauma = useRef(0);
  const frame = useRef(0);
  const reduced = useReducedMotion();

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function add(amount: number) {
    if (reduced) return;
    const wasIdle = trauma.current <= 0;
    trauma.current = Math.min(1, trauma.current + amount);
    if (!wasIdle) return;
    let last = performance.now();
    let t = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      trauma.current = Math.max(0, trauma.current - 1.4 * dt);
      t += dt * 30;
      const shake = trauma.current * trauma.current;
      const el = ref.current;
      if (el) {
        if (shake <= 0) el.style.transform = "";
        else
          el.style.transform = `translate(${16 * shake * Math.sin(t * 1.7)}px, ${10 * shake * Math.sin(t * 2.3)}px) rotate(${1.2 * shake * Math.sin(t * 1.1)}deg)`;
      }
      if (trauma.current > 0) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  return { ref, add };
}

// ---------------------------------------------------------------------------
// Partículas num canvas de tela cheia.

export type BurstKind = "good" | "bad" | "title";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  spin: number;
  angle: number;
  life: number;
  maxLife: number;
  gravity: number;
}

const PALETTES: Record<BurstKind, string[]> = {
  good: ["#edeae4", "#f5c542"],
  title: ["#f5c542", "#ffe08a", "#edeae4"],
  bad: ["#3a3a3a", "#5a5a5a", "#8a867f", "#e1251b"],
};

function spawn(kind: BurstKind, width: number, height: number, accent: string): Particle[] {
  // A cor do show entra no confete (vermelho no Raw, azul no SmackDown, amarelo no NXT).
  const palette = kind === "bad" ? PALETTES.bad : [...PALETTES[kind], accent, accent];
  const out: Particle[] = [];
  const make = (x: number, y: number, angle: number, speed: number, gravity: number, size: number) => {
    const life = 1.2 + Math.random() * 1.2;
    out.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size,
      color: palette[Math.floor(Math.random() * palette.length)],
      spin: (Math.random() - 0.5) * 12,
      angle: Math.random() * Math.PI,
      life,
      maxLife: life,
      gravity,
    });
  };
  const cx = width / 2;
  const cy = height * 0.42;
  if (kind === "bad") {
    // Estilhaços pesados caindo do centro.
    for (let i = 0; i < 34; i++) {
      make(cx + (Math.random() - 0.5) * 240, cy, Math.PI * (0.15 + Math.random() * 0.7), 120 + Math.random() * 260, 900, 4 + Math.random() * 8);
    }
    return out;
  }
  // Explosão radial no centro.
  const center = kind === "title" ? 90 : 60;
  for (let i = 0; i < center; i++) {
    make(cx, cy, Math.random() * Math.PI * 2, 250 + Math.random() * 650, 700, 5 + Math.random() * 7);
  }
  if (kind === "title") {
    // Canhões de confete dos dois cantos de baixo.
    for (let i = 0; i < 70; i++) {
      const left = i % 2 === 0;
      make(
        left ? 0 : width,
        height,
        left ? -Math.PI * (0.25 + Math.random() * 0.2) : -Math.PI * (0.55 + Math.random() * 0.2),
        700 + Math.random() * 700,
        800,
        6 + Math.random() * 6,
      );
    }
  }
  return out;
}

/** Canvas de partículas. Cada mudança de `burst.key` dispara uma explosão. */
export function Particles({ burst }: { burst: { kind: BurstKind; key: number } | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const frame = useRef(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = canvas.current;
    if (!burst || !el || reduced) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = window.innerWidth * dpr;
    el.height = window.innerHeight * dpr;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const accent = getComputedStyle(el).getPropertyValue("--primary").trim() || "#e1251b";
    particles.current.push(...spawn(burst.kind, window.innerWidth, window.innerHeight, accent));

    cancelAnimationFrame(frame.current);
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      particles.current = particles.current.filter((p) => (p.life -= dt) > 0);
      for (const p of particles.current) {
        p.vx *= 1 - 1.2 * dt;
        p.vy = p.vy * (1 - 1.2 * dt) + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (p.life / p.maxLife) * 2);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      if (particles.current.length > 0) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [burst, reduced]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />;
}

// ---------------------------------------------------------------------------
// Número que conta de `from` até `to` (ease-out), começando quando `run` vira true.

export function useCountUp(from: number, to: number, duration: number, run: boolean): number {
  const [value, setValue] = useState(from);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!run) return;
    let frame = 0;
    const start = performance.now();
    const total = reduced ? 0 : duration;
    const tick = (now: number) => {
      const t = total === 0 ? 1 : Math.min(1, (now - start) / total);
      const eased = 1 - (1 - t) ** 3;
      setValue(Math.round(from + (to - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, to, duration, run, reduced]);
  return run ? value : from;
}
