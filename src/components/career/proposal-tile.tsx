"use client";

import { Fragment, useState } from "react";

import { RemoteImg } from "@/components/game/remote-img";
import { ThemePicker } from "@/components/game/theme-picker";
import { beltById, type BeltId } from "@/game/data";
import { themeById } from "@/game/themes";
import type { CareerAction, CareerState, Focus, OutcomeOption } from "@/game/types";
import { holderName, wrestlerPhoto } from "@/game/world";
import { cn } from "@/lib/utils";

import { BriefcaseBar } from "./briefcase-bar";
import { SeasonPlan } from "./season-plan";

function percent(chance: number) {
  return `${Math.round(chance * 100)}%`;
}

function signed(n: number) {
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

/** Os números do desfecho: "+3 OVR", "−5 POP". */
export function EffectChips({ option, size = "sm" }: { option: OutcomeOption; size?: "sm" | "lg" }) {
  const chips: [string, number][] = [];
  if (option.ovr) chips.push(["OVR", option.ovr]);
  if (option.pop) chips.push(["POP", option.pop]);
  if (chips.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {chips.map(([label, value]) => (
        <span
          key={label}
          className={cn(
            "font-mono leading-none",
            size === "sm" ? "px-1 py-0.5 text-[15px]" : "px-2 py-1 text-3xl",
            value > 0 ? "bg-cream text-ink" : "bg-bad text-white",
          )}
        >
          {signed(value)} {label}
        </span>
      ))}
    </span>
  );
}

function Outcome({ option, hideChance = false }: { option: OutcomeOption; hideChance?: boolean }) {
  return (
    <li
      className={cn(
        "flex items-center justify-between gap-2 border-l-3 bg-[#1c1c1c] px-2 py-1.5",
        option.tone === "good" && "border-cream",
        option.tone === "bad" && "border-bad",
        option.tone === "neutral" && "border-[#555]",
      )}
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-xs leading-tight font-bold text-cream">{option.label}</span>
        <EffectChips option={option} />
      </span>
      <span className={cn("font-mono text-xl leading-none", option.tone === "bad" ? "text-bad-bright" : "text-cream")}>
        {hideChance ? "?" : percent(option.chance)}
      </span>
    </li>
  );
}

function Choice({
  label,
  options,
  primary,
  onChoose,
  hideChances = false,
}: {
  label: string;
  options: OutcomeOption[];
  primary: boolean;
  onChoose: () => void;
  /** Luta especial: as chances só aparecem no ringue. */
  hideChances?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onChoose}
      className={cn(
        "group flex min-w-0 flex-col gap-2 border-3 bg-ink p-2.5 text-left transition-[translate,box-shadow,border-color] outline-none hover:-translate-x-0.5 hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cream active:translate-x-0.5 active:translate-y-0.5",
        primary
          ? "border-primary hover:shadow-[5px_5px_0_var(--primary)]"
          : "border-[#3a3a3a] hover:border-[#5a5a5a] hover:shadow-[5px_5px_0_#3a3a3a]",
      )}
    >
      <span
        className={cn(
          "block py-1.5 text-center font-display text-[22px] leading-tight tracking-[0.08em]",
          primary ? "bg-primary text-primary-foreground" : "bg-cream text-ink",
        )}
      >
        {label}
      </span>
      <ul className="flex flex-col gap-1.5" aria-label={`Se ${label.toLowerCase()}`}>
        {options.map((o) => (
          <Outcome key={o.id} option={o} hideChance={hideChances} />
        ))}
      </ul>
    </button>
  );
}

