"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import type { BeltId } from "./data";
import { cashIn, createCareer, resolveYear } from "./engine";
import type { CareerState, FighterIdentity } from "./types";

interface GameState {
  career: CareerState | null;
  startCareer: (identity: FighterIdentity) => void;
  /** `themeId`: a música escolhida, nas propostas de entrada nova. */
  decide: (accepted: boolean, themeId?: string) => void;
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
        decide: (accepted, themeId) => setCareer((c) => (c ? resolveYear(c, accepted, themeId) : c)),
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
