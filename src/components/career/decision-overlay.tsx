"use client";

import { useEffect, useRef, useState } from "react";

import { Particles, useCountUp, useReducedMotion, useShake, type BurstKind } from "@/components/game/juice";
import { RemoteImg } from "@/components/game/remote-img";
import { beltById } from "@/game/data";
import type { YearResult } from "@/game/types";
import { cn } from "@/lib/utils";

import { EffectChips } from "./proposal-tile";

type Phase = "rolling" | "reveal" | "leaving";

/** Tempo de suspense: a roleta desacelera até parar no desfecho. */
const ROLL_MS = 2200;

/** Intervalos da roleta: começam rápidos e vão ficando lentos (ease-out). */
function rouletteSteps(total: number, count: number, finalIndex: number): { at: number; index: number }[] {
  const steps: { at: number; index: number }[] = [];
  if (count <= 1) return [{ at: 0, index: 0 }];
  let at = 0;
  let gap = 60;
  let i = 0;
  while (at + gap < total) {
    steps.push({ at, index: i % count });
    at += gap;
    gap *= 1.18;
    i += 1;
  }
  steps.push({ at: total - 1, index: finalIndex });
  return steps;
}

function verdict(result: YearResult): { text: string; burst: BurstKind; trauma: number; tone: "good" | "bad" | "neutral" } {
  if (result.beltWon) return { text: "CAMPEÃO!", burst: "title", trauma: 1, tone: "good" };
  if (result.outcome.tone === "good") return { text: "DEU BOM!", burst: "good", trauma: 0.55, tone: "good" };
  if (result.outcome.tone === "bad") return { text: "DEU RUIM!", burst: "bad", trauma: 0.85, tone: "bad" };
  return { text: "SEGUE O JOGO", burst: "good", trauma: 0.25, tone: "neutral" };
}

/**
 * Animação entre a decisão e o próximo ano: suspense (roleta + temporada correndo),
 * revelação (carimbo, tremor, partículas, OVR contando) e a virada de ano.
 */
