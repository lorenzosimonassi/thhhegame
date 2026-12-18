"use client";

import { useEffect, useRef, useState } from "react";

import { useReducedMotion } from "@/components/game/juice";
import { RemoteImg } from "@/components/game/remote-img";
import { beltById } from "@/game/data";
import type { MatchEvent, MatchScript } from "@/game/match";
import { cn } from "@/lib/utils";

/** 30 minutos de luta em 30 segundos. */
export const MATCH_MS = 30_000;

function clockAt(progress: number, minutes: number): string {
  const total = Math.round(Math.min(1, progress) * minutes * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function Fighter({
  side,
  name,
  ovr,
  photos,
  label,
  pulse,
}: {
  side: "player" | "opp";
  name: string;
  ovr: number;
  photos: (string | null)[];
  label: string;
  pulse: number;
}) {
  const mine = side === "player";
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center gap-1.5 animate-in duration-500 fade-in motion-reduce:animate-none",
        mine ? "slide-in-from-left-12" : "slide-in-from-right-12",
      )}
    >
      <div
        // O lutador que acabou de acertar um golpe "pulsa".
        key={pulse}
        className={cn(
          "relative flex h-[clamp(84px,15vh,150px)] w-full justify-center overflow-hidden border-3 border-black",
          mine ? "bg-[radial-gradient(circle_at_50%_80%,var(--primary-deep),#0d0d0d_75%)]" : "bg-[radial-gradient(circle_at_50%_80%,#2a2a2a,#0d0d0d_75%)]",
          pulse > 0 && "animate-in duration-300 zoom-in-[1.06] motion-reduce:animate-none",
        )}
      >
        {photos.map((photo, i) => (
          <RemoteImg
            key={i}
            src={photo}
            fallback="/figma/silhouette.svg"
            alt=""
            width={150}
            height={150}
            className="h-full w-auto max-w-[50%] object-cover object-top"
          />
        ))}
        <span
          className={cn(
            "absolute top-1.5 px-1.5 font-display text-sm leading-tight",
            mine ? "left-1.5 bg-primary text-primary-foreground" : "right-1.5 bg-cream text-ink",
          )}
        >
          {label}
        </span>
      </div>
      <p className={cn("w-full truncate font-display text-[clamp(18px,2vw,24px)] leading-tight text-cream uppercase", mine ? "text-left" : "text-right")}>
        {name}
      </p>
      <p className={cn("w-full font-mono text-lg leading-none text-ash", mine ? "text-left" : "text-right")}>OVR {ovr}</p>
    </div>
  );
}

function EventLine({ event, latest, playerName }: { event: MatchEvent; latest: boolean; playerName: string }) {
  const who = event.side;
  return (
    <li
      className={cn(
        "flex gap-3 border-l-3 px-2.5 py-1.5 transition-opacity duration-300",
        latest ? "animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none" : "opacity-45",
        who === "player" && "border-primary",
        who === "opp" && "border-cream",
        (who === "crowd" || who === "ref") && "border-[#555]",
        latest && event.impact === 2 && "bg-[#232323]",
      )}
    >
      <span className="shrink-0 font-mono text-lg leading-tight text-ash">{event.clock}</span>
      <span
        className={cn(
          "text-sm leading-snug",
          event.impact === 2 ? "font-extrabold text-cream" : "text-[#d6d2cb]",
          latest && event.impact === 2 && "text-base",
          who === "crowd" && "italic",
        )}
        aria-label={who === "player" ? `${playerName}: ${event.text}` : undefined}
      >
        {event.text}
      </span>
    </li>
  );
}

/**
 * A luta especial: você de um lado, o campeão do outro, chances pelo OVR, e 30 minutos
 * de luta narrados em 30 segundos. Golpes grandes chamam `onImpact` (tremor).
 */
