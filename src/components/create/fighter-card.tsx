/* eslint-disable @next/next/no-img-element -- SVGs pequenos do Figma, sem otimização necessária */
import type { Country } from "@/game/data";

interface FighterCardProps {
  ringName: string;
  nickname: string;
  country: Country;
  archetypeName: string;
  overall: number;
  age: number;
}

/** Carta do lutador na criação (Figma 3:15). */
export function FighterCard({
  ringName,
  nickname,
  country,
  archetypeName,
  overall,
  age,
}: FighterCardProps) {
  return (
    <div className="mx-auto w-[246px] -rotate-2 border-3 border-black bg-[#1e1e1e] shadow-[8px_8px_0_var(--primary)]">
      <div className="flex h-[50px] items-center bg-primary px-3 text-white">
        <span className="font-display text-[34px] leading-none">{overall}</span>
        <span className="mt-3 ml-2 font-display text-sm tracking-[0.1em]">
          OVR
        </span>
        <span className="ml-auto flex h-[22px] w-8 border-2 border-black">
          <img
            src={country.flag}
            alt=""
            width={28}
            height={18}
            className="h-full w-full"
          />
        </span>
        <span className="ml-1.5 text-xs font-extrabold tracking-[0.1em]">
          {country.code}
        </span>
      </div>

      <div className="relative h-[171px] overflow-hidden border-b-3 border-black bg-[#2a2a2a]">
        <img
          src="/figma/silhouette.svg"
          alt=""
          width={150}
          height={150}
          className="absolute top-[18px] left-[45px]"
        />
        {nickname && (
          <p className="absolute bottom-2 left-3 max-w-[210px] -rotate-4 truncate font-marker text-lg text-primary">
            &ldquo;{nickname}&rdquo;
          </p>
        )}
      </div>

      <div className="px-3.5 pt-1.5 pb-3">
        <p className="truncate font-display text-[26px] text-cream uppercase">
          {ringName || "Seu lutador"}
        </p>
        <p className="mt-0.5 text-[11px] font-extrabold tracking-[0.16em] text-muted-foreground uppercase">
          {archetypeName} · {age} anos
        </p>
      </div>
    </div>
  );
}
