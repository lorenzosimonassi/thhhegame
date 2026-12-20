import { getImageProps } from "next/image";
import Link from "next/link";

import { HazardTape } from "@/components/home/hazard-tape";
import { HEROES } from "@/components/home/heroes";
import { Button, buttonVariants } from "@/components/ui/button";
import { NeuralNoise } from "@/components/ui/neural-noise";
import { cn } from "@/lib/utils";

/**
 * Tela inicial. No desktop ocupa exatamente a altura da janela (sem rolagem):
 * texto à esquerda, um lutador sorteado à direita (que também define a paleta),
 * fita de isolamento por cima dos pés.
 */
export default function Home() {
  return (
    <main className="hero-palette relative isolate flex min-h-dvh flex-col overflow-hidden bg-ink lg:h-dvh">
      <NeuralNoise opacity={0.6} className="-z-10" />

      <div className="mx-auto flex w-full max-w-[1440px] min-h-0 flex-1 flex-col px-6 md:px-[100px]">
        <header className="relative z-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-[clamp(16px,3.5vh,27px)]">
          <p className="flex items-center gap-2.5 font-mono text-xl whitespace-nowrap tracking-[0.06em] text-cream sm:text-2xl">
            <span aria-hidden className="size-3 animate-pulse rounded-full bg-primary" />
            PLAY ► SP 00:00:23
          </p>
          <nav className="flex gap-[30px] text-[13px] font-bold tracking-[0.14em] text-muted-foreground">
            <Link href="/como-funciona" className="hover:text-cream">
              COMO FUNCIONA
            </Link>
            <Link href="/creditos" className="hover:text-cream">
              CRÉDITOS
            </Link>
          </nav>
        </header>

        <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,44%)] lg:gap-6">
          <section className="relative z-10 flex flex-col justify-center py-[clamp(8px,2.5vh,48px)]">
            <p className="w-fit bg-primary px-[18px] py-2 text-sm font-extrabold tracking-[0.2em] text-primary-foreground">
              MODO CARREIRA
            </p>

            <div className="relative mt-[clamp(10px,2vh,20px)] w-fit">
              <h1 className="font-display text-[clamp(84px,min(12vw,15.5vh),216px)] leading-[0.88] tracking-[-0.01em] text-cream">
                THHHE
                <br />
                GAME
              </h1>
              <p className="mt-2 -rotate-8 font-marker text-[clamp(30px,min(3.2vw,6vh),56px)] whitespace-nowrap text-primary-bright [text-shadow:0_0_3px_var(--ink),0_0_6px_var(--ink),0_0_12px_var(--ink)] lg:absolute lg:top-[4%] lg:left-full lg:mt-0 lg:ml-2">
                do zero ao topo!
              </p>
            </div>

            <p className="mt-[clamp(16px,3.2vh,32px)] max-w-[560px] text-[clamp(15px,min(1.4vw,2.5vh),20px)] leading-[1.5] text-[#c9c5be]">
              Estreie aos 23 anos, entre com a sua música e decida cada ano da carreira até os 60.
              Duplas, traições, title shots e cinturões: cada escolha vira história.
            </p>

            <div className="mt-[clamp(18px,3.5vh,35px)] flex flex-wrap gap-5">
              <Link href="/criar" className={cn(buttonVariants({ variant: "arcade", size: "arcade" }))}>
                JOGAR
                <svg aria-hidden viewBox="0 0 18 18" fill="currentColor">
                  <path d="M3.75 2.25V15.75L15.75 9L3.75 2.25Z" />
                </svg>
              </Link>
              <Button
                variant="arcade-outline"
                size="arcade-sm"
                disabled
                title="Sem save: cada visita começa uma carreira nova"
              >
                CONTINUAR
              </Button>
            </div>
          </section>

          {/* Lutador da vez: encostado no chão, a base some atrás da fita.
              O CSS esconde os outros, e o lazy evita que eles sejam baixados.
              getImageProps em vez de <Image>: o aviso de LCP do Next pediria eager,
              que baixaria os sete. */}
          <div className="pointer-events-none relative hidden min-h-0 lg:block">
            <div className="absolute inset-x-0 top-0 -bottom-[clamp(28px,5vh,48px)] [clip-path:inset(-100vh_-100vw_0)]">
              {HEROES.map((hero) => {
                const { props } = getImageProps({
                  src: hero.image,
                  alt: hero.name,
                  fill: true,
                  loading: "lazy",
                  fetchPriority: "high",
                  sizes: "(min-width: 1024px) 44vw, 1px",
                  className:
                    "animate-in object-contain object-bottom fade-in-0 slide-in-from-bottom-6 duration-700 ease-out motion-reduce:animate-none",
                });
                // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- props (com alt) já otimizados pelo next/image
                return <img key={hero.id} {...props} data-hero-image={hero.id} />;
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 overflow-x-clip py-[clamp(4px,1vh,12px)]">
        <HazardTape />
      </div>

      <footer className="mx-auto w-full max-w-[1440px] px-6 pt-[clamp(8px,1.6vh,18px)] pb-[clamp(10px,2vh,22px)] md:px-[100px]">
        <p className="text-xs leading-relaxed text-ash">
          <span className="mr-3 font-mono text-base text-ash">PROTÓTIPO v0.3</span>
          Projeto de fã, sem afiliação com a WWE. Elenco e campeões: Wikipédia (CC BY-SA 4.0). Fotos
          e cinturões: WWE.com. WWE e os nomes dos lutadores são marcas dos seus donos.
        </p>
      </footer>
    </main>
  );
}
