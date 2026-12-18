import {
  ARCHETYPES,
  BRANDS,
  DEBUT_AGE,
  DEBUT_YEAR,
  MAX_ENEMIES,
  MAX_FRIENDS,
  RETIREMENT_AGE,
  ROSTER,
  overallOf,
  type AttributeKey,
  type Attributes,
  type BeltId,
  type BrandId,
} from "./data";
import { generateProposal, holdsBelt } from "./proposals";
import { clamp, pick, randInt, rngForYear, roundRandom, type Rng } from "./rng";
import type { CareerState, FighterIdentity, OutcomeOption } from "./types";

const ATTRIBUTE_KEYS: AttributeKey[] = ["for", "vel", "tec", "res", "car"];

/**
 * Quanto o OVR tende a mudar por ano só pela idade.
 * Alvos: sobe até os 30, estabiliza no auge (31–34) e cai depois.
 */
export function agingDelta(age: number): number {
  if (age <= 26) return 3;
  if (age <= 30) return 1.8;
  if (age <= 34) return 0.2;
  if (age <= 44) return -0.9;
  return -1.0;
}

export function createCareer(identity: FighterIdentity, seed: number): CareerState {
  const archetype = ARCHETYPES.find((a) => a.id === identity.archetypeId)!;
  const state: CareerState = {
    seed,
    identity,
    attributes: { ...archetype.attributes },
    year: DEBUT_YEAR,
    age: DEBUT_AGE,
    brand: "territorio",
    homeBrand: "territorio",
    alignment: "face",
    popularity: 20,
    focus: "none",
    tagPartnerId: null,
    friends: [],
    enemies: [],
    champions: {
      territorio: "tommy-blaze",
      nacional: "dante-vega",
      duplas: "kenji-arata",
      mundial: "grant-wolfe",
    },
    reigns: [],
    timeline: [],
    proposal: null,
    lastSummary: null,
    retired: false,
  };
  state.proposal = generateProposal(state, rngForYear(seed, -1));
  return state;
}

function rollOutcome(rng: Rng, options: OutcomeOption[]): OutcomeOption {
  let roll = rng();
  for (const option of options) {
    roll -= option.chance;
    if (roll < 0) return option;
  }
  return options[options.length - 1];
}

function addFriend(state: CareerState, id: string) {
  state.enemies = state.enemies.filter((e) => e !== id);
  state.friends = [id, ...state.friends.filter((f) => f !== id)].slice(0, MAX_FRIENDS);
}

function addEnemy(state: CareerState, id: string) {
  state.friends = state.friends.filter((f) => f !== id);
  state.enemies = [id, ...state.enemies.filter((e) => e !== id)].slice(0, MAX_ENEMIES);
  if (state.tagPartnerId === id) {
    state.tagPartnerId = null;
    if (state.focus === "duplas") state.focus = "none";
  }
}

/** Faixa de OVR do elenco que costuma segurar cada cinturão. */
const CHAMPION_TIER: Record<BeltId, [number, number]> = {
  territorio: [60, 72],
  nacional: [72, 84],
  duplas: [66, 82],
  mundial: [82, 99],
};

function randomChampion(rng: Rng, state: CareerState, belt: BeltId): string {
  const [min, max] = CHAMPION_TIER[belt];
  const ids = ROSTER.filter(
    (w) => w.overall >= min && w.overall <= max && w.id !== state.tagPartnerId,
  ).map((w) => w.id);
  return pick(rng, ids);
}

function winBelt(state: CareerState, belt: BeltId, rng: Rng) {
  state.champions[belt] = "player";
  state.reigns.push({ beltId: belt, startYear: state.year, days: randInt(rng, 60, 300), active: true });
}

function endReign(state: CareerState, belt: BeltId, rng: Rng, extraDays: number) {
  const reign = state.reigns.find((r) => r.beltId === belt && r.active);
  if (reign) {
    reign.days += extraDays;
    reign.active = false;
  }
  state.champions[belt] = randomChampion(rng, state, belt);
}

interface Effect {
  /** Como o ano foi: -1 ruim, 0 normal, +1 bom. */
  quality: number;
  popularity: number;
  attributes: Partial<Attributes>;
  beltWon: BeltId | null;
  injury: boolean;
  seasonBrand: BrandId | null;
}

