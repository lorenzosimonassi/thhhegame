import {
  BELTS,
  BRANDS,
  ROSTER,
  overallOf,
  type BeltId,
  type BrandId,
} from "./data";
import { clamp, pick, type Rng } from "./rng";
import type { CareerState, OutcomeOption, Proposal, ProposalKind } from "./types";

export function wrestlerName(id: string | null): string {
  if (!id) return "";
  return ROSTER.find((w) => w.id === id)?.name ?? id;
}

export function wrestlerOverall(id: string): number {
  return ROSTER.find((w) => w.id === id)?.overall ?? 70;
}

export function beltName(id: BeltId): string {
  return BELTS.find((b) => b.id === id)!.name;
}

/** Chances aparecem em passos de 5% para o número na tela ser fácil de ler. */
function step(chance: number): number {
  return Math.round(clamp(chance, 0.05, 0.95) * 20) / 20;
}

function twoWay(
  good: Omit<OutcomeOption, "chance" | "tone">,
  bad: Omit<OutcomeOption, "chance" | "tone">,
  goodChance: number,
  badTone: OutcomeOption["tone"] = "bad",
): OutcomeOption[] {
  const c = step(goodChance);
  return [
    { ...good, chance: c, tone: "good" },
    { ...bad, chance: Math.round((1 - c) * 100) / 100, tone: badTone },
  ];
}

const NOTHING: OutcomeOption[] = [
  { id: "nada", label: "Nada acontece", chance: 1, tone: "neutral" },
];

/** Lutadores do elenco que não são você nem estão na lista de exclusão. */
function others(exclude: (string | null)[]): string[] {
  return ROSTER.map((w) => w.id).filter((id) => !exclude.includes(id));
}

export function holdsBelt(state: CareerState, belt: BeltId): boolean {
  return state.champions[belt] === "player";
}

/** Chance de vencer uma luta valendo cinturão contra um campeão do elenco. */
export function titleWinChance(state: CareerState, championId: string, belt: BeltId): number {
  const ovr = overallOf(state.attributes);
  // O Mundial é o topo: mesmo com OVR parecido, é mais difícil de tirar.
  const prestige = belt === "mundial" ? 0.12 : 0;
  return clamp(
    0.5 - prestige + (ovr - wrestlerOverall(championId)) * 0.03 + (state.popularity - 50) * 0.002,
    0.15,
    0.8,
  );
}

/** Qual cinturão faz sentido disputar agora, ou null se nenhum. */
function titleShotTarget(state: CareerState): BeltId | null {
  const ovr = overallOf(state.attributes);
  if (!BRANDS[state.brand].mainRoster) {
    return holdsBelt(state, "territorio") ? null : "territorio";
  }
  if (state.focus === "duplas" && state.tagPartnerId && !holdsBelt(state, "duplas")) {
    return "duplas";
  }
  if ((state.focus === "mundial" || ovr >= 82) && !holdsBelt(state, "mundial")) {
    return "mundial";
  }
  if (!holdsBelt(state, "nacional")) return "nacional";
  if (!holdsBelt(state, "mundial") && ovr >= 76) return "mundial";
  return null;
}

type Builder = (state: CareerState, rng: Rng) => Proposal | null;

