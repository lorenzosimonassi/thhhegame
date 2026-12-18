// O mundo em volta do jogador: o elenco envelhece, evolui, se aposenta, o NXT
// promove gente e novatos (fictícios) chegam. Os cinturões trocam de dono de um jeito
// que faz sentido: quem tem o OVR mais alto da marca tende a virar campeão.

import { BELTS, ROSTER, beltById, type BeltId, type BeltTier, type BrandId } from "./data";
import { clamp, pick, randInt, type Rng } from "./rng";
import type { CareerState, LiveWrestler } from "./types";

type RosterBrand = LiveWrestler["brand"];
const MAIN_BRANDS: RosterBrand[] = ["raw", "smackdown"];

/** Tamanho mínimo de cada elenco: abaixo disso, o NXT promove ou chegam novatos. */
const MIN_MAIN = 26;
const MIN_NXT = 26;
/** O elenco nunca passa de 97: o 99 fica para o jogador. */
const ROSTER_MAX_OVR = 97;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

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

/** Força do jogador na disputa por cinturões: OVR, com um empurrão da popularidade. */
export function contenderScore(state: CareerState, overall: number): number {
  return overall + (state.popularity - 50) * 0.08 + (state.focus === "mundial" ? 2 : 0);
}

/** Posição do jogador no ranking da marca (1 = o melhor). */
export function brandRank(state: CareerState, overall: number): number {
  const brand = state.brand === "japao" ? state.homeBrand : state.brand;
  const score = contenderScore(state, overall);
  return activeIn(state, brand).filter((w) => w.overall > score).length + 1;
}

// ---------------------------------------------------------------------------
// Novatos fictícios: nomes originais, para o elenco não acabar em 38 anos.

const FIRST = [
  "Ace", "Blake", "Cash", "Dax", "Ezra", "Flint", "Gage", "Hollis", "Jett", "Knox", "Lane", "Mace",
  "Nash", "Orion", "Pike", "Quinn", "Rhett", "Slade", "Tate", "Vance", "Wade", "Zane", "Kai", "Leon",
  "Marco", "Rocco", "Tito", "Bruno", "Diego", "Kenji", "Malik", "Theo", "Axel", "Cyrus", "Rafael", "Yuto",
];
const LAST = [
  "Steele", "Crowe", "Vega", "Ryder", "Stone", "Blaze", "Mercer", "Hale", "Knight", "Wolfe", "Sterling",
  "Fury", "Rivers", "Graves", "Bishop", "Calloway", "Ventura", "Navarro", "Arata", "Okafor", "Lindqvist",
  "Moreau", "Santos", "Kovac", "Rourke", "Thorne", "Vale", "Draven", "Sloan", "Ibarra", "Kade", "Monroe",
];

function rookieName(rng: Rng, taken: Set<string>): string {
  for (let i = 0; i < 40; i++) {
    const name = `${pick(rng, FIRST)} ${pick(rng, LAST)}`;
    if (!taken.has(name)) return name;
  }
  return `${pick(rng, FIRST)} ${pick(rng, LAST)} ${taken.size}`;
}

function addRookie(state: CareerState, rng: Rng) {
  const name = rookieName(rng, new Set(state.roster.map((w) => w.name)));
  state.roster.push({
    id: `novato-${state.year}-${state.roster.length}`,
    name,
    brand: "nxt",
    overall: randInt(rng, 56, 66),
    photo: null,
    birthYear: state.year - randInt(rng, 20, 24),
    retired: false,
    // Alguns novatos são fenômenos: evoluem bem mais rápido.
    talent: rng() < 0.15 ? 1.5 : 0.8 + rng() * 0.5,
    rookie: true,
  });
}

// ---------------------------------------------------------------------------
// Um ano no mundo.

function ageDelta(rng: Rng, age: number, talent: number): number {
  let delta: number;
  if (age <= 24) delta = randInt(rng, 2, 5);
  else if (age <= 28) delta = randInt(rng, 1, 4);
  else if (age <= 32) delta = randInt(rng, -1, 2);
  else if (age <= 35) delta = randInt(rng, -2, 1);
  else if (age <= 38) delta = randInt(rng, -3, 0);
  else delta = randInt(rng, -4, -1);
  return delta > 0 ? Math.round(delta * talent) : delta;
}

export function simulateWorld(state: CareerState, rng: Rng): void {
  const year = state.year;

  for (const w of state.roster) {
    if (w.retired) continue;
    const age = year - w.birthYear;
    w.overall = clamp(w.overall + ageDelta(rng, age, w.talent), 45, ROSTER_MAX_OVR);
    const retireChance = age >= 50 ? 1 : age >= 38 ? 0.06 + (age - 38) * 0.06 : 0;
    if (rng() < retireChance || (w.overall < 58 && age >= 30)) w.retired = true;
  }

  // O NXT promove quem está pronto (até 3 por ano) e quem for preciso para completar o main roster.
  const ready = activeIn(state, "nxt")
    .filter((w) => w.overall >= 75 && year - w.birthYear >= 23)
    .sort((a, b) => b.overall - a.overall);
  let promoted = 0;
  const promote = (w: LiveWrestler) => {
    const target = [...MAIN_BRANDS].sort((a, b) => activeIn(state, a).length - activeIn(state, b).length)[0];
    w.brand = target;
    promoted += 1;
  };
  for (const w of ready) if (promoted < 3) promote(w);
  for (const brand of MAIN_BRANDS) {
    while (activeIn(state, brand).length < MIN_MAIN) {
      const best = activeIn(state, "nxt").sort((a, b) => b.overall - a.overall)[0];
      if (!best) break;
      best.brand = brand;
    }
  }
  while (activeIn(state, "nxt").length < MIN_NXT) addRookie(state, rng);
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
