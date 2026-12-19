// Dados fixos da criação do lutador (protótipo Figma "Criação do lutador").

import wweData from "./wwe-roster.json";

export type AttributeKey = "for" | "vel" | "tec" | "res" | "car";

export type Attributes = Record<AttributeKey, number>;

export const ATTRIBUTE_LABELS: Record<AttributeKey, string> = {
  for: "Força",
  vel: "Velocidade",
  tec: "Técnica",
  res: "Resistência",
  car: "Carisma",
};

export interface Country {
  code: string; // sigla exibida na carta (ex.: BRA)
  name: string;
  flag: string; // caminho do SVG em /public
}

export const COUNTRIES: Country[] = [
  { code: "BRA", name: "Brasil", flag: "/figma/flags/bra.svg" },
  { code: "ARG", name: "Argentina", flag: "/figma/flags/arg.svg" },
  { code: "USA", name: "Estados Unidos", flag: "/figma/flags/usa.svg" },
  { code: "MEX", name: "México", flag: "/figma/flags/mex.svg" },
  { code: "CAN", name: "Canadá", flag: "/figma/flags/can.svg" },
  { code: "JPN", name: "Japão", flag: "/figma/flags/jpn.svg" },
  { code: "ENG", name: "Inglaterra", flag: "/figma/flags/eng.svg" },
  { code: "IRL", name: "Irlanda", flag: "/figma/flags/irl.svg" },
  { code: "GER", name: "Alemanha", flag: "/figma/flags/ger.svg" },
  { code: "FRA", name: "França", flag: "/figma/flags/fra.svg" },
  { code: "ITA", name: "Itália", flag: "/figma/flags/ita.svg" },
  { code: "POR", name: "Portugal", flag: "/figma/flags/por.svg" },
  { code: "COL", name: "Colômbia", flag: "/figma/flags/col.svg" },
  { code: "CHI", name: "Chile", flag: "/figma/flags/chi.svg" },
  { code: "PER", name: "Peru", flag: "/figma/flags/per.svg" },
  { code: "SAM", name: "Samoa", flag: "/figma/flags/sam.svg" },
  { code: "NGA", name: "Nigéria", flag: "/figma/flags/nga.svg" },
  { code: "IND", name: "Índia", flag: "/figma/flags/ind.svg" },
];

export type ArchetypeId = "powerhouse" | "high-flyer" | "tecnico" | "brawler";

export interface Archetype {
  id: ArchetypeId;
  name: string;
  description: string;
  /** Atributo em que o arquétipo começa forte. */
  signature: AttributeKey;
}

export const ARCHETYPES: Archetype[] = [
  {
    id: "powerhouse",
    name: "Powerhouse",
    description: "Força bruta e golpes de impacto",
    signature: "for",
  },
  {
    id: "high-flyer",
    name: "High-Flyer",
    description: "Velocidade e golpes aéreos",
    signature: "vel",
  },
  {
    id: "tecnico",
    name: "Técnico",
    description: "Submissões e contra-golpes",
    signature: "tec",
  },
  {
    id: "brawler",
    name: "Brawler",
    description: "Briga de rua e resistência",
    signature: "res",
  },
];

// Estreia: tudo em 50, o arquétipo soma na assinatura e o jogador distribui o resto nos
// outros quatro. A soma é sempre 310, então todo lutador estreia com OVR 62.
export const BASE_ATTRIBUTE = 50;
export const ARCHETYPE_BONUS = 30;
export const CREATION_POINTS = 30;

export const ATTRIBUTE_KEYS = Object.keys(ATTRIBUTE_LABELS) as AttributeKey[];

/** Pontos que o jogador colocou em cada atributo na criação. */
export type AttributePoints = Partial<Attributes>;

/** Atributos de estreia. Pontos na assinatura, negativos ou além do limite são ignorados. */
export function startingAttributes(archetypeId: ArchetypeId, points: AttributePoints): Attributes {
  const { signature } = ARCHETYPES.find((a) => a.id === archetypeId)!;
  let left = CREATION_POINTS;
  const attributes = {} as Attributes;
  for (const key of ATTRIBUTE_KEYS) {
    const spent = key === signature ? 0 : Math.min(left, Math.max(0, Math.floor(points[key] ?? 0)));
    left -= spent;
    attributes[key] = BASE_ATTRIBUTE + spent + (key === signature ? ARCHETYPE_BONUS : 0);
  }
  return attributes;
}

export interface EntranceTheme {
  id: string;
  title: string;
  genre: string;
}

// Faixas provisórias do protótipo; os arquivos de áudio entram no final.
export const ENTRANCE_THEMES: EntranceTheme[] = [
  { id: "thunder-gate", title: "Thunder Gate", genre: "Rock pesado" },
  { id: "neon-collapse", title: "Neon Collapse", genre: "Industrial" },
  { id: "last-bell", title: "Last Bell", genre: "Rap" },
  { id: "concrete-crown", title: "Concrete Crown", genre: "Metal" },
];