const BUILDERS: Record<ProposalKind, Builder> = {
  dupla: (state, rng) => {
    if (state.tagPartnerId) return null;
    const candidates = others([...state.enemies]);
    const friend = state.friends.length > 0 && rng() < 0.5;
    const partner = friend ? pick(rng, state.friends) : pick(rng, candidates);
    const name = wrestlerName(partner);
    return {
      kind: "dupla",
      category: "Proposta de dupla",
      headline: `${name} quer formar dupla com você`,
      description: friend
        ? `Vocês já são amigos. ${name} jura que juntos levam o Campeonato de Duplas.`
        : `${name} saiu da facção dele e jura que juntos vocês levam o Campeonato de Duplas.`,
      wrestlerId: partner,
      beltId: "duplas",
      targetBrand: null,
      accept: twoWay(
        { id: "quimica", label: "Química explosiva" },
        { id: "traicao", label: "Ele te trai no ringue" },
        friend ? 0.7 : 0.55,
      ),
      refuse: NOTHING,
    };
  },

  "title-shot": (state) => {
    const belt = titleShotTarget(state);
    if (!belt) return null;
    const champion = state.champions[belt];
    if (champion === "player") return null;
    const name = wrestlerName(champion);
    return {
      kind: "title-shot",
      category: "Title shot",
      headline: `Valendo o ${beltName(belt)} contra ${name}`,
      description:
        belt === "duplas"
          ? `Você e ${wrestlerName(state.tagPartnerId)} desafiam ${name} e o parceiro pelos cinturões de duplas.`
          : `${name} é o campeão e a diretoria te deu a chance. Recusar pode custar caro.`,
      wrestlerId: champion,
      beltId: belt,
      targetBrand: null,
      accept: twoWay(
        { id: "vence", label: "Você leva o cinturão" },
        { id: "perde", label: "Derrota na luta" },
        titleWinChance(state, champion, belt),
      ),
      refuse: [
        { id: "esquecido", label: "Perde espaço no card", chance: 1, tone: "bad" },
      ],
    };
  },

  virada: (state) => {
    const toHeel = state.alignment === "face";
    return {
      kind: "virada",
      category: "Equipe criativa",
      headline: toHeel ? "A equipe criativa quer você como heel" : "A equipe criativa quer você de volta como face",
      description: toHeel
        ? "Vilão, arrogante, provocando o público. Pode pegar fogo ou virar vaia de verdade."
        : "O público começou a gostar de você. Hora de virar o herói da casa?",
      wrestlerId: null,
      beltId: null,
      targetBrand: null,
      accept: twoWay(
        { id: "funciona", label: "A virada pega" },
        { id: "vaia", label: "O público não compra" },
        0.6,
      ),
      refuse: [
        { id: "esquecido", label: "Criativo te deixa de lado", chance: 0.5, tone: "bad" },
        { id: "nada", label: "Nada acontece", chance: 0.5, tone: "neutral" },
      ],
    };
  },

  "sem-regras": (state, rng) => {
    const opponent =
      state.enemies.length > 0 ? pick(rng, state.enemies) : pick(rng, others([state.tagPartnerId, ...state.friends]));
    const name = wrestlerName(opponent);
    const ovr = overallOf(state.attributes);
    const rival = state.enemies.includes(opponent);
    return {
      kind: "sem-regras",
      category: "Luta sem regras",
      headline: `${name} te desafia para uma luta sem regras`,
      description: rival
        ? `A rivalidade com ${name} passou do limite. Cadeiras, mesas e nenhum árbitro para separar.`
        : `${name} quer provar que é mais duro que você. Sem desclassificação, sem contagem.`,
      wrestlerId: opponent,
      beltId: null,
      targetBrand: null,
      accept: twoWay(
        { id: "vence", label: "Vitória histórica" },
        { id: "lesao", label: "Lesão feia" },
        0.55 + (ovr - wrestlerOverall(opponent)) * 0.02,
      ),
      refuse: [
        { id: "covarde", label: "Chamado de covarde", chance: 1, tone: "bad" },
      ],
    };
  },

  "troca-marca": (state) => {
    if (!BRANDS[state.brand].mainRoster) return null;
    const target: BrandId = state.brand === "segunda" ? "sexta" : "segunda";
    return {
      kind: "troca-marca",
      category: "Troca de marca",
      headline: `A ${BRANDS[target].name} quer você no elenco`,
      description: "Vestiário novo, rivais novos. Às vezes recomeçar é o que faltava.",
      wrestlerId: null,
      beltId: null,
      targetBrand: target,
      accept: twoWay(
        { id: "destaque", label: "Recomeço com destaque" },
        { id: "perdido", label: "Fica perdido no card" },
        0.6,
      ),
      refuse: NOTHING,
    };
  },

  convocacao: (state, rng) => {
    if (state.brand !== "territorio") return null;
    const target: BrandId = rng() < 0.5 ? "segunda" : "sexta";
    return {
      kind: "convocacao",
      category: "Chamada para a TV",
      headline: `A ${BRANDS[target].name} quer você na TV`,
      description: "Você chamou atenção no Território. É hora do elenco principal, com tudo que vem junto.",
      wrestlerId: null,
      beltId: null,
      targetBrand: target,
      accept: twoWay(
        { id: "estreia", label: "Estreia forte na TV" },
        { id: "sofre", label: "Sente o peso da TV" },
        0.65,
      ),
      refuse: [
        { id: "fica", label: "Mais um ano no Território", chance: 1, tone: "neutral" },
      ],
    };
  },

  japao: () => ({
    kind: "japao",
    category: "Convite internacional",
    headline: "Convite para passar um ano lutando no Japão",
    description: "Lutas duras, público exigente e muito aprendizado. Mas aqui, longe dos olhos, você pode ser esquecido.",
    wrestlerId: null,
    beltId: null,
    targetBrand: "japao",
    accept: twoWay(
      { id: "evolui", label: "Volta mais técnico" },
      { id: "esquecido", label: "Ano esquecido em casa" },
      0.65,
    ),
    refuse: NOTHING,
  }),

  "foco-mundial": (state) => {
    if (state.focus === "mundial" || holdsBelt(state, "mundial")) return null;
    return {
      kind: "foco-mundial",
      category: "Mudança de foco",
      headline: "A diretoria quer te colocar na corrida pelo Mundial",
      description: "Chega de meio de card. A partir de agora, o alvo é o cinturão principal.",
      wrestlerId: null,
      beltId: "mundial",
      targetBrand: null,
      accept: twoWay(
        { id: "candidato", label: "Entra na corrida pelo Mundial" },
        { id: "meio", label: "Fica no meio do caminho" },
        0.6,
        "neutral",
      ),
      refuse: NOTHING,
    };
  },
};

