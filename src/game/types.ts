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
/** Foco da temporada: o nível de cinturão em que você aposta as fichas. */
export type Focus = "none" | "midcard" | "duplas" | "mundial";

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
  | "mitb"
  | "rumble"
  | "torneio"
  | "celebridade"
  | "lenda"
  | "documentario"
  | "aposta"
  | "emboscada"
  | "tregua"
  | "ajuda-amigo"
  | "cirurgia"
  | "empresa-rival"
  | "comentarista"
  | "redes"
  | "patrocinio"
  | "reinvencao"
  | "criar-faccao"
  | "recruta"
  | "motim"
  // Risco no corpo: valem OVR para cima ou para baixo.
  | "musculacao"
  | "lifestyle"
  | "artes-marciais"
  // A torcida muito alta exige a sua chance pelo cinturão.
  | "clamor"
  // A última luta da carreira.
  | "ultima-luta"
  // Iniciativas: ações suas, que tomam o lugar da proposta do ano.
  | "trair"
  | "provocar"
  | "paz"
  | "transferencia"
  | "despedida";

/** Ações que o jogador toma por conta própria, no lugar de responder à proposta. */
export type CareerAction =
  | { type: "trair"; wrestlerId: string }
  | { type: "provocar"; wrestlerId: string }
  | { type: "paz"; wrestlerId: string }
  | { type: "transferencia" }
  /** Anuncia a aposentadoria e escolhe o último adversário. */
  | { type: "despedida"; wrestlerId: string };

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
  /** Em "criar-faccao": o nome da facção. */
  factionName?: string;
  /** Em "moveset": o finalizador novo proposto. */
  finisher?: string;
  /** Iniciativa sua (não uma proposta da empresa). */
  initiative?: boolean;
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
  /** Etapas da temporada em que o cinturão não cai (quem vence uma luta especial ou o cash-in). */
  shield: number;
}

/** Despedida: o último adversário e como terminou. */
export interface Farewell {
  rivalId: string;
  result: "venceu" | "perdeu" | "tocha" | null;
}

/** A sua facção: você lidera, os membros são amigos que podem trair. */
export interface Faction {
  name: string;
  founded: number;
  members: string[];
}

/** Um momento de cinturão no ano, para contar a temporada em ordem. */
export interface TitleEvent {
  /** Dia da temporada (0 a 364). */
  day: number;
  beltId: BeltId;
  /** Ganhou, perdeu no ringue, ou deixou para trás ao trocar de show. */
  type: "won" | "lost" | "left";
  /** Como ganhou: luta marcada, cash-in ou disputa durante a temporada. */
  how?: "luta" | "cashin" | "temporada";
  /** De quem ganhou, ou quem ficou com o cinturão. */
  opponent: string | null;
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
  /** O que foi decidido e como saiu: é daqui que saem os momentos da carreira. */
  kind: ProposalKind;
  outcomeId: string;
  tone: OutcomeTone;
  /** Lutador envolvido na proposta, se houver. */
  wrestlerId: string | null;
  /** Mudança de OVR e de popularidade no ano. */
  ovrDelta: number;
  popDelta: number;
  injury: string | null;
  news: string[];
  /** Cinturões conquistados no ano (o mesmo pode aparecer duas vezes). */
  beltsWon: BeltId[];
  /** Conquistas e perdas do ano, em ordem cronológica. */
  titleEvents: TitleEvent[];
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
  /** Conquistas e perdas do ano, em ordem cronológica. */
  titleEvents: TitleEvent[];
  /** Notícias do ano: traições na facção, amizades que esfriaram, dupla desfeita… */
  news: string[];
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
  /** Força de cada relação (amigo ou inimigo), de 1 a 3. */
  bonds: Record<string, number>;
  /** Golpe que fecha as suas lutas (muda com a proposta de finalizador novo). */
  finisher: string;
  /** Ano em que você chegou ao show atual. */
  brandSince: number;
  /** Luta pelo título garantida (Royal Rumble, traição de campeão…): vira a próxima proposta. */
  titleShot: BeltId | null;
  /** Sua facção, se você fundou uma. */
  faction: Faction | null;
  /** Notícias do ano em andamento (vão para o resultado). */
  news: string[];
  /** Momentos de cinturão do ano em andamento (cash-in entra aqui antes da temporada). */
  yearEvents: TitleEvent[];
  /** Ano da última iniciativa (uma a cada dois anos). */
  lastInitiative: number | null;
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
  /** Quantas vezes você deixou passar a convocação do main roster (a segunda é obrigatória). */
  nxtRefusals: number;
  /** Aposentadoria anunciada (ou a última luta aos 60). */
  farewell: Farewell | null;
}
