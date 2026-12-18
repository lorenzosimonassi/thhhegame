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
