"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { RemoteImg } from "@/components/game/remote-img";
import { DEBUT_YEAR, type BeltId } from "@/game/data";
import { PROFILE_LABELS } from "@/game/development";
import { careerLegacy, careerTotals } from "@/game/engine";
import { useGame } from "@/game/game-provider";
import { STARTER_THEMES } from "@/game/themes";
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
      lookId: "powerhouse-1",
      points: { tec: 10, res: 10, car: 10 },
      themeId: STARTER_THEMES[0].id,
    });
    for (let i = 0; i < Math.min(years, 38); i++) decide(i % 3 !== 2);
    // Roda uma vez ao abrir a página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function Header() {
  return (
    <header className="flex items-center justify-between gap-6 border-b-3 border-primary bg-black px-4 py-3 sm:px-8 xl:px-[52px]">
      <Link href="/" className="font-display text-[28px] leading-none tracking-[0.02em]" aria-label="Thhhe Game — início">
        <span className="text-cream">THHHE</span> <span className="text-primary">GAME</span>
      </Link>
      <Link
        href="/criar"
        className="text-[13px] font-extrabold tracking-[0.12em] text-muted-foreground hover:text-cream"
      >
        NOVA CARREIRA
      </Link>
    </header>
  );
}

/** Fim de carreira: o legado — ápice, títulos e Hall da Fama. */
function LegacyTile({ career }: { career: CareerState }) {
  const totals = careerTotals(career);
  const legacy = careerLegacy(career);
  return (
    <section
      aria-labelledby="legacy-title"
      className="flex min-w-0 flex-col border-3 border-black bg-[#151515] shadow-[8px_8px_0_var(--primary)] lg:min-h-0 lg:[grid-area:proposal]"
    >
      <div className="flex items-center justify-between border-b-3 border-black bg-primary px-4 py-2 text-primary-foreground">
        <h2 id="legacy-title" className="font-display text-[22px] tracking-[0.06em]">
          LEGADO
        </h2>
        <span className="font-mono text-[22px]">
          {DEBUT_YEAR}–{career.year}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        <div>
          <p className="-rotate-2 font-marker text-xl text-primary-bright">fim de carreira!</p>
          <p className="font-display text-[28px] leading-none text-cream uppercase">
            {career.identity.ringName} se aposenta aos {career.age}
          </p>
        </div>

        {/* Hall da Fama */}
        <div
          className={cn(
            "flex items-center gap-3 border-3 border-black px-3 py-2.5 animate-in duration-700 zoom-in-[1.3] ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none",
            legacy.hallOfFame
              ? "bg-[linear-gradient(135deg,#f5c542,#c99512)] text-ink shadow-[4px_4px_0_#000]"
              : "bg-[#222] text-cream",
          )}
        >
          <span aria-hidden className="font-display text-4xl leading-none">{legacy.hallOfFame ? "★" : "—"}</span>
          <span className="min-w-0">
            <span className="block font-display text-xl leading-tight uppercase">
              {legacy.hallOfFame ? "Entrou para o Hall da Fama" : "Ficou fora do Hall da Fama"}
            </span>
            <span className={cn("block text-xs font-bold", !legacy.hallOfFame && "text-ash")}>
              {legacy.hallOfFame
                ? legacy.reasons.join(" · ")
                : "Faltou: 2 títulos mundiais, 1 mundial com ápice de 91+, ápice de 95+ ou 8 reinados."}
            </span>
          </span>
        </div>

        {/* Ápice */}
        <div className="flex items-center gap-4 border-l-3 border-primary bg-ink px-3 py-2">
          <div>
            <p className="text-[11px] font-extrabold tracking-[0.14em] text-ash uppercase">Ápice</p>
            <p className="font-display text-5xl leading-none text-cream">{legacy.peakOverall}</p>
          </div>
          <p className="text-sm text-[#c9c5be]">
            Maior OVR da carreira, aos <b className="text-cream">{legacy.peakAge} anos</b> ({legacy.peakYear}).
            <br />
            Perfil revelado: <b className="text-cream">{PROFILE_LABELS[career.profile]}</b>
          </p>
        </div>

        {/* Títulos */}
        <div className="flex flex-col gap-1.5">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[11px] font-extrabold tracking-[0.14em] text-ash uppercase">
            <span>Títulos</span>
            <span>
              {legacy.totalReigns} {legacy.totalReigns === 1 ? "reinado" : "reinados"} · maior: {legacy.longestReign} dias
            </span>
          </p>
          {legacy.titles.length === 0 ? (
            <p className="bg-ink px-3 py-2 text-sm text-ash">Nenhum cinturão na carreira.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {legacy.titles.map(({ belt, count }) => (
                <li key={belt.id} data-show={belt.brand} className="flex items-center gap-3 border-l-3 border-primary bg-ink px-2 py-1.5">
                  <RemoteImg src={belt.image} fallback={belt.icon} alt="" width={56} height={32} className="h-8 w-14 shrink-0 object-contain" />
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-cream">{belt.name}</span>
                  <span className="font-display text-2xl leading-none text-primary-bright">×{count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="text-sm text-[#c9c5be]">
          {totals.matches} lutas, {totals.wins} vitórias e {totals.losses} derrotas em {career.timeline.length} anos.
        </p>

        <Link href="/criar" className={cn(buttonVariants({ variant: "arcade", size: "arcade-md" }), "mt-auto w-fit")}>
          NOVA CARREIRA
        </Link>
      </div>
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
  const { career, decide, cashIn } = useGame();
  // Ano cuja animação de resultado está na tela (null = nenhuma).
  const [revealYear, setRevealYear] = useState<number | null>(null);
  useDemoCareer();

  if (!career) return <NoCareer />;

  const onDecide = (accepted: boolean, themeId?: string) => {
    setRevealYear(career.year);
    decide(accepted, themeId);
  };
  const onCashIn = (belt: BeltId) => {
    setRevealYear(career.year);
    cashIn(belt);
  };
  const result = revealYear !== null && career.lastResult?.year === revealYear ? career.lastResult : null;

  return (
    <main data-show={career.brand} className="flex min-h-dvh flex-col bg-ink lg:h-dvh lg:min-h-[620px]">
      <Header />
      <div className="mx-auto grid w-full max-w-[1600px] flex-1 gap-3 px-4 py-3 sm:px-8 md:grid-cols-2 lg:min-h-0 lg:grid-cols-[minmax(300px,0.95fr)_minmax(0,1.7fr)_minmax(320px,1fr)] lg:grid-rows-[auto_minmax(0,1fr)_auto] lg:[grid-template-areas:'profile_timeline_proposal''side_timeline_proposal''side_belts_proposal'] xl:px-[52px]">
        {career.retired ? (
          <LegacyTile career={career} />
        ) : (
          <ProposalTile career={career} onDecide={onDecide} onCashIn={onCashIn} />
        )}
        <ProfileTile career={career} />
        <SideTile career={career} />
        <TimelineTile career={career} />
        <BeltsTile career={career} />
      </div>
      {result && (
        <DecisionOverlay key={`${result.kind}-${result.year}`} result={result} onDone={() => setRevealYear(null)} />
      )}
    </main>
  );
}
