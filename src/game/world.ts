// O mundo em volta do jogador: o elenco real da WWE, congelado no tempo. Ninguém
// envelhece, se aposenta ou muda de OVR: são sempre os mesmos lutadores em cada show.
// Os cinturões trocam de dono de um jeito que faz sentido: quem tem o OVR mais alto
// do show tende a virar campeão.

import { BELTS, ROSTER, beltById, type BeltId, type BeltTier, type BrandId } from "./data";
import { lookPhoto } from "./looks";
import { crowdBonus } from "./perks";
import { clamp, type Rng } from "./rng";
import type { CareerState, LiveWrestler } from "./types";

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** O elenco real, igual do primeiro ao último ano da carreira. */
export function initialRoster(debutYear: number): LiveWrestler[] {
  return ROSTER.map((w) => ({
    id: w.id,
    name: w.name,
    brand: w.brand,
    overall: w.overall,
    photo: w.photo,
    // Sem data de nascimento conhecida: uma idade plausível e fixa (25 a 34).
    birthYear: w.birthYear ?? debutYear - 25 - (hash(w.id) % 10),
    retired: false,
    talent: 1,
  }));
}

// ---------------------------------------------------------------------------
// Consultas usadas pelo jogo e pela tela.

export function findWrestler(state: CareerState, id: string | null): LiveWrestler | undefined {
  return id ? state.roster.find((w) => w.id === id) : undefined;
}

export function wrestlerName(state: CareerState, id: string | null): string {
  if (id === "player") return state.identity.ringName;
  return findWrestler(state, id)?.name ?? "";
}

export function wrestlerPhoto(state: CareerState, id: string | null): string | null {
  if (id === "player") return lookPhoto(state.identity.lookId);
  return findWrestler(state, id)?.photo ?? null;
}

export function wrestlerOverall(state: CareerState, id: string): number {
  return findWrestler(state, id)?.overall ?? 70;
}

/** "Penta & Je'Von Evans" em duplas; "Você" quando é o jogador. */
export function holderName(state: CareerState, ids: string[]): string {
  return ids.map((id) => (id === "player" ? "Você" : wrestlerName(state, id))).join(" & ");
}

export function activeIn(state: CareerState, brand: BrandId): LiveWrestler[] {
  return state.roster.filter((w) => !w.retired && w.brand === brand);
}

export function holdsBelt(state: CareerState, belt: BeltId): boolean {
  return state.champions[belt][0] === "player";
}

export function holdsTier(state: CareerState, tier: BeltTier): boolean {
  return BELTS.some((b) => b.tier === tier && holdsBelt(state, b.id));
}

/** Força do jogador na disputa por cinturões: OVR, com o empurrão da torcida. */
export function contenderScore(state: CareerState, overall: number): number {
  return overall + crowdBonus(state.popularity);
}

/** O nível de cinturão do foco da temporada, no show atual (no NXT, "mundial" é o NXT Championship). */
export function focusTier(state: CareerState): BeltTier | null {
  switch (state.focus) {
    case "mundial":
      return state.brand === "nxt" ? "nxt" : "mundial";
    case "midcard":
      return "secundario";
    case "duplas":
      return "duplas";
    default:
      return null;
  }
}

/** Posição do jogador no ranking da marca (1 = o melhor). */
export function brandRank(state: CareerState, overall: number): number {
  const brand = state.brand;
  const score = contenderScore(state, overall);
  return activeIn(state, brand).filter((w) => w.overall > score).length + 1;
}

// ---------------------------------------------------------------------------
// Cinturões do elenco.

/** De que faixa do ranking da marca saem os campeões de cada nível. */
const TITLE_WINDOW: Record<BeltTier, number> = { mundial: 3, nxt: 3, secundario: 8, duplas: 12 };

/** Novo campeão, sorteado com peso maior para quem tem OVR mais alto. */
function newChampion(state: CareerState, rng: Rng, belt: BeltId): string[] {
  const { brand, tier } = beltById(belt);
  const taken = new Set(
    (Object.entries(state.champions) as [BeltId, string[]][])
      .filter(([id]) => id !== belt)
      .flatMap(([, ids]) => ids)
      .concat(state.tagPartnerId ?? []),
  );
  const ranked = activeIn(state, brand)
    .filter((w) => !taken.has(w.id))
    .sort((a, b) => b.overall - a.overall)
    .slice(0, TITLE_WINDOW[tier]);
  const weighted = (list: LiveWrestler[]) => {
    const weights = list.map((w) => Math.max(1, w.overall - 60) ** 2);
    let roll = rng() * weights.reduce((a, b) => a + b, 0);
    return list.find((_, i) => (roll -= weights[i]) <= 0) ?? list[0];
  };
  if (ranked.length === 0) return state.champions[belt];
  const first = weighted(ranked);
  if (tier !== "duplas") return [first.id];
  const rest = ranked.filter((w) => w.id !== first.id);
  return rest.length > 0 ? [first.id, weighted(rest).id] : [first.id];
}

/**
 * Uma vez por ano: cinturões vagos (campeão aposentado ou fora da marca) ganham dono, e
 * os outros trocam com mais chance quando há alguém bem mais forte que o campeão.
 * Devolve os cinturões que trocaram de mãos.
 */
export function updateChampions(state: CareerState, rng: Rng): BeltId[] {
  const changed: BeltId[] = [];
  for (const belt of BELTS) {
    const holders = state.champions[belt.id];
    if (holders.includes("player")) continue;
    const people = holders.map((id) => findWrestler(state, id));
    const vacant = people.some((w) => !w || w.retired || w.brand !== belt.brand);
    let change = vacant;
    if (!vacant) {
      const holderOvr = people.reduce((s, w) => s + w!.overall, 0) / people.length;
      const best = activeIn(state, belt.brand)
        .filter((w) => !holders.includes(w.id))
        .reduce((m, w) => Math.max(m, w.overall), 0);
      change = rng() < clamp(0.25 + (best - holderOvr) * 0.05, 0.1, 0.85);
    }
    if (change) {
      const next = newChampion(state, rng, belt.id);
      if (next.join() !== holders.join()) {
        state.champions[belt.id] = next;
        changed.push(belt.id);
      }
    }
  }
  return changed;
}

/** Quando você perde um cinturão, quem leva é alguém do topo da marca. */
export function passBelt(state: CareerState, rng: Rng, belt: BeltId): void {
  state.champions[belt] = newChampion(state, rng, belt);
}
