// Propostas de gestão de carreira: personagem, treino, bastidores, vida fora do ringue
// e, às vezes, uma luta especial pelo título. Os dois lados têm desfechos com OVR e
// popularidade na tela, e recusar também pode dar bom.

import { BELTS, BRANDS, FAREWELL_AGE, RETIREMENT_AGE, beltById, beltFor, overallOf, type Belt, type BeltId, type BeltTier, type BrandId } from "./data";
import { rollInjury } from "./development";
import { fightChance } from "./fight";
import { FINISHER_POOL, titleMatchStats } from "./match";
import { scalePopularity } from "./perks";
import { bondOf, enemiesInShow, friendsInShow } from "./relations";
import { clamp, pick, type Rng } from "./rng";
import { CAREER_THEMES } from "./themes";
import type { CareerAction, CareerState, OutcomeOption, Proposal, ProposalKind } from "./types";
import {
  activeIn,
  brandRank,
  contenderScore,
  findWrestler,
  focusTier,
  holderName,
  holdsBelt,
  wrestlerName,
  wrestlerOverall,
} from "./world";

type Effect = { ovr?: number; pop?: number };

function opt(id: string, label: string, chance: number, tone: OutcomeOption["tone"], fx: Effect = {}): OutcomeOption {
  return { id, label, chance, tone, ...fx };
}

/** Dois desfechos: o bom com `chance`, o outro com o resto (em passos de 5%). */
function split(
  good: [id: string, label: string, fx: Effect],
  other: [id: string, label: string, fx: Effect],
  chance: number,
  otherTone: OutcomeOption["tone"] = "bad",
): OutcomeOption[] {
  const c = Math.round(Math.min(0.95, Math.max(0.05, chance)) * 20) / 20;
  return [
    opt(good[0], good[1], c, "good", good[2]),
    opt(other[0], other[1], Math.round((1 - c) * 100) / 100, otherTone, other[2]),
  ];
}

function base(
  kind: ProposalKind,
  category: string,
  headline: string,
  description: string,
): Omit<Proposal, "accept" | "refuse"> {
  return { kind, category, headline, description, wrestlerId: null, beltId: null, targetBrand: null };
}

/** Três desfechos (bom, meio, ruim), com as chances arredondadas e somando 1. */
function three(
  good: [id: string, label: string, fx: Effect],
  mid: [id: string, label: string, fx: Effect],
  bad: [id: string, label: string, fx: Effect],
  goodChance: number,
  midShare: number,
): OutcomeOption[] {
  const g = Math.round(clamp(goodChance, 0.05, 0.9) * 20) / 20;
  const m = Math.round((1 - g) * midShare * 20) / 20;
  const b = Math.round((1 - g - m) * 100) / 100;
  return [
    opt(good[0], good[1], g, "good", good[2]),
    opt(mid[0], mid[1], m, "neutral", mid[2]),
    opt(bad[0], bad[1], b, "bad", bad[2]),
  ].filter((o) => o.chance > 0);
}

/** Cinturão individual do seu show que esse lutador segura, se houver. */
function singlesBeltOf(state: CareerState, id: string): Belt | null {
  return (
    BELTS.find((b) => b.brand === state.brand && b.tier !== "duplas" && state.champions[b.id].includes(id)) ?? null
  );
}

/** Alguém do seu show, fora das listas informadas. */
function someone(state: CareerState, rng: Rng, exclude: (string | null)[]): string | null {
  const pool = activeIn(state, state.brand).filter((w) => !exclude.includes(w.id));
  return pool.length > 0 ? pick(rng, pool).id : null;
}

const FACTION_NAMES = [
  "The Syndicate",
  "Iron Circle",
  "New Dynasty",
  "The Collective",
  "Sangue Novo",
  "Ordem do Ringue",
  "Black Crown",
  "The Vanguard",
  "Os Imparáveis",
  "Last Rites",
];

/** Quantas músicas cada proposta de entrada oferece. */
const THEME_CHOICES = 3;

/** Já deixou passar uma chamada: a próxima não dá para recusar. */
function isFinalCall(state: CareerState): boolean {
  return state.brand === "nxt" && state.nxtRefusals >= 1;
}

/** O ano que vem é o da última luta: não dá mais para prometer uma luta pelo título. */
function canPromiseShot(state: CareerState): boolean {
  return state.age < RETIREMENT_AGE - 1;
}

/** Popularidade a partir da qual a torcida passa a exigir a sua chance pelo cinturão. */
export const CLAMOR_POPULARITY = 75;

/** O cinturão que a torcida quer ver com você: o do foco, o mundial para quem está perto do topo, senão o secundário. */
function crowdBelt(state: CareerState): Belt | null {
  if (!BRANDS[state.brand].mainRoster || state.titleShot) return null;
  if (BELTS.some((b) => b.brand === state.brand && b.tier !== "duplas" && holdsBelt(state, b.id))) return null;
  const focus = focusTier(state);
  const near = brandRank(state, overallOf(state.attributes)) <= 10;
  return beltFor(state.brand, focus === "mundial" || (near && focus !== "secundario") ? "mundial" : "secundario");
}

type Builder = (state: CareerState, rng: Rng) => Proposal | null;

/** Propostas da empresa (as iniciativas são montadas à parte, em `buildInitiative`). */
type OfferKind = Exclude<ProposalKind, CareerAction["type"]>;

