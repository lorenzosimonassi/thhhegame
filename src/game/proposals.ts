// Propostas de gestão de carreira: personagem, treino, bastidores, vida fora do ringue
// e, às vezes, uma luta especial pelo título. Os dois lados têm desfechos com OVR e
// popularidade na tela, e recusar também pode dar bom.

import { BRANDS, beltById, beltFor, overallOf, type BeltId, type BeltTier, type BrandId } from "./data";
import { rollInjury } from "./development";
import { fightChance } from "./fight";
import { titleMatchStats } from "./match";
import { scalePopularity } from "./perks";
import { pick, type Rng } from "./rng";
import { CAREER_THEMES } from "./themes";
import type { CareerState, OutcomeOption, Proposal, ProposalKind } from "./types";
import { activeIn, brandRank, findWrestler, holderName, holdsBelt, holdsTier, wrestlerName } from "./world";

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

/** Alguém do seu show, fora das listas informadas. */
function someone(state: CareerState, rng: Rng, exclude: (string | null)[]): string | null {
  const pool = activeIn(state, state.brand).filter((w) => !exclude.includes(w.id));
  return pool.length > 0 ? pick(rng, pool).id : null;
}

/** Quantas músicas cada proposta de entrada oferece. */
const THEME_CHOICES = 3;

type Builder = (state: CareerState, rng: Rng) => Proposal | null;

const BUILDERS: Record<ProposalKind, Builder> = {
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
      refuse: split(["essencia", "Fiel ao personagem: o público respeita", { pop: 3 }], ["esquecido", "Criativo te deixa de lado", { pop: -3 }], 0.5),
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
    refuse: split(["autentico", "Autenticidade conquista o vestiário", { pop: 3 }], ["parado", "Personagem fica parado no tempo", { pop: -2 }], 0.55),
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
    refuse: split(["voz", "Você fala por si e cresce no microfone", { pop: 3 }], ["nada", "Segue sem porta-voz", {}], 0.5, "neutral"),
  }),

  moveset: () => ({
    ...base(
      "moveset",
      "Move set",
      "Seu treinador quer um finalizador novo",
      "Um golpe mais arriscado e mais bonito. Se encaixar, vira marca registrada.",
    ),
    accept: split(["marca", "Novo finalizador vira marca registrada", { ovr: 2, pop: 3 }], ["arriscado", "Golpe arriscado não encaixa", { ovr: -2 }], 0.6),
    refuse: split(["refina", "Aperfeiçoa o finalizador que já tem", { ovr: 1 }], ["previsivel", "Fica previsível", { ovr: -1 }], 0.55, "neutral"),
  }),

  promo: () => ({
    ...base(
      "promo",
      "Microfone",
      "Um veterano oferece aulas de promo",
      "Saber falar no microfone separa o meio de card do main event.",
    ),
    accept: split(["aprende", "Aprende a vender", { ovr: 2, pop: 3 }], ["nada", "Não pega o jeito", {}], 0.8, "neutral"),
    refuse: split(["natural", "Seu jeito natural funciona", { pop: 2 }], ["trava", "Trava no microfone ao vivo", { pop: -3 }], 0.5),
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
    refuse: split(["misterio", "O silêncio aumenta o mistério", { pop: 2 }], ["nada", "Nada muda", {}], 0.4, "neutral"),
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
    refuse: split(["foco", "Foco total na própria carreira", { ovr: 1 }], ["nada", "Nada muda", {}], 0.5, "neutral"),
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
    refuse: split(["respeito", "Ganha o respeito do vestiário", { pop: 3 }], ["nada", "Segue limpo", {}], 0.4, "neutral"),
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
      refuse: split(["descanso", "Descansa e chega inteiro na temporada", { ovr: 1 }], ["ferrugem", "Perde o ritmo", { ovr: -1 }], 0.55, "neutral"),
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
    refuse: split(["forca", "Mantém a força que tem", { ovr: 1 }], ["nada", "Nada muda", {}], 0.5, "neutral"),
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
      refuse: split(["descansa", "Descansa enquanto os outros viajam", { ovr: 1 }], ["nada", "Nada muda", {}], 0.5, "neutral"),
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

  "troca-marca": (state) => {
    if (!BRANDS[state.brand].mainRoster) return null;
    const target: BrandId = state.brand === "raw" ? "smackdown" : "raw";
    return {
      ...base(
        "troca-marca",
        "Draft",
        `O ${BRANDS[target].name} quer você no elenco`,
        "Vestiário novo, rivais novos. Às vezes recomeçar é o que faltava.",
      ),
      targetBrand: target,
      accept: split(["destaque", "Recomeço com destaque", { pop: 5 }], ["perdido", "Fica perdido no card", { pop: -3 }], 0.6),
      refuse: split(["lider", "Vira líder do vestiário atual", { pop: 3 }], ["nada", "Nada muda", {}], 0.5, "neutral"),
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
      refuse: split(["lapida", "Mais um ano no NXT lapidando o jogo", { ovr: 1, pop: 1 }], ["esfria", "O hype esfria", { pop: -3 }], 0.5),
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
    refuse: split(["tv", "Fica na TV e ganha espaço", { pop: 3 }], ["nada", "Nada muda", {}], 0.5, "neutral"),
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
    // Que cinturão você pode disputar, pelo ranking do show.
    const options: [BeltTier, number][] =
      state.brand === "nxt"
        ? [["nxt", 5], ["secundario", 15]]
        : [["mundial", state.focus === "mundial" ? 6 : 4], ["secundario", 15]];
    if (withPartner) options.splice(state.focus === "duplas" ? 0 : options.length, 0, ["duplas", 14]);
    let belt: BeltId | null = null;
    for (const [tier, window] of options) {
      const b = beltFor(state.brand, tier);
      if (!b || holdsBelt(state, b.id) || rank > window) continue;
      if (state.champions[b.id].includes("player") || state.champions[b.id].length === 0) continue;
      belt = b.id;
      break;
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
        "A diretoria marcou a luta para o próximo grande evento. O OVR pesa, e o seu estilo também: cada atributo conta no ringue.",
      ),
      wrestlerId: holders[0],
      beltId: belt,
      acceptLabel: "IR PARA A LUTA",
      refuseLabel: "PEDIR MAIS TEMPO",
      accept: [
        opt("vence", "Vence e leva o cinturão", chance, "good", { pop: 6 }),
        opt("perde", "Perde a luta", Math.round((1 - chance) * 100) / 100, "bad", { pop: -2 }),
      ],
      refuse: split(["prepara", "Treina e volta mais forte", { ovr: 1, pop: 1 }], ["diretoria", "A diretoria não gosta", { pop: -4 }], 0.5),
    };
  },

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
      refuse: split(["midcard", "Domina o meio de card", { pop: 3 }], ["nada", "Nada muda", {}], 0.5, "neutral"),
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
      refuse: split(["solo", "Carreira solo ganha força", { pop: 2 }], ["magoa", `${name} leva para o pessoal`, {}], 0.6),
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
      refuse: split(["foco", "Foca no próprio jogo", { ovr: 1 }], ["nada", "Nada muda", {}], 0.5, "neutral"),
    };
  },
};

