"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { BRANDS, overallOf } from "@/game/data";
import { PROFILE_LABELS } from "@/game/development";
import { careerTotals } from "@/game/engine";
import { useGame } from "@/game/game-provider";
import { brandRank } from "@/game/world";
import type { CareerState } from "@/game/types";
import { cn } from "@/lib/utils";

import { BeltsTile } from "./belts-tile";
import { DecisionOverlay } from "./decision-overlay";
import { ProfileTile } from "./profile-tile";
import { ProposalTile } from "./proposal-tile";
import { SideTile } from "./side-tile";
import { TimelineTile } from "./timeline-tile";

// Só para desenvolvimento: /carreira?demo=8 cria uma carreira e simula 8 anos.
const DEMO_ENABLED =
  process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_ENABLE_DEMO === "1";

function useDemoCareer() {
  const { career, startCareer, decide } = useGame();
  useEffect(() => {
    if (!DEMO_ENABLED || career) return;
    const years = Number(new URLSearchParams(window.location.search).get("demo"));
    if (!Number.isFinite(years) || years <= 0) return;
    startCareer({
      ringName: "Kaio Ventura",
      nickname: "O Furacão",
      countryCode: "BRA",
      archetypeId: "powerhouse",
      themeId: "thunder-gate",
    });
    for (let i = 0; i < Math.min(years, 38); i++) decide(i % 3 !== 2);
    // Roda uma vez ao abrir a página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function Header({ career }: { career: CareerState }) {
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b-3 border-primary bg-black px-4 py-3 sm:px-8 xl:px-[52px]">
      <Link href="/" className="font-display text-[28px] leading-none tracking-[0.02em]" aria-label="Main Event — início">
        <span className="text-cream">MAIN</span> <span className="text-primary">EVENT</span>
      </Link>
      <p className="flex items-center gap-2 font-mono text-2xl text-cream">
        <span aria-hidden className={cn("size-3 rounded-full", career.retired ? "bg-ash" : "animate-pulse bg-cream")} />
        {career.retired ? "CARREIRA ENCERRADA" : `TEMPORADA ${career.year} — ${career.age} ANOS`}
      </p>
      <dl className="ml-auto flex items-center gap-5 text-sm">
        <div className="flex gap-1.5">
          <dt className="text-muted-foreground">Marca atual</dt>
          <dd className="font-bold text-cream">{BRANDS[career.brand].name}</dd>
        </div>
        {!career.retired && (
          <div className="flex gap-1.5" title="Sua posição na marca por OVR e popularidade. Top 3 disputa o título mundial.">
            <dt className="text-muted-foreground">Ranking</dt>
            <dd className="font-bold text-cream">#{brandRank(career, overallOf(career.attributes))}</dd>
          </div>
        )}
        <div className="flex gap-1.5">
          <dt className="text-muted-foreground">Popularidade</dt>
          <dd className="font-bold text-cream">{career.popularity}</dd>
        </div>
      </dl>
      <Link
        href="/criar"
        className="text-[13px] font-extrabold tracking-[0.12em] text-muted-foreground hover:text-cream"
      >
        NOVA CARREIRA
      </Link>
    </header>
  );
}

function RetiredTile({ career }: { career: CareerState }) {
  const totals = careerTotals(career);
  return (
    <section className="flex flex-col justify-center gap-4 border-3 border-black bg-[#151515] p-5 shadow-[8px_8px_0_var(--primary)] lg:[grid-area:proposal]">
      <p className="-rotate-3 font-marker text-2xl text-primary">fim de carreira!</p>
      <h2 className="font-display text-4xl leading-none text-cream">
        {career.identity.ringName.toUpperCase()} SE APOSENTA AOS 60
      </h2>
      <p className="text-sm text-[#c9c5be]">
        {totals.matches} lutas, {totals.wins} vitórias e {totals.titles}{" "}
        {totals.titles === 1 ? "título" : "títulos"} em {career.timeline.length} anos de carreira.
      </p>
      <dl className="grid grid-cols-2 gap-2">
        <div className="border-l-3 border-primary bg-ink px-3 py-2">
          <dt className="text-[11px] font-extrabold tracking-[0.14em] text-ash uppercase">Pico de OVR</dt>
          <dd className="font-display text-3xl leading-none text-cream">{career.peakOverall}</dd>
        </div>
        <div className="border-l-3 border-cream bg-ink px-3 py-2">
          <dt className="text-[11px] font-extrabold tracking-[0.14em] text-ash uppercase">Perfil revelado</dt>
          <dd className="font-display text-xl leading-tight text-cream uppercase">{PROFILE_LABELS[career.profile]}</dd>
        </div>
      </dl>
      <Link href="/criar" className={cn(buttonVariants({ variant: "arcade", size: "arcade-md" }), "w-fit")}>
        NOVA CARREIRA
      </Link>
    </section>
  );
}

function NoCareer() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-ink px-6 text-center">
      <p className="-rotate-3 font-marker text-3xl text-primary">sem carreira em andamento</p>
      <p className="max-w-md text-[#c9c5be]">
        O jogo não salva: ao recarregar a página, a carreira começa do zero. Crie um lutador para
        voltar ao ringue.
      </p>
      <Link href="/criar" className={buttonVariants({ variant: "arcade", size: "arcade-md" })}>
        CRIAR LUTADOR
      </Link>
    </main>
  );
}

/** Tela da carreira — mosaico baseado no Figma "Carreira" (4:2), sem rolar a página. */
export function CareerScreen() {
  const { career, decide } = useGame();
  // Ano cuja animação de resultado está na tela (null = nenhuma).
  const [revealYear, setRevealYear] = useState<number | null>(null);
  useDemoCareer();

  if (!career) return <NoCareer />;

  const onDecide = (accepted: boolean) => {
    setRevealYear(career.year);
    decide(accepted);
  };
  const result = revealYear !== null && career.lastResult?.year === revealYear ? career.lastResult : null;

  return (
    <main className="flex min-h-dvh flex-col bg-ink lg:h-dvh lg:min-h-[620px]">
      <Header career={career} />
      <div className="mx-auto grid w-full max-w-[1600px] flex-1 gap-3 px-4 py-3 sm:px-8 md:grid-cols-2 lg:min-h-0 lg:grid-cols-[minmax(300px,0.95fr)_minmax(0,1.7fr)_minmax(320px,1fr)] lg:grid-rows-[auto_minmax(0,1fr)_auto] lg:[grid-template-areas:'profile_timeline_proposal''side_timeline_proposal''side_belts_proposal'] xl:px-[52px]">
        {career.retired ? (
          <RetiredTile career={career} />
        ) : (
          <ProposalTile career={career} onDecide={onDecide} />
        )}
        <ProfileTile career={career} />
        <SideTile career={career} />
        <TimelineTile career={career} />
        <BeltsTile career={career} />
      </div>
      {result && <DecisionOverlay key={result.year} result={result} onDone={() => setRevealYear(null)} />}
    </main>
  );
}