const BUILDERS: Record<OfferKind, Builder> = {
  // --- Personagem ----------------------------------------------------------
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
      refuse: split(["essencia", "Fiel ao personagem: o público respeita", { pop: 3 }], ["esquecido", "Criativo te deixa de lado", { pop: -2 }], 0.65),
    };
  },

  gimmick: () => ({
    ...base(
      "gimmick",
      "Personagem",
      "Querem te dar uma gimmick completamente nova",
      "Nome novo, história nova, atitude nova. Pode virar ícone ou meme.",
    ),
    accept: split(["icone", "Vira ícone", { pop: 8, ovr: 1 }], ["meme", "Vira meme", { pop: -6, ovr: -1 }], 0.5),
    refuse: split(["autentico", "Autenticidade conquista o vestiário", { pop: 3 }], ["parado", "Personagem fica parado no tempo", { pop: -2 }], 0.65),
  }),

  figurino: () => ({
    ...base(
      "figurino",
      "Figurino",
      "O departamento de figurino quer mudar todo o seu visual",
      "Jaqueta nova, cores novas, talvez uma máscara. Visual vende camiseta, mas o público é apegado.",
    ),
    accept: split(["iconico", "Visual icônico", { pop: 5 }], ["piada", "Visual vira piada", { pop: -3 }], 0.65),
    refuse: split(["classico", "O clássico nunca morre", { pop: 2 }], ["datado", "Fica com cara de datado", { pop: -1 }], 0.6, "neutral"),
  }),

  entrada: (state, rng) => {
    const pool = CAREER_THEMES.map((t) => t.id).filter((id) => id !== state.themeId);
    const themeIds: string[] = [];
    while (themeIds.length < THEME_CHOICES && pool.length > 0) {
      themeIds.push(...pool.splice(Math.floor(rng() * pool.length), 1));
    }
    const main = BRANDS[state.brand].mainRoster;
    return {
      ...base(
        "entrada",
        "Música de entrada",
        main ? `O ${BRANDS[state.brand].name} quer uma música de entrada nova para você` : "A produção quer trocar a sua música de entrada",
        "Ela toca antes das suas lutas pelo título. Escolha uma e veja se a torcida compra, ou fique com a que já tem.",
      ),
      themeIds,
      acceptLabel: "TROCAR",
      refuseLabel: "MANTER",
      accept: split(["arena", "A arena canta junto a música nova", { ovr: 1, pop: 6 }], ["silencio", "Silêncio: ninguém reconhece você", { pop: -5 }], 0.6),
      refuse: split(["raiz", "Sua música vira hino da torcida", { pop: 4 }], ["enjoou", "A torcida enjoou da música antiga", { pop: -3 }], 0.5),
    };
  },

  manager: () => ({
    ...base(
      "manager",
      "Manager",
      "Um manager veterano quer ser o seu porta-voz",
      "Falastrão, genial e sem escrúpulos. Já levou outros ao topo do card… e já traiu alguns no caminho.",
    ),
    acceptLabel: "CONTRATAR",
    refuseLabel: "DISPENSAR",
    accept: split(["topo", "Ele te leva ao main event", { ovr: 1, pop: 7 }], ["traicao", "Ele te trai no maior evento do ano", { pop: -6 }], 0.65),
    refuse: split(["voz", "Você fala por si e cresce no microfone", { pop: 4 }], ["nada", "Segue sem porta-voz", {}], 0.7, "neutral"),
  }),

  moveset: (state, rng) => {
    const finisher = pick(rng, FINISHER_POOL[state.identity.archetypeId].filter((f) => f !== state.finisher));
    return {
      ...base(
        "moveset",
        "Move set",
        `Seu treinador quer um finalizador novo: o ${finisher}`,
        `Trocar o ${state.finisher} por um golpe mais arriscado e mais bonito. Aceitando, é ele que fecha as suas lutas.`,
      ),
      finisher,
      acceptLabel: "TROCAR O GOLPE",
      refuseLabel: "MANTER",
      accept: split(["marca", `${finisher} vira marca registrada`, { ovr: 2, pop: 3 }], ["arriscado", "O golpe ainda não encaixa", { ovr: -1 }], 0.6),
      refuse: split(["refina", `Aperfeiçoa o ${state.finisher}`, { ovr: 1, pop: 1 }], ["previsivel", "Fica previsível", {}], 0.6, "neutral"),
    };
  },

  promo: () => ({
    ...base(
      "promo",
      "Microfone",
      "Um veterano oferece aulas de promo",
      "Saber falar no microfone separa o meio de card do main event.",
    ),
    accept: split(["aprende", "Aprende a vender", { ovr: 2, pop: 3 }], ["nada", "Não pega o jeito", {}], 0.8, "neutral"),
    refuse: split(["natural", "Seu jeito natural funciona", { pop: 3 }], ["trava", "Trava no microfone ao vivo", { pop: -2 }], 0.6),
  }),

  // --- Fora do ringue -------------------------------------------------------
  podcast: () => ({
    ...base(
      "podcast",
      "Mídia",
      "Um podcast gigante quer uma entrevista sem filtro",
      "Falar o que pensa da empresa dá audiência. Também dá dor de cabeça.",
    ),
    accept: split(["viral", "Vira assunto do mês", { pop: 6 }], ["polemica", "Polêmica pesada", { pop: -7 }], 0.5),
    refuse: split(["misterio", "O silêncio aumenta o mistério", { pop: 3 }], ["nada", "Nada muda", {}], 0.6, "neutral"),
  }),

  hollywood: () => ({
    ...base(
      "hollywood",
      "Hollywood",
      "Um estúdio quer você no próximo filme de ação",
      "Seis meses longe do ringue. Se der certo, todo mundo vai saber o seu nome.",
    ),
    acceptLabel: "FAZER O FILME",
    accept: split(["estrela", "Vira estrela", { pop: 12, ovr: -2 }], ["fracasso", "Fracasso de bilheteria", { pop: -4, ovr: -2 }], 0.55),
    refuse: split(["foco", "Foco total no ringue", { ovr: 2 }], ["arrepende", "Outro lutador pega o papel e estoura", { pop: -3 }], 0.6),
  }),

  familia: (_, rng) => {
    const variant = pick(rng, ["filho", "pai", "casamento"] as const);
    if (variant === "filho") {
      return {
        ...base(
          "familia",
          "Família",
          "Seu primeiro filho vai nascer no meio da turnê",
          "A empresa te libera por um mês. Ou você segue na estrada e dedica as lutas ao bebê.",
        ),
        acceptLabel: "FICAR EM CASA",
        refuseLabel: "SEGUIR NA ESTRADA",
        accept: [opt("casa", "Momento em família, cabeça renovada", 1, "good", { ovr: 1, pop: -1 })],
        refuse: split(["dedica", "Dedica a vitória ao filho na TV", { pop: 5 }], ["distante", "Cabeça longe do ringue", { ovr: -2 }], 0.55),
      };
    }
    if (variant === "pai") {
      return {
        ...base("familia", "Família", "Seu pai ficou doente", "Você pode tirar uma licença para ficar perto dele durante o tratamento."),
        acceptLabel: "TIRAR LICENÇA",
        refuseLabel: "CONTINUAR LUTANDO",
        accept: [opt("cuida", "Fica perto de quem importa", 1, "good", { ovr: 1, pop: -2 })],
        refuse: split(["homenagem", "Luta em homenagem a ele e emociona a arena", { pop: 6 }], ["abalado", "Abalado, rende menos", { ovr: -2, pop: -1 }], 0.5),
      };
    }
    return {
      ...base(
        "familia",
        "Família",
        "Seu casamento pode virar um reality show",
        "A TV quer filmar tudo, da festa à lua de mel. Fama garantida, privacidade nenhuma.",
      ),
      acceptLabel: "TOPAR O REALITY",
      accept: split(["febre", "O reality vira febre", { pop: 8 }], ["briga", "Brigas do casal viram manchete", { pop: -5 }], 0.55),
      refuse: [opt("paz", "Casamento em paz, longe das câmeras", 1, "good", { ovr: 1 })],
    };
  },

  academia: () => ({
    ...base(
      "academia",
      "Negócios",
      "Abrir a sua própria escola de wrestling",
      "Ensinar a molecada nas folgas dá prestígio. Também toma tempo, dinheiro e sono.",
    ),
    acceptLabel: "ABRIR A ESCOLA",
    accept: split(["lota", "A escola lota e você aprende ensinando", { ovr: 1, pop: 3 }], ["prejuizo", "Prejuízo e noites sem dormir", { ovr: -2 }], 0.6),
    refuse: split(["foco", "Foco total na própria carreira", { ovr: 1, pop: 1 }], ["nada", "Nada muda", {}], 0.55, "neutral"),
  }),

  videogame: () => ({
    ...base(
      "videogame",
      "Licenciamento",
      "Querem você na capa do videogame do ano",
      "Seu rosto na caixa do jogo. O cachê é bom, mas dá para negociar mais.",
    ),
    acceptLabel: "ACEITAR O CACHÊ",
    refuseLabel: "NEGOCIAR",
    accept: [opt("capa", "Capa do jogo do ano", 1, "good", { pop: 6 })],
    refuse: split(["bonus", "Leva a capa e um bônus gordo", { pop: 9 }], ["outro", "Escolhem outro lutador", { pop: -2 }], 0.5),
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
    refuse: split(["respeito", "Ganha o respeito do vestiário", { pop: 4 }], ["nada", "Segue limpo", {}], 0.65, "neutral"),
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
      refuse: split(["descanso", "Descansa e chega inteiro na temporada", { ovr: 1 }], ["ferrugem", "Perde um pouco do ritmo", {}], 0.8, "neutral"),
    };
  },

  tecnica: () => ({
    ...base(
      "tecnica",
      "Nutrição",
      "Nutricionista propõe uma dieta nova",
      "Menos peso, mais fôlego. Pode te deixar mais rápido ou tirar a força que você tem.",
    ),
    accept: split(["melhora", "Dá certo", { ovr: 3 }], ["piora", "Dá errado", { ovr: -2 }], 0.6),
    refuse: split(["forca", "Mantém a força que tem", { ovr: 1 }], ["nada", "Nada muda", {}], 0.7, "neutral"),
  }),

  musculacao: () => ({
    ...base(
      "musculacao",
      "Musculação",
      "Um ciclo pesado de musculação para ganhar massa",
      "Seis meses levantando mais peso do que nunca. Pode virar potência no ringue, ou te deixar lento e travado.",
    ),
    acceptLabel: "PUXAR FERRO",
    refuseLabel: "MANTER O PESO",
    accept: split(["forte", "Ganha massa e explosão", { ovr: 4 }], ["travado", "Fica pesado e sem fôlego", { ovr: -3 }], 0.6),
    refuse: split(["tv", "Sem treino extra, sobra tempo para a TV", { pop: 4 }], ["igual", "Os outros crescem, você não", { ovr: -1 }], 0.65),
  }),

  lifestyle: (_, rng) => {
    const variant = pick(rng, ["regrada", "gelo", "montanha"] as const);
    const text = {
      regrada: ["Um novo estilo de vida: sono, zero álcool e nada de festa", "Oito horas de sono, comida de verdade e celular longe da cama. Funciona, se você aguentar a rotina na estrada."],
      gelo: ["Banho de gelo, jejum e meditação às cinco da manhã", "Um guru jura que isso mudou a vida de vários atletas. O nutricionista da empresa torce o nariz."],
      montanha: ["Largar a cidade e ir morar nas montanhas", "Treino na altitude, lenha para cortar e nenhum vizinho. Longe de tudo, inclusive da equipe que cuida de você."],
    }[variant];
    const [chance, up, down] = { regrada: [0.65, 3, -2], gelo: [0.5, 5, -4], montanha: [0.6, 4, -3] }[variant];
    return {
      ...base("lifestyle", "Novo lifestyle", text[0], text[1]),
      acceptLabel: "MUDAR DE VIDA",
      refuseLabel: "SEGUIR COMO ESTÁ",
      accept: split(["renovado", "O corpo responde: você é outro atleta", { ovr: up }], ["esgotado", "A rotina te esgota", { ovr: down }], chance),
      refuse: split(["festa", "Continua sendo a alma da festa", { pop: 4 }], ["ressaca", "A noite cobra o preço", { ovr: -1 }], 0.65),
    };
  },

  "artes-marciais": () => ({
    ...base(
      "artes-marciais",
      "Treino",
      "Um camp de MMA abriu as portas para você",
      "Sparring de verdade com lutadores profissionais. Dá para voltar com um arsenal novo, ou todo quebrado.",
    ),
    acceptLabel: "ENTRAR NO CAMP",
    accept: split(["arsenal", "Volta com um arsenal novo", { ovr: 5 }], ["quebrado", "Volta moído dos treinos", { ovr: -4 }], 0.55),
    refuse: split(["show", "Fica nos shows e na boca do povo", { pop: 4 }], ["nada", "Nada muda", {}], 0.7, "neutral"),
  }),

  fisio: () => ({
    ...base(
      "fisio",
      "Saúde",
      "O departamento médico sugere fisioterapia preventiva",
      "Um mês longe dos shows cuidando do corpo. Menos risco de lesão nos próximos 3 anos.",
    ),
    accept: [opt("cuida", "Corpo blindado", 1, "good", { ovr: 1, pop: -2 })],
    refuse: split(["ritmo", "Fica no ritmo e brilha na TV", { pop: 3 }], ["nada", "Nada muda", {}], 0.6, "neutral"),
  }),

  carga: () => ({
    ...base(
      "carga",
      "Agenda",
      "A empresa quer você em todos os house shows do ano",
      "Mais lutas, mais tempo de TV e mais desgaste. O corpo aguenta?",
    ),
    accept: split(["presenca", "Vira presença fixa", { pop: 5 }], ["lesao", "O corpo cobra: lesão", {}], 0.7),
    refuse: split(["poupa", "Menos lutas, corpo inteiro", { ovr: 1 }], ["sumido", "Some dos shows", { pop: -3 }], 0.6),
  }),

  turne: (_, rng) => {
    const where = pick(rng, ["na Arábia Saudita", "pela Europa", "pela Austrália", "pelo México e Brasil"]);
    return {
      ...base("turne", "Turnê", `Convite para a turnê ${where}`, "Arenas lotadas fora dos EUA. Viagem longa, corpo cansado."),
      accept: split(["lota", "A arena canta seu nome", { pop: 5 }], ["lesao", "Lesão na viagem", {}], 0.75),
      refuse: split(["descansa", "Descansa enquanto os outros viajam", { ovr: 1 }], ["nada", "Nada muda", {}], 0.75, "neutral"),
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
        "Cânticos contra você em todo show. Aguenta a pressão ou pede para trocar de show?",
      ),
      targetBrand: target,
      acceptLabel: "AGUENTAR",
      refuseLabel: "TROCAR DE SHOW",
      accept: split(["vira", "Vira o jogo", { pop: 6 }], ["pressao", "Pressão mental", { ovr: -2, pop: -2 }], 0.4),
      refuse: split(["recomeco", `Recomeça bem no ${BRANDS[target].name}`, { pop: 4 }], ["perdido", "Fica perdido no show novo", { pop: -2 }], 0.6),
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

  "troca-marca": (state, rng) => {
    if (!BRANDS[state.brand].mainRoster) return null;
    const target: BrandId = state.brand === "raw" ? "smackdown" : "raw";
    const years = state.year - state.brandSince;
    const shakeup = years >= 4 && rng() < 0.6;
    return {
      ...base(
        "troca-marca",
        shakeup ? "Superstar Shake-up" : "Draft",
        shakeup ? `Shake-up: o ${BRANDS[target].name} te escolheu no draft` : `O ${BRANDS[target].name} quer você no elenco`,
        shakeup
          ? `${years} anos no ${BRANDS[state.brand].name}. A empresa quer sacudir os elencos, e você está na lista.`
          : "Vestiário novo, rivais novos. Às vezes recomeçar é o que faltava.",
      ),
      targetBrand: target,
      acceptLabel: "TROCAR DE SHOW",
      refuseLabel: "FICAR",
      accept: split(["destaque", "Recomeço com destaque", { pop: 5, ovr: 1 }], ["perdido", "Fica perdido no card", { pop: -3 }], 0.65),
      refuse: split(["lider", "Vira líder do vestiário atual", { pop: 3 }], ["nada", "Nada muda", {}], 0.65, "neutral"),
    };
  },

  convocacao: (state, rng) => {
    if (state.brand !== "nxt") return null;
    const target: BrandId = rng() < 0.5 ? "raw" : "smackdown";
    const final = isFinalCall(state);
    return {
      ...base(
        "convocacao",
        "Main roster",
        `O ${BRANDS[target].name} quer você no elenco principal`,
        final
          ? "Você já deixou passar uma chamada. Desta vez não é convite, é ordem: o NXT ficou pequeno para você."
          : "Você chamou atenção no NXT. Dá para adiar uma vez só: a próxima chamada é definitiva.",
      ),
      targetBrand: target,
      acceptLabel: final ? "SUBIR AO MAIN ROSTER" : undefined,
      accept: split(["estreia", "Estreia forte na TV", { pop: 10 }], ["sofre", "Sente o peso da TV", { pop: 3 }], 0.65, "neutral"),
      refuse: final
        ? []
        : split(["lapida", "Mais um ano no NXT lapidando o jogo", { ovr: 1, pop: 1 }], ["esfria", "O hype esfria", { pop: -3 }], 0.5),
    };
  },

  japao: () => ({
    ...base(
      "japao",
      "Excursão",
      "Convite para três meses de excursão no Japão",
      "Lutas duras, público exigente, muito aprendizado. Mas longe da TV você pode ser esquecido.",
    ),
    accept: split(["evolui", "Volta mais técnico", { ovr: 2, pop: -2 }], ["esquecido", "Some da TV", { pop: -6 }], 0.65),
    refuse: split(["tv", "Fica na TV e ganha espaço", { pop: 3 }], ["nada", "Nada muda", {}], 0.7, "neutral"),
  }),

  // --- Cinturões -----------------------------------------------------------
  mitb: (state) => {
    if (!BRANDS[state.brand].mainRoster || state.briefcase !== null) return null;
    const rank = brandRank(state, overallOf(state.attributes));
    // Quanto mais no topo do show, mais chance de pegar a maleta.
    const chance = Math.round(Math.min(0.6, Math.max(0.2, 0.6 - (rank - 1) * 0.04)) * 20) / 20;
    return {
      ...base(
        "mitb",
        "Money in the Bank",
        "Você está escalado para a luta de escadas do Money in the Bank",
        "Quem pega a maleta dourada escolhe quando e de quem roubar um cinturão. Mas a escada cobra caro de quem cai.",
      ),
      acceptLabel: "SUBIR A ESCADA",
      refuseLabel: "ABRIR MÃO",
      accept: split(["maleta", "Pega a maleta dourada", { pop: 6 }], ["queda", "Cai da escada", { ovr: -1, pop: -1 }], chance),
      refuse: split(["poupa", "Poupa o corpo das escadas", { ovr: 1 }], ["fora", "Fica de fora do evento", { pop: -2 }], 0.5, "neutral"),
    };
  },

  "luta-titulo": (state) => {
    const ovr = overallOf(state.attributes);
    const rank = brandRank(state, ovr);
    const partner = state.tagPartnerId ? findWrestler(state, state.tagPartnerId) : undefined;
    const withPartner = !!partner && !partner.retired && partner.brand === state.brand;
    const open = (id: BeltId) => {
      const b = beltById(id);
      if (b.brand !== state.brand || holdsBelt(state, id)) return false;
      if (state.champions[id].includes("player") || state.champions[id].length === 0) return false;
      return b.tier !== "duplas" || withPartner;
    };
    // Luta garantida (Royal Rumble, provocação ao campeão…): passa por cima do ranking.
    const guaranteed = state.titleShot !== null && open(state.titleShot);
    let belt: BeltId | null = guaranteed ? state.titleShot : null;
    if (!belt) {
      // Que cinturão você pode disputar, pelo ranking do show.
      const options: [BeltTier, number][] =
        state.brand === "nxt" ? [["nxt", 5], ["secundario", 15]] : [["mundial", 4], ["secundario", 15]];
      if (withPartner) options.push(["duplas", 14]);
      // O foco da temporada passa na frente e abre a janela.
      const focus = focusTier(state);
      const i = options.findIndex(([t]) => t === focus);
      if (i >= 0) {
        const [[tier, window]] = options.splice(i, 1);
        options.unshift([tier, window + 3]);
      }
      for (const [tier, window] of options) {
        const b = beltFor(state.brand, tier);
        if (!b || rank > window || !open(b.id)) continue;
        belt = b.id;
        break;
      }
    }
    if (!belt) return null;
    const holders = state.champions[belt];
    const chance = fightChance(titleMatchStats(state, belt), state.popularity);
    const who = holderName(state, holders);
    return {
      ...base(
        "luta-titulo",
        "Luta especial",
        `Luta pelo ${beltById(belt).name} contra ${who}`,
        guaranteed
          ? "Você conquistou o direito de desafiar o campeão. O OVR pesa, e o seu estilo também: cada atributo conta no ringue."
          : "A diretoria marcou a luta para o próximo grande evento. O OVR pesa, e o seu estilo também: cada atributo conta no ringue.",
      ),
      wrestlerId: holders[0],
      beltId: belt,
      acceptLabel: "IR PARA A LUTA",
      refuseLabel: "PEDIR MAIS TEMPO",
      accept: [
        opt("vence", "Vence e leva o cinturão", chance, "good", { pop: 6 }),
        opt("perde", "Perde a luta", Math.round((1 - chance) * 100) / 100, "bad", { pop: -2 }),
      ],
      refuse: split(["prepara", "Treina e volta mais forte", { ovr: 1, pop: 1 }], ["diretoria", "A diretoria não gosta", { pop: -3 }], 0.6),
    };
  },

  clamor: (state) => {
    const belt = crowdBelt(state);
    if (!belt) return null;
    return {
      ...base(
        "clamor",
        "Movimento da torcida",
        `A torcida exige a sua chance pelo ${belt.shortName}`,
        "Cânticos em toda arena, cartazes na primeira fila. A diretoria não queria você nessa luta, mas não dá mais para ignorar.",
      ),
      beltId: belt.id,
      acceptLabel: "LIDERAR O MOVIMENTO",
      refuseLabel: "PEDIR CALMA",
      accept: split(["cede", "A diretoria cede: a luta pelo cinturão é sua", { pop: 2 }], ["abafa", "A diretoria abafa o movimento", { pop: -6 }], 0.75),
      refuse: split(["trabalha", "Trabalha quieto e melhora no ringue", { ovr: 2 }], ["esfria", "O movimento esfria", { pop: -5 }], 0.6),
    };
  },

  // --- Despedida -----------------------------------------------------------
  "ultima-luta": (state) => {
    const rival = findWrestler(state, state.farewell?.rivalId ?? farewellTargets(state)[0]?.id ?? null);
    if (!rival) return null;
    const chance = clamp(0.5 + (contenderScore(state, overallOf(state.attributes)) - rival.overall) * 0.03, 0.15, 0.85);
    return {
      ...base(
        "ultima-luta",
        "Despedida",
        `A última luta da sua carreira: você contra ${rival.name}`,
        "Arena lotada, família na primeira fila. Dá para sair vencendo, ou sair de costas e passar a tocha, como manda a tradição.",
      ),
      wrestlerId: rival.id,
      acceptLabel: "LUTAR PARA VENCER",
      refuseLabel: "PASSAR A TOCHA",
      accept: split(["vence", `Vence ${rival.name} e se despede por cima`, { pop: 10 }], ["perde", "Cai lutando na última noite", { pop: 3 }], chance, "neutral"),
      refuse: [opt("tocha", `Passa a tocha para ${rival.name}, com a arena de pé`, 1, "good", { pop: 7 })],
    };
  },

  // --- Pessoas -------------------------------------------------------------
  dupla: (state, rng) => {
    if (state.tagPartnerId) return null;
    const ovr = overallOf(state.attributes);
    const focused = state.focus === "duplas";
    // Gente do seu show (inimigos fora). Amigos pesam mais; com foco em duplas, quem tem
    // OVR parecido com o seu é quem aparece.
    const pool = activeIn(state, state.brand).filter((w) => !state.enemies.includes(w.id));
    if (pool.length === 0) return null;
    const weight = (w: (typeof pool)[number]) => {
      const fit = focused ? Math.max(0.03, 1 - Math.abs(w.overall - ovr) / 8) ** 2 : 1;
      return fit * (state.friends.includes(w.id) ? 2 : 1);
    };
    let roll = rng() * pool.reduce((sum, w) => sum + weight(w), 0);
    const partner = pool.find((w) => (roll -= weight(w)) <= 0) ?? pool[0];
    const friend = state.friends.includes(partner.id);
    const gap = Math.abs(partner.overall - ovr);
    const fit =
      gap <= 3
        ? "Nível parecido com o seu: vocês se completam."
        : gap <= 6
          ? "Níveis próximos: dá liga com um pouco de treino."
          : partner.overall > ovr
            ? "Ele está acima de você no card: pode te puxar, ou te ofuscar."
            : "Ele está abaixo de você no card: você carregaria a dupla.";
    const chance = 0.55 + (friend ? 0.15 : 0) + (gap <= 3 ? 0.1 : gap <= 6 ? 0.05 : -0.05);
    return {
      ...base(
        "dupla",
        "Dupla",
        `${partner.name} quer formar dupla com você`,
        `${friend ? "Vocês já são amigos. " : ""}OVR ${partner.overall} contra o seu ${ovr}. ${fit}`,
      ),
      wrestlerId: partner.id,
      acceptLabel: "FORMAR DUPLA",
      accept: split(["quimica", "Química explosiva", { pop: 4 }], ["traicao", "Te trai na TV", { pop: -3 }], chance),
      refuse: split(["solo", "Carreira solo ganha força", { pop: 2 }], ["magoa", `${partner.name} leva para o pessoal`, {}], 0.6),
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
      refuse: split(["lobo", "Lobo solitário: o público respeita", { pop: 3 }], ["ofende", "Ele leva para o pessoal", {}], 0.5),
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
      refuse: split(["paz", "Evita a briga e foca no ringue", { ovr: 1 }], ["covarde", "Te chamam de covarde na TV", { pop: -3 }], 0.5),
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
      refuse: split(["foco", "Foca no próprio jogo", { ovr: 1 }], ["nada", "Nada muda", {}], 0.7, "neutral"),
    };
  },

  // --- Eventos ---------------------------------------------------------------
  rumble: (state) => {
    const world = beltFor(state.brand, "mundial");
    if (!world || holdsBelt(state, world.id) || state.titleShot) return null;
    const rank = brandRank(state, overallOf(state.attributes));
    return {
      ...base(
        "rumble",
        "Royal Rumble",
        "Você foi escalado para o Royal Rumble",
        `Trinta lutadores, um vencedor. Quem sobra no ringue ganha uma luta garantida pelo ${world.name}.`,
      ),
      beltId: world.id,
      acceptLabel: "ENTRAR NO RUMBLE",
      refuseLabel: "FICAR DE FORA",
      accept: three(
        ["vence", "Vence o Royal Rumble", { pop: 8 }],
        ["final", "Fica entre os últimos quatro", { pop: 2 }],
        ["cedo", "Eliminado nos primeiros minutos", { pop: -2 }],
        0.35 - (rank - 1) * 0.025,
        0.55,
      ),
      refuse: split(["poupa", "Poupa o corpo para a temporada", { ovr: 1 }], ["fora", "Ninguém lembra de você no evento", { pop: -1 }], 0.7, "neutral"),
    };
  },

  torneio: (state) => {
    const main = BRANDS[state.brand].mainRoster;
    const rank = brandRank(state, overallOf(state.attributes));
    const name = main ? "King of the Ring" : "NXT Breakout Tournament";
    return {
      ...base(
        "torneio",
        "Torneio",
        `Convite para o ${name}`,
        main
          ? "Chave de oito lutadores, três lutas em uma noite. O rei sai coroado e com moral na diretoria."
          : "O torneio que revela as promessas do NXT. Quem vence ganha uma luta pelo North American.",
      ),
      acceptLabel: "ENTRAR NA CHAVE",
      accept: three(
        ["coroado", main ? "Coroado rei do ringue" : "Vence o Breakout", { pop: 7, ovr: 1 }],
        ["semi", "Cai na semifinal", { pop: 2 }],
        ["primeira", "Cai na primeira rodada", { pop: -2 }],
        0.4 - (rank - 1) * 0.03,
        0.6,
      ),
      refuse: split(["descansa", "Descansa e chega inteiro", { ovr: 1 }], ["fora", "O torneio acontece sem você", {}], 0.7, "neutral"),
    };
  },

  celebridade: () => ({
    ...base(
      "celebridade",
      "Celebridade",
      "Um influenciador famoso quer lutar com você na WrestleMania",
      "Milhões de seguidores assistindo. Mas se você perder para ele, vira piada para sempre.",
    ),
    acceptLabel: "TOPAR A LUTA",
    accept: split(["mainstream", "O mundo inteiro assiste", { pop: 10 }], ["vexame", "Perde para o famoso e vira meme", { pop: -6 }], 0.6),
    refuse: split(["purista", "Fãs raiz e vestiário te respeitam", { pop: 4 }], ["chato", "Te chamam de chato nas redes", { pop: -1 }], 0.7),
  }),

  lenda: () => ({
    ...base(
      "lenda",
      "Lenda",
      "Uma lenda volta para uma última luta, e escolheu você",
      "Hall da Fama, arena lotada, nostalgia no ar. Pode ser a passagem da tocha, ou você vira só o coadjuvante.",
    ),
    acceptLabel: "ENCARAR A LENDA",
    accept: split(["tocha", "A lenda passa a tocha para você", { pop: 8, ovr: 1 }], ["sombra", "Fica na sombra da lenda", { pop: -2 }], 0.6),
    refuse: split(["caminho", "Constrói a própria história", { pop: 3 }], ["nada", "Nada muda", {}], 0.7, "neutral"),
  }),

  documentario: () => ({
    ...base(
      "documentario",
      "Mídia",
      "Uma série documental quer acompanhar o seu ano",
      "Câmeras em casa, na academia e no vestiário. O público vai te conhecer de verdade, para o bem e para o mal.",
    ),
    acceptLabel: "LIBERAR AS CÂMERAS",
    accept: split(["humaniza", "A série te humaniza", { pop: 7 }], ["exposto", "Seus defeitos viram assunto", { pop: -4 }], 0.6),
    refuse: split(["foco", "Foco total no ringue", { ovr: 1 }], ["nada", "Nada muda", {}], 0.75, "neutral"),
  }),

  comentarista: () => ({
    ...base(
      "comentarista",
      "Microfone",
      "Convite para comentar os shows nas suas folgas",
      "Mesa de comentários, ao vivo, toda semana. Ótimo para o carisma, cansativo para o corpo.",
    ),
    accept: split(["voz", "Vira uma voz querida do público", { pop: 4 }], ["gafe", "Gafe ao vivo viraliza", { pop: -3 }], 0.7),
    refuse: split(["ringue", "Foco no ringue", { ovr: 1 }], ["nada", "Nada muda", {}], 0.7, "neutral"),
  }),

  redes: () => ({
    ...base(
      "redes",
      "Redes sociais",
      "Uma treta sua nas redes sociais viralizou",
      "Um colega te provocou e você respondeu. Agora todo mundo quer saber o próximo capítulo.",
    ),
    acceptLabel: "ALIMENTAR A TRETA",
    refuseLabel: "APAGAR O POST",
    accept: split(["viral", "A treta vira storyline", { pop: 6 }], ["multa", "Multa e bronca da diretoria", { pop: -4 }], 0.55),
    refuse: split(["maduro", "Sai como o adulto da história", { pop: 2 }], ["fraco", "Parece que recuou", { pop: -1 }], 0.7),
  }),

  patrocinio: () => ({
    ...base(
      "patrocinio",
      "Patrocínio",
      "Uma marca de energético quer você como garoto-propaganda",
      "Comerciais na TV e outdoor na cidade. A agenda de gravações vai disputar espaço com os treinos.",
    ),
    acceptLabel: "ASSINAR",
    accept: split(["campanha", "Campanha nacional", { pop: 5 }], ["agenda", "Agenda de gravações te cansa", { pop: 2, ovr: -1 }], 0.7, "neutral"),
    refuse: split(["imagem", "Mantém o foco nos treinos", { ovr: 1 }], ["nada", "Nada muda", {}], 0.65, "neutral"),
  }),

  cirurgia: () => ({
    ...base(
      "cirurgia",
      "Saúde",
      "Os médicos recomendam operar o joelho agora",
      "Seis meses parado, mas você volta inteiro e protegido por anos. Ou dá para lutar no sacrifício.",
    ),
    acceptLabel: "OPERAR AGORA",
    refuseLabel: "LUTAR NO SACRIFÍCIO",
    accept: [opt("opera", "Volta zerado e protegido", 1, "good", { ovr: 1, pop: -3 })],
    refuse: split(["guerreiro", "Luta no sacrifício e vira guerreiro", { pop: 4 }], ["lesao", "O joelho cede", {}], 0.6),
  }),

  "empresa-rival": () => ({
    ...base(
      "empresa-rival",
      "Contrato",
      "A empresa rival oferece um contrato milionário",
      "Dá para usar a proposta como alavanca na renovação, ou mostrar lealdade à casa.",
    ),
    acceptLabel: "USAR DE ALAVANCA",
    refuseLabel: "MOSTRAR LEALDADE",
    accept: split(["aumento", "Aumento e mais espaço na TV", { pop: 5 }], ["queimado", "A diretoria descobre e te congela", { pop: -6 }], 0.55),
    refuse: split(["recompensa", "A diretoria recompensa com uma luta pelo título", { pop: 2 }], ["nada", "Lealdade não paga as contas", { pop: 1 }], 0.45, "neutral"),
  }),

  // --- Relações --------------------------------------------------------------
  aposta: (state, rng) => {
    if (!BRANDS[state.brand].mainRoster) return null;
    const pool = enemiesInShow(state);
    if (pool.length === 0) return null;
    const rival = pick(rng, pool);
    const name = wrestlerName(state, rival);
    const other = BRANDS[state.brand === "raw" ? "smackdown" : "raw"].name;
    const chance = 0.5 + (contenderScore(state, overallOf(state.attributes)) - wrestlerOverall(state, rival)) * 0.03;
    return {
      ...base(
        "aposta",
        "Estipulação",
        `${name} desafia: quem perder sai do show`,
        `Uma luta para encerrar a rivalidade. Se você perder, vai embora para o ${other}.`,
      ),
      wrestlerId: rival,
      targetBrand: state.brand === "raw" ? "smackdown" : "raw",
      acceptLabel: "TOPAR A APOSTA",
      refuseLabel: "NÃO MORDER A ISCA",
      accept: split(["vence", `Vence e encerra a rivalidade com ${name}`, { pop: 8 }], ["perde", `Perde e tem que ir para o ${other}`, { pop: -4 }], chance),
      refuse: split(["foco", "Ignora a provocação e foca no ringue", { ovr: 1 }], ["covarde", "Te chamam de covarde", { pop: -3 }], 0.6),
    };
  },

  emboscada: (state, rng) => {
    const pool = enemiesInShow(state);
    if (pool.length === 0) return null;
    const rival = pick(rng, pool);
    const name = wrestlerName(state, rival);
    return {
      ...base(
        "emboscada",
        "Bastidores",
        `${name} te atacou no estacionamento`,
        "Uma emboscada covarde antes do show. Você pode revidar na frente das câmeras ou levar o caso à diretoria.",
      ),
      wrestlerId: rival,
      acceptLabel: "REVIDAR",
      refuseLabel: "DENUNCIAR",
      accept: split(["revide", "Revida e a arena explode", { pop: 5 }], ["lesao", "Leva a pior: lesão", {}], 0.7),
      refuse: split(["protegido", `A diretoria suspende ${name}`, { pop: 1, ovr: 1 }], ["dedoduro", "O vestiário te chama de dedo-duro", { pop: -2 }], 0.65),
    };
  },

  tregua: (state, rng) => {
    if (state.enemies.length === 0) return null;
    const rival = pick(rng, state.enemies);
    const name = wrestlerName(state, rival);
    const bond = bondOf(state, rival);
    return {
      ...base("tregua", "Relações", `${name} propõe uma trégua`, "Um aperto de mão no meio do ringue. Pode ser sincero… ou uma armadilha."),
      wrestlerId: rival,
      acceptLabel: "APERTAR A MÃO",
      refuseLabel: "MANTER A RIXA",
      accept: three(
        ["amigos", "Viram amigos", { pop: 2 }],
        ["fria", "Trégua fria: cada um no seu canto", { ovr: 1 }],
        ["armadilha", "Era uma armadilha", { pop: -4 }],
        0.5 - (bond - 1) * 0.1,
        0.6,
      ),
      refuse: split(["vende", "A rivalidade continua vendendo ingresso", { pop: 4 }], ["cansou", "O público cansa da briga", { pop: -1 }], 0.65),
    };
  },

  "ajuda-amigo": (state, rng) => {
    const pool = friendsInShow(state);
    if (pool.length === 0) return null;
    const friend = pick(rng, pool);
    const name = wrestlerName(state, friend);
    if (rng() < 0.5) {
      return {
        ...base(
          "ajuda-amigo",
          "Amizade",
          `${name} pede que você perca para ele na TV`,
          "Ele precisa da vitória para não ser cortado do card. Ajudar custa caro, mas amizade assim não se esquece.",
        ),
        wrestlerId: friend,
        acceptLabel: "DEIXAR ELE VENCER",
        refuseLabel: "LUTAR PARA VALER",
        accept: split(["gratidao", "A amizade fica mais forte", { pop: -2 }], ["ingrato", "Ele esquece o favor", { pop: -2 }], 0.8, "neutral"),
        refuse: split(["vence", "Vence e sobe no card", { pop: 3, ovr: 1 }], ["magoa", `${name} se afasta`, { pop: 1 }], 0.5, "neutral"),
      };
    }
    return {
      ...base(
        "ajuda-amigo",
        "Amizade",
        `${name} está apanhando de uma facção e pede reforço`,
        "Três contra um no meio do ringue. Entrar na briga é arriscado, ficar de fora também tem preço.",
      ),
      wrestlerId: friend,
      acceptLabel: "ENTRAR NA BRIGA",
      refuseLabel: "FICAR DE FORA",
      accept: split(["salva", "Vocês limpam o ringue juntos", { pop: 5 }], ["apanha", "Sobra para você também", { ovr: -1, pop: -1 }], 0.65),
      refuse: split(["poupa", "Fica inteiro e foca no seu jogo", { ovr: 1 }], ["magoa", `${name} não esquece`, {}], 0.5, "neutral"),
    };
  },
  // --- Recuperação ------------------------------------------------------------
  reinvencao: (state, rng) => {
    const variant = pick(rng, ["estilo", "camp", "dieta"] as const);
    if (variant === "estilo") {
      return {
        ...base(
          "reinvencao",
          "Reinvenção",
          "Hora de reinventar o seu estilo de luta",
          "Menos acrobacia, mais inteligência no ringue. Veteranos que se adaptam ganham anos de carreira.",
        ),
        acceptLabel: "REINVENTAR",
        refuseLabel: "MANTER O ESTILO",
        accept: split(["renasce", "O estilo novo te rejuvenesce", { ovr: 3 }], ["estranho", "Demora a encaixar", { ovr: 1 }], 0.7, "neutral"),
        refuse: split(["raiz", "A torcida ama o estilo de sempre", { pop: 2, ovr: 1 }], ["cansado", "O corpo sente", {}], 0.6, "neutral"),
      };
    }
    if (variant === "camp") {
      return {
        ...base(
          "reinvencao",
          "Recuperação",
          "Um camp de recuperação para lutadores veteranos",
          "Três meses de fisioterapia, mobilidade e treino leve com quem já trouxe muita lenda de volta.",
        ),
        acceptLabel: "IR PARA O CAMP",
        accept: split(["volta", "Volta em forma de novo", { ovr: 3, pop: -1 }], ["lento", "Recupera devagar", { ovr: 1, pop: -1 }], 0.65, "neutral"),
        refuse: split(["ritmo", "Segue no ritmo dos shows", { pop: 2 }], ["desgaste", "O desgaste continua", { ovr: -1 }], 0.6),
      };
    }
    return {
      ...base(
        "reinvencao",
        "Saúde",
        "Um programa de yoga e dieta promete te devolver o fôlego",
        "Muita gente riu, até ver veteranos voltando melhores do que nunca.",
      ),
      acceptLabel: "ENTRAR NO PROGRAMA",
      accept: split(["folego", "Recupera o fôlego e a mobilidade", { ovr: 2 }], ["desiste", "Desiste no meio", { ovr: 1 }], 0.7, "neutral"),
      refuse: split(["descansa", "Descansa nas folgas", { ovr: 1 }], ["nada", "Nada muda", {}], 0.7, "neutral"),
    };
  },

  // --- Sua facção -------------------------------------------------------------
  "criar-faccao": (state, rng) => {
    if (state.faction) return null;
    const name = pick(rng, FACTION_NAMES);
    const founders = friendsInShow(state).slice(0, 2);
    const who = founders.map((id) => wrestlerName(state, id)).join(" e ");
    return {
      ...base(
        "criar-faccao",
        "Facção",
        `Fundar a sua própria facção: ${name}`,
        founders.length > 0
          ? `${who} topam entrar com você. Com o tempo, outros vão querer fazer parte, e nem todos são confiáveis.`
          : "Você começa sozinho, mas com o tempo outros lutadores vão querer fazer parte, e nem todos são confiáveis.",
      ),
      factionName: name,
      acceptLabel: "FUNDAR",
      accept: split(["funda", `${name} nasce dominando o show`, { pop: 5 }], ["piada", "Ninguém leva a sério no começo", { pop: -2 }], 0.7),
      refuse: split(["solo", "Segue lobo solitário", { pop: 2 }], ["nada", "Nada muda", {}], 0.6, "neutral"),
    };
  },

  recruta: (state, rng) => {
    const faction = state.faction;
    if (!faction || faction.members.length >= 4) return null;
    const ovr = overallOf(state.attributes);
    const pool = activeIn(state, state.brand).filter((w) => !state.friends.includes(w.id) && !state.enemies.includes(w.id));
    if (pool.length === 0) return null;
    // Quem quer entrar costuma estar abaixo de você no card.
    const weight = (w: (typeof pool)[number]) => (w.overall <= ovr + 3 ? 3 : 1);
    let roll = rng() * pool.reduce((sum, w) => sum + weight(w), 0);
    const recruit = pool.find((w) => (roll -= weight(w)) <= 0) ?? pool[0];
    return {
      ...base(
        "recruta",
        faction.name,
        `${recruit.name} quer entrar para ${faction.name}`,
        `OVR ${recruit.overall}. Mais gente na facção é mais força no show, mas cada novo membro é um possível traidor.`,
      ),
      wrestlerId: recruit.id,
      acceptLabel: "ACEITAR NA FACÇÃO",
      refuseLabel: "RECUSAR",
      accept: split(["leal", `${recruit.name} vira soldado fiel`, { pop: 3 }], ["espiao", "Era um espião: trai a facção", { pop: -3 }], 0.8),
      refuse: split(["seleto", "Facção seleta ganha respeito", { pop: 2 }], ["magoa", `${recruit.name} leva para o pessoal`, {}], 0.65),
    };
  },

  motim: (state) => {
    const faction = state.faction;
    if (!faction || faction.members.length < 2) return null;
    const plotter = [...faction.members].sort((a, b) => bondOf(state, a) - bondOf(state, b))[0];
    const name = wrestlerName(state, plotter);
    return {
      ...base(
        "motim",
        faction.name,
        `${name} está tramando tomar ${faction.name} de você`,
        "Cochichos no vestiário, olhares atravessados. Corta o mal pela raiz ou dá uma chance?",
      ),
      wrestlerId: plotter,
      acceptLabel: "EXPULSAR",
      refuseLabel: "DAR UMA CHANCE",
      accept: split(["limpa", "Expulsa e a facção fica mais unida", { pop: 2 }], ["racha", "Ele leva outro membro junto", { pop: -3 }], 0.7),
      refuse: split(["reconcilia", "Conversa franca: ele volta a ser leal", { pop: 1 }], ["golpe", "Ele te trai ao vivo na TV", { pop: -5 }], 0.5),
    };
  },
};

