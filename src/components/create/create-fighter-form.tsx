"use client";

/* eslint-disable @next/next/no-img-element -- SVGs pequenos do Figma, sem otimização necessária */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, type ReactNode } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ARCHETYPES,
  ATTRIBUTE_LABELS,
  COUNTRIES,
  DEBUT_AGE,
  ENTRANCE_THEMES,
  overallOf,
  type ArchetypeId,
  type AttributeKey,
} from "@/game/data";
import { useGame } from "@/game/game-provider";
import { cn } from "@/lib/utils";

import { FighterCard } from "./fighter-card";

const NAME_MAX = 20;
const NICKNAME_MAX = 18;

/** Compara textos ignorando acentos e maiúsculas ("japao" encontra "Japão"). */
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

const fieldLabel =
  "text-xs font-extrabold tracking-[0.16em] text-[#c9c5be] uppercase";
const fieldInput =
  "h-11 rounded-none border-2 border-[#3a3a3a] bg-ink px-3.5 text-base font-semibold text-cream placeholder:font-semibold placeholder:text-ash md:text-base dark:bg-ink";
const focusRing =
  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-cream";

/**
 * Mosaico da criação (desktop):
 *
 *   ┌────────┬──────────────────┬────────────┐
 *   │        │ nome · apelido   │ nação      │
 *   │ carta  ├──────────────────┤ (4 + rolar)│
 *   │   +    │ arquétipo 2×2    ├────────────┤
 *   │ atrib. │                  │ música 2×2 │
 *   └────────┴──────────────────┴────────────┘
 */
