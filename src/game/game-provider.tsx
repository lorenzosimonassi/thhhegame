"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import type { BeltId } from "./data";
import { cashIn, createCareer, resolveYear } from "./engine";
import type { CareerState, FighterIdentity } from "./types";

interface GameState {
  career: CareerState | null;
  startCareer: (identity: FighterIdentity) => void;
  decide: (accepted: boolean) => void;
  /** Usa a maleta do Money in the Bank no cinturão escolhido. */
  cashIn: (belt: BeltId) => void;
  resetCareer: () => void;
}

const GameContext = createContext<GameState | null>(null);

/**
 * Guarda a carreira só na memória da aba. Não há save: recarregar a página
 * começa uma carreira nova (decisão de design).
 */
export function GameProvider({ children }: { children: ReactNode }) {
  const [career, setCareer] = useState<CareerState | null>(null);

  return (
    <GameContext
      value={{
        career,
        startCareer: (identity) =>
          setCareer(createCareer(identity, Math.floor(Math.random() * 2 ** 31))),
        decide: (accepted) => setCareer((c) => (c ? resolveYear(c, accepted) : c)),
        cashIn: (belt) => setCareer((c) => (c ? cashIn(c, belt) : c)),
        resetCareer: () => setCareer(null),
      }}
    >
      {children}
    </GameContext>
  );
}

export function useGame(): GameState {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame precisa estar dentro de <GameProvider>");
  return ctx;
}