/** Peso de cada tipo de proposta agora. Os que apareceram há pouco somem por um tempo. */
function weights(state: CareerState): [OfferKind, number][] {
  const ovr = overallOf(state.attributes);
  const main = BRANDS[state.brand].mainRoster;
  const rank = brandRank(state, ovr);
  const recent = (kind: OfferKind) => {
    const i = state.recentKinds.lastIndexOf(kind);
    if (i < 0) return 1;
    const ago = state.recentKinds.length - i;
    // Procurando parceiro (foco em duplas, sem dupla): as propostas de dupla voltam logo.
    if (kind === "dupla" && state.focus === "duplas") return ago <= 1 ? 0 : 1;
    // Em queda, a chance de se recuperar volta mais cedo.
    if (kind === "reinvencao") return ago <= 3 ? 0 : 1;
    return ago <= 4 ? 0 : ago <= 8 ? 0.35 : 1;
  };
  const titleShot: [OfferKind, number] = ["luta-titulo", rank <= 15 ? 5 : 0];
  // Foco em duplas sem parceiro: a cada um ou dois anos aparece alguém querendo fazer dupla.
  const seekingPartner = state.focus === "duplas" && !state.tagPartnerId;
  if (state.brand === "nxt" && (ovr >= 68 || state.age >= 27)) {
    return (
      [
        ["convocacao", state.age >= 27 ? 100 : 8],
        titleShot,
        ["treino", 1],
        ["musculacao", 0.8],
        ["lifestyle", 0.6],
        ["moveset", 1],
        ["promo", 1],
        ["torneio", 0.8],
        ["redes", 0.6],
        ["dupla", seekingPartner ? 10 : 0],
      ] as [OfferKind, number][]
    ).map(([kind, w]) => [kind, w * recent(kind)]);
  }
  const shield = state.injuryShield > 0 ? 0.2 : 1;
  // Muito tempo no mesmo show: o draft passa a rondar.
  const yearsInShow = state.year - state.brandSince;
  const draft = main ? Math.min(2.5, 0.6 + 0.4 * Math.max(0, yearsInShow - 2)) : 0;
  const friendsHere = friendsInShow(state).length;
  // Veterano caindo de rendimento: hora de propostas que devolvem OVR.
  const declining = state.age >= 33 && ovr <= state.peakOverall - 3;
  const enemiesHere = enemiesInShow(state).length;
  const promise = canPromiseShot(state);
  const list: [OfferKind, number][] = [
    titleShot,
    ["virada", 1.1],
    ["gimmick", 0.8],
    ["figurino", 0.8],
    ["entrada", main ? 0.9 : 0.4],
    ["manager", main ? 0.9 : 0.5],
    ["moveset", 1.1],
    ["promo", 0.9],
    ["podcast", main ? 0.8 : 0.3],
    ["hollywood", main && state.popularity >= 45 ? 0.8 : 0],
    ["familia", state.age >= 25 ? 0.9 : 0.3],
    ["academia", state.age >= 28 ? 0.6 : 0],
    ["videogame", main && state.popularity >= 60 ? 0.8 : 0],
    ["suco", 0.6],
    ["treino", state.age <= 36 ? 1.6 : 0.8],
    ["tecnica", 0.9],
    ["musculacao", state.age <= 42 ? 1.1 : 0.6],
    ["lifestyle", 1.1],
    ["artes-marciais", state.age <= 40 ? 0.8 : 0.3],
    // Quanto maior a torcida, mais ela pressiona a diretoria.
    ["clamor", promise && state.popularity >= CLAMOR_POPULARITY ? 4 + (state.popularity - CLAMOR_POPULARITY) * 0.2 : 0],
    ["fisio", state.age >= 28 ? 0.9 : 0.3],
    ["carga", main ? 0.9 : 0.4],
    ["turne", main ? 0.8 : 0],
    ["lesao", (state.age >= 34 ? 1.1 : 0.5) * shield],
    ["vaias", main && state.popularity < 40 ? 1.2 : 0],
    ["contrato", main ? 0.7 : 0],
    ["troca-marca", draft],
    ["japao", state.age >= 24 && state.age <= 40 ? 0.6 : 0],
    ["mitb", main && state.briefcase === null && state.age <= 46 && ovr >= 74 ? 1.5 : 0],
    ["dupla", state.tagPartnerId ? 0 : seekingPartner ? 26 : 1.1],
    ["faccao", state.faction ? 0 : 0.9],
    ["rivalidade", 1.2],
    ["pupilo", state.age >= 32 ? 0.8 : 0],
    ["rumble", promise && main && ovr >= 70 && !state.titleShot ? 1 : 0],
    ["torneio", 0.8],
    ["celebridade", main && state.popularity >= 45 ? 0.6 : 0],
    ["lenda", main && ovr >= 72 ? 0.6 : 0],
    ["documentario", main || state.popularity >= 50 ? 0.6 : 0],
    ["comentarista", state.age >= 29 || state.popularity >= 55 ? 0.6 : 0],
    ["redes", 0.8],
    ["patrocinio", state.popularity >= 35 ? 0.7 : 0],
    ["cirurgia", state.age >= 30 ? 0.6 * shield : 0],
    ["empresa-rival", promise && main && state.popularity >= 55 ? 0.7 : 0],
    ["aposta", main && enemiesHere > 0 ? 0.8 : 0],
    ["emboscada", enemiesHere > 0 ? 0.5 + 0.3 * enemiesHere : 0],
    ["tregua", state.enemies.length > 0 ? 0.7 : 0],
    ["ajuda-amigo", friendsHere > 0 ? 0.6 + 0.2 * friendsHere : 0],
    ["reinvencao", declining ? 3 : 0],
    ["criar-faccao", state.faction ? 0 : friendsHere > 0 || state.popularity >= 45 ? 1 : 0.4],
    ["recruta", state.faction && state.faction.members.length < 4 ? 1.6 : 0],
    ["motim", state.faction && state.faction.members.length >= 2 ? 0.7 : 0],
  ];
  // Em queda: as propostas que dão OVR aparecem bem mais.
  if (declining) {
    const boost: Partial<Record<OfferKind, number>> = { treino: 1.6, tecnica: 1.4, fisio: 1.3, japao: 1.3, academia: 1.3 };
    for (const entry of list) entry[1] *= boost[entry[0]] ?? 1;
  }
  return list.map(([kind, w]) => [kind, w * recent(kind)]);
}

