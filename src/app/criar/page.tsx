import type { Metadata } from "next";
import Link from "next/link";

import { CreateFighterForm } from "@/components/create/create-fighter-form";

export const metadata: Metadata = {
  title: "Nova carreira — Thhhe Game",
};

/**
 * Criação do lutador — baseada no Figma "Criação do lutador" (3:2), mas
 * reorganizada em cards lado a lado para caber na tela sem rolar (desktop).
 */
export default function CreateFighterPage() {
  return (
    <main className="flex min-h-dvh flex-col bg-ink lg:h-dvh lg:min-h-[600px]">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-3 px-4 py-3 sm:px-8 lg:min-h-0 xl:px-[60px]">
        <header className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <Link
            href="/"
            className="font-display text-[26px] tracking-[0.02em]"
            aria-label="Thhhe Game — voltar ao início"
          >
            <span className="text-cream">THHHE</span>{" "}
            <span className="text-primary">GAME</span>
          </Link>
          <h1 className="font-display text-[clamp(26px,2.6vw,38px)] leading-none text-cream">
            DEFINA SUA IDENTIDADE
          </h1>
          <p className="-rotate-4 font-marker text-xl text-primary">
            estreia aos 23!
          </p>
          <p className="ml-auto font-mono text-xl text-muted-foreground">
            PASSO 1 / 1 — NOVA CARREIRA
          </p>
        </header>

        <CreateFighterForm />
      </div>
    </main>
  );
}