/** Aplica a consequência sorteada e diz como ela pesa na temporada. */
function applyOutcome(state: CareerState, outcomeId: string, rng: Rng): Effect {
  const p = state.proposal!;
  const effect: Effect = {
    quality: 0,
    popularity: 0,
    attributes: {},
    beltWon: null,
    injury: false,
    seasonBrand: null,
  };
  const who = p.wrestlerId;

  switch (`${p.kind}:${outcomeId}`) {
    case "dupla:quimica":
      state.tagPartnerId = who;
      addFriend(state, who!);
      state.focus = "duplas";
      effect.quality = 1;
      effect.popularity = 3;
      if (BRANDS[state.brand].mainRoster && !holdsBelt(state, "duplas") && rng() < 0.35) {
        effect.beltWon = "duplas";
      }
      break;
    case "dupla:traicao":
      addEnemy(state, who!);
      effect.quality = -1;
      effect.popularity = -4;
      break;

    case "title-shot:vence":
      effect.beltWon = p.beltId;
      effect.quality = 1;
      if (who && rng() < 0.5) addEnemy(state, who);
      break;
    case "title-shot:perde":
      effect.popularity = -2;
      if (who && rng() < 0.4) addEnemy(state, who);
      break;
    case "title-shot:esquecido":
      effect.popularity = -5;
      break;

    case "virada:funciona":
      state.alignment = state.alignment === "face" ? "heel" : "face";
      effect.quality = 1;
      effect.popularity = 8;
      break;
    case "virada:vaia":
      state.alignment = state.alignment === "face" ? "heel" : "face";
      effect.quality = -1;
      effect.popularity = -8;
      break;
    case "virada:esquecido":
      effect.popularity = -5;
      break;

    case "sem-regras:vence":
      addEnemy(state, who!);
      effect.quality = 1;
      effect.popularity = 8;
      break;
    case "sem-regras:lesao":
      addEnemy(state, who!);
      effect.quality = -1;
      effect.popularity = -2;
      effect.injury = true;
      break;
    case "sem-regras:covarde":
      effect.popularity = -6;
      break;

    case "troca-marca:destaque":
      state.brand = state.homeBrand = p.targetBrand!;
      effect.quality = 1;
      effect.popularity = 5;
      break;
    case "troca-marca:perdido":
      state.brand = state.homeBrand = p.targetBrand!;
      effect.quality = -1;
      effect.popularity = -3;
      break;

    case "convocacao:estreia":
    case "convocacao:sofre":
      if (holdsBelt(state, "territorio")) endReign(state, "territorio", rng, randInt(rng, 30, 200));
      state.brand = state.homeBrand = p.targetBrand!;
      effect.quality = outcomeId === "estreia" ? 1 : -1;
      effect.popularity = outcomeId === "estreia" ? 10 : 4;
      break;

    case "japao:evolui":
      effect.seasonBrand = "japao";
      effect.quality = 1;
      effect.popularity = -2;
      effect.attributes = { tec: 3, res: 1 };
      break;
    case "japao:esquecido":
      effect.seasonBrand = "japao";
      effect.quality = -1;
      effect.popularity = -6;
      break;

    case "foco-mundial:candidato":
      state.focus = "mundial";
      effect.quality = 1;
      effect.popularity = 4;
      break;
    case "foco-mundial:meio":
      state.focus = "mundial";
      break;
  }
  return effect;
}

function formatOvrChange(delta: number): string {
  if (delta > 0) return `+${delta} OVR`;
  if (delta < 0) return `−${Math.abs(delta)} OVR`;
  return "OVR estável";
}

/**
 * Resolve a proposta do ano e simula a temporada inteira.
 * Não altera o estado recebido: devolve um novo.
 */
