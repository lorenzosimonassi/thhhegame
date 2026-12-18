import type { ArchetypeId, Attributes, BeltId, BrandId } from "./data";
import type { DevelopmentCycle, DevelopmentProfile } from "./development";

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

/** Propostas de gestão de carreira (nada de "luta contra fulano"). */
export type ProposalKind =
  | "virada"
  | "suco"
  | "treino"
  | "tecnica"
  | "promo"
  | "fisio"
  | "gimmick"
  | "podcast"
  | "hollywood"
  | "contrato"
  | "turne"
  | "carga"
  | "lesao"
  | "vaias"
  | "dupla"
  | "faccao"
  | "rivalidade"
  | "pupilo"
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
  /** Efeito na hora, mostrado na tela. */
  ovr?: number;
  pop?: number;
}

export interface Proposal {
  kind: ProposalKind;
  category: string;
  headline: string;
  description: string;
  /** Lutador envolvido (parceiro, rival, pupilo…). */
  wrestlerId: string | null;
  beltId: BeltId | null;
  targetBrand: BrandId | null;
  /** Em lesões: qual foi. */
  injuryId?: string | null;
  acceptLabel?: string;
  refuseLabel?: string;
  accept: OutcomeOption[];
  /** Vazio quando não há escolha (ex.: lesão). */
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

/** Lutador do elenco durante a carreira: envelhece, evolui e se aposenta. */
export interface LiveWrestler {
  id: string;
  name: string;
  brand: Exclude<BrandId, "japao">;
  overall: number;
  photo: string | null;
  birthYear: number;
  retired: boolean;
  /** Ritmo de evolução (novatos fenômenos têm mais). */
  talent: number;
  /** Novato fictício gerado durante a carreira. */
  rookie?: boolean;
}

/** O que aconteceu no ano que acabou de ser decidido: alimenta a animação. */
export interface YearResult {
  year: number;
  accepted: boolean;
  /** Todas as opções do lado escolhido, para a roleta. */
  options: OutcomeOption[];
  outcome: OutcomeOption;
  ovrBefore: number;
  ovrAfter: number;
  popBefore: number;
  popAfter: number;
  matches: number;
  wins: number;
  losses: number;
  beltWon: BeltId | null;
  beltsLost: BeltId[];
  injury: string | null;
  retired: boolean;
}

export interface CareerState {
  seed: number;
  identity: FighterIdentity;
  /** Perfil de desenvolvimento, sorteado e escondido até a aposentadoria. */
  profile: DevelopmentProfile;
  /** Ciclo de 2 anos em andamento (o segundo ano ainda vai ser aplicado). */
  cycle: DevelopmentCycle | null;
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
  /** Elenco vivo da carreira. */
  roster: LiveWrestler[];
  /** Quem segura cada cinturão: ids do elenco ou "player" (duplas têm dois). */
  champions: Record<BeltId, string[]>;
  reigns: Reign[];
  timeline: TimelineEntry[];
  proposal: Proposal | null;
  /** Tipos das últimas propostas, para não repetir. */
  recentKinds: ProposalKind[];
  /** Anos restantes de proteção contra lesões (fisioterapia). */
  injuryShield: number;
  /** Ex.: "2026: Aceitou: Química explosiva · +1 OVR". */
  lastSummary: string | null;
  lastResult: YearResult | null;
  retired: boolean;
  /** Maior OVR da carreira. */
  peakOverall: number;
}
