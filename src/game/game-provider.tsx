"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import type { ArchetypeId, Attributes } from "./data";

export interface Fighter {
  ringName: string;
  nickname: string | null;
  countryCode: string;
  archetypeId: ArchetypeId;
  themeId: string;
  age: number;
  attributes: Attributes;
}

interface GameState {
  fighter: Fighter | null;
  startCareer: (fighter: Fighter) => void;
  resetCareer: () => void;
}

const GameContext = createContext<GameState | null>(null);

/**
 * Guarda a carreira só na memória da aba. Não há save: recarregar a página
 * começa uma carreira nova (decisão de design).
 */
export function GameProvider({ children }: { children: ReactNode }) {
  const [fighter, setFighter] = useState<Fighter | null>(null);

  return (
    <GameContext
      value={{
        fighter,
        startCareer: setFighter,
        resetCareer: () => setFighter(null),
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
