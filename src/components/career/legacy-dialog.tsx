"use client";

/* eslint-disable @next/next/no-img-element -- bandeira SVG do Figma e foto já otimizada */
import Link from "next/link";
import { useEffect, useRef } from "react";

import { buttonVariants } from "@/components/ui/button";
import { RemoteImg } from "@/components/game/remote-img";
import { ARCHETYPES, BELTS, COUNTRIES, DEBUT_YEAR } from "@/game/data";
import { PROFILE_LABELS } from "@/game/development";
import { HOF_REIGNS, HOF_WORLD_TITLES, careerLegacy, careerTotals } from "@/game/engine";
import { careerMoments } from "@/game/moments";
import { BOND_LABELS, bondOf } from "@/game/relations";
import { themeById } from "@/game/themes";
import type { CareerState } from "@/game/types";
import { wrestlerName, wrestlerPhoto } from "@/game/world";
import { cn } from "@/lib/utils";

function beltRecords(career: CareerState) {
  return BELTS.map((belt) => {
    const reigns = career.reigns.filter((r) => r.beltId === belt.id);
    return {
      belt,
      count: reigns.length,
      days: reigns.reduce((s, r) => s + r.days, 0),
      longest: reigns.reduce((m, r) => Math.max(m, r.days), 0),
    };
  })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || b.days - a.days);
}

