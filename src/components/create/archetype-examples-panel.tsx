import { RemoteImg } from "@/components/game/remote-img";
import { ARCHETYPE_EXAMPLES } from "@/game/archetype-examples";
import type { Archetype } from "@/game/data";
import { cn } from "@/lib/utils";

/**
 * Lutadores que representam o arquétipo. No desktop abre ao lado dos cards, só enquanto
 * um deles está com o mouse ou o foco; em telas menores (sem hover) fica fixo embaixo.
 */
export function ArchetypeExamplesPanel({ archetype, open }: { archetype: Archetype; open: boolean }) {
  return (
    <div
      // Os nomes já são lidos junto de cada opção.
      aria-hidden
      className={cn(
        "border-2 border-primary bg-[#151515] p-3 lg:pointer-events-none lg:absolute lg:top-0 lg:left-[calc(100%+10px)] lg:z-20 lg:w-[clamp(270px,27vw,330px)] lg:shadow-[8px_8px_0_black]",
        open
          ? "lg:animate-in lg:duration-150 lg:fade-in lg:slide-in-from-left-2 motion-reduce:animate-none"
          : "lg:hidden",
      )}
    >
      <p className="text-xs font-extrabold tracking-[0.12em] text-[#c9c5be] uppercase">
        Lutadores que se encaixam
      </p>
      <p className="font-display text-2xl leading-tight text-cream uppercase">{archetype.name}</p>
      <ul className="mt-2 grid grid-cols-2 gap-2 md:max-lg:grid-cols-4">
        {ARCHETYPE_EXAMPLES[archetype.id].map((w) => (
          <li key={w.name} className="min-w-0 border-2 border-black bg-ink">
            <div className="relative flex h-[104px] justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_80%,var(--primary-deep),#0d0d0d_75%)]">
              <RemoteImg
                key={w.name}
                src={w.photo}
                fallback="/figma/silhouette.svg"
                alt=""
                width={150}
                height={150}
                className="h-full w-full object-contain object-bottom"
              />
              <span className="absolute top-1 left-1 bg-primary px-1.5 font-display text-base leading-tight text-primary-foreground">
                {w.overall}
              </span>
            </div>
            <p className="flex min-h-9 items-center px-2 py-1 text-[13px] leading-tight font-bold text-cream">{w.name}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
