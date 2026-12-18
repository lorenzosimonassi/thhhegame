import {
  ARCHETYPES,
  BELTS,
  BELT_TIERS,
  DEBUT_AGE,
  DEBUT_YEAR,
  MAX_ENEMIES,
  MAX_FRIENDS,
  REAL_CHAMPIONS,
  RETIREMENT_AGE,
  beltById,
  beltFor,
  overallOf,
  type AttributeKey,
  type Attributes,
  type BeltId,
  type BeltTier,
  type BrandId,
} from "./data";
import {
  injuryById,
  rollInjury,
  rollProfile,
  yearlyGrowth,
  type InjuryType,
  type RollMode,
} from "./development";
import { generateProposal } from "./proposals";
import { clamp, randInt, rngForYear, type Rng } from "./rng";
import type { CareerState, FighterIdentity, OutcomeOption, YearResult } from "./types";
import {
  activeIn,
  brandRank,
  contenderScore,
  findWrestler,
  holdsBelt,
  initialRoster,
  passBelt,
  simulateWorld,
  updateChampions,
  wrestlerOverall,
} from "./world";

const ATTRIBUTE_KEYS: AttributeKey[] = ["for", "vel", "tec", "res", "car"];

export function createCareer(identity: FighterIdentity, seed: number): CareerState {
  const archetype = ARCHETYPES.find((a) => a.id === identity.archetypeId)!;
  const state: CareerState = {
    seed,
    identity,
    profile: rollProfile(rngForYear(seed, -2)),
    cycle: null,
    peakOverall: overallOf(archetype.attributes),
    attributes: { ...archetype.attributes },
    year: DEBUT_YEAR,
    age: DEBUT_AGE,
    brand: "nxt",
    homeBrand: "nxt",
    alignment: "face",
    popularity: 20,
    focus: "none",
    tagPartnerId: null,
    friends: [],
    enemies: [],
    roster: initialRoster(DEBUT_YEAR),
    // A carreira começa com os campeões reais do dia em que os dados foram gerados.
    champions: structuredClone(REAL_CHAMPIONS),
    reigns: [],
    timeline: [],
    proposal: null,
    recentKinds: [],
    injuryShield: 0,
    lastSummary: null,
    lastResult: null,
    retired: false,
  };
  state.proposal = generateProposal(state, rngForYear(seed, -1));
  state.recentKinds.push(state.proposal.kind);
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

/**
 * Aplica uma mudança de OVR nos atributos: `delta` pontos de média viram
 * 5 × delta pontos espalhados. O atributo de assinatura e os do foco recebem mais
 * quando sobe; depois dos 35, o físico perde mais quando cai.
 */
function distributeOvr(
  rng: Rng,
  attributes: Attributes,
  delta: number,
  signature: AttributeKey,
  focus: AttributeKey[],
  age: number,
): Attributes {
  const next = { ...attributes };
  const up = delta > 0;
  let points = Math.abs(delta) * ATTRIBUTE_KEYS.length;
  while (points > 0) {
    const options = ATTRIBUTE_KEYS.filter((k) => (up ? next[k] < 99 : next[k] > 30));
    if (options.length === 0) break;
    const weight = (k: AttributeKey) =>
      up
        ? 1 + (k === signature ? 1 : 0) + (focus.includes(k) ? 2 : 0)
        : 1 + (age >= 35 && (k === "for" || k === "vel" || k === "res") ? 1 : 0) + (focus.includes(k) ? 1 : 0);
    let roll = rng() * options.reduce((sum, k) => sum + weight(k), 0);
    const key = options.find((k) => (roll -= weight(k)) <= 0) ?? options[options.length - 1];
    next[key] += up ? 1 : -1;
    points -= 1;
  }
  return next;
}

interface Effect {
  /** Como o ano foi: -1 ruim, 0 normal, +1 bom (vem do tom do desfecho). */
  quality: number;
  /** Atributos que recebem os pontos primeiro. */
  focus: AttributeKey[];
  /** Pesa no sorteio do próximo ciclo de 2 anos. */
  mode: RollMode;
  injury: InjuryType | null;
  /** Fração das lutas normais do ano. */
  matchesFactor: number;
  seasonBrand: BrandId | null;
}

/** Efeitos colaterais de cada desfecho, além do OVR e da popularidade da tela. */
function applySideEffects(state: CareerState, outcome: OutcomeOption, rng: Rng): Effect {
  const p = state.proposal!;
  const who = p.wrestlerId;
  const effect: Effect = {
    quality: outcome.tone === "good" ? 1 : outcome.tone === "bad" ? -1 : 0,
    focus: [],
    mode: outcome.tone === "bad" ? "disadvantage" : "normal",
    injury: null,
    matchesFactor: 1,
    seasonBrand: null,
  };

  switch (`${p.kind}:${outcome.id}`) {
    case "virada:pega":
    case "virada:vaia":
      state.alignment = state.alignment === "face" ? "heel" : "face";
      break;
    case "suco:forte":
    case "treino:evolui":
      effect.focus = ["for", "res"];
      break;
    case "suco:pego":
      effect.matchesFactor = 0.2; // suspensão
      break;
    case "tecnica:melhora":
      effect.focus = ["tec", "vel"];
      break;
    case "promo:aprende":
      effect.focus = ["car"];
      break;
    case "fisio:cuida":
      state.injuryShield = 3;
      break;
    case "hollywood:estrela":
    case "hollywood:fracasso":
      effect.matchesFactor = 0.5;
      break;
    case "carga:presenca":
      effect.matchesFactor = 1.3;
      effect.mode = "advantage";
      break;
    case "carga:poupa":
      effect.matchesFactor = 0.75;
      break;
    case "carga:lesao":
    case "turne:lesao":
      effect.injury = rollInjury(rng);
      break;
    case "lesao:recupera":
      effect.injury = injuryById(p.injuryId!);
      effect.quality = -1;
      break;
    case "vaias:troca":
    case "troca-marca:destaque":
    case "troca-marca:perdido":
      state.brand = state.homeBrand = p.targetBrand!;
      break;
    case "convocacao:estreia":
    case "convocacao:sofre":
      // Quem sobe do NXT deixa os cinturões do NXT para trás.
      for (const belt of BELTS.filter((b) => b.brand === "nxt")) {
        if (holdsBelt(state, belt.id)) endReign(state, belt.id, rng, randInt(rng, 30, 200));
      }
      state.brand = state.homeBrand = p.targetBrand!;
      effect.mode = outcome.id === "estreia" ? "advantage" : "normal";
      break;
    case "japao:evolui":
      effect.seasonBrand = "japao";
      effect.focus = ["tec", "res"];
      effect.mode = "advantage";
      break;
    case "japao:esquecido":
      effect.seasonBrand = "japao";
      break;
    case "foco-mundial:candidato":
    case "foco-mundial:cobranca":
      state.focus = "mundial";
      break;
    case "dupla:quimica":
      state.tagPartnerId = who;
      addFriend(state, who!);
      state.focus = "duplas";
      break;
    case "dupla:traicao":
    case "faccao:ofende":
    case "rivalidade:fogo":
    case "rivalidade:morna":
    case "pupilo:rouba":
      addEnemy(state, who!);
      break;
    case "faccao:domina":
    case "pupilo:aprende":
      addFriend(state, who!);
      break;
    case "faccao:lacaio":
      addFriend(state, who!);
      effect.mode = "disadvantage";
      break;
  }
  if (effect.injury) effect.matchesFactor *= 1 - effect.injury.matchesLost;
  return effect;
}

// ---------------------------------------------------------------------------
// Cinturões do jogador.

function winBelt(state: CareerState, belt: BeltId, rng: Rng) {
  const tag = beltById(belt).tier === "duplas";
  state.champions[belt] = tag && state.tagPartnerId ? ["player", state.tagPartnerId] : ["player"];
  state.reigns.push({ beltId: belt, startYear: state.year, days: randInt(rng, 60, 300), active: true });
}

function endReign(state: CareerState, belt: BeltId, rng: Rng, extraDays: number) {
  const reign = state.reigns.find((r) => r.beltId === belt && r.active);
  if (reign) {
    reign.days += extraDays;
    reign.active = false;
  }
  passBelt(state, rng, belt);
}

/** OVR médio de quem segura o cinturão agora. */
function holderOvr(state: CareerState, belt: BeltId): number {
  const ids = state.champions[belt].filter((id) => id !== "player");
  if (ids.length === 0) return 0;
  return ids.reduce((s, id) => s + wrestlerOverall(state, id), 0) / ids.length;
}

/** Melhor OVR da marca fora de quem segura o cinturão. */
function bestChallenger(state: CareerState, belt: BeltId): number {
  const { brand } = beltById(belt);
  const holders = state.champions[belt];
  return activeIn(state, brand)
    .filter((w) => !holders.includes(w.id))
    .reduce((m, w) => Math.max(m, w.overall), 0);
}

/** Até que posição do ranking da marca dá para disputar cada nível. */
const CONTENTION: Record<BeltTier, number> = { mundial: 3, nxt: 3, secundario: 8, duplas: 10 };

/**
 * A temporada decide os cinturões: estar no topo da marca te coloca na disputa,
 * e a chance cresce com a diferença entre você e o campeão.
 */
function seasonTitles(state: CareerState, rng: Rng, overall: number, quality: number): BeltId | null {
  const brand = state.brand;
  if (brand === "japao") return null;
  const score = contenderScore(state, overall);
  const rank = brandRank(state, overall);
  const partner = state.tagPartnerId ? findWrestler(state, state.tagPartnerId) : undefined;
  const order: BeltTier[] =
    state.focus === "duplas" ? ["duplas", "mundial", "nxt", "secundario"] : ["mundial", "nxt", "secundario", "duplas"];

  for (const tier of order) {
    const belt = beltFor(brand, tier);
    if (!belt || holdsBelt(state, belt.id)) continue;
    let myScore = score;
    let myRank = rank;
    if (tier === "duplas") {
      if (!partner || partner.retired || partner.brand !== brand) continue;
      myScore = (score + partner.overall) / 2;
      myRank = activeIn(state, brand).filter((w) => w.overall > myScore).length + 1;
    }
    const window = CONTENTION[tier] + (tier === "mundial" && state.focus === "mundial" ? 2 : 0);
    if (myRank > window) continue;
    const baseChance = tier === "mundial" ? 0.3 : 0.4;
    const chance = clamp(baseChance + (myScore - holderOvr(state, belt.id)) * 0.04 + quality * 0.08, 0.05, 0.8);
    if (rng() < chance) return belt.id;
  }
  return null;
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

  // Sem opção de recusar (lesão): só há o caminho de aceitar.
  if (proposal.refuse.length === 0) accepted = true;
  const options = accepted ? proposal.accept : proposal.refuse;
  const outcome = rollOutcome(rng, options);
  const effect = applySideEffects(state, outcome, rng);
  const seasonBrand = effect.seasonBrand ?? state.brand;
  const ovrBefore = overallOf(previous.attributes);
  const popBefore = previous.popularity;

  // Evolução: o ciclo de 2 anos (perfil + idade) e o efeito da escolha.
  const growth = yearlyGrowth(rng, state.profile, state.age, state.cycle, effect.mode);
  state.cycle = growth.cycle;
  const injuryOvr = effect.injury && proposal.kind !== "lesao" ? effect.injury.ovr : 0;
  const archetype = ARCHETYPES.find((a) => a.id === state.identity.archetypeId)!;
  state.attributes = distributeOvr(
    rng,
    state.attributes,
    growth.delta + (outcome.ovr ?? 0) + injuryOvr,
    archetype.signature,
    effect.focus,
    state.age,
  );
  const ovrAfter = overallOf(state.attributes);
  state.peakOverall = Math.max(state.peakOverall, ovrAfter);

  // Lutas e vitórias.
  let matches = seasonBrand === "japao" ? randInt(rng, 30, 40) : randInt(rng, 38, 52);
  matches = Math.max(1, Math.round(matches * effect.matchesFactor));
  const winRate = clamp(
    0.45 + (ovrBefore - 62) * 0.01 + effect.quality * 0.06 + (rng() - 0.5) * 0.06,
    0.2,
    0.85,
  );
  const wins = Math.round(matches * winRate);

  // O mundo anda: o elenco envelhece, se aposenta, o NXT promove.
  simulateWorld(state, rng);

  // Defesas dos cinturões que você segura: perde quando aparece alguém mais forte.
  const beltsLost: BeltId[] = [];
  const score = contenderScore(state, ovrAfter);
  for (const reign of state.reigns.filter((r) => r.active)) {
    const belt = beltById(reign.beltId);
    const partner = state.tagPartnerId ? findWrestler(state, state.tagPartnerId) : undefined;
    const lostPartner = belt.tier === "duplas" && (!partner || partner.retired);
    const keepChance = clamp(0.6 + (score - bestChallenger(state, belt.id)) * 0.04, 0.2, 0.92);
    const keep = !lostPartner && seasonBrand !== "japao" && rng() < keepChance;
    if (keep) reign.days += 365;
    else {
      endReign(state, reign.beltId, rng, randInt(rng, 30, 330));
      beltsLost.push(reign.beltId);
    }
  }

  // Cinturões do elenco: vagos ganham dono, campeões fracos caem.
  updateChampions(state, rng);

  // Você na disputa: a temporada pode te dar um cinturão.
  const beltWon = seasonTitles(state, rng, ovrAfter, effect.quality);
  if (beltWon) winBelt(state, beltWon, rng);

  // Popularidade: o efeito da escolha, o título, e uma leve volta ao meio (o público esquece).
  const drift = Math.round((50 - state.popularity) * 0.12);
  state.popularity = clamp(
    state.popularity + (outcome.pop ?? 0) + effect.quality * 2 + (beltWon ? 6 : 0) + drift + randInt(rng, -2, 2),
    0,
    100,
  );
  if (state.injuryShield > 0 && proposal.kind !== "fisio") state.injuryShield -= 1;

  // A linha do tempo diz qual lesão foi, quando houve uma.
  const decision =
    proposal.kind === "lesao"
      ? `Lesão: ${proposal.headline}`
      : `${accepted ? "Aceitou" : "Recusou"}: ${outcome.label}` + (effect.injury ? ` · ${effect.injury.name}` : "");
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

  const retiring = state.age >= RETIREMENT_AGE;
  state.lastResult = {
    year: state.year,
    accepted,
    options,
    outcome,
    ovrBefore,
    ovrAfter,
    popBefore,
    popAfter: state.popularity,
    matches,
    wins,
    losses: matches - wins,
    beltWon,
    beltsLost,
    injury: effect.injury?.name ?? null,
    retired: retiring,
  } satisfies YearResult;

  if (retiring) {
    state.retired = true;
    state.proposal = null;
    return state;
  }
  state.age += 1;
  state.year += 1;
  state.proposal = generateProposal(state, rngForYear(state.seed, state.year + 5000));
  state.recentKinds = [...state.recentKinds, state.proposal.kind].slice(-12);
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
  const counts = Object.fromEntries(BELT_TIERS.map((t) => [t.id, 0])) as Record<BeltTier, number>;
  const byBelt = Object.fromEntries(BELTS.map((b) => [b.id, 0])) as Record<BeltId, number>;
  for (const r of state.reigns) {
    counts[beltById(r.beltId).tier] += 1;
    byBelt[r.beltId] += 1;
  }
  const longest = state.reigns.reduce((max, r) => Math.max(max, r.days), 0);
  return { counts, byBelt, longest, total: state.reigns.length };
}