/** Proposta do ano (Figma 4:78). É a ação principal da tela. */
export function ProposalTile({
  career,
  onDecide,
  onCashIn,
  onFocus,
  onAction,
}: {
  career: CareerState;
  onDecide: (accepted: boolean, themeId?: string) => void;
  onCashIn: (belt: BeltId) => void;
  onFocus: (focus: Focus) => void;
  onAction: (action: CareerAction) => void;
}) {
  // Música marcada na proposta de entrada. Vale só para a proposta em que foi marcada.
  const [pickedTheme, setPickedTheme] = useState<string | null>(null);
  const proposal = career.proposal;
  if (!proposal) return null;
  const themeIds = proposal.themeIds ?? [];
  const themeId = themeIds.find((id) => id === pickedTheme) ?? themeIds[0];
  const belt = proposal.beltId ? beltById(proposal.beltId) : null;
  const people = proposal.wrestlerId ? [proposal.wrestlerId] : [];
  const who = holderName(career, people);
  // Disputa de cinturão: você VS o campeão. Os nomes já estão no título da proposta.
  const titleFight = proposal.kind === "luta-titulo" && people.length > 0;
  const faces = titleFight ? ["player", ...people] : people;

  return (
    <section
      aria-labelledby="proposal-title"
      className="flex min-w-0 flex-col border-3 border-black bg-[#151515] shadow-[8px_8px_0_var(--primary)] lg:min-h-0 lg:[grid-area:proposal]"
    >
      <div className="flex items-center justify-between border-b-3 border-black bg-primary px-4 py-2 text-primary-foreground">
        <h2 id="proposal-title" className="font-display text-[22px] tracking-[0.06em]">
          NOVA PROPOSTA ★
        </h2>
        <span className="font-mono text-[22px]">{career.year}</span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-4">
        {career.lastSummary && (
          <p
            key={career.lastSummary}
            className="animate-in border-l-3 border-cream bg-[#1c1c1c] px-2.5 py-1.5 font-mono text-lg leading-tight text-cream duration-500 fade-in slide-in-from-top-1 motion-reduce:animate-none"
            role="status"
          >
            {career.lastSummary}
          </p>
        )}

        <BriefcaseBar career={career} onCashIn={onCashIn} />

        <div key={career.year} className="flex flex-col gap-2 animate-in duration-500 fade-in motion-reduce:animate-none">
          <p className="text-xs font-extrabold tracking-[0.18em] text-primary-bright uppercase">
            {proposal.category}
          </p>
          <p className="font-display text-[clamp(22px,1.9vw,28px)] leading-[1.1] text-cream uppercase">
            {proposal.headline}
          </p>
          <p className="text-sm leading-normal text-[#c9c5be] [@media(max-height:700px)]:lg:line-clamp-2">
            {proposal.description}
          </p>

          {themeId && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-extrabold tracking-[0.1em] text-muted-foreground uppercase">
                Atual: <span className="text-cream normal-case">{themeById(career.themeId).title}</span>
              </p>
              <ThemePicker
                themes={themeIds.map(themeById)}
                value={themeId}
                onChange={setPickedTheme}
                name="proposal-theme"
                labelledBy="proposal-title"
              />
            </div>
          )}

          {(belt || who) && (
            <div className="flex items-center gap-3 border-2 border-[#2e2e2e] bg-ink pr-3">
              {people.length > 0 && (
                <div className="flex shrink-0 self-stretch bg-[radial-gradient(circle_at_50%_70%,var(--primary-deep),#0d0d0d_70%)]">
                  {faces.map((id, i) => (
                    <Fragment key={id}>
                      {titleFight && i === 1 && (
                        <span className="self-center px-2 font-display text-2xl leading-none text-primary">VS</span>
                      )}
                      <RemoteImg
                        src={wrestlerPhoto(career, id)}
                        fallback="/figma/silhouette.svg"
                        alt=""
                        width={64}
                        height={64}
                        className="h-16 w-16 object-cover object-top [@media(max-height:700px)]:lg:h-12 [@media(max-height:700px)]:lg:w-12"
                      />
                    </Fragment>
                  ))}
                </div>
              )}
              <div className={cn("min-w-0 flex-1 py-2", people.length === 0 && "pl-3")}>
                {belt && !titleFight && (
                  <p className="truncate text-xs font-extrabold tracking-[0.1em] text-muted-foreground uppercase">
                    {belt.name}
                  </p>
                )}
                {who && !titleFight && (
                  <p className="truncate font-display text-lg leading-tight text-cream uppercase">
                    {["rivalidade", "luta-titulo", "aposta", "emboscada", "motim", "tregua", "ultima-luta"].includes(proposal.kind) ? `vs ${who}` : `com ${who}`}
                  </p>
                )}
              </div>
              {belt && (
                <RemoteImg
                  src={belt.image}
                  fallback={belt.icon}
                  alt={belt.name}
                  width={80}
                  height={45}
                  className="h-[45px] w-20 shrink-0 object-contain"
                />
              )}
            </div>
          )}
        </div>

        <div className={cn("mt-auto grid gap-3 pt-1", proposal.refuse.length > 0 && "grid-cols-2")}>
          <Choice
            label={proposal.acceptLabel ?? "ACEITAR"}
            options={proposal.accept}
            hideChances={proposal.kind === "luta-titulo"}
            primary
            onChoose={() => onDecide(true, themeId)}
          />
          {proposal.refuse.length > 0 && (
            <Choice
              label={proposal.refuseLabel ?? "RECUSAR"}
              options={proposal.refuse}
              primary={false}
              onChoose={() => onDecide(false)}
            />
          )}
        </div>
        <SeasonPlan career={career} onFocus={onFocus} onAction={onAction} />
        <p className="text-xs text-muted-foreground">
          {proposal.kind === "ultima-luta"
            ? "Última decisão: depois dela vem a aposentadoria."
            : "Ao decidir, a temporada é simulada e você avança um ano."}
        </p>
      </div>
    </section>
  );
}
