/* eslint-disable @next/next/no-img-element -- SVGs do Figma e fotos já otimizadas em public/fighters */
import type { Country } from "@/game/data";

interface FighterCardProps {
  ringName: string;
  nickname: string;
  country: Country;
  archetypeName: string;
  overall: number;
  age: number;
  photo: string;
  lookIndex: number;
  lookCount: number;
  onLookChange: (index: number) => void;
}

/** Carta do lutador na criação (Figma 3:15). */
export function FighterCard({
  ringName,
  nickname,
  country,
  archetypeName,
  overall,
  age,
  photo,
  lookIndex,
  lookCount,
  onLookChange,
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

      <div className="relative h-[171px] overflow-hidden border-b-3 border-black bg-[radial-gradient(circle_at_50%_60%,#4a4a4a,#1e1e1e_75%)]">
        <img
          key={photo}
          src={photo}
          alt=""
          className="absolute inset-x-0 top-2 h-[calc(100%-8px)] w-full animate-in object-contain object-bottom duration-300 fade-in slide-in-from-bottom-4 motion-reduce:animate-none"
        />
        {lookCount > 1 && (
          <div className="absolute inset-x-1.5 top-1/2 flex -translate-y-1/2 justify-between">
            {[
              { label: "Lutador anterior", symbol: "◂", step: -1 },
              { label: "Próximo lutador", symbol: "▸", step: 1 },
            ].map(({ label, symbol, step }) => (
              <button
                key={label}
                type="button"
                aria-label={label}
                onClick={() => onLookChange((lookIndex + step + lookCount) % lookCount)}
                className="grid size-8 cursor-pointer place-items-center border-2 border-black bg-primary text-xl leading-none text-primary-foreground outline-none hover:bg-cream hover:text-ink focus-visible:outline-2 focus-visible:outline-cream"
              >
                {symbol}
              </button>
            ))}
          </div>
        )}
        {nickname && (
          <p className="absolute bottom-2 left-3 max-w-[210px] -rotate-4 truncate font-marker text-lg text-primary-bright [text-shadow:0_0_4px_#000,0_0_8px_#000]">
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