// ---------------------------------------------------------------------------

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-2.5 border-2 border-[#2a2a2a] bg-[#151515] p-3.5", className)}>
      <h3 className="font-display text-xl tracking-[0.06em] text-cream uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Fim de carreira: tudo o que aconteceu, num diálogo. */
export function LegacyDialog({ career, onClose }: { career: CareerState; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const totals = careerTotals(career);
  const legacy = careerLegacy(career);
  const { identity } = career;
  const country = COUNTRIES.find((c) => c.code === identity.countryCode)!;
  const archetype = ARCHETYPES.find((a) => a.id === identity.archetypeId)!;
  const photo = wrestlerPhoto(career, "player");
  const records = beltRecords(career);
  const moments = careerMoments(career);
  const seasons = career.timeline.length;
  const winRate = totals.matches > 0 ? Math.round((totals.wins / totals.matches) * 100) : 0;

  useEffect(() => {
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const stats: { label: string; value: string | number; accent?: boolean }[] = [
    { label: "Lutas", value: totals.matches },
    { label: "Vitórias", value: `${winRate}%` },
    { label: "Reinados", value: totals.titles, accent: true },
    { label: "Mundiais", value: legacy.titles.filter((t) => t.belt.tier === "mundial").reduce((s, t) => s + t.count, 0), accent: true },
    { label: "Ápice", value: legacy.peakOverall },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legacy-name"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/85 p-3 backdrop-blur-[2px] animate-in fade-in sm:p-6"
      onClick={onClose}
    >
      <div
        ref={panel}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto flex w-full max-w-[900px] flex-col gap-3 border-3 border-black bg-ink p-3 shadow-[12px_12px_0_var(--primary)] outline-none animate-in duration-500 zoom-in-95 slide-in-from-bottom-6 sm:p-4 motion-reduce:animate-none"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute top-2 right-2 z-10 border-3 border-black bg-cream px-2.5 font-display text-xl text-ink outline-none hover:bg-white focus-visible:outline-3 focus-visible:outline-cream"
        >
          ✕
        </button>

        {/* Capa */}
        <header className="relative flex min-h-[200px] overflow-hidden border-3 border-black bg-[radial-gradient(circle_at_15%_80%,var(--primary),#0d0d0d_70%)]">
          {photo && (
            <img
              src={photo}
              alt={`Foto de ${identity.ringName}`}
              className="absolute bottom-0 left-0 h-[115%] w-[200px] object-cover object-top opacity-95 sm:w-[260px]"
            />
          )}
          <div className="relative ml-[170px] flex min-w-0 flex-1 flex-col justify-center gap-2 py-5 pr-12 sm:ml-[250px]">
            <p className="font-mono text-lg text-cream/80">
              {DEBUT_YEAR}–{career.year} · {seasons} temporadas
            </p>
            {identity.nickname && (
              <p className="-rotate-2 truncate font-marker text-2xl text-primary-bright">&ldquo;{identity.nickname}&rdquo;</p>
            )}
            <h2 id="legacy-name" className="font-display text-[clamp(36px,6vw,72px)] leading-[0.9] text-cream uppercase">
              {identity.ringName}
            </h2>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold tracking-[0.12em] uppercase">
              <span className="flex items-center gap-1.5 bg-black px-2 py-0.5 text-cream">
                <img src={country.flag} alt="" width={18} height={12} className="border border-black" />
                {country.name}
              </span>
              <span className="bg-cream px-2 py-0.5 text-ink">{archetype.name}</span>
              <span className="border border-[#555] bg-black/60 px-2 py-0.5 text-cream">{career.alignment}</span>
              <span className="border border-[#555] bg-black/60 px-2 py-0.5 text-cream">
                Perfil {PROFILE_LABELS[career.profile]}
              </span>
            </div>
            <p className="text-sm text-cream/80">Aposentou-se aos {career.age} anos.</p>
          </div>
        </header>

        {/* Hall da Fama */}
        <div
          className={cn(
            "flex items-center gap-4 border-3 border-black px-4 py-3 animate-in duration-700 fill-mode-backwards zoom-in-[1.3] ease-[cubic-bezier(0.34,1.56,0.64,1)] [animation-delay:350ms] motion-reduce:animate-none",
            legacy.hallOfFame
              ? "bg-[linear-gradient(135deg,#f5c542,#c99512)] text-ink shadow-[5px_5px_0_#000]"
              : "bg-[#1c1c1c] text-cream",
          )}
        >
          <span aria-hidden className="font-display text-5xl leading-none">
            {legacy.hallOfFame ? "★" : "—"}
          </span>
          <span className="min-w-0">
            <span className="block font-display text-2xl leading-tight uppercase">
              {legacy.hallOfFame ? "Entrou para o Hall da Fama" : "Ficou fora do Hall da Fama"}
            </span>
            <span className={cn("block text-sm font-bold", !legacy.hallOfFame && "text-ash")}>
              {legacy.hallOfFame
                ? legacy.reasons.join(" · ")
                : `Faltou: ${HOF_WORLD_TITLES} títulos mundiais, 1 mundial com ápice de 91+, ápice de 95+ ou ${HOF_REIGNS} reinados no main roster (os do NXT não contam).`}
            </span>
          </span>
        </div>

        {/* Números */}
        <dl className="grid grid-cols-3 border-3 border-black bg-[#151515] sm:grid-cols-5">
          {stats.map((s, i) => (
            <div
              key={s.label}
              style={{ animationDelay: `${500 + i * 70}ms` }}
              className="flex flex-col items-center border-r-2 border-b-2 border-black py-2.5 animate-in duration-500 fill-mode-backwards fade-in slide-in-from-bottom-2 last:border-r-0 sm:border-b-0 motion-reduce:animate-none"
            >
              <dt className="text-center text-[10px] font-extrabold tracking-[0.12em] text-muted-foreground uppercase">
                {s.label}
              </dt>
              <dd className={cn("font-display text-3xl leading-tight", s.accent ? "text-primary-bright" : "text-cream")}>
                {s.value}
              </dd>
            </div>
          ))}
        </dl>

        <Section title="Momentos da carreira">
          <ol className="flex flex-col gap-1.5">
            {moments.map((m) => (
              <li key={m.year} data-show={m.brand} className="flex items-start gap-3 border-l-3 border-primary bg-ink px-2.5 py-2">
                <span className="shrink-0 text-center">
                  <span className="block bg-primary px-1.5 font-mono text-lg leading-tight text-primary-foreground">{m.year}</span>
                  <span className="block pt-0.5 text-[11px] font-bold text-ash">{m.age} anos</span>
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-lg leading-tight text-cream uppercase">{m.title}</span>
                  <span className="block text-sm leading-snug text-[#c9c5be]">{m.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </Section>

        <div className="grid gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <Section title="Cinturões">
              {records.length === 0 ? (
                <p className="bg-ink px-3 py-2 text-sm text-ash">Nenhum cinturão na carreira.</p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {records.map(({ belt, count, days, longest }) => (
                    <li key={belt.id} data-show={belt.brand} className="flex items-center gap-3 border-l-3 border-primary bg-ink px-2 py-1.5">
                      <RemoteImg src={belt.image} fallback={belt.icon} alt="" width={72} height={40} className="h-10 w-[72px] shrink-0 object-contain" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-cream">{belt.name}</span>
                        <span className="block text-[11px] text-ash">
                          {days} dias no total · maior: {longest}
                        </span>
                      </span>
                      <span className="font-display text-3xl leading-none text-primary-bright">×{count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <Section title="Assinatura">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
                <dt className="text-ash">Finalizador</dt>
                <dd className="truncate font-bold text-cream">{career.finisher}</dd>
                <dt className="text-ash">Música</dt>
                <dd className="truncate font-bold text-cream">♪ {themeById(career.themeId).title}</dd>
                <dt className="text-ash">Ápice</dt>
                <dd className="font-bold text-cream">
                  OVR {legacy.peakOverall} aos {legacy.peakAge} ({legacy.peakYear})
                </dd>
              </dl>
            </Section>

            {(career.friends.length > 0 || career.enemies.length > 0) && (
              <Section title="Quem marcou a carreira">
                <ul className="grid grid-cols-2 gap-1.5">
                  {[...career.friends.map((id) => ({ id, tone: "friend" as const })), ...career.enemies.map((id) => ({ id, tone: "enemy" as const }))].map(
                    ({ id, tone }) => (
                      <li
                        key={id}
                        className={cn("flex min-w-0 items-center gap-2 border-l-3 bg-ink pr-2", tone === "friend" ? "border-cream" : "border-bad")}
                      >
                        <RemoteImg
                          src={wrestlerPhoto(career, id)}
                          fallback="/figma/silhouette.svg"
                          alt=""
                          width={32}
                          height={32}
                          className="h-8 w-8 shrink-0 bg-[#1c1c1c] object-cover object-top"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-bold text-cream">{wrestlerName(career, id)}</span>
                          <span className={cn("block text-[10px] font-extrabold uppercase", tone === "friend" ? "text-ash" : "text-bad-bright")}>
                            {BOND_LABELS[tone][bondOf(career, id)]}
                          </span>
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              </Section>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="border-3 border-[#3a3a3a] px-4 py-2 font-display text-lg tracking-[0.06em] text-cream outline-none hover:border-cream focus-visible:outline-3 focus-visible:outline-cream"
          >
            VER A LINHA DO TEMPO
          </button>
          <Link href="/criar" className={buttonVariants({ variant: "arcade", size: "arcade-md" })}>
            NOVA CARREIRA
          </Link>
        </div>
      </div>
    </div>
  );
}
