"use client";

import { useState } from "react";

import {
  ATTRIBUTE_KEYS,
  ATTRIBUTE_LABELS,
  BASE_ATTRIBUTE,
  CREATION_POINTS,
  type AttributeKey,
  type AttributePoints,
  type Attributes,
} from "@/game/data";
import { PERK_TEXT } from "@/game/perks";
import { cn } from "@/lib/utils";

/** Quanto os botões − e + mudam por clique; a barra ajusta de 1 em 1. */
const BUTTON_STEP = 5;

const stepButton =
  "flex size-6 shrink-0 cursor-pointer items-center justify-center border-2 border-[#3a3a3a] bg-ink font-sans text-lg leading-none font-extrabold text-cream outline-none hover:border-cream focus-visible:border-cream disabled:cursor-default disabled:border-[#2a2a2a] disabled:text-[#555]";

/** Distribuição dos pontos livres. A assinatura do arquétipo é fixa. */
export function AttributeEditor({
  id,
  attributes,
  signature,
  points,
  left,
  error,
  onChange,
}: {
  id: string;
  attributes: Attributes;
  signature: AttributeKey;
  points: AttributePoints;
  /** Pontos que ainda faltam gastar. */
  left: number;
  error: boolean;
  onChange: (points: AttributePoints) => void;
}) {
  // A vantagem explicada embaixo é a do último atributo tocado; a assinatura é o padrão.
  const [touched, setTouched] = useState<AttributeKey | null>(null);
  const shown = touched ?? signature;

  function spend(key: AttributeKey, amount: number) {
    const current = points[key] ?? 0;
    onChange({ ...points, [key]: Math.min(current + left, Math.max(0, amount)) });
    setTouched(key);
  }

  return (
    <div className="flex flex-col gap-1.5 border-t-2 border-[#2a2a2a] pt-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-extrabold tracking-[0.14em] text-[#c9c5be] uppercase">Pontos livres</h2>
        <p className="font-display text-xl leading-none text-cream" aria-live="polite">
          <span className={left > 0 ? "text-primary-bright" : undefined}>{left}</span>
          <span className="text-sm text-ash">/{CREATION_POINTS}</span>
        </p>
      </div>

      {ATTRIBUTE_KEYS.map((key) => {
        const value = attributes[key];
        const fixed = key === signature;
        const spent = points[key] ?? 0;
        return (
          <div
            key={key}
            onPointerEnter={() => setTouched(key)}
            className="grid grid-cols-[36px_24px_1fr_24px_26px] items-center gap-1.5"
          >
            <span
              title={ATTRIBUTE_LABELS[key]}
              className={cn(
                "font-mono text-lg leading-none uppercase",
                fixed ? "text-primary-bright" : "text-muted-foreground",
              )}
            >
              {key}
            </span>
            {fixed ? (
              <span
                role="img"
                aria-label={`${ATTRIBUTE_LABELS[key]} ${value}, fixo pelo arquétipo`}
                className="relative col-span-3 flex h-6 items-center"
              >
                <span className="h-2.5 w-full border border-[#3a3a3a] bg-ink">
                  <span className="block h-full bg-primary" style={{ width: `${value}%` }} />
                </span>
              </span>
            ) : (
              <>
                <button
                  type="button"
                  aria-label={`Tirar pontos de ${ATTRIBUTE_LABELS[key]}`}
                  disabled={spent === 0}
                  onClick={() => spend(key, spent - BUTTON_STEP)}
                  className={stepButton}
                >
                  −
                </button>
                <span className="relative flex h-6 items-center has-focus-visible:outline-2 has-focus-visible:outline-cream">
                  <span aria-hidden className="h-2.5 w-full border border-[#3a3a3a] bg-ink">
                    <span className="block h-full bg-cream/70" style={{ width: `${value}%` }} />
                  </span>
                  {/* A barra inteira (0 a 100) é arrastável; o valor para em 50 e no que sobrou. */}
                  <input
                    id={`${id}-${key}`}
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={value}
                    aria-label={ATTRIBUTE_LABELS[key]}
                    aria-valuetext={`${value}. ${PERK_TEXT[key](value)}`}
                    onFocus={() => setTouched(key)}
                    onChange={(e) => spend(key, Number(e.target.value) - BASE_ATTRIBUTE)}
                    className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
                  />
                </span>
                <button
                  type="button"
                  aria-label={`Colocar pontos em ${ATTRIBUTE_LABELS[key]}`}
                  disabled={left === 0}
                  onClick={() => spend(key, spent + BUTTON_STEP)}
                  className={stepButton}
                >
                  +
                </button>
              </>
            )}
            <span aria-hidden className="text-right font-display text-lg leading-none text-cream">
              {value}
            </span>
          </div>
        );
      })}

      <p className="min-h-[34px] text-[13px] leading-snug text-[#c9c5be]">
        <b className="text-cream">{ATTRIBUTE_LABELS[shown]}.</b> {PERK_TEXT[shown](attributes[shown])}
      </p>
      <p role="alert" className={cn("text-xs font-semibold text-primary-bright", !error && "sr-only")}>
        {error ? `Distribua os ${left} pontos que faltam.` : ""}
      </p>
    </div>
  );
}
