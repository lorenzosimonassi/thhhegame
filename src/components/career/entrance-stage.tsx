"use client";

import { VolumeHighIcon, VolumeMute01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { Particles, useReducedMotion, useShake } from "@/components/game/juice";
import { RemoteImg } from "@/components/game/remote-img";
import { beltById } from "@/game/data";
import {
  PLAYER_ENTRANCE_SECONDS,
  REVEAL_SECOND,
  RIVAL_ENTRANCE_SECONDS,
  type Reaction,
} from "@/game/entrance";
import type { MatchScript } from "@/game/match";
import { themeById } from "@/game/themes";
import { connectAnalyser, playTheme, readBass, setThemeMuted, stopTheme, useThemeMuted } from "@/lib/theme-audio";
import { cn } from "@/lib/utils";

const REACTION_LABEL: Record<Reaction, string> = {
  cheer: "A torcida está com ele",
  mixed: "Arena dividida",
  boo: "Vaia geral",
  quiet: "Torcida morna",
};

/** Onde cada grito aparece (esquerda, altura em %) e o atraso, em segundos. */
const CHANT_SPOTS = [
  [6, 58, 0],
  [78, 52, 1.1],
  [18, 44, 2.3],
  [70, 66, 3.2],
  [88, 40, 4.1],
] as const;

const BEAMS = [-34, -20, -8, 8, 20, 34];

const skipButton =
  "cursor-pointer border-2 border-[#5a5a5a] bg-black/70 px-3 py-1.5 text-xs font-extrabold tracking-[0.12em] text-cream outline-none hover:border-cream focus-visible:border-cream focus-visible:outline-2 focus-visible:outline-cream";

/**
 * As entradas antes da luta pelo título: o campeão em silêncio, só com a torcida, e depois
 * você, com a sua música por 1 minuto. As luzes pulsam com os graves da música.
 */
export function EntranceStage({ match, onDone }: { match: MatchScript; onDone: () => void }) {
  const [side, setSide] = useState<"opp" | "player">("opp");
  const next = () => (side === "opp" ? setSide("player") : onDone());

  return (
    <SideEntrance key={side} side={side} match={match} onNext={next} onSkipAll={side === "opp" ? onDone : undefined} />
  );
}

function SideEntrance({
  side,
  match,
  onNext,
  onSkipAll,
}: {
  side: "opp" | "player";
  match: MatchScript;
  onNext: () => void;
  onSkipAll?: () => void;
}) {
  const mine = side === "player";
  const entrance = match.entrances[side];
  const theme = themeById(match.entrances.themeId);
  const seconds = mine ? PLAYER_ENTRANCE_SECONDS : RIVAL_ENTRANCE_SECONDS;
  const photos = mine ? match.playerPhotos : match.opponentPhotos;
  const name = mine ? match.playerName : match.opponentName;
  const belt = beltById(match.beltId);

  const reduced = useReducedMotion();
  const muted = useThemeMuted();
  const { ref: shakeRef, add: addShake } = useShake<HTMLDivElement>();
  const root = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const [line, setLine] = useState(0);
  const [burst, setBurst] = useState<{ kind: "title"; key: number } | null>(null);
  // No escuro, só a silhueta; as luzes voltam com a explosão da música.
  const revealed = !mine || entrance.lines[line].at >= REVEAL_SECOND;

  // Roteiro: cada fala na sua hora, e no fim passa para a próxima parte.
  useEffect(() => {
    skip.current?.focus();
    const timers = entrance.lines.map((l, i) =>
      window.setTimeout(() => {
        setLine(i);
        if (!l.pyro) return;
        setBurst({ kind: "title", key: i });
        addShake(0.7);
      }, l.at * 1000),
    );
    timers.push(window.setTimeout(onNext, seconds * 1000));
    return () => timers.forEach(clearTimeout);
    // O roteiro roda uma vez por entrada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mine) return;
    playTheme(theme, PLAYER_ENTRANCE_SECONDS);
    void connectAnalyser();
    return () => stopTheme(700);
  }, [mine, theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // --beat: a batida (ou o barulho da torcida, sem música). Vai direto no CSS, sem React.
  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    let beat = 0;
    let last = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 32) return;
      last = now;
      const crowd = (entrance.noise / 100) * (0.45 + 0.25 * Math.sin(now / 310) + 0.2 * Math.sin(now / 173));
      const target = readBass() ?? crowd;
      // Sobe rápido e desce devagar: pulsa sem piscar.
      beat += (target - beat) * (target > beat ? 0.45 : 0.12);
      root.current?.style.setProperty("--beat", beat.toFixed(3));
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced, entrance.noise]);

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[55] overflow-hidden bg-black text-cream animate-in duration-500 fade-in"
      style={{ "--beat": 0.3, "--seconds": `${seconds}s` } as CSSProperties}
    >
      <Particles burst={burst} />

      <div ref={shakeRef} aria-hidden className="absolute inset-0">
        {/* Telão com o nome correndo. */}
        <div
          className={cn(
            "absolute inset-x-[12%] top-[5%] h-[46%] overflow-hidden border-4 border-[#1c1c1c] transition-opacity duration-700",
            mine ? "bg-[radial-gradient(circle_at_50%_60%,var(--primary),var(--primary-deep)_75%)]" : "bg-[radial-gradient(circle_at_50%_60%,#4a4a4a,#141414_75%)]",
            revealed ? "opacity-100" : "opacity-10",
          )}
        >
          <p className="absolute top-1/2 left-0 flex w-max -translate-y-1/2 font-display text-[clamp(90px,24vh,240px)] leading-none whitespace-nowrap text-white/25 uppercase animate-[entrance-marquee_24s_linear_infinite] motion-reduce:animate-none">
            {[0, 1].map((i) => (
              <span key={i} className="pr-[0.5em]">
                {name} ★ {name} ★
              </span>
            ))}
          </p>
          {/* Linhas do painel de LED. */}
          <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgb(0_0_0/0.35)_0_1px,transparent_1px_4px)]" />
        </div>

        {/* Holofotes. */}
        {BEAMS.map((angle, i) => (
          <div
            key={angle}
            className={cn("entrance-beam", !mine && "entrance-beam-cold")}
            style={{ left: `${10 + i * 16}%`, "--angle": `${angle * -0.6}deg`, animationDelay: `${i * -1.3}s` } as CSSProperties}
          />
        ))}

        {/* Rampa. */}
        <div className="absolute inset-x-0 bottom-0 h-[34%] bg-[linear-gradient(#050505,#1b1b1b)]">
          <div className="absolute inset-0 bg-[linear-gradient(transparent,var(--primary))] opacity-35 [clip-path:polygon(36%_0,64%_0,92%_100%,8%_100%)]" />
        </div>

        {/* O lutador vem andando do fundo da rampa. */}
        <div className="entrance-glow" style={mine ? undefined : { background: "radial-gradient(closest-side, #bdbdbd, transparent)" }} />
        <div className="entrance-walk absolute inset-x-0 bottom-[9%] flex h-[66%] origin-bottom items-end justify-center">
          {photos.map((photo, i) => (
            <RemoteImg
              key={i}
              src={photo}
              fallback="/figma/silhouette.svg"
              alt=""
              className={cn(
                "h-full max-w-[60%] object-contain object-bottom transition-[filter] duration-700 [mask-image:linear-gradient(#000_82%,transparent)]",
                photos.length > 1 && "max-w-[38%]",
                revealed ? "brightness-100" : "brightness-0",
              )}
            />
          ))}
        </div>

        {/* Fumaça de palco. */}
        <div className="entrance-fog" />
        <div className="entrance-fog [animation-delay:-9s] [animation-direction:reverse]" />

        {/* Torcida: mais celulares acesos quanto maior o barulho a favor. */}
        {entrance.reaction !== "boo" && (
          <div className="entrance-phones" style={{ "--lights": entrance.noise / 100 } as CSSProperties} />
        )}
        <div className="entrance-crowd" />

        {CHANT_SPOTS.map(([left, top, delay], i) => {
          const chant = entrance.chants[i];
          return (
            chant &&
            revealed && (
              <span
                key={i}
                className={cn("entrance-chant", entrance.reaction === "boo" && "text-bad-bright")}
                style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s`, "--noise": 0.5 + entrance.noise / 100 } as CSSProperties}
              >
                {chant}
              </span>
            )
          );
        })}
      </div>

      {/* Quem entra, e a música. */}
      <div className="absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-3 bg-linear-to-b from-black/80 to-transparent p-4 sm:px-8">
        <div className="min-w-0">
          <p className={cn("w-fit px-2 py-0.5 text-xs font-extrabold tracking-[0.16em]", mine ? "bg-primary text-primary-foreground" : "bg-cream text-ink")}>
            {mine ? "SUA ENTRADA" : "ENTRADA DO CAMPEÃO"}
          </p>
          <p className="mt-1.5 font-display text-[clamp(26px,4vw,52px)] leading-none uppercase [text-shadow:0_2px_12px_#000]">{name}</p>
          <p className="mt-1 text-xs font-extrabold tracking-[0.12em] text-[#c9c5be] uppercase">
            {entrance.alignment} · {belt.name}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {mine && (
            <button
              type="button"
              aria-pressed={muted}
              aria-label={muted ? "Ligar o som" : "Desligar o som"}
              onClick={() => setThemeMuted(!muted)}
              className={cn(skipButton, "flex items-center gap-2 tracking-normal")}
            >
              <HugeiconsIcon icon={muted ? VolumeMute01Icon : VolumeHighIcon} size={16} strokeWidth={2} />
              <span className="max-w-[220px] truncate">{theme.title}</span>
            </button>
          )}
          <div className="w-[190px]">
            <p className="flex justify-between text-[11px] font-extrabold tracking-[0.08em] uppercase">
              <span>{entrance.reaction === "cheer" && mine ? "A torcida te abraça" : REACTION_LABEL[entrance.reaction]}</span>
              <span className="font-mono text-base leading-none">{entrance.noise}</span>
            </p>
            <div className="mt-1 h-2.5 border-2 border-black bg-[#2a2a2a]" aria-hidden>
              <div className="entrance-noise" style={{ "--level": entrance.noise / 100, background: entrance.reaction === "boo" ? "var(--bad)" : undefined } as CSSProperties} />
            </div>
          </div>
        </div>
      </div>

      {/* Narração e pular. */}
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black via-black/85 to-transparent px-4 pt-16 pb-5 sm:px-8">
        <p
          key={line}
          role="status"
          className="mx-auto max-w-[900px] text-center text-[clamp(17px,2vw,26px)] leading-snug font-extrabold text-balance animate-in duration-500 fade-in slide-in-from-bottom-3 [text-shadow:0_2px_8px_#000] motion-reduce:animate-none"
        >
          {entrance.lines[line].text}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button ref={skip} type="button" onClick={onNext} className={skipButton}>
            {mine ? "PULAR E COMEÇAR A LUTA ▸" : "PULAR PARA A SUA ENTRADA ▸"}
          </button>
          {onSkipAll && (
            <button type="button" onClick={onSkipAll} className={skipButton}>
              DIRETO PARA A LUTA ▸▸
            </button>
          )}
        </div>
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-1 origin-left animate-[entrance-progress_var(--seconds)_linear_forwards] bg-primary"
        />
      </div>
    </div>
  );
}