/** Peso de cada tipo de proposta no momento atual da carreira. */
function weights(state: CareerState): [ProposalKind, number][] {
  const ovr = overallOf(state.attributes);
  const main = BRANDS[state.brand].mainRoster;
  const inTerritory = state.brand === "territorio";
  if (inTerritory && (ovr >= 66 || state.age >= 27)) {
    return [["convocacao", state.age >= 27 ? 100 : 6], ["title-shot", 2], ["dupla", 1]];
  }
  return [
    ["dupla", state.tagPartnerId ? 0 : 3],
    ["title-shot", state.focus === "mundial" ? 5 : 3],
    ["virada", 1.5],
    ["sem-regras", state.enemies.length > 0 ? 3 : 1.5],
    ["troca-marca", main ? 1.5 : 0],
    ["japao", state.age >= 24 && state.age <= 40 ? 1 : 0],
    ["foco-mundial", main && ovr >= 76 ? 2 : 0],
  ];
}

export function generateProposal(state: CareerState, rng: Rng): Proposal {
  const pool = weights(state).filter(([, w]) => w > 0);
  // Tenta sortear um tipo que faça sentido agora; se falhar, cai para outro.
  for (let attempt = 0; attempt < 12; attempt++) {
    const total = pool.reduce((sum, [, w]) => sum + w, 0);
    let roll = rng() * total;
    for (const [kind, w] of pool) {
      roll -= w;
      if (roll <= 0) {
        const proposal = BUILDERS[kind](state, rng);
        if (proposal) return proposal;
        break;
      }
    }
  }
  return BUILDERS.virada(state, rng)!;
}