/** Peso de cada tipo de proposta agora. Os que apareceram há pouco somem por um tempo. */
function weights(state: CareerState): [ProposalKind, number][] {
  const ovr = overallOf(state.attributes);
  const main = BRANDS[state.brand].mainRoster;
  const rank = brandRank(state, ovr);
  const recent = (kind: ProposalKind) => {
    const i = state.recentKinds.lastIndexOf(kind);
    if (i < 0) return 1;
    const ago = state.recentKinds.length - i;
    return ago <= 4 ? 0 : ago <= 8 ? 0.35 : 1;
  };
  const titleShot: [ProposalKind, number] = ["luta-titulo", rank <= 15 ? 5 : 0];
  if (state.brand === "nxt" && (ovr >= 68 || state.age >= 27)) {
    return (
      [
        ["convocacao", state.age >= 27 ? 100 : 8],
        titleShot,
        ["treino", 1],
        ["moveset", 1],
        ["promo", 1],
      ] as [ProposalKind, number][]
    ).map(([kind, w]) => [kind, w * recent(kind)]);
  }
  const shield = state.injuryShield > 0 ? 0.2 : 1;
  const list: [ProposalKind, number][] = [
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
    ["fisio", state.age >= 28 ? 0.9 : 0.3],
    ["carga", main ? 0.9 : 0.4],
    ["turne", main ? 0.8 : 0],
    ["lesao", (state.age >= 34 ? 1.1 : 0.5) * shield],
    ["vaias", main && state.popularity < 40 ? 1.2 : 0],
    ["contrato", main ? 0.7 : 0],
    ["troca-marca", main ? 0.8 : 0],
    ["japao", state.age >= 24 && state.age <= 40 ? 0.6 : 0],
    ["mitb", main && state.briefcase === null && state.age <= 46 && ovr >= 74 ? 1.5 : 0],
    ["foco-mundial", main && ovr >= 78 ? 1.2 : 0],
    ["dupla", state.tagPartnerId ? 0 : 1.1],
    ["faccao", 0.9],
    ["rivalidade", 1.2],
    ["pupilo", state.age >= 32 ? 0.8 : 0],
  ];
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
  const fallback = (["promo", "treino", "moveset", "tecnica", "figurino"] as ProposalKind[]).sort(
    (a, b) => state.recentKinds.lastIndexOf(a) - state.recentKinds.lastIndexOf(b),
  )[0];
  return BUILDERS[fallback](state, rng)!;
}
