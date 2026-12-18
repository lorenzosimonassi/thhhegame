import { RemoteImg } from "@/components/game/remote-img";
import { Tile } from "@/components/game/tile";
import { BELTS, BRANDS, type BrandId } from "@/game/data";
import { reignStats } from "@/game/engine";
import type { CareerState } from "@/game/types";
import { holderName, holdsBelt } from "@/game/world";
import { cn } from "@/lib/utils";

const ROWS: Exclude<BrandId, "japao">[] = ["nxt", "raw", "smackdown"];
// Ordem dentro de cada marca: o principal primeiro.
const TIER_ORDER = { mundial: 0, nxt: 0, secundario: 1, duplas: 2 } as const;

/**
 * Sala de cinturões (Figma 4:101): os 9 títulos da WWE, quem é o campeão agora e
 * quantas vezes você já foi campeão de cada um.
 */
export function BeltsTile({ career }: { career: CareerState }) {
  const stats = reignStats(career);
  const home = career.brand === "japao" ? career.homeBrand : career.brand;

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
      <div className="flex min-h-0 flex-col gap-1.5 overflow-x-hidden overflow-y-auto pt-1">
        {ROWS.map((brand) => {
          const belts = BELTS.filter((b) => b.brand === brand).sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier]);
          return (
            <div key={brand} className="grid grid-cols-[76px_repeat(3,minmax(0,1fr))] items-stretch gap-1.5">
              <p
                className={cn(
                  "flex items-center font-display text-[15px] leading-none uppercase",
                  brand === home ? "text-[#ff5a4e]" : "text-ash",
                )}
              >
                {BRANDS[brand].name}
              </p>
              {belts.map((belt) => {
                const holding = holdsBelt(career, belt.id);
                const reigns = stats.byBelt[belt.id];
                return (
                  <div
                    key={belt.id}
                    title={belt.name}
                    className={cn(
                      "relative flex min-w-0 items-center gap-2 border-2 px-1.5 py-1",
                      holding ? "border-primary bg-[#2a1210]" : "border-black bg-[#1c1c1c]",
                    )}
                  >
                    <RemoteImg
                      src={belt.image}
                      fallback={belt.icon}
                      alt=""
                      width={48}
                      height={27}
                      className={cn("h-[27px] w-12 shrink-0 object-contain", !holding && reigns === 0 && "opacity-60")}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[10px] font-extrabold tracking-[0.08em] text-ash uppercase">
                        {belt.shortName}
                      </span>
                      <span
                        className={cn(
                          "block truncate text-xs leading-tight font-bold",
                          holding ? "text-[#ff5a4e]" : "text-cream",
                        )}
                      >
                        {holding ? "VOCÊ" : holderName(career, career.champions[belt.id])}
                      </span>
                    </span>
                    {reigns > 0 && (
                      <span
                        className="absolute top-0 right-0 bg-primary px-1 font-mono text-sm leading-tight text-white"
                        aria-label={`${reigns} ${reigns === 1 ? "reinado seu" : "reinados seus"}`}
                      >
                        ×{reigns}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </Tile>
  );
}
