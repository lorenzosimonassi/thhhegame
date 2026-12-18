"use client";

/* eslint-disable @next/next/no-img-element -- ícones SVG pequenos do Figma */
import { BELTS } from "@/game/data";
import { wrestlerName } from "@/game/proposals";
import type { CareerState, OutcomeOption } from "@/game/types";
import { cn } from "@/lib/utils";

function percent(chance: number) {
  return `${Math.round(chance * 100)}%`;
}

function Outcome({ option }: { option: OutcomeOption }) {
  return (
    <li
      className={cn(
        "flex items-center justify-between gap-2 border-l-3 bg-[#1c1c1c] px-2 py-1.5",
        option.tone === "good" && "border-cream",
        option.tone === "bad" && "border-primary",
        option.tone === "neutral" && "border-[#555]",
      )}
    >
      <span className="text-xs leading-tight font-bold text-cream">{option.label}</span>
      <span className={cn("font-mono text-xl leading-none", option.tone === "bad" ? "text-[#ff5a4e]" : "text-cream")}>
        {percent(option.chance)}
      </span>
    </li>
  );
}

function Choice({
  label,
  options,
  primary,
  onChoose,
}: {
  label: string;
  options: OutcomeOption[];
  primary: boolean;
  onChoose: () => void;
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
          primary ? "bg-primary text-white" : "bg-cream text-ink",
        )}
      >
        {label}
      </span>
      <ul className="flex flex-col gap-1.5" aria-label={`Se ${label.toLowerCase()}`}>
        {options.map((o) => (
          <Outcome key={o.id} option={o} />
        ))}
      </ul>
    </button>
  );
}

/** Proposta do ano (Figma 4:78). É a ação principal da tela. */
export function ProposalTile({
  career,
  onDecide,
}: {
  career: CareerState;
  onDecide: (accepted: boolean) => void;
}) {
  const proposal = career.proposal;
  if (!proposal) return null;
  const belt = proposal.beltId ? BELTS.find((b) => b.id === proposal.beltId) : null;
  const who = wrestlerName(proposal.wrestlerId);

  return (
    <section
      aria-labelledby="proposal-title"
      className="flex min-w-0 flex-col border-3 border-black bg-[#151515] shadow-[8px_8px_0_var(--primary)] lg:min-h-0 lg:[grid-area:proposal]"
    >
      <div className="flex items-center justify-between border-b-3 border-black bg-primary px-4 py-2 text-white">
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

        <div key={career.year} className="flex flex-col gap-2 animate-in duration-500 fade-in motion-reduce:animate-none">
          <p className="text-xs font-extrabold tracking-[0.18em] text-[#ff5a4e] uppercase">
            {proposal.category}
          </p>
          <p className="font-display text-[clamp(22px,1.9vw,28px)] leading-[1.1] text-cream uppercase">
            {proposal.headline}
          </p>
          <p className="text-sm leading-normal text-[#c9c5be] [@media(max-height:700px)]:lg:line-clamp-2">
            {proposal.description}
          </p>

          {(belt || who) && (
            <div className="flex items-center gap-3 border-2 border-[#2e2e2e] bg-ink px-3 py-2">
              {belt && (
                <img
                  src={belt.icon}
                  alt={belt.name}
                  width={60}
                  height={32}
                  className="shrink-0"
                />
              )}
              <div className="min-w-0">
                {belt && (
                  <p className="truncate text-xs font-extrabold tracking-[0.1em] text-muted-foreground uppercase">
                    {belt.name}
                  </p>
                )}
                {who && (
                  <p className="truncate font-display text-lg leading-tight text-cream uppercase">
                    {proposal.kind === "dupla" ? `com ${who}` : `vs ${who}`}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-auto grid grid-cols-2 gap-3 pt-1">
          <Choice label="ACEITAR" options={proposal.accept} primary onChoose={() => onDecide(true)} />
          <Choice label="RECUSAR" options={proposal.refuse} primary={false} onChoose={() => onDecide(false)} />
        </div>
        <p className="text-xs text-muted-foreground">
          {career.age === 60
            ? "Última decisão: depois dela vem a aposentadoria."
            : "Ao decidir, a temporada é simulada e você avança um ano."}
        </p>
      </div>
    </section>
  );
}
