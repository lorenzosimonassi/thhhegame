"use client";

import { useEffect, useRef } from "react";

import { RemoteImg } from "@/components/game/remote-img";
import { Tile } from "@/components/game/tile";
import { BELTS, BRANDS, DEBUT_AGE, RETIREMENT_AGE } from "@/game/data";
import type { CareerState, TimelineEntry } from "@/game/types";
import { cn } from "@/lib/utils";

// Em blocos estreitos o título vira só o ícone (container query no bloco).
const COLS =
  "grid grid-cols-[58px_40px_minmax(0,1fr)_42px_42px_30px_30px_34px] items-center gap-x-2 @min-[640px]:grid-cols-[58px_40px_minmax(0,1fr)_42px_42px_30px_30px_minmax(0,150px)]";

/** Faixa do OVR: até 69 bronze, 70–79 prata, 80–88 ouro, 89–95 diamante, 96+ elite. */
export function ovrTier(ovr: number): { className: string; label: string } {
  if (ovr >= 96) return { className: "ovr-elite", label: "Elite" };
  if (ovr >= 89) return { className: "ovr-diamante", label: "Diamante" };
  if (ovr >= 80) return { className: "ovr-ouro", label: "Ouro" };
  if (ovr >= 70) return { className: "ovr-prata", label: "Prata" };
  return { className: "ovr-bronze", label: "Bronze" };
}

function OvrChip({ entry, best, previous }: { entry: TimelineEntry; best: number; previous: number }) {
  const tier = ovrTier(entry.overall);
  const record = entry.overall === best && entry.overall > previous;
  const trend = entry.overall > previous ? "▲" : entry.overall < previous ? "▼" : "";
  return (
    <span
      className={cn("ovr-tier mx-auto w-[40px] py-0.5 text-center font-display text-[17px] leading-tight", tier.className)}
      title={`${tier.label}${record ? " · recorde da carreira" : ""}`}
    >
      {entry.overall}
      {trend && (
        <span
          aria-hidden
          className={cn(
            "absolute top-0 right-0.5 text-[8px] leading-none [text-shadow:none]",
            record ? "text-primary" : trend === "▲" ? "text-black/60" : "text-bad",
          )}
        >
          {record ? "★" : trend}
        </span>
      )}
    </span>
  );
}

/** Linha do tempo (Figma 5:2): um ano por linha, dos 23 aos 60. */
export function TimelineTile({ career }: { career: CareerState }) {
  const currentRef = useRef<HTMLLIElement>(null);
  const { timeline } = career;
  const firstYear = career.year - (career.age - DEBUT_AGE);

  // Mantém o ano atual à vista quando a temporada avança.
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [career.year]);

  // Melhor OVR da carreira até cada ano (para destacar recordes).
  const bestSoFar = timeline.map((_, i) =>
    Math.max(...timeline.slice(0, i + 1).map((e) => e.overall)),
  );
  const rows = timeline.map((entry, i) => {
    const previous = i === 0 ? 62 : timeline[i - 1].overall;
    const best = bestSoFar[i];
    // Títulos do ano, agrupados: o mesmo cinturão duas vezes vira "×2".
    const won = BELTS.filter((b) => entry.beltsWon.includes(b.id)).map((b) => ({
      belt: b,
      count: entry.beltsWon.filter((id) => id === b.id).length,
    }));
    const belt = won[0]?.belt ?? null;
    const label =
      won.length === 1
        ? `${belt!.shortName}${won[0].count > 1 ? ` ×${won[0].count}` : ""}`
        : `${entry.beltsWon.length} títulos`;
    return (
      <li
        key={entry.year}
        // Cada ano usa a cor do show em que você estava.
        data-show={entry.brand}
        className={cn(
          COLS,
          // relative: o rótulo sr-only (absoluto) não pode vazar da lista e criar rolagem na página.
          "relative min-h-[44px] border-l-4 py-1.5 pr-2 pl-3",
          belt ? "border-primary bg-[#1e1e1e]" : "border-[#2e2e2e] bg-[#181818]",
        )}
      >
        <span
          className={cn(
            "w-fit px-1.5 font-mono text-xl leading-tight",
            belt ? "bg-primary text-primary-foreground" : "bg-[#3a3a3a] text-cream",
          )}
        >
          {entry.year}
        </span>
        <span className="font-display text-lg text-[#c9c5be]">{entry.age}</span>
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-extrabold tracking-[0.02em] text-cream uppercase">
            {BRANDS[entry.brand].name}
          </span>
        </span>
        <OvrChip entry={entry} best={best} previous={previous} />
        <span className="text-center text-base font-extrabold text-cream">{entry.matches}</span>
        <span className="text-center text-base font-extrabold text-cream">{entry.wins}</span>
        <span className="text-center text-base font-extrabold text-muted-foreground">{entry.losses}</span>
        <span className="flex min-w-0 items-center gap-2">
          {belt && (
            <>
              <span className="flex shrink-0 -space-x-3">
                {won.slice(0, 3).map(({ belt: b }) => (
                  <RemoteImg
                    key={b.id}
                    src={b.image}
                    fallback={b.icon}
                    alt=""
                    width={32}
                    height={18}
                    className="h-[18px] w-8 object-contain"
                    title={b.name}
                  />
                ))}
              </span>
              <span className="truncate text-[13px] font-extrabold text-primary-bright sr-only @min-[640px]:not-sr-only @min-[640px]:whitespace-nowrap">
                {label}
              </span>
            </>
          )}
        </span>
      </li>
    );
  });

  const future: number[] = [];
  for (let age = career.age + 1; age <= RETIREMENT_AGE; age++) future.push(age);

  return (
    <Tile
      title="Linha do tempo"
      titleId="timeline-title"
      aside={<span className="font-mono text-xl text-muted-foreground">23 A 60 ANOS</span>}
      className="@container h-[520px] lg:h-auto lg:min-h-0 lg:[grid-area:timeline]"
    >
      <div className={cn(COLS, "px-3 pr-[18px] text-[11px] font-extrabold tracking-[0.14em] text-muted-foreground")} aria-hidden>
        <span>ANO</span>
        <span>IDADE</span>
        <span>SHOW</span>
        <span className="text-center">OVR</span>
        <span className="text-center">LUTAS</span>
        <span className="text-center">V</span>
        <span className="text-center">D</span>
        <span>TÍTULO</span>
      </div>
      <ol
        aria-labelledby="timeline-title"
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-color:#3a3a3a_transparent] [scrollbar-width:thin]"
      >
        {rows}
        {!career.retired && (
          <li
            ref={currentRef}
            className="flex min-h-[46px] items-center gap-4 border-3 border-dashed border-primary bg-primary-deep px-3"
          >
            <span className="bg-cream px-1.5 font-mono text-xl leading-tight text-ink">{career.year}</span>
            <span className="font-display text-lg text-cream">{career.age}</span>
            <span className="truncate text-[15px] font-extrabold text-cream">DECIDINDO O FUTURO…</span>
            <span className="ml-auto hidden font-marker text-base text-primary-bright sm:inline">
              responda a proposta!
            </span>
          </li>
        )}
        {future.map((age) => (
          <li
            key={age}
            className="flex min-h-[32px] items-center gap-6 border-l-4 border-[#222] pl-4 text-ash"
          >
            <span className="font-mono text-lg">{firstYear + (age - DEBUT_AGE)}</span>
            <span className="text-[13px] font-bold">{age} anos</span>
          </li>
        ))}
      </ol>
    </Tile>
  );
}
