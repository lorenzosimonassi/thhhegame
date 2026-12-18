import { Fragment } from "react";

const SLOGANS = [
  "Crie seu lutador",
  "Forme duplas",
  "Roube title shots",
  "Colecione cinturões",
  "Vire lenda",
];

/**
 * Faixa de "fita de isolamento" inclinada da tela inicial (Figma 2:21).
 * A fita é mais larga que a tela e fica levemente girada, como no protótipo.
 */
export function HazardTape() {
  return (
    <div
      aria-label={SLOGANS.join(" · ")}
      role="img"
      className="pointer-events-none relative left-1/2 w-[max(1520px,110vw)] -translate-x-1/2 -rotate-[1.5deg] select-none"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG decorativo do Figma, sem otimização necessária */}
      <img
        src="/figma/hazard-tape.svg"
        alt=""
        width={1520}
        height={88}
        className="block h-[88px] w-full"
      />
      <div className="absolute inset-x-0 top-[10px] flex h-[68px] items-center justify-center gap-3 overflow-hidden bg-ink px-6 font-display text-[clamp(18px,1.8vw,26px)] tracking-[0.12em] whitespace-nowrap uppercase">
        {SLOGANS.map((slogan, i) => (
          <Fragment key={slogan}>
            {i > 0 && <span className="text-primary">★</span>}
            <span className="text-cream">{slogan}</span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
