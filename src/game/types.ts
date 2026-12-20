import type { ArchetypeId, AttributePoints, Attributes, BeltId, BrandId } from "./data";
import type { DevelopmentCycle, DevelopmentProfile } from "./development";
import type { MatchScript } from "./match";

/** O que a tela de criação entrega para começar a carreira. */
export interface FighterIdentity {
  ringName: string;
  nickname: string | null;
  countryCode: string;
  archetypeId: ArchetypeId;
  /** Aparência escolhida (ver looks.ts). */
  lookId: string;
  /** Os 30 pontos distribuídos na criação. */
  points: AttributePoints;
  /** Música de entrada da estreia; a atual fica em CareerState. */
  themeId: string;
}

export type Alignment = "face" | "heel";
export type Focus = "none" | "duplas" | "mundial";

/** Propostas de gestão de carreira (nada de "luta contra fulano"). */
export type ProposalKind =
  | "virada"
  | "figurino"
  | "entrada"
  | "manager"
  | "moveset"
  | "familia"
  | "academia"
  | "videogame"
  | "luta-titulo"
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
  | "foco-mundial"
  | "mitb";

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
  /** Em "entrada": as músicas para escolher (ids de themes.ts). */
  themeIds?: string[];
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
  /** Cinturões conquistados no ano (o mesmo pode aparecer duas vezes). */
  beltsWon: BeltId[];
}

/** Lutador do elenco durante a carreira: envelhece, evolui e se aposenta. */
export interface LiveWrestler {
  id: string;
  name: string;
  brand: BrandId;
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
  /** Temporada normal, ou o cash-in da maleta (não avança o ano). */
  kind: "season" | "cashin";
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
  beltsWon: BeltId[];
  beltsLost: BeltId[];
  /** Ganhou a maleta do Money in the Bank neste ano. */
  briefcaseWon: boolean;
  /** Luta especial pelo título, narrada na tela antes do resultado. */
  match: MatchScript | null;
  injury: string | null;
  retired: boolean;
}

export interface CareerState {
  seed: number;
  identity: FighterIdentity;
  /** Música de entrada atual. */
  themeId: string;
  /** Um marco da carreira (main roster, primeiro mundial) pede uma proposta de música nova. */
  themeOffer: boolean;
  /** Perfil de desenvolvimento, sorteado e escondido até a aposentadoria. */
  profile: DevelopmentProfile;
  /** Ciclo de 2 anos em andamento (o segundo ano ainda vai ser aplicado). */
  cycle: DevelopmentCycle | null;
  attributes: Attributes;
  year: number;
  age: number;
  /** Show em que você está. */
  brand: BrandId;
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
  /** Maior OVR da carreira, e a idade em que chegou nele. */
  peakOverall: number;
  peakAge: number;
  /** Maleta do Money in the Bank: ano em que você ganhou (null = sem maleta). */
  briefcase: number | null;
}