export function resolveYear(previous: CareerState, accepted: boolean): CareerState {
  if (previous.retired || !previous.proposal) return previous;
  const state: CareerState = structuredClone(previous);
  const rng = rngForYear(state.seed, state.year);
  const proposal = state.proposal!;

  const outcome = rollOutcome(rng, accepted ? proposal.accept : proposal.refuse);
  const effect = applyOutcome(state, outcome.id, rng);
  const seasonBrand = effect.seasonBrand ?? state.brand;
  const ovrBefore = overallOf(previous.attributes);

  // Lutas e vitórias.
  let matches = seasonBrand === "japao" ? randInt(rng, 30, 40) : randInt(rng, 38, 52);
  if (effect.injury) matches = Math.round(matches * 0.55);
  const winRate = clamp(
    0.45 + (ovrBefore - 62) * 0.01 + effect.quality * 0.07 + (rng() - 0.5) * 0.06,
    0.2,
    0.85,
  );
  const wins = Math.round(matches * winRate);

  // Evolução dos atributos: idade + como foi o ano + um pouco de acaso.
  const yearDelta =
    agingDelta(state.age) + effect.quality * 0.8 + (rng() - 0.5) * 1.2 - (effect.injury ? 2 : 0);
  const next = { ...state.attributes };
  for (const key of ATTRIBUTE_KEYS) {
    let delta = yearDelta + (rng() - 0.5) + (effect.attributes[key] ?? 0);
    if (key === "car") delta = delta * 0.5 + (effect.popularity + effect.quality * 4) / 8;
    next[key] = clamp(next[key] + roundRandom(rng, delta), 30, 99);
  }
  state.attributes = next;
  const ovrAfter = overallOf(next);

  // Cinturões: defesas dos que você já segura.
  for (const reign of state.reigns.filter((r) => r.active)) {
    const keep =
      reign.beltId !== "duplas" || state.tagPartnerId
        ? rng() < clamp(0.55 + (ovrAfter - 75) * 0.02, 0.3, 0.85)
        : false;
    if (keep) reign.days += 365;
    else endReign(state, reign.beltId, rng, randInt(rng, 30, 330));
  }

  // Cinturão ganho na proposta ou como bônus de um ano bom.
  let beltWon = effect.beltWon;
  if (!beltWon && effect.quality >= 1 && rng() < 0.2) {
    const main = BRANDS[state.brand].mainRoster;
    const candidate: BeltId = !main
      ? "territorio"
      : state.focus === "duplas" && state.tagPartnerId
        ? "duplas"
        : "nacional";
    if (seasonBrand !== "japao" && !holdsBelt(state, candidate)) beltWon = candidate;
  }
  if (beltWon) winBelt(state, beltWon, rng);

  // Campeões do elenco trocam de vez em quando.
  for (const belt of Object.keys(state.champions) as BeltId[]) {
    if (state.champions[belt] !== "player" && rng() < 0.25) {
      state.champions[belt] = randomChampion(rng, state, belt);
    }
  }

  state.popularity = clamp(
    state.popularity + effect.popularity + effect.quality * 4 + (beltWon ? 8 : 0) + randInt(rng, -2, 2),
    0,
    100,
  );

  const decision = `${accepted ? "Aceitou" : "Recusou"}: ${outcome.label}`;
  state.timeline.push({
    year: state.year,
    age: state.age,
    brand: seasonBrand,
    overall: ovrAfter,
    matches,
    wins,
    losses: matches - wins,
    decision,
    beltWon,
  });
  state.lastSummary = `${state.year}: ${decision} · ${formatOvrChange(ovrAfter - ovrBefore)}`;
  state.brand = state.homeBrand;

  if (state.age >= RETIREMENT_AGE) {
    state.retired = true;
    state.proposal = null;
    return state;
  }
  state.age += 1;
  state.year += 1;
  state.proposal = generateProposal(state, rngForYear(state.seed, state.year + 5000));
  return state;
}

// ---------------------------------------------------------------------------
// Totais para a tela.

export function careerTotals(state: CareerState) {
  const matches = state.timeline.reduce((s, e) => s + e.matches, 0);
  const wins = state.timeline.reduce((s, e) => s + e.wins, 0);
  return {
    matches,
    wins,
    losses: matches - wins,
    titles: state.reigns.length,
  };
}

export function reignStats(state: CareerState) {
  const counts: Record<BeltId, number> = { territorio: 0, nacional: 0, duplas: 0, mundial: 0 };
  for (const r of state.reigns) counts[r.beltId] += 1;
  const longest = state.reigns.reduce((max, r) => Math.max(max, r.days), 0);
  return { counts, longest, total: state.reigns.length };
}