export function CreateFighterForm() {
  const router = useRouter();
  const { startCareer } = useGame();
  const ids = useId();

  const [ringName, setRingName] = useState("");
  const [nickname, setNickname] = useState("");
  const [countryCode, setCountryCode] = useState(COUNTRIES[0].code);
  const [countryQuery, setCountryQuery] = useState("");
  const [archetypeId, setArchetypeId] = useState<ArchetypeId>("powerhouse");
  const [themeId, setThemeId] = useState(ENTRANCE_THEMES[0].id);
  const [showNameError, setShowNameError] = useState(false);

  const country = COUNTRIES.find((c) => c.code === countryCode)!;
  const archetype = ARCHETYPES.find((a) => a.id === archetypeId)!;
  const theme = ENTRANCE_THEMES.find((t) => t.id === themeId)!;
  const overall = overallOf(archetype.attributes);

  const visibleCountries = useMemo(() => {
    const q = normalize(countryQuery);
    return q ? COUNTRIES.filter((c) => normalize(c.name).includes(q)) : COUNTRIES;
  }, [countryQuery]);

  const trimmedName = ringName.trim();
  const nameError = showNameError && !trimmedName;

  function confirm() {
    if (!trimmedName) {
      setShowNameError(true);
      document.getElementById(`${ids}-name`)?.focus();
      return;
    }
    startCareer({
      ringName: trimmedName,
      nickname: nickname.trim() || null,
      countryCode,
      archetypeId,
      themeId,
      age: DEBUT_AGE,
      attributes: { ...archetype.attributes },
    });
    router.push("/carreira");
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        confirm();
      }}
      className="flex flex-1 flex-col gap-3 lg:min-h-0"
    >
      <div className="grid flex-1 gap-3 md:grid-cols-2 lg:min-h-0 lg:grid-cols-[minmax(240px,0.85fr)_minmax(0,1.45fr)_minmax(290px,1fr)] lg:grid-rows-[auto_minmax(0,1fr)_auto] lg:[grid-template-areas:'card_name_country''card_arch_country''card_arch_music']">
        {/* Carta + atributos */}
        <Tile className="md:max-lg:row-span-2 lg:[grid-area:card]">
          <div className="flex min-h-0 flex-1 items-center justify-center pt-1 pb-4">
            {/* A carta encolhe em telas baixas para a página caber sem rolar. */}
            <div className="lg:[@media(max-height:700px)]:[zoom:0.62] lg:[@media(min-height:701px)_and_(max-height:800px)]:[zoom:0.78] lg:[@media(min-height:801px)_and_(max-height:900px)]:[zoom:0.9]">
              <FighterCard
                ringName={trimmedName}
                nickname={nickname.trim()}
                country={country}
                archetypeName={archetype.name}
                overall={overall}
                age={DEBUT_AGE}
              />
            </div>
          </div>
          <AttributeBars
            attributes={archetype.attributes}
            signature={archetype.signature}
          />
        </Tile>

        {/* Nome + apelido */}
        <Tile className="lg:[grid-area:name]">
          <div className="grid gap-3 sm:grid-cols-[1.2fr_1fr]">
            <div className="flex flex-col">
              <label htmlFor={`${ids}-name`} className={fieldLabel}>
                Nome no ringue
              </label>
              <Input
                id={`${ids}-name`}
                value={ringName}
                maxLength={NAME_MAX}
                placeholder="Kaio Ventura"
                autoComplete="off"
                aria-invalid={nameError}
                aria-describedby={`${ids}-name-error`}
                onChange={(e) => {
                  setRingName(e.target.value);
                  setShowNameError(false);
                }}
                className={cn(fieldInput, "mt-1.5")}
              />
            </div>
            <div className="flex flex-col">
              <label htmlFor={`${ids}-nickname`} className={fieldLabel}>
                Apelido <span className="font-semibold tracking-normal text-ash normal-case">(opcional)</span>
              </label>
              <Input
                id={`${ids}-nickname`}
                value={nickname}
                maxLength={NICKNAME_MAX}
                placeholder="O Furacão"
                autoComplete="off"
                onChange={(e) => setNickname(e.target.value)}
                className={cn(fieldInput, "mt-1.5")}
              />
            </div>
          </div>
          <p
            id={`${ids}-name-error`}
            role="alert"
            className={cn("text-xs font-semibold text-primary", !nameError && "sr-only")}
          >
            {nameError ? "Dê um nome ao seu lutador." : ""}
          </p>
        </Tile>

        {/* Arquétipo */}
        <Tile title="Arquétipo" titleId={`${ids}-arch`} className="md:max-lg:col-span-2 lg:[grid-area:arch]">
          <fieldset
            aria-labelledby={`${ids}-arch`}
            className="grid min-h-0 min-w-0 flex-1 grid-cols-2 gap-3 lg:grid-rows-2"
          >
            {ARCHETYPES.map((a) => {
              const selected = a.id === archetypeId;
              return (
                <label
                  key={a.id}
                  className={cn(
                    "group relative flex min-h-[120px] cursor-pointer flex-col overflow-hidden border-2 p-3.5 transition-[background-color,border-color,box-shadow,translate]",
                    focusRing,
                    selected
                      ? "border-primary bg-[#241312] shadow-[5px_5px_0_var(--primary)]"
                      : "border-[#3a3a3a] bg-ink hover:-translate-y-0.5 hover:border-[#5a5a5a]",
                  )}
                >
                  <input
                    type="radio"
                    name="archetype"
                    value={a.id}
                    checked={selected}
                    onChange={() => setArchetypeId(a.id)}
                    className="sr-only"
                  />
                  <span className="font-display text-[clamp(20px,1.9vw,28px)] leading-none tracking-[0.02em] text-cream uppercase">
                    {a.name}
                  </span>
                  <span className="mt-1.5 max-w-[22ch] text-[13px] leading-snug text-[#c9c5be]">
                    {a.description}
                  </span>
                  <span className="mt-auto flex items-end justify-end gap-1.5 pt-2">
                    <span
                      className={cn(
                        "font-mono text-xl leading-none uppercase",
                        selected ? "text-[#ff5a4e]" : "text-muted-foreground",
                      )}
                    >
                      {a.signature}
                    </span>
                    <span
                      className={cn(
                        "font-display text-[clamp(32px,3.2vw,48px)] leading-[0.8]",
                        selected ? "text-primary" : "text-[#3a3a3a] group-hover:text-[#5a5a5a]",
                      )}
                    >
                      {a.attributes[a.signature]}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        </Tile>

        {/* Nacionalidade */}
        <Tile title="Nacionalidade" titleId={`${ids}-country`} compactTitle className="lg:[grid-area:country]">
          <div className="relative">
            <img
              src="/figma/search.svg"
              alt=""
              width={18}
              height={18}
              className="pointer-events-none absolute top-[13px] left-3.5"
            />
            <Input
              type="search"
              value={countryQuery}
              placeholder="Buscar país"
              aria-label="Buscar país"
              autoComplete="off"
              onChange={(e) => setCountryQuery(e.target.value)}
              className={cn(fieldInput, "pl-[42px] text-[15px] font-normal placeholder:font-normal md:text-[15px]")}
            />
          </div>

          {/* Mostra 4 países por vez; o resto rola dentro da caixa. */}
          <fieldset
            aria-labelledby={`${ids}-country`}
            className="h-[188px] min-w-0 snap-y lg:h-auto lg:min-h-[100px] lg:flex-[0_1_188px] overflow-y-auto overscroll-contain border-2 border-[#2e2e2e] bg-ink p-1.5 [scrollbar-color:var(--primary)_transparent] [scrollbar-width:thin]"
          >
            {visibleCountries.length === 0 ? (
              <p className="p-3 text-sm text-ash">Nenhum país encontrado.</p>
            ) : (
              <div className="flex flex-col gap-1">
                {visibleCountries.map((c) => {
                  const selected = c.code === countryCode;
                  return (
                    <label
                      key={c.code}
                      className={cn(
                        "flex h-10 shrink-0 cursor-pointer snap-start lg:[@media(max-height:700px)]:h-9 items-center gap-3 px-2.5 text-sm font-bold text-cream transition-colors has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-cream",
                        selected ? "bg-primary text-white" : "hover:bg-[#1f1f1f]",
                      )}
                    >
                      <input
                        type="radio"
                        name="country"
                        value={c.code}
                        checked={selected}
                        onChange={() => setCountryCode(c.code)}
                        className="sr-only"
                      />
                      <span className="flex h-6 w-[34px] shrink-0 border-2 border-black">
                        <img src={c.flag} alt="" width={30} height={20} />
                      </span>
                      <span className="truncate">{c.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          {/* Em telas altas, o espaço que sobra mostra quem você representa. */}
          <div className="hidden min-h-0 flex-1 flex-col items-center justify-center gap-3 border-2 border-dashed border-[#2a2a2a] p-3 text-center [@media(min-height:820px)]:lg:flex">
            <span className="text-xs font-extrabold tracking-[0.16em] text-ash uppercase">
              Você representa
            </span>
            <span className="flex h-[58px] w-[86px] border-3 border-black shadow-[5px_5px_0_var(--primary)]">
              <img src={country.flag} alt="" width={80} height={52} className="h-full w-full" />
            </span>
            <span className="font-display text-3xl tracking-[0.02em] text-cream uppercase">
              {country.name}
            </span>
          </div>
        </Tile>

        {/* Música de entrada */}
        <Tile title="Música de entrada" titleId={`${ids}-theme`} className="lg:[grid-area:music]">
          <fieldset aria-labelledby={`${ids}-theme`} className="grid min-w-0 grid-cols-2 gap-2">
            {ENTRANCE_THEMES.map((t, i) => {
              const selected = t.id === themeId;
              return (
                <label
                  key={t.id}
                  className={cn(
                    "flex min-w-0 cursor-pointer flex-col border-2 px-2.5 py-1.5 transition-colors",
                    focusRing,
                    selected
                      ? "border-primary bg-primary text-white"
                      : "border-[#2e2e2e] bg-ink text-cream hover:border-[#5a5a5a]",
                  )}
                >
                  <input
                    type="radio"
                    name="theme"
                    value={t.id}
                    checked={selected}
                    onChange={() => setThemeId(t.id)}
                    className="sr-only"
                  />
                  <span className="flex items-baseline gap-2">
                    <span className="font-mono text-lg leading-none opacity-80">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate text-sm font-bold">{t.title}</span>
                  </span>
                  <span className="mt-0.5 truncate pl-[26px] text-xs font-semibold opacity-80 lg:[@media(max-height:700px)]:hidden">
                    {t.genre}
                  </span>
                </label>
              );
            })}
          </fieldset>
        </Tile>
      </div>

      {/* Barra de confirmação */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-2 border-[#2a2a2a] bg-[#151515] px-4 py-2.5 shadow-[6px_6px_0_black]">
        <Link
          href="/"
          className={cn(buttonVariants({ variant: "arcade-outline", size: "arcade-md-outline" }), "h-[50px]")}
        >
          VOLTAR
        </Link>
        <p className="font-mono text-xl text-muted-foreground uppercase sm:ml-auto">
          {country.name} / {archetype.name} / {theme.title}
        </p>
        <Button
          type="submit"
          variant="arcade"
          size="arcade-md"
          className="h-[50px] w-full sm:w-auto"
        >
          CONFIRMAR IDENTIDADE
        </Button>
      </div>
    </form>
  );
}

function Tile({
  title,
  titleId,
  className,
  compactTitle,
  children,
}: {
  title?: string;
  titleId?: string;
  className?: string;
  /** Esconde o título (mantendo-o para leitores de tela) em telas baixas. */
  compactTitle?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "flex min-w-0 flex-col gap-2.5 border-2 border-[#2a2a2a] bg-[#151515] p-3.5 shadow-[6px_6px_0_black] lg:min-h-0",
        className,
      )}
    >
      {title && (
        <h2
          id={titleId}
          className={cn(
            "w-fit border-b-3 border-primary pb-1 font-display text-xl tracking-[0.04em] text-cream uppercase",
            compactTitle && "lg:[@media(max-height:700px)]:sr-only",
          )}
        >
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}

/** Mostra os atributos de estreia; muda na hora ao trocar de arquétipo. */
function AttributeBars({
  attributes,
  signature,
}: {
  attributes: Record<AttributeKey, number>;
  signature: AttributeKey;
}) {
  return (
    <dl className="flex flex-col gap-1.5 border-t-2 border-[#2a2a2a] pt-3">
      {(Object.keys(ATTRIBUTE_LABELS) as AttributeKey[]).map((key) => {
        const value = attributes[key];
        const strong = key === signature;
        return (
          <div key={key} className="grid grid-cols-[42px_1fr_28px] items-center gap-2">
            <dt
              className={cn(
                "font-mono text-lg leading-none uppercase",
                strong ? "text-[#ff5a4e]" : "text-muted-foreground",
              )}
              title={ATTRIBUTE_LABELS[key]}
            >
              {key}
            </dt>
            <span className="h-2.5 border border-[#3a3a3a] bg-ink" aria-hidden>
              <span
                className={cn(
                  "block h-full transition-[width] duration-300 motion-reduce:transition-none",
                  strong ? "bg-primary" : "bg-cream/70",
                )}
                style={{ width: `${value}%` }}
              />
            </span>
            <dd className="text-right font-display text-lg leading-none text-cream">
              {value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
