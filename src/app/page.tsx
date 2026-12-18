import Link from "next/link";

import { HazardTape } from "@/components/home/hazard-tape";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Tela inicial — protótipo Figma "Main Event", frame "Tela inicial" (2:2). */
export default function Home() {
  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-clip bg-ink">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-6 md:px-[100px]">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-[27px]">
          <p className="flex items-center gap-2.5 font-mono text-xl whitespace-nowrap tracking-[0.06em] text-cream sm:text-2xl">
            <span
              aria-hidden
              className="size-3 animate-pulse rounded-full bg-primary"
            />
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

        <section className="pt-[68px]">
          <p className="inline-block bg-primary px-[18px] py-2 text-sm font-extrabold tracking-[0.2em] text-primary-foreground">
            MODO CARREIRA
          </p>

          <div className="relative mt-5 w-fit">
            <h1 className="font-display text-[clamp(104px,16vw,232px)] leading-[0.88] tracking-[-0.01em] text-cream">
              MAIN
              <br />
              EVENT
            </h1>
            <p className="mt-2 -rotate-8 font-marker text-[clamp(36px,4.4vw,64px)] whitespace-nowrap text-primary lg:absolute lg:top-[52%] lg:left-full lg:mt-0 lg:ml-4 lg:-translate-y-1/2">
              do zero ao topo!
            </p>
          </div>

          <p className="mt-8 max-w-[603px] text-xl leading-[31px] text-[#c9c5be]">
            Estreie aos 23 anos, entre com a sua música e decida cada ano da
            carreira até os 60. Duplas, traições, title shots e cinturões: cada
            escolha vira história.
          </p>

          <div className="mt-[35px] flex flex-wrap gap-5">
            <Link
              href="/criar"
              className={cn(buttonVariants({ variant: "arcade", size: "arcade" }))}
            >
              JOGAR
              {/* eslint-disable-next-line @next/next/no-img-element -- ícone SVG do Figma */}
              <img src="/figma/play-icon.svg" alt="" width={18} height={18} />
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
      </div>

      <div className="mt-[60px] overflow-x-clip py-4">
        <HazardTape />
      </div>

      <footer className="mx-auto w-full max-w-[1440px] px-6 pt-7 pb-7 md:px-[100px]">
        <p className="font-mono text-xl text-ash">PROTÓTIPO v0.3</p>
        <p className="mt-2 max-w-[720px] text-xs leading-relaxed text-ash">
          Projeto de fã, sem afiliação com a WWE. Elenco e campeões: Wikipédia (CC BY-SA 4.0).
          Fotos e cinturões: WWE.com. WWE e os nomes dos lutadores são marcas dos seus donos.
        </p>
      </footer>
    </main>
  );
}
