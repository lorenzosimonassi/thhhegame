import { RemoteImg } from "@/components/game/remote-img";
import { MAX_ENEMIES, MAX_FRIENDS } from "@/game/data";
import { wrestlerName, wrestlerPhoto } from "@/game/world";
import type { CareerState } from "@/game/types";
import { cn } from "@/lib/utils";

function Slots({
  career,
  label,
  ids,
  max,
  tone,
  partnerId,
}: {
  career: CareerState;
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
          tone === "friend" ? "text-cream" : "text-bad-bright",
        )}
      >
        {label} <span className="text-ash">{ids.length}/{max}</span>
      </p>
      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {ids.map((id) => (
          <li
            key={id}
            className={cn(
              "flex min-w-0 items-center gap-1.5 border-l-3 bg-ink pr-2 text-xs font-bold text-cream",
              tone === "friend" ? "border-cream" : "border-bad",
            )}
            title={wrestlerName(career, id)}
          >
            <RemoteImg
              src={wrestlerPhoto(career, id)}
              fallback="/figma/silhouette.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 bg-[#1c1c1c] object-cover object-top"
            />
            <span className="truncate py-1">{wrestlerName(career, id)}</span>
            {id === partnerId && <span className="text-primary-bright">★</span>}
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <li key={`empty-${i}`} className="flex h-7 items-center border border-dashed border-[#2e2e2e] px-2 text-xs text-[#4a4a4a]">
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
      <Slots career={career} label="Amigos" ids={career.friends} max={MAX_FRIENDS} tone="friend" partnerId={career.tagPartnerId} />
      <Slots career={career} label="Inimigos" ids={career.enemies} max={MAX_ENEMIES} tone="enemy" />
      <p className="text-xs leading-relaxed text-ash">
        {career.tagPartnerId
          ? "★ é o seu parceiro de dupla. "
          : ""}
        Amigos e inimigos surgem das propostas: duplas, traições, rivalidades e lutas por cinturão.
      </p>
    </div>
  );
}