/** Carisma alto rende mais popularidade: o número da tela já é o que você vai ganhar. */
function withCharisma(proposal: Proposal, charisma: number): Proposal {
  const scale = (o: OutcomeOption) => (o.pop ? { ...o, pop: scalePopularity(o.pop, charisma) } : o);
  return { ...proposal, accept: proposal.accept.map(scale), refuse: proposal.refuse.map(scale) };
}

export function generateProposal(state: CareerState, rng: Rng): Proposal {
  return withCharisma(drawProposal(state, rng), state.attributes.car);
}

function drawProposal(state: CareerState, rng: Rng): Proposal {
  // Aposentadoria anunciada, ou a última temporada possível: só resta a última luta.
  if (state.farewell || state.age >= RETIREMENT_AGE) {
    const last = BUILDERS["ultima-luta"](state, rng);
    if (last) return last;
  }
  // Luta garantida passa na frente de tudo.
  if (state.titleShot) {
    const shot = BUILDERS["luta-titulo"](state, rng);
    if (shot && shot.beltId === state.titleShot) return shot;
  }
  // Segunda chamada do main roster: chega logo e não dá para recusar.
  if (isFinalCall(state) && !state.recentKinds.slice(-1).includes("convocacao")) return BUILDERS.convocacao(state, rng)!;
  // Foco em duplas sem parceiro: alguém aparece querendo fazer dupla (no máximo um ano sim, um não).
  if (state.focus === "duplas" && !state.tagPartnerId && !state.recentKinds.slice(-1).includes("dupla")) {
    const offer = BUILDERS.dupla(state, rng);
    if (offer) return offer;
  }
  // Marco da carreira: a proposta de música nova passa na frente (se não veio há pouco).
  if (state.themeOffer && !state.recentKinds.slice(-4).includes("entrada")) return BUILDERS.entrada(state, rng)!;
  const pool = weights(state).filter(([, w]) => w > 0);
  for (let attempt = 0; attempt < 16 && pool.length > 0; attempt++) {
    let roll = rng() * pool.reduce((sum, [, w]) => sum + w, 0);
    const kind = pool.find(([, w]) => (roll -= w) <= 0)?.[0] ?? pool[0][0];
    const proposal = BUILDERS[kind](state, rng);
    if (proposal) return proposal;
  }
  // Reserva: a proposta simples que apareceu há mais tempo (nunca repete em sequência).
  const fallback = (["promo", "treino", "moveset", "tecnica", "figurino"] as OfferKind[]).sort(
    (a, b) => state.recentKinds.lastIndexOf(a) - state.recentKinds.lastIndexOf(b),
  )[0];
  return BUILDERS[fallback](state, rng)!;
}

