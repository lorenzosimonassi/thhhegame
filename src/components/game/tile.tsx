import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Bloco do mosaico usado nas telas do jogo. */
export function Tile({
  title,
  titleId,
  aside,
  className,
  compactTitle,
  children,
}: {
  title?: string;
  titleId?: string;
  /** Texto pequeno à direita do título (ex.: "23 A 60 ANOS"). */
  aside?: ReactNode;
  className?: string;
  /** Esconde o título (mantendo-o para leitores de tela) em telas baixas. */
  compactTitle?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "flex min-w-0 flex-col gap-2.5 border-2 border-[#2a2a2a] bg-[#151515] p-3.5 shadow-[6px_6px_0_black] lg:min-h-0",
        className,
      )}
    >
      {title && (
        <div
          className={cn(
            "flex items-end justify-between gap-3",
            compactTitle && "lg:[@media(max-height:700px)]:sr-only",
          )}
        >
          <h2
            id={titleId}
            className="w-fit border-b-3 border-primary pb-1 font-display text-xl tracking-[0.04em] text-cream uppercase"
          >
            {title}
          </h2>
          {aside && <div className="pb-1.5 text-right">{aside}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
