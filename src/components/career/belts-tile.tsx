/* eslint-disable @next/next/no-img-element -- ícones SVG do Figma */
import { Tile } from "@/components/game/tile";
import { BELTS } from "@/game/data";
import { reignStats } from "@/game/engine";
import type { CareerState } from "@/game/types";
import { cn } from "@/lib/utils";

/** Sala de cinturões (Figma 4:101). O Mundial fica bloqueado até ser conquistado. */
export function BeltsTile({ career }: { career: CareerState }) {
  const stats = reignStats(career);

  return (
    <Tile
      title="Sala de cinturões"
      titleId="belts-title"
      aside={
        <span className="text-[13px] text-muted-foreground">
          Maior reinado <b className="text-cream">{stats.longest} dias</b>
          <span className="ml-4">
            Reinados <b className="text-cream">{stats.total}</b>
          </span>
        </span>
      }
      className="lg:[grid-area:belts]"
    >
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {BELTS.map((belt) => {
          const count = stats.counts[belt.id];
          const holding = career.champions[belt.id] === "player";
          const locked = belt.id === "mundial" && count === 0;
          return (
            <li
              key={belt.id}
              className={cn(
                "relative flex flex-col items-center gap-1.5 border-2 px-2 py-3 text-center",
                locked ? "border-dashed border-[#3a3a3a]" : "border-black bg-[#1c1c1c]",
                holding && "border-primary",
              )}
            >
              {holding && (
                <span className="absolute -top-2.5 bg-primary px-1.5 text-[10px] font-extrabold tracking-[0.14em] text-white">
                  CAMPEÃO
                </span>
              )}
              <img
                src={belt.icon}
                alt=""
                width={100}
                height={54}
                className={cn("h-[40px] w-auto", !locked && count === 0 && "opacity-35")}
              />
              <p
                className={cn(
                  "text-xs leading-tight font-extrabold uppercase",
                  locked ? "text-ash" : "text-cream",
                )}
              >
                {belt.name}
              </p>
              <p
                className={cn(
                  "font-display text-xl leading-none",
                  locked || count === 0 ? "text-ash" : "text-[#ff5a4e]",
                )}
              >
                {locked ? "BLOQUEADO" : count === 0 ? "—" : `${count} ${count === 1 ? "REINADO" : "REINADOS"}`}
              </p>
            </li>
          );
        })}
      </ul>
    </Tile>
  );
}
