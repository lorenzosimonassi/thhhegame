"use client";

import { useState } from "react";

import { RemoteImg } from "@/components/game/remote-img";
import { beltById, type BeltId } from "@/game/data";
import { CASH_IN_CHANCE, briefcaseDeadline, cashInTargets } from "@/game/engine";
import type { CareerState } from "@/game/types";
import { holderName, wrestlerOverall } from "@/game/world";
import { cn } from "@/lib/utils";

/**
 * Maleta dourada do Money in the Bank: aparece enquanto você tem a maleta.
 * Abre a lista dos cinturões do seu show; escolher um faz o cash-in (85%).
 */
export function BriefcaseBar({ career, onCashIn }: { career: CareerState; onCashIn: (belt: BeltId) => void }) {
  const [open, setOpen] = useState(false);
  const targets = cashInTargets(career);
  if (targets.length === 0) return null;
  const deadline = briefcaseDeadline(career)!;
  const lastChance = career.year >= deadline;

  return (
    <div className="border-3 border-black bg-[linear-gradient(135deg,#f5c542,#c99512)] text-ink shadow-[4px_4px_0_#000]">
      <div className="flex items-center gap-2.5 px-2.5 py-1.5">
        <svg aria-hidden viewBox="0 0 24 24" width={24} height={24} className="shrink-0 fill-ink">
          <path d="M9 3h6a2 2 0 0 1 2 2v2h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3V5a2 2 0 0 1 2-2Zm0 2v2h6V5H9Z" />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base leading-tight tracking-[0.04em] uppercase">Money in the Bank</p>
          <p className="truncate text-[11px] font-bold">
            {lastChance ? "Último ano para usar!" : `Vale até ${deadline}`} · cash-in {Math.round(CASH_IN_CHANCE * 100)}%
          </p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="shrink-0 border-3 border-black bg-ink px-2.5 py-1 font-display text-sm tracking-[0.06em] text-[#f5c542] outline-none hover:bg-black focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cream"
        >
          {open ? "FECHAR" : "CASH-IN"}
        </button>
      </div>

      {open && (
        <ul className="flex flex-col gap-1 border-t-3 border-black bg-ink p-2" aria-label="Escolha o cinturão do cash-in">
          {targets.map((id) => {
            const belt = beltById(id);
            const holders = career.champions[id];
            const ovr = Math.round(holders.reduce((s, h) => s + wrestlerOverall(career, h), 0) / holders.length);
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onCashIn(id);
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 border-2 border-[#3a3a3a] bg-[#1c1c1c] px-2 py-1.5 text-left outline-none",
                    "transition-[border-color,translate] hover:-translate-y-0.5 hover:border-[#f5c542] focus-visible:border-[#f5c542]",
                  )}
                >
                  <RemoteImg src={belt.image} fallback={belt.icon} alt="" width={56} height={32} className="h-8 w-14 shrink-0 object-contain" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-extrabold tracking-[0.08em] text-ash uppercase">{belt.name}</span>
                    <span className="block truncate text-sm font-bold text-cream">
                      {holderName(career, holders)} <span className="text-ash">· OVR {ovr}</span>
                    </span>
                  </span>
                  <span className="font-mono text-xl text-[#f5c542]">{Math.round(CASH_IN_CHANCE * 100)}%</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
