// Dados fixos da criação do lutador (protótipo Figma "Criação do lutador").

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
  /** Atributos iniciais aos 23 anos. A média dá o OVR de estreia (62). */
  attributes: Attributes;
}

export const ARCHETYPES: Archetype[] = [
  {
    id: "powerhouse",
    name: "Powerhouse",
    description: "Força bruta e golpes de impacto",
    signature: "for",
    attributes: { for: 74, vel: 52, tec: 58, res: 66, car: 60 },
  },
  {
    id: "high-flyer",
    name: "High-Flyer",
    description: "Velocidade e golpes aéreos",
    signature: "vel",
    attributes: { for: 54, vel: 74, tec: 62, res: 56, car: 64 },
  },
  {
    id: "tecnico",
    name: "Técnico",
    description: "Submissões e contra-golpes",
    signature: "tec",
    attributes: { for: 58, vel: 60, tec: 75, res: 62, car: 55 },
  },
  {
    id: "brawler",
    name: "Brawler",
    description: "Briga de rua e resistência",
    signature: "res",
    attributes: { for: 66, vel: 54, tec: 56, res: 72, car: 62 },
  },
];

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
// Carreira: marcas, cinturões e elenco.
// O elenco é provisório e fictício (Rex Calloway vem do protótipo). Quando os
// dados da WWE entrarem pelo banco, eles substituem estas listas no mesmo formato.

export type BrandId = "territorio" | "segunda" | "sexta" | "japao";

export const BRANDS: Record<BrandId, { name: string; mainRoster: boolean }> = {
  territorio: { name: "Território", mainRoster: false },
  segunda: { name: "Segunda Pesada", mainRoster: true },
  sexta: { name: "Sexta Explosiva", mainRoster: true },
  japao: { name: "Turnê no Japão", mainRoster: false },
};

export type BeltId = "territorio" | "nacional" | "duplas" | "mundial";

export interface Belt {
  id: BeltId;
  name: string;
  shortName: string;
  icon: string;
  miniIcon: string;
}

export const BELTS: Belt[] = [
  {
    id: "territorio",
    name: "Campeonato do Território",
    shortName: "Camp. do Território",
    icon: "/figma/belts/territorio.svg",
    miniIcon: "/figma/belts/mini-territorio.svg",
  },
  {
    id: "nacional",
    name: "Campeonato Nacional",
    shortName: "Campeonato Nacional",
    icon: "/figma/belts/nacional.svg",
    miniIcon: "/figma/belts/mini-nacional.svg",
  },
  {
    id: "duplas",
    name: "Campeonato de Duplas",
    shortName: "Camp. de Duplas",
    icon: "/figma/belts/duplas.svg",
    miniIcon: "/figma/belts/mini-duplas.svg",
  },
  {
    id: "mundial",
    name: "Campeonato Mundial",
    shortName: "Campeonato Mundial",
    // O Figma só tem a versão bloqueada; ao conquistar, o tile perde o apagado.
    icon: "/figma/belts/mundial-bloqueado.svg",
    miniIcon: "/figma/belts/mini-nacional.svg",
  },
];

export const LOCKED_WORLD_BELT_ICON = "/figma/belts/mundial-bloqueado.svg";

export interface RosterWrestler {
  id: string;
  name: string;
  overall: number;
}

export const ROSTER: RosterWrestler[] = [
  { id: "rex-calloway", name: "Rex Calloway", overall: 74 },
  { id: "dante-vega", name: "Dante Vega", overall: 82 },
  { id: "marcus-steele", name: "Marcus Steele", overall: 88 },
  { id: "kenji-arata", name: "Kenji Arata", overall: 79 },
  { id: "bruno-ferraz", name: "Bruno Ferraz", overall: 71 },
  { id: "silas-crowe", name: "Silas Crowe", overall: 77 },
  { id: "tommy-blaze", name: "Tommy Blaze", overall: 68 },
  { id: "viktor-hale", name: "Viktor Hale", overall: 85 },
  { id: "jax-mercer", name: "Jax Mercer", overall: 66 },
  { id: "omar-raines", name: "Omar Raines", overall: 80 },
  { id: "leo-santana", name: "Leo Santana", overall: 73 },
  { id: "cole-hardy", name: "Cole Hardy", overall: 69 },
  { id: "ryder-knox", name: "Ryder Knox", overall: 76 },
  { id: "mateo-cruz", name: "Mateo Cruz", overall: 72 },
  { id: "grant-wolfe", name: "Grant Wolfe", overall: 90 },
  { id: "nico-sterling", name: "Nico Sterling", overall: 64 },
];

/** Ano da estreia (a carreira começa na temporada atual). */
export const DEBUT_YEAR = 2026;
export const RETIREMENT_AGE = 60;
export const MAX_FRIENDS = 4;
export const MAX_ENEMIES = 4;
