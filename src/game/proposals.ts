// Propostas de gestão de carreira. Cada opção mostra o que acontece em OVR e
// popularidade, com a chance de cada desfecho. Nada de "luta contra fulano": os
// cinturões vêm da temporada, quando você está no topo da marca.

import { BRANDS, beltFor, overallOf, type BrandId } from "./data";
import { rollInjury } from "./development";
import { pick, type Rng } from "./rng";
import type { CareerState, OutcomeOption, Proposal, ProposalKind } from "./types";
import { activeIn, holdsTier, wrestlerName } from "./world";

type Effect = { ovr?: number; pop?: number };

function opt(id: string, label: string, chance: number, tone: OutcomeOption["tone"], fx: Effect = {}): OutcomeOption {
  return { id, label, chance, tone, ...fx };
}

/** Dois desfechos: o bom com `chance`, o ruim com o resto (em passos de 5%). */
function split(
  good: [id: string, label: string, fx: Effect],
  bad: [id: string, label: string, fx: Effect],
  chance: number,
  badTone: OutcomeOption["tone"] = "bad",
): OutcomeOption[] {
  const c = Math.round(Math.min(0.95, Math.max(0.05, chance)) * 20) / 20;
  return [
    opt(good[0], good[1], c, "good", good[2]),
    opt(bad[0], bad[1], Math.round((1 - c) * 100) / 100, badTone, bad[2]),
  ];
}

const NOTHING = [opt("nada", "Nada muda", 1, "neutral")];

function base(
  kind: ProposalKind,
  category: string,
  headline: string,
  description: string,
): Omit<Proposal, "accept" | "refuse"> {
  return { kind, category, headline, description, wrestlerId: null, beltId: null, targetBrand: null };
}

/** Alguém da sua marca, fora das listas informadas. */
function someone(state: CareerState, rng: Rng, exclude: (string | null)[]): string | null {
  const brand = state.brand === "japao" ? state.homeBrand : state.brand;
  const pool = activeIn(state, brand).filter((w) => !exclude.includes(w.id));
  return pool.length > 0 ? pick(rng, pool).id : null;
}

type Builder = (state: CareerState, rng: Rng) => Proposal | null;

