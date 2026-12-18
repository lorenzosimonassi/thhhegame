/* eslint-disable @next/next/no-img-element -- bandeira SVG pequena do Figma */
import { Tile } from "@/components/game/tile";
import { ARCHETYPES, BRANDS, COUNTRIES, overallOf } from "@/game/data";
import { careerTotals } from "@/game/engine";
import type { CareerState } from "@/game/types";
import { brandRank } from "@/game/world";

/** Perfil (Figma 4:13): OVR, identidade e totais da carreira. */
export function ProfileTile({ career }: { career: CareerState }) {
  const { identity } = career;
  const country = COUNTRIES.find((c) => c.code === identity.countryCode)!;
  const archetype = ARCHETYPES.find((a) => a.id === identity.archetypeId)!;
  const totals = careerTotals(career);

  const stats = [
    { label: "Lutas", value: totals.matches },
    { label: "Vitórias", value: totals.wins },
    { label: "Derrotas", value: totals.losses },
    { label: "Títulos", value: totals.titles, accent: true },
  ];

  return (
    <Tile className="gap-0 p-0 lg:[grid-area:profile]">
      <div className="flex min-w-0">
        <div className="flex w-[104px] shrink-0 flex-col items-center justify-center border-r-3 border-black bg-primary py-3 text-primary-foreground">
          <span className="text-xs font-extrabold tracking-[0.2em]">OVR</span>
          <span className="font-display text-[56px] leading-none">
            {overallOf(career.attributes)}
          </span>
          <span className="mt-0.5 text-[11px] font-extrabold tracking-[0.12em]" title="Popularidade">
            POP {career.popularity}
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 px-3.5 py-3">
          <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold tracking-[0.12em]">
            <span className="flex items-center gap-1.5 bg-black px-2 py-0.5 text-cream">
              <img src={country.flag} alt="" width={18} height={12} className="border border-black" />
              {country.code}
            </span>
            <span
              className="bg-primary px-2 py-0.5 text-primary-foreground uppercase"
              title="Show atual e sua posição no ranking do show (top 3 disputa o título principal)"
            >
              {BRANDS[career.brand].name}
              {!career.retired && ` · #${brandRank(career, overallOf(career.attributes))}`}
            </span>
            <span className="bg-cream px-2 py-0.5 text-ink uppercase">{archetype.name}</span>
            <span className="border border-[#555] px-2 py-0.5 text-cream uppercase">
              {career.alignment}
            </span>
          </div>
          {identity.nickname && (
            <p className="-rotate-3 truncate font-marker text-lg leading-tight text-primary-bright">
              &ldquo;{identity.nickname}&rdquo;
            </p>
          )}
          <p className="truncate font-display text-[clamp(26px,2.4vw,36px)] leading-none text-cream uppercase">
            {identity.ringName}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-4 border-t-3 border-black">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className={`flex flex-col items-center py-2 ${i < 3 ? "border-r-2 border-black" : ""}`}
          >
            <dt className="text-[11px] font-extrabold tracking-[0.14em] text-muted-foreground uppercase">
              {s.label}
            </dt>
            <dd className={`font-display text-2xl leading-tight ${s.accent ? "text-primary-bright" : "text-cream"}`}>
              {s.value}
            </dd>
          </div>
        ))}
      </dl>
    </Tile>
  );
}