export const DEBUT_AGE = 23;

export function overallOf(attributes: Attributes): number {
  const values = Object.values(attributes);
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

// ---------------------------------------------------------------------------
// Carreira: marcas, cinturões e elenco da WWE.
// O elenco vem de src/game/wwe-roster.json, gerado por `npm run data:wwe`
// (Wikipédia + WWE.com). Só a divisão masculina de Raw, SmackDown e NXT.

/** Os três shows da WWE. */
export type BrandId = "nxt" | "raw" | "smackdown";

export const BRANDS: Record<BrandId, { name: string; mainRoster: boolean }> = {
  nxt: { name: "NXT", mainRoster: false },
  raw: { name: "Raw", mainRoster: true },
  smackdown: { name: "SmackDown", mainRoster: true },
};

/** Nível do cinturão. Cada marca tem o seu cinturão de cada nível. */
export type BeltTier = "nxt" | "secundario" | "duplas" | "mundial";

export const BELT_TIERS: { id: BeltTier; label: string; icon: string }[] = [
  { id: "nxt", label: "NXT", icon: "/figma/belts/territorio.svg" },
  { id: "secundario", label: "Secundário", icon: "/figma/belts/nacional.svg" },
  { id: "duplas", label: "Duplas", icon: "/figma/belts/duplas.svg" },
  { id: "mundial", label: "Mundial", icon: "/figma/belts/mundial-bloqueado.svg" },
];

export type BeltId =
  | "nxt-championship"
  | "nxt-north-american"
  | "nxt-tag-team"
  | "intercontinental"
  | "world-tag-team"
  | "world-heavyweight"
  | "united-states"
  | "wwe-tag-team"
  | "undisputed-wwe";

export interface Belt {
  id: BeltId;
  name: string;
  shortName: string;
  tier: BeltTier;
  brand: BrandId;
  /** Foto do cinturão no WWE.com (16:9); `icon` é o desenho do Figma, usado se ela falhar. */
  image: string | null;
  icon: string;
}

const BELT_LIST: Omit<Belt, "image" | "icon">[] = [
  { id: "nxt-championship", name: "NXT Championship", shortName: "NXT", tier: "nxt", brand: "nxt" },
  { id: "nxt-north-american", name: "NXT North American Championship", shortName: "North American", tier: "secundario", brand: "nxt" },
  { id: "nxt-tag-team", name: "NXT Tag Team Championship", shortName: "NXT Tag Team", tier: "duplas", brand: "nxt" },
  { id: "intercontinental", name: "Intercontinental Championship", shortName: "Intercontinental", tier: "secundario", brand: "raw" },
  { id: "world-tag-team", name: "World Tag Team Championship", shortName: "World Tag Team", tier: "duplas", brand: "raw" },
  { id: "world-heavyweight", name: "World Heavyweight Championship", shortName: "World Heavyweight", tier: "mundial", brand: "raw" },
  { id: "united-states", name: "United States Championship", shortName: "United States", tier: "secundario", brand: "smackdown" },
  { id: "wwe-tag-team", name: "WWE Tag Team Championship", shortName: "WWE Tag Team", tier: "duplas", brand: "smackdown" },
  { id: "undisputed-wwe", name: "Undisputed WWE Championship", shortName: "Undisputed WWE", tier: "mundial", brand: "smackdown" },
];

const BELT_IMAGES = wweData.beltImages as Partial<Record<BeltId, string>>;

export const BELTS: Belt[] = BELT_LIST.map((b) => ({
  ...b,
  image: BELT_IMAGES[b.id] ?? null,
  icon: BELT_TIERS.find((t) => t.id === b.tier)!.icon,
}));

export function beltById(id: BeltId): Belt {
  return BELTS.find((b) => b.id === id)!;
}

/** O cinturão de um nível na marca, ou null (ex.: não há Mundial no NXT). */
export function beltFor(brand: BrandId, tier: BeltTier): Belt | null {
  return BELTS.find((b) => b.brand === brand && b.tier === tier) ?? null;
}

export interface RosterWrestler {
  id: string;
  name: string;
  brand: BrandId;
  overall: number;
  photo: string | null;
  birthYear: number | null;
}

export const ROSTER: RosterWrestler[] = wweData.wrestlers.map((w) => ({
  id: w.id,
  name: w.name,
  brand: w.brand as RosterWrestler["brand"],
  overall: w.overall,
  photo: w.photo,
  birthYear: w.birthYear ?? null,
}));

/** Campeões reais no dia em que os dados foram gerados. Duplas têm dois ids. */
export const REAL_CHAMPIONS = wweData.champions as Record<BeltId, string[]>;

export const ROSTER_DATE = wweData.generatedAt;

/** Ano da estreia (a carreira começa na temporada atual). */
export const DEBUT_YEAR = 2026;
export const RETIREMENT_AGE = 60;
export const MAX_FRIENDS = 4;
export const MAX_ENEMIES = 4;