// ---------------------------------------------------------------------------
// Iniciativas: você age por conta própria e a proposta do ano fica para trás.

const INITIATIVE_GAP = 2;

/** Ano a partir do qual dá para tomar outra iniciativa. */
export function nextInitiativeYear(state: CareerState): number {
  return state.lastInitiative === null ? state.year : state.lastInitiative + INITIATIVE_GAP;
}

/** O ano já tem dono: lesão, subida obrigatória ao main roster ou a última luta. */
export function isYearLocked(state: CareerState): boolean {
  return !state.proposal || state.proposal.refuse.length === 0 || state.proposal.kind === "ultima-luta";
}

/** Dá para agir agora? Não com o ano travado, nem dois anos seguidos. */
export function canTakeInitiative(state: CareerState): boolean {
  return !state.retired && !isYearLocked(state) && state.year >= nextInitiativeYear(state);
}

/** Dá para anunciar a aposentadoria? A partir dos 40, sem esperar o intervalo das iniciativas. */
export function canAnnounceFarewell(state: CareerState): boolean {
  return !state.retired && !state.farewell && !isYearLocked(state) && state.age >= FAREWELL_AGE && state.age < RETIREMENT_AGE;
}

/** Último adversário: gente do seu show, com os maiores inimigos na frente. */
export function farewellTargets(state: CareerState) {
  const grudge = (id: string) => (state.enemies.includes(id) ? bondOf(state, id) : 0);
  return activeIn(state, state.brand).sort((a, b) => grudge(b.id) - grudge(a.id) || b.overall - a.overall);
}