export function DecisionOverlay({ result, onDone }: { result: YearResult; onDone: () => void }) {
  const reduced = useReducedMotion();
  const rollMs = reduced ? 400 : ROLL_MS;
  const [phase, setPhase] = useState<Phase>("rolling");
  const [highlight, setHighlight] = useState(0);
  const [burst, setBurst] = useState<{ kind: BurstKind; key: number } | null>(null);
  const { ref: shakeRef, add: addShake } = useShake<HTMLDivElement>();
  const nextButton = useRef<HTMLButtonElement>(null);
  const v = verdict(result);
  const finalIndex = Math.max(0, result.options.findIndex((o) => o.id === result.outcome.id));

  const matches = useCountUp(0, result.matches, rollMs, true);
  const wins = useCountUp(0, result.wins, rollMs, true);
  const ovr = useCountUp(result.ovrBefore, result.ovrAfter, 900, phase !== "rolling");
  const pop = useCountUp(result.popBefore, result.popAfter, 900, phase !== "rolling");

  const revealed = useRef(false);
  function reveal() {
    if (revealed.current) return;
    revealed.current = true;
    setPhase("reveal");
    setHighlight(finalIndex);
    setBurst({ kind: v.burst, key: Date.now() });
    addShake(v.trauma);
  }

  function leave() {
    setPhase("leaving");
    // A cortina do próximo ano entra, segura um instante e some junto com o overlay.
    window.setTimeout(onDone, reduced ? 0 : 900);
  }

  // Suspense: a roleta passa pelos desfechos e para no sorteado.
  useEffect(() => {
    const timers = rouletteSteps(rollMs, result.options.length, finalIndex).map((s) =>
      window.setTimeout(() => setHighlight(s.index), s.at),
    );
    timers.push(window.setTimeout(reveal, rollMs));
    return () => timers.forEach(clearTimeout);
    // A sequência roda uma vez por resultado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  useEffect(() => {
    if (phase === "reveal") nextButton.current?.focus();
  }, [phase]);

  // Enter/Espaço/Esc: pula o suspense ou avança.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!["Enter", " ", "Escape"].includes(e.key)) return;
      if (phase === "rolling") {
        e.preventDefault();
        reveal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const belt = result.beltWon ? beltById(result.beltWon) : null;
  const ovrDelta = result.ovrAfter - result.ovrBefore;
  const progress = phase === "rolling" ? "animate-[season-progress_var(--roll)_linear_forwards]" : "w-full";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Resultado da temporada ${result.year}`}
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-[2px] animate-in fade-in",
      )}
      style={{ ["--roll" as string]: `${rollMs}ms` }}
      onClick={() => (phase === "rolling" ? reveal() : undefined)}
    >
      <Particles burst={burst} />

      {/* Virada de ano: o próximo ano varre a tela. */}
      {phase === "leaving" && !result.retired && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[70] flex flex-col items-center justify-center gap-2 bg-primary animate-in duration-300 ease-out slide-in-from-left motion-reduce:hidden"
        >
          <span className="font-mono text-3xl text-white/80 animate-in duration-500 fade-in">TEMPORADA</span>
          <span className="font-display text-[clamp(120px,22vw,300px)] leading-[0.85] text-white animate-in duration-500 zoom-in-[1.4] ease-[cubic-bezier(0.34,1.56,0.64,1)]">
            {result.year + 1}
          </span>
        </div>
      )}

      <div
        ref={shakeRef}
        className={cn(
          "relative flex w-full max-w-[560px] flex-col gap-4 border-3 border-black bg-[#151515] p-5 shadow-[10px_10px_0_var(--primary)] transition-[opacity,scale] duration-300",
          phase === "leaving" && "scale-95 opacity-0",
        )}
      >
        <div className="flex items-center justify-between">
          <p className="font-mono text-2xl text-cream">
            {phase === "rolling" ? `SIMULANDO TEMPORADA ${result.year}…` : `TEMPORADA ${result.year}`}
          </p>
          <p className="font-mono text-lg text-ash">
            {matches} lutas · {wins} V
          </p>
        </div>

        <div className="h-2 border-2 border-black bg-ink" aria-hidden>
          <div className={cn("h-full bg-primary", progress)} />
        </div>

        {/* Roleta dos desfechos possíveis do lado escolhido. */}
        <ul className="flex flex-col gap-1.5" aria-hidden={phase === "rolling"}>
          {result.options.map((o, i) => {
            const on = highlight === i;
            const final = phase !== "rolling" && i === finalIndex;
            return (
              <li
                key={o.id}
                className={cn(
                  "flex items-center justify-between gap-3 border-2 px-3 py-2 transition-[background-color,border-color,opacity] duration-75",
                  on ? "border-cream bg-[#262626]" : "border-[#2a2a2a] bg-[#1a1a1a]",
                  final && (o.tone === "bad" ? "border-primary bg-[#2a1210]" : "border-cream bg-[#2a2620]"),
                  phase !== "rolling" && i !== finalIndex && "opacity-30",
                )}
              >
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm font-bold text-cream">{o.label}</span>
                  <EffectChips option={o} />
                </span>
                <span className="font-mono text-xl text-ash">{Math.round(o.chance * 100)}%</span>
              </li>
            );
          })}
        </ul>

        {phase !== "rolling" && (
          <div className="flex flex-col items-center gap-3 text-center" role="status">
            <p
              className={cn(
                "-rotate-3 font-display text-[clamp(54px,9vw,84px)] leading-none animate-in duration-500 zoom-in-[2.5] ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none",
                v.tone === "bad" ? "text-primary" : v.tone === "good" ? "text-cream" : "text-ash",
              )}
            >
              {v.text}
            </p>

            {belt && (
              <div className="flex items-center gap-3 animate-in duration-700 fade-in slide-in-from-bottom-4 motion-reduce:animate-none">
                <RemoteImg src={belt.image} fallback={belt.icon} alt="" width={112} height={63} className="h-[63px] w-28 object-contain" />
                <span className="text-left font-display text-xl leading-tight text-cream uppercase">{belt.name}</span>
              </div>
            )}

            <div className="flex items-end gap-6">
              <div>
                <p className="text-[11px] font-extrabold tracking-[0.16em] text-ash">OVR</p>
                <p
                  className={cn(
                    "font-display text-6xl leading-none tabular-nums",
                    ovrDelta > 0 ? "text-cream" : ovrDelta < 0 ? "text-primary" : "text-ash",
                  )}
                >
                  {ovr}
                </p>
              </div>
              <p className={cn("pb-1 font-mono text-3xl", ovrDelta > 0 ? "text-cream" : ovrDelta < 0 ? "text-primary" : "text-ash")}>
                {ovrDelta > 0 ? `▲ +${ovrDelta}` : ovrDelta < 0 ? `▼ ${ovrDelta}` : "■ 0"}
              </p>
              <div>
                <p className="text-[11px] font-extrabold tracking-[0.16em] text-ash">POPULARIDADE</p>
                <p className="font-display text-4xl leading-none text-cream tabular-nums">{pop}</p>
              </div>
            </div>

            {(result.injury || result.beltsLost.length > 0) && (
              <ul className="flex flex-col gap-1 text-sm text-[#ff5a4e]">
                {result.injury && <li>Lesão: {result.injury}</li>}
                {result.beltsLost.map((id) => (
                  <li key={id}>Perdeu o {beltById(id).name}</li>
                ))}
              </ul>
            )}

            <button
              ref={nextButton}
              type="button"
              onClick={leave}
              className="mt-1 border-3 border-black bg-primary px-6 py-2.5 font-display text-2xl tracking-[0.06em] text-white shadow-[6px_6px_0_var(--cream)] transition-[translate,box-shadow] outline-none hover:-translate-x-0.5 hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-cream active:translate-x-1 active:translate-y-1 active:shadow-[2px_2px_0_var(--cream)]"
            >
              {result.retired ? "VER APOSENTADORIA" : `PRÓXIMO ANO ▸ ${result.year + 1}`}
            </button>
          </div>
        )}

        {phase === "rolling" && (
          <p className="text-center text-xs text-ash">Clique ou aperte Enter para pular</p>
        )}
      </div>
    </div>
  );
}
