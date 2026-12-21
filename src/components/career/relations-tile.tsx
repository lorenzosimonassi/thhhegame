import { RemoteImg } from "@/components/game/remote-img";
import { BRANDS, MAX_ENEMIES, MAX_FRIENDS } from "@/game/data";
import { canTakeInitiative, nextInitiativeYear } from "@/game/proposals";
import { BOND_LABELS, MAX_BOND, bondOf, relationPerks } from "@/game/relations";
import type { CareerAction, CareerState } from "@/game/types";
import { findWrestler, wrestlerName, wrestlerPhoto } from "@/game/world";
import { cn } from "@/lib/utils";

function Pips({ level, tone }: { level: number; tone: "friend" | "enemy" }) {
  return (
    <span className="flex gap-0.5" aria-hidden>
      {Array.from({ length: MAX_BOND }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-1.5 w-2.5",
            i < level ? (tone === "friend" ? "bg-cream" : "bg-bad-bright") : "bg-[#2e2e2e]",
          )}
        />
      ))}
    </span>
  );
}

function Slots({
  career,
  label,
  ids,
  max,
  tone,
  canAct,
  onAction,
}: {
  career: CareerState;
  label: string;
  ids: string[];
  max: number;
  tone: "friend" | "enemy";
  canAct: boolean;
  onAction: (action: CareerAction) => void;
}) {
  const empty = Math.max(0, max - ids.length);
  return (
    <div className="min-w-0">
      <p
        className={cn(
          "mb-1.5 text-[11px] font-extrabold tracking-[0.16em] uppercase",
          tone === "friend" ? "text-cream" : "text-bad-bright",
        )}
      >
        {label} <span className="text-ash">{ids.length}/{max}</span>
      </p>
      <ul className="flex flex-col gap-1.5">
        {ids.map((id) => {
          const level = bondOf(career, id);
          const w = findWrestler(career, id);
          const elsewhere = w && w.brand !== career.brand;
          const partner = id === career.tagPartnerId;
          return (
            <li
              key={id}
              className={cn(
                "flex min-w-0 items-center gap-2 border-l-3 bg-ink pr-1.5 text-xs font-bold text-cream",
                tone === "friend" ? "border-cream" : "border-bad",
              )}
            >
              <RemoteImg
                src={wrestlerPhoto(career, id)}
                fallback="/figma/silhouette.svg"
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 shrink-0 bg-[#1c1c1c] object-cover object-top"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 py-1">
                <span className="truncate" title={wrestlerName(career, id)}>
                  {wrestlerName(career, id)}
                  {partner && <span className="text-primary-bright"> ★</span>}
                  {career.faction?.members.includes(id) && <span className="text-primary-bright"> ⚑</span>}
                </span>
                <span className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-[0.08em] text-ash uppercase">
                  <Pips level={level} tone={tone} />
                  {BOND_LABELS[tone][level]}
                  {elsewhere && w && <span className="normal-case">· no {BRANDS[w.brand].name}</span>}
                </span>
              </span>
              <button
                type="button"
                disabled={!canAct}
                onClick={() => onAction(tone === "friend" ? { type: "trair", wrestlerId: id } : { type: "paz", wrestlerId: id })}
                title={
                  tone === "friend"
                    ? "Trair: rende popularidade (mais quanto mais forte a amizade) e vira heel. Se ele for campeão, vale uma luta pelo cinturão. Risco: o vestiário te isolar."
                    : "Fazer as pazes: pode virar amizade, trégua fria, ou ele recusar e a rixa piorar."
                }
                className={cn(
                  "shrink-0 border-2 px-1.5 py-0.5 text-[10px] font-extrabold tracking-[0.08em] uppercase outline-none focus-visible:outline-3 focus-visible:outline-cream disabled:cursor-not-allowed disabled:opacity-30",
                  tone === "friend"
                    ? "border-bad bg-bad text-white hover:bg-bad-bright"
                    : "border-cream bg-cream text-ink hover:bg-white",
                )}
              >
                {tone === "friend" ? "Trair" : "Paz"}
              </button>
            </li>
          );
        })}
        {Array.from({ length: empty }, (_, i) => (
          <li key={`empty-${i}`} className="flex h-8 items-center border border-dashed border-[#2e2e2e] px-2 text-xs text-[#4a4a4a]">
            —
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Relações: amigos e inimigos com força de 1 a 3, o que rendem e as ações sobre eles. */
export function RelationsContent({
  career,
  onAction,
}: {
  career: CareerState;
  onAction: (action: CareerAction) => void;
}) {
  const perks = relationPerks(career);
  const canAct = canTakeInitiative(career) && !career.retired;
  const bonuses = [
    perks.winBonus > 0 && `+${Math.round(perks.winBonus * 100)}% de vitórias (amigos no show)`,
    perks.popBonus > 0 && `+${perks.popBonus} POP por ano (rivalidades no show)`,
    perks.tagBonus > 0 && `+${perks.tagBonus} de entrosamento na dupla`,
  ].filter(Boolean) as string[];

  return (
    <div className="flex flex-col gap-4">
      <div className="border-l-3 border-primary bg-ink px-2.5 py-1.5 text-xs leading-relaxed">
        <p className="text-[11px] font-extrabold tracking-[0.14em] text-muted-foreground uppercase">O que rendem</p>
        {bonuses.length > 0 ? (
          <ul className="text-cream">
            {bonuses.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        ) : (
          <p className="text-ash">Nada ainda: amigos e rivais precisam estar no seu show.</p>
        )}
      </div>
      {career.faction && (
        <div className="border-3 border-black bg-[linear-gradient(135deg,#232323,#121212)] px-2.5 py-2 shadow-[3px_3px_0_var(--primary)]">
          <p className="flex items-baseline justify-between gap-2">
            <span className="font-display text-lg leading-tight tracking-[0.04em] text-cream uppercase">⚑ {career.faction.name}</span>
            <span className="font-mono text-xs text-ash">desde {career.faction.founded}</span>
          </p>
          <p className="text-xs text-[#c9c5be]">
            {career.faction.members.length === 0
              ? "Só você por enquanto: recrutas vão aparecer nas propostas."
              : `Você e ${career.faction.members.map((id) => wrestlerName(career, id)).join(", ")}.`}
          </p>
          <p className="mt-0.5 text-[11px] text-ash">
            Membros no seu show: +1% de vitórias e +1 POP por ano cada. Vínculo fraco = risco de traição.
          </p>
        </div>
      )}
      <Slots career={career} label="Amigos" ids={career.friends} max={MAX_FRIENDS} tone="friend" canAct={canAct} onAction={onAction} />
      <Slots career={career} label="Inimigos" ids={career.enemies} max={MAX_ENEMIES} tone="enemy" canAct={canAct} onAction={onAction} />
      <p className="text-xs leading-relaxed text-ash">
        {career.tagPartnerId ? "★ é o seu parceiro de dupla. " : ""}
        {career.faction?.members.length ? "⚑ é membro da sua facção. " : ""}
        No mesmo show, a relação fica mais forte com o tempo; em shows diferentes, esfria até acabar. Trair ou fazer as
        pazes pula a proposta do ano
        {canAct ? "." : ` (próxima iniciativa em ${nextInitiativeYear(career)}).`}
      </p>
    </div>
  );
}