/** Quem dá para provocar: gente do seu show que não é sua amiga nem já sua inimiga. */
export function provokeTargets(state: CareerState) {
  return activeIn(state, state.brand)
    .filter((w) => !state.friends.includes(w.id) && !state.enemies.includes(w.id))
    .sort((a, b) => b.overall - a.overall);
}

/** Monta a "proposta" de uma iniciativa (sempre aceita, sem lado de recusar). Null se não vale. */
export function buildInitiative(state: CareerState, action: CareerAction): Proposal | null {
  const proposal = initiative(state, action);
  return proposal ? withCharisma(proposal, state.attributes.car) : null;
}

function initiative(state: CareerState, action: CareerAction): Proposal | null {
  const ovr = overallOf(state.attributes);
  const done = (p: Omit<Proposal, "accept" | "refuse">, accept: OutcomeOption[]): Proposal => ({
    ...p,
    initiative: true,
    accept,
    refuse: [],
  });

  switch (action.type) {
    case "trair": {
      const id = action.wrestlerId;
      if (!state.friends.includes(id)) return null;
      const name = wrestlerName(state, id);
      const bond = bondOf(state, id);
      const belt = canPromiseShot(state) ? singlesBeltOf(state, id) : null;
      const chance = clamp(0.55 + (state.alignment === "heel" ? 0.1 : 0) + bond * 0.05, 0.4, 0.85);
      return done(
        {
          ...base("trair", "Traição", `Você trai ${name} na frente de todo mundo`, "Uma cadeirada nas costas de quem confiava em você."),
          wrestlerId: id,
          beltId: belt?.id ?? null,
        },
        split(
          ["choque", belt ? `A traição choca o mundo e vale uma luta pelo ${belt.shortName}` : "A traição choca o mundo", { pop: 5 + bond * 2, ovr: 1 }],
          ["isolado", "O vestiário te isola", { pop: -3 }],
          chance,
        ),
      );
    }
    case "provocar": {
      const id = action.wrestlerId;
      const target = findWrestler(state, id);
      if (!target || target.retired || target.brand !== state.brand || state.friends.includes(id) || state.enemies.includes(id)) return null;
      const gap = target.overall - ovr;
      const belt = canPromiseShot(state) ? singlesBeltOf(state, id) : null;
      const chance = clamp(0.55 + (state.popularity - 50) * 0.005 - gap * 0.01, 0.25, 0.8);
      return done(
        {
          ...base("provocar", "Provocação", `Você provoca ${target.name} ao vivo na TV`, "Microfone na mão e um alvo escolhido a dedo."),
          wrestlerId: id,
          beltId: belt?.id ?? null,
        },
        split(
          ["pega", belt ? `A rivalidade pega fogo e vale uma luta pelo ${belt.shortName}` : "A rivalidade pega fogo", { pop: 3 + clamp(Math.round(gap / 3), 0, 4) }],
          ["humilhado", `${target.name} te humilha na TV`, { pop: -6 }],
          chance,
        ),
      );
    }
    case "paz": {
      const id = action.wrestlerId;
      if (!state.enemies.includes(id)) return null;
      const name = wrestlerName(state, id);
      const bond = bondOf(state, id);
      return done(
        {
          ...base("paz", "Relações", `Você estende a mão para ${name}`, "Encerrar a rixa pode abrir portas, se ele aceitar."),
          wrestlerId: id,
        },
        three(
          ["amigos", "Ele aceita: viram amigos", { pop: 2 }],
          ["fria", "Trégua fria: cada um no seu canto", { ovr: 1 }],
          ["recusa", "Ele cospe na sua mão estendida", { pop: -2 }],
          0.5 - (bond - 1) * 0.1,
          0.6,
        ),
      );
    }
    case "despedida": {
      const target = findWrestler(state, action.wrestlerId);
      if (!target || target.retired || target.brand !== state.brand) return null;
      return done(
        {
          ...base("despedida", "Despedida", `Você anuncia a aposentadoria e escolhe ${target.name}`, "Mais uma temporada, e uma última luta no ano que vem."),
          wrestlerId: target.id,
        },
        split(
          ["comove", `O anúncio comove a arena: a última luta será contra ${target.name}`, { pop: 6 }],
          ["surpresa", `Ninguém esperava: a última luta será contra ${target.name}`, { pop: 2 }],
          0.75,
          "neutral",
        ),
      );
    }
    case "transferencia": {
      const fromNxt = state.brand === "nxt";
      const target: BrandId = fromNxt ? (ovr % 2 === 0 ? "raw" : "smackdown") : state.brand === "raw" ? "smackdown" : "raw";
      const chance = fromNxt ? clamp(0.3 + (ovr - 62) * 0.04, 0.15, 0.85) : 0.75;
      return done(
        {
          ...base(
            "transferencia",
            "Transferência",
            fromNxt ? "Você pede para subir ao main roster" : `Você pede transferência para o ${BRANDS[target].name}`,
            "Uma conversa franca com a diretoria.",
          ),
          targetBrand: target,
        },
        split(
          ["aprovada", `Aprovada: você vai para o ${BRANDS[target].name}`, { pop: fromNxt ? 5 : 2 }],
          ["negada", "A diretoria nega e não gosta do pedido", { pop: -3 }],
          chance,
        ),
      );
    }
  }
}