export function MatchStage({
  match,
  onImpact,
  onEnd,
}: {
  match: MatchScript;
  onImpact: (trauma: number) => void;
  onEnd: () => void;
}) {
  const reduced = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);
  const lastShown = useRef(-1);
  const ended = useRef(false);
  const belt = beltById(match.beltId);

  // Relógio da animação: avança em tempo real e termina a luta no fim.
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      const t = performance.now() - start;
      setElapsed(t);
      if (t >= MATCH_MS && !ended.current) {
        ended.current = true;
        window.clearInterval(timer);
        onEnd();
      }
    }, 100);
    return () => window.clearInterval(timer);
    // A luta roda uma vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const progress = elapsed / MATCH_MS;
  const shown = match.events.filter((e) => e.at <= progress);
  const latest = shown.at(-1);

  // Cada evento novo: golpes grandes tremem a tela.
  useEffect(() => {
    if (shown.length - 1 === lastShown.current) return;
    lastShown.current = shown.length - 1;
    if (latest && latest.impact > 0) onImpact(latest.impact === 2 ? 0.45 : 0.2);
  }, [shown.length, latest, onImpact]);

  const momentum = latest?.momentum ?? 0;
  const pulseFor = (side: "player" | "opp") => shown.filter((e) => e.side === side && e.impact > 0).length;
  const crowdLabel =
    match.crowd === "split"
      ? "A torcida está dividida"
      : `A torcida está com ${match.crowd === "player" ? match.playerName.split(" & ")[0] : match.opponentName.split(" & ")[0]}`;
  const winPct = Math.round(match.winChance * 100);

  return (
    <div className="flex flex-col gap-2.5">
      {/* Cabeçalho: cinturão em jogo e relógio da luta. */}
      <div className="flex items-center gap-3">
        <RemoteImg src={belt.image} fallback={belt.icon} alt="" width={72} height={40} className="h-10 w-[72px] shrink-0 object-contain" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-extrabold tracking-[0.16em] text-primary-bright uppercase">Luta pelo título</p>
          <p className="truncate font-display text-lg leading-tight text-cream uppercase">{belt.name}</p>
        </div>
        <p className="font-mono text-4xl leading-none text-cream tabular-nums" aria-label="Tempo de luta">
          {clockAt(progress, match.minutes)}
        </p>
      </div>

      {/* Os dois lados. */}
      <div className="flex items-center gap-3">
        <Fighter side="player" name={match.playerName} ovr={match.playerOvr} photos={match.playerPhotos} label="VOCÊ" pulse={pulseFor("player")} />
        <span className="font-display text-5xl leading-none text-primary animate-in duration-500 zoom-in-[2] ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none">
          VS
        </span>
        <Fighter side="opp" name={match.opponentName} ovr={match.opponentOvr} photos={match.opponentPhotos} label="CAMPEÃO" pulse={pulseFor("opp")} />
      </div>

      {/* Chance de vitória pelo OVR. */}
      <div>
        <div className="flex justify-between text-[11px] font-extrabold tracking-[0.14em] text-ash uppercase">
          <span>Chance de vitória</span>
          <span>pelo OVR</span>
        </div>
        <div className="mt-1 flex h-7 border-2 border-black font-display text-base leading-none">
          <span className="flex items-center bg-primary px-2 text-primary-foreground" style={{ width: `${winPct}%` }}>
            {winPct}%
          </span>
          <span className="flex flex-1 items-center justify-end bg-[#3a3a3a] px-2 text-cream">{100 - winPct}%</span>
        </div>
      </div>

      {/* Quem domina a luta agora, e a torcida. */}
      <div>
        <div className="flex justify-between text-[11px] font-extrabold tracking-[0.14em] text-ash uppercase">
          <span>Domínio</span>
          <span>{crowdLabel}</span>
        </div>
        <div className="relative mt-1 h-2.5 border-2 border-black bg-[linear-gradient(90deg,var(--primary),#1c1c1c_50%,var(--cream))]">
          <span aria-hidden className="absolute inset-y-[-2px] left-1/2 w-0.5 bg-black" />
          <span
            aria-hidden
            className={cn("absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 border-2 border-black bg-white", !reduced && "transition-[left] duration-700 ease-out")}
            style={{ left: `${50 - momentum * 45}%` }}
          />
        </div>
      </div>

      {/* Narração. */}
      <ol aria-live="polite" className="flex min-h-[156px] flex-col justify-end gap-1 overflow-hidden">
        {shown.slice(-4).map((event) => (
          <EventLine key={event.at} event={event} latest={event === latest} playerName={match.playerName} />
        ))}
      </ol>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-ash">{match.minutes} minutos de luta em 30 segundos</p>
        <button
          type="button"
          onClick={() => {
            if (ended.current) return;
            ended.current = true;
            onEnd();
          }}
          className="border-2 border-[#3a3a3a] px-3 py-1 text-xs font-extrabold tracking-[0.12em] text-ash outline-none hover:border-cream hover:text-cream focus-visible:border-cream focus-visible:text-cream"
        >
          PULAR PARA O FIM ▸
        </button>
      </div>
    </div>
  );
}
