import { getImageProps } from "next/image";
import type { CSSProperties } from "react";

import type { HEROES } from "@/components/home/heroes";

/** Cópias no rastro. Mais cópias = frames mais juntos. */
const FRAMES = 6;
const FILTER_ID = "hero-trail-tint";

/**
 * Lutador com um rastro de "frames" correndo para a direita atrás dele.
 * Só CSS: as cópias usam o mesmo arquivo da foto (um download só) e animam
 * apenas transform e opacity. Tempo e distância ficam em globals.css (.hero-trail).
 *
 * getImageProps em vez de <Image>: o aviso de LCP do Next pediria eager, que
 * baixaria os sete lutadores. Com lazy, os escondidos pelo CSS não são baixados.
 */
export function HeroPhoto({ hero }: { hero: (typeof HEROES)[number] }) {
  const { props } = getImageProps({
    src: hero.image,
    alt: hero.name,
    fill: true,
    loading: "lazy",
    fetchPriority: "high",
    sizes: "(min-width: 1024px) 44vw, 1px",
    className: "object-contain object-bottom",
  });

  return (
    <div data-hero-image={hero.id} className="absolute inset-0">
      {Array.from({ length: FRAMES }, (_, i) => (
        <div
          key={i}
          aria-hidden
          className="hero-trail absolute inset-0"
          style={{ "--i": FRAMES - i, "--frames": FRAMES } as CSSProperties}
        >
          {/* O filtro fica na imagem, e não no elemento animado, para ser calculado uma vez só. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...props} alt="" style={{ ...props.style, filter: `url(#${FILTER_ID})` }} />
        </div>
      ))}
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- props já traz o alt */}
      <img {...props} />
    </div>
  );
}

/** Pinta as cópias do rastro com a cor do lutador, mantendo luz e sombra da foto. */
export function HeroTrailTint() {
  return (
    <svg aria-hidden className="absolute size-0">
      <filter id={FILTER_ID} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
        <feColorMatrix
          values="0.3 0.6 0.1 0 0.25  0.3 0.6 0.1 0 0.25  0.3 0.6 0.1 0 0.25  0 0 0 1 0"
          result="light"
        />
        <feFlood style={{ floodColor: "var(--primary)" }} />
        <feComposite in2="light" operator="arithmetic" k1="1.3" k2="0" k3="0" k4="0" />
      </filter>
    </svg>
  );
}
