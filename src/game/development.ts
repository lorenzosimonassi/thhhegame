// Evolução do OVR, no estilo do simulador de carreira do Copero:
// - cada lutador tem um perfil de desenvolvimento oculto (precoce, normal ou tardio);
// - a cada 2 anos sorteia-se quanto o OVR muda, numa faixa larga que depende da idade,
//   e essa mudança é dividida entre os dois anos do ciclo;
// - um ano ruim (fora do card) sorteia duas vezes e fica com o pior; um ano muito bom
//   sorteia duas vezes e fica com o melhor.
// As faixas largas são o que faz cada carreira ser diferente: a mesma escolha pode
// render um lutador de 75 ou de 99.

import { randInt, type Rng } from "./rng";

export type DevelopmentProfile = "precoce" | "normal" | "tardio";

export const PROFILE_LABELS: Record<DevelopmentProfile, string> = {
  precoce: "Explodiu cedo",
  normal: "Evolução normal",
  tardio: "Desabrochou tarde",
};

/** Faixa [mín, máx] da mudança de OVR no ciclo de 2 anos que termina em cada idade. */
type Table = Record<number, [number, number]>;

// O wrestler atinge o auge mais tarde que o jogador de futebol: sobe até ~30,
// segura até ~35 e cai devagar (muita gente luta com mais de 50).
const DECLINE: Table = {
  36: [-3, 1],
  38: [-4, 1],
  40: [-4, 0],
  42: [-4, 0],
  44: [-4, 0],
  46: [-4, 0],
  48: [-4, 0],
  50: [-4, 0],
  52: [-4, 0],
  54: [-4, 0],
  56: [-4, 0],
  58: [-3, 0],
  60: [-3, 0],
};

export const DEVELOPMENT: Record<DevelopmentProfile, Table> = {
  precoce: { 24: [5, 14], 26: [3, 12], 28: [1, 7], 30: [-1, 4], 32: [-2, 2], 34: [-3, 1], ...DECLINE },
  normal: { 24: [2, 11], 26: [2, 11], 28: [1, 10], 30: [0, 6], 32: [-1, 3], 34: [-2, 2], ...DECLINE },
  tardio: { 24: [1, 7], 26: [1, 9], 28: [2, 10], 30: [1, 8], 32: [0, 5], 34: [-1, 3], ...DECLINE },
};

export function rollProfile(rng: Rng): DevelopmentProfile {
  const r = rng();
  return r < 0.1 ? "precoce" : r < 0.2 ? "tardio" : "normal";
}

export interface DevelopmentCycle {
  /** Idade em que o ciclo termina (sempre par). */
  targetAge: number;
  /** Mudança de OVR em cada um dos dois anos do ciclo. */
  annual: [number, number];
}

/** Como o ano pesa no sorteio do ciclo. */
export type RollMode = "normal" | "advantage" | "disadvantage";

/** Sorteia o ciclo que termina em `targetAge` e divide a mudança entre os dois anos. */
export function rollCycle(
  rng: Rng,
  profile: DevelopmentProfile,
  targetAge: number,
  mode: RollMode,
): DevelopmentCycle {
  const [min, max] = DEVELOPMENT[profile][targetAge] ?? DECLINE[60];
  let delta = randInt(rng, min, max);
  if (mode !== "normal") {
    const second = randInt(rng, min, max);
    delta = mode === "advantage" ? Math.max(delta, second) : Math.min(delta, second);
  }
  // Mudanças grandes não caem todas num ano só: entre 25% e 75% vão para o primeiro.
  const size = Math.abs(delta);
  const first = size >= 4 ? randInt(rng, Math.ceil(size * 0.25), Math.floor(size * 0.75)) : size;
  const signed = first * Math.sign(delta);
  return { targetAge, annual: [signed, delta - signed] };
}

/**
 * Mudança de OVR que a idade traz neste ano. Começa um ciclo novo quando o
 * atual acabou (ou nunca existiu) e devolve o ciclo para guardar no estado.
 */
export function yearlyGrowth(
  rng: Rng,
  profile: DevelopmentProfile,
  age: number,
  current: DevelopmentCycle | null,
  mode: RollMode,
): { delta: number; cycle: DevelopmentCycle | null } {
  const targetAge = age % 2 === 0 ? age + 2 : age + 1;
  const cycle =
    current && current.targetAge === targetAge ? current : rollCycle(rng, profile, targetAge, mode);
  const part = age % 2 === 0 ? 0 : 1;
  return { delta: cycle.annual[part], cycle: part === 0 ? cycle : null };
}

// ---------------------------------------------------------------------------
// Lesões: cada tipo tira OVR de uma vez (como no Copero).

export interface InjuryType {
  id: string;
  name: string;
  weight: number;
  ovr: number;
  /** Fração das lutas do ano que você perde. */
  matchesLost: number;
}

export const INJURIES: InjuryType[] = [
  { id: "concussao", name: "Concussão", weight: 20, ovr: -1, matchesLost: 0.25 },
  { id: "ombro", name: "Ombro deslocado", weight: 18, ovr: -2, matchesLost: 0.35 },
  { id: "menisco", name: "Lesão no menisco", weight: 16, ovr: -2, matchesLost: 0.4 },
  { id: "peitoral", name: "Peitoral rompido", weight: 12, ovr: -3, matchesLost: 0.5 },
  { id: "lca", name: "Ligamento do joelho (LCA)", weight: 12, ovr: -5, matchesLost: 0.7 },
  { id: "biceps", name: "Bíceps rompido", weight: 10, ovr: -3, matchesLost: 0.5 },
  { id: "hernia", name: "Hérnia de disco", weight: 6, ovr: -5, matchesLost: 0.6 },
  { id: "pescoco", name: "Lesão no pescoço", weight: 4, ovr: -8, matchesLost: 0.8 },
  { id: "aquiles", name: "Tendão de Aquiles rompido", weight: 2, ovr: -10, matchesLost: 0.9 },
];

export function injuryById(id: string): InjuryType {
  return INJURIES.find((i) => i.id === id)!;
}

export function rollInjury(rng: Rng): InjuryType {
  let roll = rng() * INJURIES.reduce((s, i) => s + i.weight, 0);
  for (const injury of INJURIES) {
    roll -= injury.weight;
    if (roll <= 0) return injury;
  }
  return INJURIES[0];
}
