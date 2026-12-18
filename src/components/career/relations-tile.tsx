import { MAX_ENEMIES, MAX_FRIENDS } from "@/game/data";
import { wrestlerName } from "@/game/proposals";
import type { CareerState } from "@/game/types";
import { cn } from "@/lib/utils";

function Slots({
  label,
  ids,
  max,
  tone,
  partnerId,
}: {
  label: string;
  ids: string[];
  max: number;
  tone: "friend" | "enemy";
  partnerId?: string | null;
}) {
  const empty = Math.max(0, max - ids.length);
  return (
    <div className="min-w-0">
      <p
        className={cn(
          "mb-1.5 text-[11px] font-extrabold tracking-[0.16em] uppercase",
          tone === "friend" ? "text-cream" : "text-[#ff5a4e]",
        )}
      >
        {label} <span className="text-ash">{ids.length}/{max}</span>
      </p>
      <ul className="grid grid-cols-2 gap-1.5">
        {ids.map((id) => (
          <li
            key={id}
            className={cn(
              "truncate border-l-3 bg-ink px-2 py-1 text-xs font-bold text-cream",
              tone === "friend" ? "border-cream" : "border-primary",
            )}
            title={wrestlerName(id)}
          >
            {wrestlerName(id)}
            {id === partnerId && <span className="ml-1 text-[#ff5a4e]">★</span>}
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <li key={`empty-${i}`} className="border border-dashed border-[#2e2e2e] px-2 py-1 text-xs text-[#4a4a4a]">
            —
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Relações: até 4 amigos e 4 inimigos, criados pelas propostas. */
export function RelationsContent({ career }: { career: CareerState }) {
  return (
    <div className="flex flex-col gap-4">
      <Slots label="Amigos" ids={career.friends} max={MAX_FRIENDS} tone="friend" partnerId={career.tagPartnerId} />
      <Slots label="Inimigos" ids={career.enemies} max={MAX_ENEMIES} tone="enemy" />
      <p className="text-xs leading-relaxed text-ash">
        {career.tagPartnerId
          ? "★ é o seu parceiro de dupla. "
          : ""}
        Amigos e inimigos surgem das propostas: duplas, traições, rivalidades e lutas por cinturão.
      </p>
    </div>
  );
}
