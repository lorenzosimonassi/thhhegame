import {
  ARCHETYPES,
  ATTRIBUTE_KEYS,
  BELTS,
  BELT_TIERS,
  DEBUT_AGE,
  DEBUT_YEAR,
  REAL_CHAMPIONS,
  RETIREMENT_AGE,
  beltById,
  beltFor,
  overallOf,
  startingAttributes,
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
import { buildMatch, defaultFinisher } from "./match";
import { TV_TIME_HIGH, TV_TIME_LOW, ringEdge, scalePopularity } from "./perks";
import { buildInitiative, canAnnounceFarewell, canTakeInitiative, generateProposal } from "./proposals";
import { addEnemy, addFriend, bondOf, evolveRelations, forget, friendsInShow, randomFriend, relationPerks } from "./relations";
import { clamp, randInt, rngForYear, type Rng } from "./rng";
import { themeById } from "./themes";
import type { CareerAction, CareerState, FighterIdentity, Focus, OutcomeOption, TitleEvent, YearResult } from "./types";
import {
  activeIn,
  brandRank,
  holderName,
  contenderScore,
  findWrestler,
  focusTier,
  holdsBelt,
  initialRoster,
  passBelt,
  updateChampions,
  wrestlerName,
  wrestlerOverall,
} from "./world";

export function createCareer(identity: FighterIdentity, seed: number): CareerState {
  const attributes = startingAttributes(identity.archetypeId, identity.points);
  const state: CareerState = {
    seed,
    identity,
    themeId: identity.themeId,
    themeOffer: false,
    profile: rollProfile(rngForYear(seed, -2)),
    cycle: null,
    peakOverall: overallOf(attributes),
    attributes,
    year: DEBUT_YEAR,
    age: DEBUT_AGE,
    brand: "nxt",
    alignment: "face",
    popularity: 20,
    focus: "none",
    tagPartnerId: null,
    friends: [],
    enemies: [],
    bonds: {},
    finisher: defaultFinisher(identity.archetypeId),
    brandSince: DEBUT_YEAR,
    titleShot: null,
    lastInitiative: null,
    yearEvents: [],
    faction: null,
    news: [],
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
    peakAge: DEBUT_AGE,
    briefcase: null,
    nxtRefusals: 0,
    farewell: null,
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

/**
 * Tempo de TV: a torcida decide quem a empresa põe para evoluir. Popularidade alta melhora o
 * sorteio do ciclo e baixa piora. No NXT ninguém tem torcida ainda, então não pune.
 */
function spotlight(mode: RollMode, popularity: number, brand: BrandId): RollMode {
  const push = popularity >= TV_TIME_HIGH ? 1 : popularity < TV_TIME_LOW && brand !== "nxt" ? -1 : 0;
  const total = push + (mode === "advantage" ? 1 : mode === "disadvantage" ? -1 : 0);
  return total > 0 ? "advantage" : total < 0 ? "disadvantage" : "normal";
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
}

/** Ao trocar de show, os cinturões do show antigo ficam para trás. */
function moveToShow(state: CareerState, rng: Rng, target: BrandId) {
  for (const belt of BELTS.filter((b) => b.brand !== target)) {
    if (holdsBelt(state, belt.id)) endReign(state, belt.id, rng, randInt(rng, 30, 200), 0, "left");
  }
  if (state.brand !== target) state.brandSince = state.year;
  state.brand = target;
  // Parceiro de dupla que fica no outro show: a dupla acaba (a amizade continua).
  const partner = state.tagPartnerId ? findWrestler(state, state.tagPartnerId) : undefined;
  if (partner && partner.brand !== target) {
    state.news.push(`A dupla com ${partner.name} acabou: vocês ficaram em shows diferentes.`);
    state.tagPartnerId = null;
    if (state.focus === "duplas") state.focus = "none";
  }
}

/** Primeiro cinturão do show que ainda dá para disputar: o do foco, senão o mais alto. */
function rewardShot(state: CareerState): BeltId | null {
  const focus = focusTier(state);
  const tiers: BeltTier[] = [...(focus && focus !== "duplas" ? [focus] : []), "mundial", "nxt", "secundario"];
  for (const tier of tiers) {
    const belt = beltFor(state.brand, tier);
    if (belt && !holdsBelt(state, belt.id) && state.champions[belt.id].length > 0) return belt.id;
  }
  return null;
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
    case "musculacao:forte":
      effect.focus = ["for", "res"];
      break;
    case "lifestyle:renovado":
      effect.focus = ["res", "vel"];
      break;
    case "artes-marciais:arsenal":
      effect.focus = ["tec", "for"];
      break;
    case "clamor:cede":
      state.titleShot = p.beltId;
      break;
    case "tecnica:melhora":
      effect.focus = ["tec", "vel"];
      break;
    case "promo:aprende":
    case "promo:natural":
    case "manager:voz":
    case "figurino:iconico":
    case "entrada:arena":
    case "gimmick:icone":
      effect.focus = ["car"];
      break;
    case "manager:topo":
      effect.focus = ["car"];
      effect.mode = "advantage";
      break;
    case "moveset:marca":
    case "moveset:refina":
    case "academia:lota":
      effect.focus = ["tec", "vel"];
      break;
    case "familia:casa":
    case "familia:cuida":
      effect.matchesFactor = 0.7;
      break;
    case "familia:homenagem":
      effect.mode = "advantage";
      break;
    case "luta-titulo:vence":
      // A luta marcada acontece no primeiro grande evento do ano.
      winBelt(state, p.beltId!, rng, 60, "luta");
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
    case "carga:sumido":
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
    case "vaias:recomeco":
    case "vaias:perdido":
    case "troca-marca:destaque":
    case "troca-marca:perdido":
      moveToShow(state, rng, p.targetBrand!);
      break;
    case "convocacao:estreia":
    case "convocacao:sofre":
      // Quem sobe do NXT deixa os cinturões do NXT para trás.
      moveToShow(state, rng, p.targetBrand!);
      state.themeOffer = true;
      effect.mode = outcome.id === "estreia" ? "advantage" : "normal";
      break;
    case "japao:evolui":
      effect.focus = ["tec", "res"];
      effect.mode = "advantage";
      effect.matchesFactor = 0.75;
      break;
    case "japao:esquecido":
      effect.matchesFactor = 0.75;
      break;
    case "mitb:maleta":
      state.briefcase = state.year;
      break;
    case "dupla:quimica":
      state.tagPartnerId = who;
      addFriend(state, who!, 2);
      if (state.focus === "none") state.focus = "duplas";
      break;
    case "dupla:traicao":
    case "dupla:magoa":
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
    case "troca-marca:lider": {
      // Líder do vestiário: alguém do show vira seu amigo.
      const pool = activeIn(state, state.brand).filter((w) => !state.friends.includes(w.id) && !state.enemies.includes(w.id));
      if (pool.length > 0) addFriend(state, pool[Math.floor(rng() * pool.length)].id);
      break;
    }

    // --- Eventos
    case "rumble:vence":
    case "empresa-rival:recompensa":
      state.titleShot = p.kind === "rumble" ? p.beltId : rewardShot(state);
      break;
    case "torneio:coroado":
      effect.mode = "advantage";
      if (state.brand === "nxt") state.titleShot = beltFor("nxt", "secundario")?.id ?? null;
      break;
    case "lenda:tocha":
      effect.mode = "advantage";
      break;
    case "comentarista:voz":
      effect.focus = ["car"];
      break;
    case "patrocinio:agenda":
      effect.matchesFactor = 0.85;
      break;
    case "cirurgia:opera":
      effect.matchesFactor = 0.5;
      state.injuryShield = 4;
      break;
    case "cirurgia:lesao":
    case "emboscada:lesao":
      effect.injury = rollInjury(rng);
      break;

    // --- Relações
    case "aposta:vence":
      forget(state, who!);
      break;
    case "aposta:perde":
      moveToShow(state, rng, p.targetBrand!);
      break;
    case "emboscada:revide":
    case "tregua:armadilha":
    case "paz:recusa":
      addEnemy(state, who!);
      break;
    case "tregua:amigos":
    case "paz:amigos":
      addFriend(state, who!);
      break;
    case "tregua:fria":
    case "paz:fria":
      forget(state, who!);
      break;
    case "ajuda-amigo:gratidao":
    case "ajuda-amigo:salva":
      addFriend(state, who!);
      break;
    case "ajuda-amigo:magoa":
      weakenFriendship(state, who!);
      break;

    // --- Recuperação
    case "reinvencao:renasce":
    case "reinvencao:volta":
    case "reinvencao:folego":
      effect.focus = ["tec", "res"];
      effect.mode = "advantage";
      break;
    case "reinvencao:lento":
    case "reinvencao:estranho":
      effect.focus = ["tec", "res"];
      break;

    // --- Sua facção
    case "criar-faccao:funda":
    case "criar-faccao:piada": {
      const founders = outcome.id === "funda" ? friendsInShow(state).slice(0, 2) : [];
      state.faction = { name: p.factionName!, founded: state.year, members: founders };
      for (const id of founders) addFriend(state, id);
      break;
    }
    case "recruta:leal":
      addFriend(state, who!, 2);
      if (state.faction && state.friends.includes(who!)) state.faction.members.push(who!);
      break;
    case "recruta:espiao":
      addEnemy(state, who!, 2);
      break;
    case "recruta:magoa":
      addEnemy(state, who!);
      break;
    case "motim:limpa":
      addEnemy(state, who!);
      for (const id of state.faction?.members ?? []) addFriend(state, id);
      break;
    case "motim:racha": {
      addEnemy(state, who!);
      const other = state.faction?.members[0];
      if (other) addEnemy(state, other);
      break;
    }
    case "motim:reconcilia":
      addFriend(state, who!);
      break;
    case "motim:golpe":
      addEnemy(state, who!, 3);
      effect.mode = "disadvantage";
      break;

    // --- Despedida
    case "despedida:comove":
    case "despedida:surpresa":
      state.farewell = { rivalId: who!, result: null };
      // Amigo escolhido continua amigo; os outros viram a última rivalidade.
      if (!state.friends.includes(who!)) addEnemy(state, who!, 2);
      break;
    case "ultima-luta:vence":
      state.farewell = { rivalId: who!, result: "venceu" };
      break;
    case "ultima-luta:perde":
      state.farewell = { rivalId: who!, result: "perdeu" };
      break;
    case "ultima-luta:tocha":
      state.farewell = { rivalId: who!, result: "tocha" };
      break;

    // --- Iniciativas
    case "trair:choque":
      addEnemy(state, who!, 3);
      state.alignment = "heel";
      effect.mode = "advantage";
      if (p.beltId) state.titleShot = p.beltId;
      break;
    case "trair:isolado": {
      addEnemy(state, who!, 3);
      // Outro amigo se afasta de você.
      const other = randomFriend(state, rng);
      if (other) forget(state, other);
      effect.mode = "disadvantage";
      break;
    }
    case "provocar:pega":
      addEnemy(state, who!, 2);
      if (p.beltId) state.titleShot = p.beltId;
      break;
    case "provocar:humilhado":
      addEnemy(state, who!);
      break;
    case "transferencia:aprovada":
      if (state.brand === "nxt") state.themeOffer = true;
      moveToShow(state, rng, p.targetBrand!);
      break;
  }
  if (effect.injury) effect.matchesFactor *= 1 - effect.injury.matchesLost;
  return effect;
}

function weakenFriendship(state: CareerState, id: string) {
  const bond = state.bonds[id] ?? 1;
  if (bond <= 1) forget(state, id);
  else state.bonds[id] = bond - 1;
}

// ---------------------------------------------------------------------------
// Cinturões do jogador.

/** Anota um momento de cinturão. Os dias só andam para a frente: a ordem é a do acontecimento. */
function logTitle(state: CareerState, event: Omit<TitleEvent, "day">, day: number) {
  const last = state.yearEvents.at(-1)?.day ?? -1;
  state.yearEvents.push({ ...event, day: Math.min(364, Math.max(day, last + 4)) });
}

function winBelt(state: CareerState, belt: BeltId, rng: Rng, day: number, how: TitleEvent["how"]) {
  const previous = state.champions[belt].filter((id) => id !== "player");
  logTitle(state, { beltId: belt, type: "won", how, opponent: previous.length > 0 ? holderName(state, previous) : null }, day);
  const { tier } = beltById(belt);
  const tag = tier === "duplas";
  // Primeiro título mundial: a produção quer uma entrada à altura.
  if (tier === "mundial" && !state.reigns.some((r) => beltById(r.beltId).tier === "mundial")) state.themeOffer = true;
  state.champions[belt] = tag && state.tagPartnerId ? ["player", state.tagPartnerId] : ["player"];
  state.reigns.push({ beltId: belt, startYear: state.year, days: randInt(rng, 5, SEGMENT_DAYS), active: true, shield: how === "temporada" ? 0 : SHIELD_SEGMENTS });
}

function endReign(
  state: CareerState,
  belt: BeltId,
  rng: Rng,
  extraDays: number,
  day: number,
  type: "lost" | "left",
) {
  const reign = state.reigns.find((r) => r.beltId === belt && r.active);
  if (reign) {
    reign.days += extraDays;
    reign.active = false;
  }
  passBelt(state, rng, belt);
  logTitle(state, { beltId: belt, type, opponent: holderName(state, state.champions[belt]) }, day);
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

/** Etapas da temporada, cada uma com defesas e disputas: dá para ganhar, perder e reconquistar no mesmo ano. */
const SEGMENTS = 6;
const SEGMENT_DAYS = 60;

/** Quem ganha na luta especial ou no cash-in segura o cinturão até o fim da temporada. */
const SHIELD_SEGMENTS = 6;

/**
 * Chance de defender o cinturão numa etapa. Campeão mais forte que o desafiante segura
 * mais. Reinado de um ano é uma conquista possível; depois dele, o desgaste cresce rápido.
 */
function keepChance(score: number, challenger: number, days: number): number {
  const base = clamp(0.65 + (score - challenger) * 0.012, 0.5, 0.81);
  return base * (1 - clamp((days - 365) / 900, 0, 0.5));
}

/** Até que posição do ranking da marca dá para disputar cada nível. */
const CONTENTION: Record<BeltTier, number> = { mundial: 3, nxt: 3, secundario: 8, duplas: 10 };

/**
 * A temporada decide os cinturões: estar no topo da marca te coloca na disputa,
 * e a chance cresce com a diferença entre você e o campeão.
 */
function seasonTitles(state: CareerState, rng: Rng, overall: number, quality: number): BeltId | null {
  const brand = state.brand;
  const score = contenderScore(state, overall);
  const rank = brandRank(state, overall);
  const partner = state.tagPartnerId ? findWrestler(state, state.tagPartnerId) : undefined;
  // O foco passa na frente; os outros níveis ficam em segundo plano.
  const focus = focusTier(state);
  const order: BeltTier[] = ["mundial", "nxt", "secundario", "duplas"];
  if (focus) order.sort((a, b) => Number(b === focus) - Number(a === focus));
  const tagBonus = relationPerks(state).tagBonus;

  for (const tier of order) {
    const belt = beltFor(brand, tier);
    if (!belt || holdsBelt(state, belt.id)) continue;
    let myScore = score;
    let myRank = rank;
    if (tier === "duplas") {
      if (!partner || partner.retired || partner.brand !== brand) continue;
      myScore = (score + partner.overall) / 2 + tagBonus;
      myRank = activeIn(state, brand).filter((w) => w.overall > myScore).length + 1;
    }
    const focused = focus === tier;
    // Veterano: a experiência e o nome ainda valem cinturão secundário e de duplas.
    const veteran = state.age >= 35 && (tier === "secundario" || tier === "duplas");
    const window = CONTENTION[tier] + (focused ? 3 : 0) + (veteran ? 3 : 0);
    if (myRank > window) continue;
    const baseChance =
      (tier === "mundial" ? 0.22 : 0.3) * (focus === null ? 1 : focused ? 1.3 : 0.6) + (veteran ? 0.05 : 0);
    const yearly = clamp(
      baseChance + (myScore - holderOvr(state, belt.id)) * 0.025 * (veteran ? 0.6 : 1) + quality * 0.08,
      0.05,
      0.8,
    );
    // A temporada tem várias chances (uma por etapa): a do ano se divide entre elas.
    if (rng() < 1 - (1 - yearly) ** (1 / SEGMENTS)) return belt.id;
  }
  return null;
}

function formatOvrChange(delta: number): string {
  if (delta > 0) return `+${delta} OVR`;
  if (delta < 0) return `−${Math.abs(delta)} OVR`;
  return "OVR estável";
}

/** Sorteia a próxima proposta e anota o tipo, para não repetir. */
function nextProposal(state: CareerState, rng: Rng) {
  state.proposal = generateProposal(state, rng);
  if (state.proposal.kind === "entrada") state.themeOffer = false;
  // A luta garantida vira esta proposta (ou se perde, se o cinturão já não está ao alcance).
  state.titleShot = null;
  state.recentKinds = [...state.recentKinds, state.proposal.kind].slice(-12);
}

/**
 * Resolve a proposta do ano e simula a temporada inteira.
 * `themeId`: a música escolhida, quando a proposta é de entrada nova.
 * Não altera o estado recebido: devolve um novo.
 */
export function resolveYear(previous: CareerState, accepted: boolean, themeId?: string): CareerState {
  return playYear(previous, accepted, themeId, null);
}

/**
 * Iniciativa: você age por conta própria (trair, provocar, fazer as pazes, pedir
 * transferência). A proposta do ano fica para trás e a temporada é simulada.
 */
export function takeAction(previous: CareerState, action: CareerAction): CareerState {
  const allowed = action.type === "despedida" ? canAnnounceFarewell(previous) : canTakeInitiative(previous);
  if (!allowed) return previous;
  const proposal = buildInitiative(previous, action);
  return proposal ? playYear(previous, true, undefined, proposal) : previous;
}

/** Foco da temporada: escolha livre, vale para as próximas disputas. */
export function setFocus(previous: CareerState, focus: Focus): CareerState {
  if (previous.retired || previous.focus === focus) return previous;
  return { ...previous, focus };
}

function playYear(
  previous: CareerState,
  accepted: boolean,
  themeId: string | undefined,
  action: CareerState["proposal"],
): CareerState {
  if (previous.retired || !previous.proposal) return previous;
  const state: CareerState = structuredClone(previous);
  const rng = rngForYear(state.seed, state.year);
  if (action) {
    state.proposal = action;
    state.lastInitiative = state.year;
  }
  const proposal = state.proposal!;
  // Recusar a convocação, ou passar por cima dela com uma iniciativa, gasta a sua única chance de adiar.
  if (previous.proposal.kind === "convocacao" && previous.proposal.refuse.length > 0 && (action || !accepted)) state.nxtRefusals += 1;

  // Sem opção de recusar (lesão, segunda convocação): só há o caminho de aceitar.
  if (proposal.refuse.length === 0) accepted = true;
  const options = accepted ? proposal.accept : proposal.refuse;
  const outcome = rollOutcome(rng, options);
  // Luta especial: o roteiro sai antes do cinturão trocar de mãos (com os campeões de agora).
  const match =
    proposal.kind === "luta-titulo" && accepted
      ? buildMatch(state, rngForYear(state.seed, state.year + 7000), proposal.beltId!, outcome.id === "vence", proposal.accept[0].chance)
      : null;
  const newTheme =
    accepted && proposal.themeIds ? (proposal.themeIds.find((id) => id === themeId) ?? proposal.themeIds[0]) : null;
  if (newTheme) state.themeId = newTheme;
  // Finalizador novo: aceitou, é ele que fecha as lutas (mesmo que ainda não encaixe).
  if (accepted && proposal.finisher) state.finisher = proposal.finisher;
  const effect = applySideEffects(state, outcome, rng);
  const ovrBefore = overallOf(previous.attributes);
  const popBefore = previous.popularity;

  // Evolução: o ciclo de 2 anos (perfil + idade) e o efeito da escolha.
  const growth = yearlyGrowth(rng, state.profile, state.age, state.cycle, spotlight(effect.mode, popBefore, previous.brand));
  state.cycle = growth.cycle;
  // Experiência segura a queda: muito abaixo do próprio ápice, a idade tira no máximo 1 por ano.
  if (growth.delta < -1 && overallOf(previous.attributes) <= state.peakOverall - 15) growth.delta = -1;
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
  if (ovrAfter > state.peakOverall) {
    state.peakOverall = ovrAfter;
    state.peakAge = state.age;
  }

  // Lutas e vitórias.
  let matches = randInt(rng, 38, 52);
  matches = Math.max(1, Math.round(matches * effect.matchesFactor));
  const perks = relationPerks(state);
  const winRate = clamp(
    0.45 +
      (ovrBefore - 62) * 0.01 +
      ringEdge(previous.attributes) * 0.005 +
      effect.quality * 0.06 +
      perks.winBonus +
      (rng() - 0.5) * 0.06,
    0.2,
    0.85,
  );
  const wins = Math.round(matches * winRate);


  // A temporada em etapas: defesas dos seus cinturões, depois as suas disputas.
  const beltsLost: BeltId[] = [];
  const score = contenderScore(state, ovrAfter);
  // Suspenso ou machucado quase o ano todo: fica fora da disputa.
  const contending = effect.matchesFactor >= 0.4;
  // Dias do calendário: sorteio à parte, para não mexer nos resultados da temporada.
  const days = rngForYear(state.seed, state.year + 13000);
  for (let segment = 0; segment < SEGMENTS; segment++) {
    const start = segment * SEGMENT_DAYS;
    for (const reign of state.reigns.filter((r) => r.active)) {
      const belt = beltById(reign.beltId);
      const partner = state.tagPartnerId ? findWrestler(state, state.tagPartnerId) : undefined;
      const lostPartner = belt.tier === "duplas" && (!partner || partner.retired);
      // Fora quase o ano todo (lesão, suspensão): o cinturão fica vago e vai para outro.
      const defends = rng() < keepChance(score, bestChallenger(state, belt.id), reign.days);
      const keep = !lostPartner && contending && (defends || reign.shield > 0);
      if (reign.shield > 0) reign.shield -= 1;
      if (keep) reign.days += SEGMENT_DAYS;
      else {
        endReign(state, reign.beltId, rng, randInt(rng, 10, SEGMENT_DAYS - 10), start + randInt(days, 5, SEGMENT_DAYS - 5), "lost");
        beltsLost.push(reign.beltId);
      }
    }
    // Cinturões do elenco: vagos ganham dono, campeões fracos caem (uma vez por ano).
    if (segment === 0) updateChampions(state, rng);
    if (!contending) continue;
    const won = seasonTitles(state, rng, ovrAfter, effect.quality);
    if (won) winBelt(state, won, rng, start + randInt(days, 8, SEGMENT_DAYS - 2), "temporada");
  }
  const titleEvents = state.yearEvents;
  state.yearEvents = [];
  // Tudo que você conquistou no ano, cash-in incluído.
  const beltsWon = state.reigns.filter((r) => r.startYear === state.year).map((r) => r.beltId);

  // Popularidade: o efeito da escolha, o título, e a volta ao meio. O público esquece rápido
  // de quem está no alto sem novidade (nem título, nem uma escolha que deu certo).
  const fresh = beltsWon.length > 0 || effect.quality > 0;
  const fade = state.popularity <= 50 ? 0.12 : fresh ? 0.1 : 0.18;
  const drift = Math.round((50 - state.popularity) * fade);
  // O `pop` do desfecho já vem com o carisma aplicado (é o número que a tela mostrou).
  const charisma = previous.attributes.car;
  // Título sozinho rende pouco: quem enche a arena são as suas escolhas.
  const buzz = scalePopularity(Math.min(2, beltsWon.length), charisma);
  state.popularity = clamp(
    state.popularity + (outcome.pop ?? 0) + buzz + perks.popBonus + drift + randInt(rng, -2, 2),
    0,
    100,
  );
  if (state.injuryShield > 0 && proposal.kind !== "fisio" && proposal.kind !== "cirurgia") state.injuryShield -= 1;
  // As relações andam: no mesmo show se aproximam, longe esfriam.
  const social = rngForYear(state.seed, state.year + 15000);
  for (const id of evolveRelations(state, social)) {
    state.news.push(`Você e ${wrestlerName(state, id)} se afastaram.`);
  }
  // Facção: quem tem pouco vínculo pode trair.
  if (state.faction) {
    for (const id of [...state.faction.members]) {
      const bond = bondOf(state, id);
      if (social() < (bond >= 3 ? 0.03 : bond === 2 ? 0.07 : 0.12)) {
        addEnemy(state, id, 2);
        state.news.push(`${wrestlerName(state, id)} traiu ${state.faction.name} e te atacou pelas costas!`);
      }
    }
  }

  // A linha do tempo diz qual lesão foi, quando houve uma.
  const decision =
    proposal.kind === "lesao"
      ? `Lesão: ${proposal.headline}`
      : `${proposal.initiative ? "Iniciativa" : accepted ? "Aceitou" : "Recusou"}: ${outcome.label}` +
        (accepted && proposal.finisher ? ` · ${proposal.finisher}` : "") +
        (newTheme ? ` · ♪ ${themeById(newTheme).title}` : "") + (effect.injury ? ` · ${effect.injury.name}` : "");
  state.timeline.push({
    year: state.year,
    age: state.age,
    brand: state.brand,
    overall: ovrAfter,
    matches,
    wins,
    losses: matches - wins,
    decision,
    kind: proposal.kind,
    outcomeId: outcome.id,
    tone: outcome.tone,
    wrestlerId: proposal.wrestlerId,
    ovrDelta: ovrAfter - ovrBefore,
    popDelta: state.popularity - popBefore,
    injury: effect.injury?.name ?? null,
    news: [...state.news],
    beltsWon,
    titleEvents,
  });
  state.lastSummary = `${state.year}: ${decision} · ${formatOvrChange(ovrAfter - ovrBefore)}`;
  // A maleta vale por duas temporadas depois de conquistada.
  const briefcaseWon = state.briefcase === state.year;
  if (state.briefcase !== null && state.year - state.briefcase >= 2) state.briefcase = null;

  const retiring = state.age >= RETIREMENT_AGE || proposal.kind === "ultima-luta";
  state.lastResult = {
    kind: "season",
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
    beltsWon,
    beltsLost,
    titleEvents,
    news: [...state.news],
    briefcaseWon,
    match,
    injury: effect.injury?.name ?? null,
    retired: retiring,
  } satisfies YearResult;

  state.news = [];

  if (retiring) {
    state.retired = true;
    state.proposal = null;
    return state;
  }
  state.age += 1;
  state.year += 1;
  nextProposal(state, rngForYear(state.seed, state.year + 5000));
  return state;
}

// ---------------------------------------------------------------------------
// Money in the Bank: com a maleta, você escolhe um cinturão e tenta roubá-lo.

export const CASH_IN_CHANCE = 0.85;

/** Último ano em que a maleta ainda pode ser usada. */
export function briefcaseDeadline(state: CareerState): number | null {
  return state.briefcase === null ? null : state.briefcase + 2;
}

/** Cinturões do seu show que dá para atacar com a maleta. */
export function cashInTargets(state: CareerState): BeltId[] {
  if (state.briefcase === null || state.retired) return [];
  const partner = state.tagPartnerId ? findWrestler(state, state.tagPartnerId) : undefined;
  return BELTS.filter(
    (b) =>
      b.brand === state.brand &&
      !holdsBelt(state, b.id) &&
      (b.tier !== "duplas" || (partner && !partner.retired && partner.brand === state.brand)),
  ).map((b) => b.id);
}

/** Usa a maleta: 85% de chance de sair com o cinturão. Não avança o ano. */
export function cashIn(previous: CareerState, belt: BeltId): CareerState {
  if (!cashInTargets(previous).includes(belt)) return previous;
  const state: CareerState = structuredClone(previous);
  const rng = rngForYear(state.seed, state.year + 9000);
  const options: OutcomeOption[] = [
    { id: "rouba", label: "Rouba o cinturão", chance: CASH_IN_CHANCE, tone: "good", pop: scalePopularity(5, state.attributes.car) },
    { id: "falha", label: "O campeão escapa", chance: 1 - CASH_IN_CHANCE, tone: "bad", pop: -4 },
  ];
  const outcome = rollOutcome(rng, options);
  const ovr = overallOf(state.attributes);
  const popBefore = state.popularity;
  state.briefcase = null;
  const won = outcome.id === "rouba";
  if (won) winBelt(state, belt, rng, randInt(rng, 5, 40), "cashin");
  state.popularity = clamp(state.popularity + (outcome.pop ?? 0), 0, 100);
  // A luta marcada era por este cinturão: agora ele é seu, então a diretoria propõe outra coisa.
  if (won && state.proposal?.kind === "luta-titulo" && state.proposal.beltId === belt) {
    state.recentKinds = state.recentKinds.slice(0, -1);
    nextProposal(state, rngForYear(state.seed, state.year + 11000));
  }
  state.lastResult = {
    kind: "cashin",
    year: state.year,
    accepted: true,
    options,
    outcome,
    ovrBefore: ovr,
    ovrAfter: ovr,
    popBefore,
    popAfter: state.popularity,
    matches: 1,
    wins: won ? 1 : 0,
    losses: won ? 0 : 1,
    beltsWon: won ? [belt] : [],
    beltsLost: [],
    titleEvents: won ? state.yearEvents.slice(-1) : [],
    news: [],
    briefcaseWon: false,
    match: null,
    injury: null,
    retired: false,
  };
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


export const HOF_WORLD_TITLES = 3;
/** Reinados no main roster: os do NXT não contam para o Hall. */
export const HOF_REIGNS = 12;

/** Hall da Fama: precisa de títulos mundiais, de um ápice enorme, ou de muitos reinados no main roster. */
export function careerLegacy(state: CareerState) {
  const stats = reignStats(state);
  const world = stats.counts.mundial;
  const reasons: string[] = [];
  if (world >= HOF_WORLD_TITLES) reasons.push(`${world}× campeão mundial`);
  else if (world >= 1 && state.peakOverall >= 91) reasons.push(`campeão mundial com ápice de ${state.peakOverall}`);
  if (state.peakOverall >= 95) reasons.push(`ápice de ${state.peakOverall} de OVR`);
  const mainReigns = state.reigns.filter((r) => beltById(r.beltId).brand !== "nxt").length;
  if (mainReigns >= HOF_REIGNS) reasons.push(`${mainReigns} reinados no main roster`);
  const titles = BELTS.filter((b) => stats.byBelt[b.id] > 0)
    .map((b) => ({ belt: b, count: stats.byBelt[b.id] }))
    .sort((a, b) => b.count - a.count);
  return {
    hallOfFame: reasons.length > 0,
    reasons,
    peakOverall: state.peakOverall,
    peakAge: state.peakAge,
    peakYear: DEBUT_YEAR + (state.peakAge - DEBUT_AGE),
    titles,
    totalReigns: stats.total,
    longestReign: stats.longest,
  };
}
