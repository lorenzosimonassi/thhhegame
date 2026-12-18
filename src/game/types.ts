import type { ArchetypeId, Attributes, BeltId, BrandId } from "./data";

/** O que a tela de criação entrega para começar a carreira. */
export interface FighterIdentity {
  ringName: string;
  nickname: string | null;
  countryCode: string;
  archetypeId: ArchetypeId;
  themeId: string;
}

export type Alignment = "face" | "heel";
export type Focus = "none" | "duplas" | "mundial";

export type ProposalKind =
  | "dupla"
  | "title-shot"
  | "virada"
  | "sem-regras"
  | "troca-marca"
  | "convocacao"
  | "japao"
  | "foco-mundial";

export type OutcomeTone = "good" | "bad" | "neutral";

export interface OutcomeOption {
  id: string;
  label: string;
  /** Chance de 0 a 1. As de um lado somam 1. */
  chance: number;
  tone: OutcomeTone;
}

export interface Proposal {
  kind: ProposalKind;
  category: string;
  headline: string;
  description: string;
  /** Lutador do elenco envolvido (parceiro, campeão, rival). */
  wrestlerId: string | null;
  beltId: BeltId | null;
  targetBrand: BrandId | null;
  accept: OutcomeOption[];
  refuse: OutcomeOption[];
}

export interface Reign {
  beltId: BeltId;
  startYear: number;
  days: number;
  active: boolean;
}

export interface TimelineEntry {
  year: number;
  age: number;
  brand: BrandId;
  overall: number;
  matches: number;
  wins: number;
  losses: number;
  /** Ex.: "Aceitou: Química explosiva". */
  decision: string;
  beltWon: BeltId | null;
}

export interface CareerState {
  seed: number;
  identity: FighterIdentity;
  attributes: Attributes;
  year: number;
  age: number;
  brand: BrandId;
  /** Marca para onde volta depois de um ano no Japão. */
  homeBrand: BrandId;
  alignment: Alignment;
  popularity: number;
  focus: Focus;
  tagPartnerId: string | null;
  friends: string[];
  enemies: string[];
  /** Quem segura cada cinturão: id do elenco ou "player". */
  champions: Record<BeltId, string>;
  reigns: Reign[];
  timeline: TimelineEntry[];
  proposal: Proposal | null;
  /** Ex.: "2026: Aceitou: Química explosiva · +1 OVR". */
  lastSummary: string | null;
  retired: boolean;
}