const BUILDERS: Record<ProposalKind, Builder> = {
  // --- Personagem e imagem -------------------------------------------------
  virada: (state) => {
    const toHeel = state.alignment === "face";
    return {
      ...base(
        "virada",
        "Equipe criativa",
        toHeel ? "A equipe criativa quer você como heel" : "A equipe criativa quer você de volta como face",
        toHeel
          ? "Vilão, arrogante, provocando o público. Heel bem feito evolui no ringue."
          : "O público começou a gostar de você. Face bem feito vende camiseta.",
      ),
      acceptLabel: toHeel ? "VIRAR HEEL" : "VIRAR FACE",
      accept: toHeel
        ? split(["pega", "A virada pega", { ovr: 3, pop: 2 }], ["vaia", "O público não compra", { pop: -5 }], 0.75)
        : split(["pega", "O público abraça", { ovr: 2, pop: 5 }], ["vaia", "Ninguém acredita", { pop: -4 }], 0.75),
      refuse: [
        opt("esquecido", "Criativo te deixa de lado", 0.4, "bad", { pop: -3 }),
        opt("nada", "Nada muda", 0.6, "neutral"),
      ],
    };
  },

  gimmick: () => ({
    ...base(
      "gimmick",
      "Personagem",
      "Querem te dar uma gimmick completamente nova",
      "Roupa nova, música nova, nome de golpe novo. Pode virar ícone ou meme.",
    ),
    accept: split(["icone", "Vira ícone", { pop: 8, ovr: 1 }], ["meme", "Vira meme", { pop: -6, ovr: -1 }], 0.5),
    refuse: NOTHING,
  }),

  podcast: () => ({
    ...base(
      "podcast",
      "Mídia",
      "Um podcast gigante quer uma entrevista sem filtro",
      "Falar o que pensa da empresa dá audiência. Também dá dor de cabeça.",
    ),
    accept: split(["viral", "Vira assunto do mês", { pop: 6 }], ["polemica", "Polêmica pesada", { pop: -7 }], 0.5),
    refuse: NOTHING,
  }),

  hollywood: () => ({
    ...base(
      "hollywood",
      "Hollywood",
      "Um estúdio quer você no próximo filme de ação",
      "Seis meses longe do ringue. Se der certo, todo mundo vai saber o seu nome.",
    ),
    accept: split(
      ["estrela", "Vira estrela", { pop: 12, ovr: -2 }],
      ["fracasso", "Fracasso de bilheteria", { pop: -4, ovr: -2 }],
      0.55,
    ),
    refuse: NOTHING,
  }),

  promo: () => ({
    ...base(
      "promo",
      "Microfone",
      "Um veterano oferece aulas de promo",
      "Saber falar no microfone separa o meio de card do main event.",
    ),
    accept: split(["aprende", "Aprende a vender", { ovr: 2, pop: 3 }], ["nada", "Não pega o jeito", {}], 0.8, "neutral"),
    refuse: NOTHING,
  }),

  // --- Corpo e treino ------------------------------------------------------
  suco: () => ({
    ...base(
      "suco",
      "Vestiário",
      "Um colega te incentivou a tomar \"suco\"",
      "Ele jura que é só um reforço e que todo mundo usa. O antidoping da empresa discorda.",
    ),
    acceptLabel: "TOMAR",
    accept: split(["forte", "Fica monstro", { ovr: 5 }], ["pego", "Dá errado", { ovr: -4, pop: -5 }], 0.6),
    refuse: [opt("nada", "Segue limpo", 1, "neutral")],
  }),

  treino: (_, rng) => {
    const legend = rng() < 0.4;
    return {
      ...base(
        "treino",
        "Treino",
        legend ? "Um lendário treinador quer te preparar" : "Treino extra no Performance Center",
        legend
          ? "Um camp fechado de três meses com quem formou campeões mundiais. Ritmo brutal."
          : "Pré-temporada puxada com os treinadores da casa. Dá para evoluir muito, ou se machucar.",
      ),
      accept: legend
        ? split(["evolui", "Evolui", { ovr: 4 }], ["exagera", "Exagera", { ovr: -3 }], 0.65)
        : split(["evolui", "Evolui", { ovr: 3 }], ["exagera", "Exagera", { ovr: -2 }], 0.7),
      refuse: NOTHING,
    };
  },

  tecnica: (_, rng) => {
    const diet = rng() < 0.5;
    return {
      ...base(
        "tecnica",
        diet ? "Nutrição" : "Estilo",
        diet ? "Nutricionista propõe uma dieta nova" : "Um treinador quer refazer o seu move set",
        diet
          ? "Menos peso, mais fôlego. Pode te deixar mais rápido ou tirar a força que você tem."
          : "Ele acha seu estilo datado e quer mudar tudo, inclusive o finisher.",
      ),
      accept: diet
        ? split(["melhora", "Dá certo", { ovr: 3 }], ["piora", "Dá errado", { ovr: -2 }], 0.6)
        : split(["melhora", "Dá certo", { ovr: 2 }], ["piora", "Dá errado", { ovr: -2 }], 0.5),
      refuse: NOTHING,
    };
  },

  fisio: () => ({
    ...base(
      "fisio",
      "Saúde",
      "O departamento médico sugere fisioterapia preventiva",
      "Um mês longe dos shows cuidando do corpo. Menos risco de lesão nos próximos 3 anos.",
    ),
    accept: [opt("cuida", "Corpo blindado", 1, "good", { ovr: 1, pop: -2 })],
    refuse: NOTHING,
  }),

  carga: () => ({
    ...base(
      "carga",
      "Agenda",
      "A empresa quer você em todos os house shows do ano",
      "Mais lutas, mais tempo de TV e mais desgaste. O corpo aguenta?",
    ),
    accept: split(["presenca", "Vira presença fixa", { pop: 5 }], ["lesao", "O corpo cobra: lesão", {}], 0.7),
    refuse: [opt("poupa", "Menos lutas no ano", 1, "neutral", { pop: -2 })],
  }),

  turne: (_, rng) => {
    const where = pick(rng, ["na Arábia Saudita", "pela Europa", "pela Austrália", "pelo México e Brasil"]);
    return {
      ...base("turne", "Turnê", `Convite para a turnê ${where}`, "Arenas lotadas fora dos EUA. Viagem longa, corpo cansado."),
      accept: split(["lota", "A arena canta seu nome", { pop: 5 }], ["lesao", "Lesão na viagem", {}], 0.75),
      refuse: NOTHING,
    };
  },

  lesao: (_, rng) => {
    const injury = rollInjury(rng);
    return {
      ...base("lesao", "Lesão", injury.name, "Um golpe mal encaixado. A recuperação vai te tirar do ritmo durante a temporada."),
      injuryId: injury.id,
      acceptLabel: "COMEÇAR A RECUPERAÇÃO",
      accept: [opt("recupera", "Recuperação", 1, "bad", { ovr: injury.ovr })],
      refuse: [],
    };
  },

  vaias: (state) => {
    const target: BrandId = state.brand === "raw" ? "smackdown" : "raw";
    return {
      ...base(
        "vaias",
        "Torcida",
        "A torcida está te vaiando sem dó",
        "Cânticos contra você em todo show. Aguenta a pressão ou pede para trocar de marca?",
      ),
      targetBrand: target,
      acceptLabel: "AGUENTAR",
      refuseLabel: "TROCAR",
      accept: split(["vira", "Vira o jogo", { pop: 6 }], ["pressao", "Pressão mental", { ovr: -2, pop: -2 }], 0.4),
      refuse: [opt("troca", `Recomeça no ${BRANDS[target].name}`, 1, "neutral", { pop: 2 })],
    };
  },

  // --- Negócios ------------------------------------------------------------
  contrato: () => ({
    ...base(
      "contrato",
      "Contrato",
      "A empresa oferece renovação longa com exclusividade",
      "Estabilidade garantida. Ou você pode testar o mercado e ver quanto vale.",
    ),
    acceptLabel: "ASSINAR",
    refuseLabel: "TESTAR O MERCADO",
    accept: [opt("assina", "Estabilidade", 1, "good", { pop: 3 })],
    refuse: split(["valoriza", "Volta valorizado", { pop: 7 }], ["encalha", "Ninguém liga", { pop: -5 }], 0.5),
  }),

  "troca-marca": (state) => {
    if (!BRANDS[state.brand].mainRoster) return null;
    const target: BrandId = state.brand === "raw" ? "smackdown" : "raw";
    return {
      ...base(
        "troca-marca",
        "Troca de marca",
        `O ${BRANDS[target].name} quer você no elenco`,
        "Vestiário novo, rivais novos. Às vezes recomeçar é o que faltava.",
      ),
      targetBrand: target,
      accept: split(["destaque", "Recomeço com destaque", { pop: 5 }], ["perdido", "Fica perdido no card", { pop: -3 }], 0.6),
      refuse: NOTHING,
    };
  },

  convocacao: (state, rng) => {
    if (state.brand !== "nxt") return null;
    const target: BrandId = rng() < 0.5 ? "raw" : "smackdown";
    return {
      ...base(
        "convocacao",
        "Main roster",
        `O ${BRANDS[target].name} quer você no elenco principal`,
        "Você chamou atenção no NXT. É hora do main roster, com tudo que vem junto.",
      ),
      targetBrand: target,
      accept: split(["estreia", "Estreia forte na TV", { pop: 10 }], ["sofre", "Sente o peso da TV", { pop: 3 }], 0.65, "neutral"),
      refuse: [opt("fica", "Mais um ano no NXT", 1, "neutral")],
    };
  },

  japao: () => ({
    ...base(
      "japao",
      "Excursão",
      "Convite para passar um ano lutando no Japão",
      "Lutas duras, público exigente, muito aprendizado. Mas longe da TV você pode ser esquecido.",
    ),
    targetBrand: "japao",
    accept: split(["evolui", "Volta mais técnico", { ovr: 2, pop: -2 }], ["esquecido", "Ano esquecido", { pop: -6 }], 0.65),
    refuse: NOTHING,
  }),

  "foco-mundial": (state) => {
    const world = beltFor(state.brand, "mundial");
    if (!world || state.focus === "mundial" || holdsTier(state, "mundial")) return null;
    return {
      ...base(
        "foco-mundial",
        "Mudança de foco",
        "A diretoria quer te colocar na corrida pelo título mundial",
        `Chega de meio de card: o alvo passa a ser o ${world.name}. Mais chance de título, mais cobrança.`,
      ),
      beltId: world.id,
      accept: split(["candidato", "Vira candidato", { pop: 4 }], ["cobranca", "Sente a cobrança", { ovr: -1 }], 0.65, "neutral"),
      refuse: NOTHING,
    };
  },

  // --- Pessoas -------------------------------------------------------------
  dupla: (state, rng) => {
    if (state.tagPartnerId) return null;
    const friend = state.friends.length > 0 && rng() < 0.5;
    const partner = friend ? pick(rng, state.friends) : someone(state, rng, state.enemies);
    if (!partner) return null;
    const name = wrestlerName(state, partner);
    return {
      ...base(
        "dupla",
        "Dupla",
        `${name} quer formar dupla com você`,
        friend
          ? `Vocês já são amigos. ${name} quer correr atrás dos cinturões de duplas.`
          : `${name} acha que juntos vocês dominam a divisão de duplas.`,
      ),
      wrestlerId: partner,
      accept: split(["quimica", "Química explosiva", { pop: 4 }], ["traicao", "Te trai na TV", { pop: -3 }], friend ? 0.75 : 0.6),
      refuse: NOTHING,
    };
  },

  faccao: (state, rng) => {
    const leader = someone(state, rng, [...state.enemies, state.tagPartnerId]);
    if (!leader) return null;
    const name = wrestlerName(state, leader);
    return {
      ...base("faccao", "Facção", `${name} te chama para a facção dele`, "Entrar num grupo dá proteção e tempo de TV. Mas grupo tem hierarquia."),
      wrestlerId: leader,
      accept: split(["domina", "A facção domina", { pop: 6, ovr: 1 }], ["lacaio", "Vira o lacaio", { pop: -3 }], 0.6),
      refuse: [opt("ofende", "Ele leva para o pessoal", 0.5, "bad"), opt("nada", "Nada muda", 0.5, "neutral")],
    };
  },

  rivalidade: (state, rng) => {
    const rival = someone(state, rng, [...state.friends, state.tagPartnerId]);
    if (!rival) return null;
    const name = wrestlerName(state, rival);
    return {
      ...base(
        "rivalidade",
        "Storyline",
        `A criação quer uma rivalidade sua com ${name}`,
        `Promos, ataques nos bastidores e meses de história com ${name}.`,
      ),
      wrestlerId: rival,
      accept: split(["fogo", "A rivalidade pega fogo", { pop: 7, ovr: 1 }], ["morna", "Ninguém liga", { pop: -2 }], 0.6),
      refuse: NOTHING,
    };
  },

  pupilo: (state, rng) => {
    const pool = activeIn(state, "nxt").filter((w) => !state.friends.includes(w.id) && !state.enemies.includes(w.id));
    if (pool.length === 0) return null;
    const rookie = pick(rng, pool).id;
    const name = wrestlerName(state, rookie);
    return {
      ...base(
        "pupilo",
        "Mentoria",
        `${name} quer aprender com você`,
        "Ensinar ajuda a entender o próprio jogo, mas o pupilo pode crescer o olho no seu espaço.",
      ),
      wrestlerId: rookie,
      accept: split(["aprende", "Ensinar te afia", { ovr: 2 }], ["rouba", "Ele rouba seu espaço", { pop: -4 }], 0.6),
      refuse: NOTHING,
    };
  },
};

