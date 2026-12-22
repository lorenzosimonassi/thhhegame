// Os momentos da carreira: o que valeria contar para alguém depois da aposentadoria.
// Cada candidato tem um peso; entram os cinco mais fortes, no máximo um por ano e um por
// tema, e a lista sai em ordem cronológica.

import { BRANDS, beltById, type BrandId } from "./data";
import type { CareerState, ProposalKind, TimelineEntry } from "./types";
import { wrestlerName } from "./world";

export interface Moment {
  year: number;
  age: number;
  brand: BrandId;
  title: string;
  text: string;
}

export const MOMENT_COUNT = 5;

type Candidate = { entry: TimelineEntry; theme: string; weight: number; title: string; text: string };

/** Desfechos que já são uma história por si só. */
const HIGHLIGHTS: Partial<Record<ProposalKind, Record<string, [weight: number, title: string]>>> = {
  rumble: { vence: [76, "Venceu o Royal Rumble"] },
  mitb: { maleta: [62, "Pegou a maleta"] },
  torneio: { coroado: [50, "Rei da chave"] },
  clamor: { cede: [68, "A torcida venceu a diretoria"] },
  trair: { choque: [66, "A traição"] },
  motim: { golpe: [60, "Traído pela própria facção"] },
  lenda: { tocha: [58, "A tocha passou de mão"] },
  "criar-faccao": { funda: [46, "Fundou a própria facção"] },
  hollywood: { estrela: [48, "Astro de cinema"] },
  suco: { pego: [57, "Pego no antidoping"] },
  celebridade: { vexame: [52, "O vexame"], mainstream: [47, "O mundo inteiro assistiu"] },
  manager: { traicao: [51, "Traído pelo manager"] },
  gimmick: { icone: [45, "Nasce um ícone"], meme: [44, "Virou meme"] },
};

const GRAVE_INJURIES = ["Tendão de Aquiles rompido", "Lesão no pescoço", "Ligamento do joelho (LCA)"];

const FAREWELL_TITLE = { venceu: "Saiu por cima", perdeu: "Caiu lutando", tocha: "Passou a tocha" } as const;

function candidates(state: CareerState): Candidate[] {
  const list: Candidate[] = [];
  const add = (entry: TimelineEntry, theme: string, weight: number, title: string, text: string) =>
    list.push({ entry, theme, weight, title, text });
  const from = (opponent: string | null) => (opponent && opponent !== "Você" ? ` de ${opponent}` : "");

  /** "Aceitou: A facção domina" vira "A facção domina". */
  const label = (entry: TimelineEntry) => entry.decision.replace(/^[^:]+: /, "");
  const signed = (n: number, unit: string) => (n === 0 ? null : `${n > 0 ? "+" : "−"}${Math.abs(n)} ${unit}`);

  let lastWorldAge: number | null = null;
  let hadTitle = false;
  state.timeline.forEach((entry, i) => {
    const before: BrandId = i === 0 ? "nxt" : state.timeline[i - 1].brand;
    if (before === "nxt" && entry.brand !== "nxt")
      add(entry, "estreia", 64, `Estreia no ${BRANDS[entry.brand].name}`, `Deixou o NXT aos ${entry.age} anos.`);

    for (const event of entry.titleEvents) {
      if (event.type !== "won") continue;
      const belt = beltById(event.beltId);
      if (belt.tier === "mundial") {
        if (lastWorldAge === null)
          add(entry, "primeiro-mundial", 100, "Campeão mundial", `Conquistou o ${belt.name}${from(event.opponent)}.`);
        else if (entry.age - lastWorldAge >= 5)
          add(entry, "volta", 88, "De volta ao topo", `${entry.age - lastWorldAge} anos depois, reconquistou um título mundial${from(event.opponent)}.`);
        lastWorldAge = entry.age;
      } else if (!hadTitle) {
        add(entry, "primeiro-titulo", 70, "O primeiro cinturão", `Conquistou o ${belt.name}${from(event.opponent)}.`);
      }
      if (event.how === "cashin") add(entry, "cashin", 80, "Cash-in!", `Abriu a maleta e roubou o ${belt.name}${from(event.opponent)}.`);
      hadTitle = true;
    }
    if (new Set(entry.beltsWon).size >= 2)
      add(entry, "dois-cinturoes", 72, "Um ano de ouro", `Ganhou ${new Set(entry.beltsWon).size} cinturões diferentes na mesma temporada.`);

    const highlight = HIGHLIGHTS[entry.kind]?.[entry.outcomeId];
    if (highlight) add(entry, entry.kind, highlight[0], highlight[1], `${label(entry)}.`);
    if (entry.injury && GRAVE_INJURIES.includes(entry.injury))
      add(entry, "lesao", 59, "A lesão que quase acabou com tudo", `${entry.injury}: terminou o ano com OVR ${entry.overall}.`);
    const betrayal = entry.news.find((n) => n.includes("traiu"));
    if (betrayal) add(entry, "traido", 61, "Pelas costas", betrayal);
    // Reserva para carreiras sem glória: os anos que mais mexeram com você.
    const swing = Math.abs(entry.ovrDelta) * 2 + Math.abs(entry.popDelta);
    if (entry.kind !== "ultima-luta") {
      const change = [signed(entry.ovrDelta, "de OVR"), signed(entry.popDelta, "de popularidade")].filter(Boolean).join(" e ");
      add(entry, `ano-${entry.year}`, Math.min(40, swing), label(entry), change ? `Fechou o ano com ${change}.` : "Um ano sem grandes mudanças.");
    }
  });

  const reign = state.reigns.reduce<(typeof state.reigns)[number] | null>((m, r) => (!m || r.days > m.days ? r : m), null);
  const reignEntry = reign && state.timeline.find((e) => e.year === reign.startYear);
  if (reign && reignEntry && reign.days >= 300)
    add(reignEntry, "reinado", 84, "O grande reinado", `Começou aqui: ${reign.days} dias seguidos com o ${beltById(reign.beltId).name}.`);

  const peak = state.timeline.find((e) => e.age === state.peakAge);
  if (peak) add(peak, "apice", 55, "O auge", `Chegou a ${state.peakOverall} de OVR, o melhor da carreira.`);

  const last = state.timeline.at(-1);
  if (last && state.farewell?.result) {
    const rival = wrestlerName(state, state.farewell.rivalId);
    const text = {
      venceu: `Venceu ${rival} na última luta da carreira.`,
      perdeu: `Perdeu para ${rival} na última luta, sem desistir até o fim.`,
      tocha: `Saiu de costas contra ${rival}, com a arena de pé.`,
    }[state.farewell.result];
    add(last, "despedida", 95, FAREWELL_TITLE[state.farewell.result], text);
  }
  return list;
}

/** Os momentos mais fortes da carreira, em ordem cronológica. */
export function careerMoments(state: CareerState): Moment[] {
  const years = new Set<number>();
  const themes = new Set<string>();
  const picked: Candidate[] = [];
  for (const c of candidates(state).sort((a, b) => b.weight - a.weight || a.entry.year - b.entry.year)) {
    if (picked.length >= MOMENT_COUNT) break;
    if (years.has(c.entry.year) || themes.has(c.theme)) continue;
    years.add(c.entry.year);
    themes.add(c.theme);
    picked.push(c);
  }
  return picked
    .sort((a, b) => a.entry.year - b.entry.year)
    .map(({ entry, title, text }) => ({ year: entry.year, age: entry.age, brand: entry.brand, title, text }));
}
