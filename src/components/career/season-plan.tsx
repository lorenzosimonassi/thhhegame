"use client";

import { useState } from "react";

import { BRANDS, FAREWELL_AGE, RETIREMENT_AGE, overallOf } from "@/game/data";
import { POP_PER_OVR, TV_TIME_HIGH, TV_TIME_LOW, crowdBonus } from "@/game/perks";
import {
  canAnnounceFarewell,
  canTakeInitiative,
  farewellTargets,
  isYearLocked,
  nextInitiativeYear,
  provokeTargets,
} from "@/game/proposals";
import type { CareerAction, CareerState, Focus } from "@/game/types";
import { wrestlerName } from "@/game/world";
import { cn } from "@/lib/utils";

const FOCUS_HINT: Record<Focus, string> = {
  none: "Sem foco: disputa o que aparecer, do jeito que vier.",
  midcard: "Meio de card: mais chances no cinturão secundário, menos nos outros.",
  mundial: "Título principal: mais chances no cinturão mais alto do show, menos nos outros.",
  duplas: "Duplas: mais chances nos cinturões de duplas (precisa de parceiro no show).",
};

function focusOptions(career: CareerState): { id: Focus; label: string }[] {
  return [
    { id: "none", label: "Livre" },
    { id: "midcard", label: "Meio de card" },
    { id: "mundial", label: career.brand === "nxt" ? "NXT Title" : "Mundial" },
    { id: "duplas", label: "Duplas" },
  ];
}

const small =
  "border-2 px-2 py-1 text-[11px] font-extrabold tracking-[0.08em] uppercase outline-none transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cream disabled:cursor-not-allowed disabled:opacity-40";

/** Quanto a torcida pesa na disputa por cinturões e na evolução, com os números de agora. */
function CrowdStrength({ career, ovr }: { career: CareerState; ovr: number }) {
  const bonus = Math.round(crowdBonus(career.popularity));
  const tv =
    career.popularity >= TV_TIME_HIGH
      ? "Com a torcida do seu lado, você ganha tempo de TV e evolui melhor."
      : career.popularity < TV_TIME_LOW && career.brand !== "nxt"
        ? `Abaixo de ${TV_TIME_LOW} POP você some da TV e evolui pior.`
        : `A partir de ${TV_TIME_HIGH} POP você ganha tempo de TV e evolui melhor.`;
  return (
    <div className="flex flex-col gap-1 border-t-2 border-[#2e2e2e] pt-2">
      <p className="flex items-baseline justify-between gap-2 text-[11px] font-extrabold tracking-[0.14em] text-muted-foreground uppercase">
        <span>Força na disputa</span>
        <span className="font-display text-xl leading-none font-normal tracking-normal text-cream">{ovr + bonus}</span>
      </p>
      <p className="text-[11px] leading-snug text-ash">
        {ovr} de OVR {bonus < 0 ? "−" : "+"} {Math.abs(bonus)} da torcida. Cada {POP_PER_OVR} POP acima de 50 valem 1 OVR na briga por cinturões. {tv}
      </p>
    </div>
  );
}

/** A partir dos 40: anunciar a última temporada e escolher o último adversário. */
function FarewellPlan({ career, onAction }: { career: CareerState; onAction: (action: CareerAction) => void }) {
  const targets = farewellTargets(career);
  const [target, setTarget] = useState("");
  const chosen = targets.find((w) => w.id === target) ?? targets[0];
  const available = canAnnounceFarewell(career);
  return (
    <div className="flex flex-col gap-2 border-t-2 border-[#2e2e2e] pt-2">
      <p className="text-[11px] font-extrabold tracking-[0.14em] text-cream uppercase">Aposentadoria</p>
      <p className="text-[11px] leading-snug text-ash">
        O anúncio ocupa este ano. No ano que vem vem a última luta, contra quem você escolher, e a carreira termina.
      </p>
      <div className="flex items-center gap-2">
        <select
          aria-label="Último adversário"
          value={chosen?.id ?? ""}
          onChange={(e) => setTarget(e.target.value)}
          disabled={!available}
          className="min-w-0 flex-1 border-2 border-[#3a3a3a] bg-[#1c1c1c] px-1.5 py-1 text-xs font-bold text-cream disabled:opacity-40"
        >
          {targets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name} · OVR {w.overall}
              {career.enemies.includes(w.id) ? " · inimigo" : career.friends.includes(w.id) ? " · amigo" : ""}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!available || !chosen}
          onClick={() => chosen && onAction({ type: "despedida", wrestlerId: chosen.id })}
          className={cn(small, "border-cream bg-cream text-ink hover:bg-white")}
        >
          Anunciar
        </button>
      </div>
    </div>
  );
}