/** Peso de cada tipo de proposta agora. Os que apareceram há pouco somem por um tempo. */
function weights(state: CareerState): [ProposalKind, number][] {
  const ovr = overallOf(state.attributes);
  const main = BRANDS[state.brand].mainRoster;
  const recent = (kind: ProposalKind) => {
    const i = state.recentKinds.lastIndexOf(kind);
    if (i < 0) return 1;
    const ago = state.recentKinds.length - i;
    return ago <= 4 ? 0 : ago <= 8 ? 0.35 : 1;
  };
  if (state.brand === "nxt" && (ovr >= 68 || state.age >= 27)) {
    return [["convocacao", state.age >= 27 ? 100 : 8], ["treino", recent("treino")], ["promo", recent("promo")]];
  }
  const shield = state.injuryShield > 0 ? 0.2 : 1;
  const list: [ProposalKind, number][] = [
    ["virada", 1.2],
    ["suco", 0.7],
    ["treino", state.age <= 36 ? 2 : 0.8],
    ["tecnica", 1.2],
    ["promo", 1],
    ["fisio", state.age >= 28 ? 0.9 : 0.3],
    ["gimmick", 0.9],
    ["podcast", main ? 0.9 : 0.3],
    ["hollywood", main && state.popularity >= 45 ? 0.8 : 0],
    ["contrato", main ? 0.8 : 0],
    ["turne", main ? 0.9 : 0],
    ["carga", main ? 1 : 0.4],
    ["lesao", (state.age >= 34 ? 1.2 : 0.6) * shield],
    ["vaias", main && state.popularity < 40 ? 1.2 : 0],
    ["dupla", state.tagPartnerId ? 0 : 1.2],
    ["faccao", 1],
    ["rivalidade", 1.4],
    ["pupilo", state.age >= 32 ? 0.9 : 0],
    ["troca-marca", main ? 0.9 : 0],
    ["japao", state.age >= 24 && state.age <= 40 ? 0.7 : 0],
    ["foco-mundial", main && ovr >= 78 ? 1.4 : 0],
  ];
  return list.map(([kind, w]) => [kind, w * recent(kind)]);
}

export function generateProposal(state: CareerState, rng: Rng): Proposal {
  const pool = weights(state).filter(([, w]) => w > 0);
  for (let attempt = 0; attempt < 16 && pool.length > 0; attempt++) {
    let roll = rng() * pool.reduce((sum, [, w]) => sum + w, 0);
    const kind = pool.find(([, w]) => (roll -= w) <= 0)?.[0] ?? pool[0][0];
    const proposal = BUILDERS[kind](state, rng);
    if (proposal) return proposal;
  }
  return BUILDERS.promo(state, rng)!;
}