/**
 * Plano da temporada: o foco (livre, não gasta o ano) e as iniciativas, que tomam o
 * lugar da proposta do ano.
 */
export function SeasonPlan({
  career,
  onFocus,
  onAction,
}: {
  career: CareerState;
  onFocus: (focus: Focus) => void;
  onAction: (action: CareerAction) => void;
}) {
  const [open, setOpen] = useState(false);
  const targets = provokeTargets(career);
  const [target, setTarget] = useState<string>("");
  const chosen = targets.find((w) => w.id === target) ?? targets[0];
  const available = canTakeInitiative(career);
  const ovr = overallOf(career.attributes);
  const fromNxt = career.brand === "nxt";
  const other = career.brand === "raw" ? "smackdown" : "raw";

  return (
    <div className="flex flex-col gap-2 border-2 border-[#2e2e2e] bg-ink p-2.5">
      <div className="flex flex-col gap-1.5">
        <p className="text-[11px] font-extrabold tracking-[0.14em] text-muted-foreground uppercase">Foco da temporada</p>
        <div role="radiogroup" aria-label="Foco da temporada" className="grid grid-cols-4 gap-1">
          {focusOptions(career).map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={career.focus === f.id}
              onClick={() => onFocus(f.id)}
              className={cn(
                small,
                "px-1",
                career.focus === f.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-[#3a3a3a] bg-[#1c1c1c] text-cream hover:border-[#5a5a5a]",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <p className="text-[11px] leading-snug text-ash">
          {FOCUS_HINT[career.focus]}
          {career.focus === "duplas" &&
            (career.tagPartnerId
              ? ` Parceiro: ${wrestlerName(career, career.tagPartnerId)}.`
              : " Sem parceiro: propostas de dupla vão chegar com gente do seu nível.")}
        </p>
      </div>

      <CrowdStrength career={career} ovr={ovr} />

      <div className="border-t-2 border-[#2e2e2e] pt-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between text-left text-[11px] font-extrabold tracking-[0.14em] text-cream uppercase outline-none focus-visible:outline-3 focus-visible:outline-cream"
        >
          <span>Tomar uma iniciativa {open ? "▴" : "▾"}</span>
          <span className={cn("font-mono text-xs normal-case", available ? "text-primary-bright" : "text-ash")}>
            {available ? "disponível" : career.proposal?.kind === "lesao" ? "lesionado" : isYearLocked(career) ? "indisponível" : `em ${nextInitiativeYear(career)}`}
          </span>
        </button>
        {open && (
          <div className="mt-2 flex flex-col gap-2">
            <p className="text-[11px] leading-snug text-ash">
              Agir por conta própria pula a proposta deste ano. Uma iniciativa a cada dois anos. Trair amigos e fazer as
              pazes ficam na aba Relações.
            </p>
            <div className="flex items-center gap-2">
              <select
                aria-label="Quem provocar"
                value={chosen?.id ?? ""}
                onChange={(e) => setTarget(e.target.value)}
                disabled={!available || targets.length === 0}
                className="min-w-0 flex-1 border-2 border-[#3a3a3a] bg-[#1c1c1c] px-1.5 py-1 text-xs font-bold text-cream disabled:opacity-40"
              >
                {targets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} · OVR {w.overall}
                    {Object.values(career.champions).some((ids) => ids.includes(w.id)) ? " · campeão" : ""}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!available || !chosen}
                onClick={() => chosen && onAction({ type: "provocar", wrestlerId: chosen.id })}
                className={cn(small, "border-bad bg-bad text-white hover:bg-bad-bright")}
                title="Arruma uma rivalidade. Provocar um campeão pode render uma luta pelo cinturão dele."
              >
                Provocar
              </button>
            </div>
            <button
              type="button"
              disabled={!available}
              onClick={() => onAction({ type: "transferencia" })}
              className={cn(small, "border-[#3a3a3a] bg-[#1c1c1c] text-cream hover:border-[#5a5a5a]")}
            >
              {fromNxt
                ? `Pedir para subir ao main roster${ovr < 66 ? " (OVR baixo: arriscado)" : ""}`
                : `Pedir transferência para o ${BRANDS[other].name}`}
            </button>
          </div>
        )}
      </div>

      {career.age >= FAREWELL_AGE && career.age < RETIREMENT_AGE && !career.farewell && (
        <FarewellPlan career={career} onAction={onAction} />
      )}
    </div>
  );
}
