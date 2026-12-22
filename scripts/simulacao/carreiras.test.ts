// Simulação de carreiras para análise de game design. Não roda no `npm test`:
//   SIMULAR=1 npx vitest run scripts/simulacao/carreiras.test.ts
// Escreve resultado.json (métricas) e historias.txt (6 carreiras ano a ano) nesta pasta.

import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ARCHETYPES, beltById, overallOf, type ArchetypeId, type AttributePoints } from "../../src/game/data";
import { injuryById } from "../../src/game/development";
import { HOF_REIGNS, careerLegacy, careerTotals, cashIn, createCareer, reignStats, resolveYear, setFocus, takeAction } from "../../src/game/engine";
import { looksFor } from "../../src/game/looks";
import { createRng } from "../../src/game/rng";
import { STARTER_THEMES } from "../../src/game/themes";
import type { CareerState, OutcomeTone } from "../../src/game/types";
import { brandRank } from "../../src/game/world";
import { BOTS, expected, shown, type Bot } from "./bots";

const SEEDS = Number(process.env.SEEDS ?? 200);
/** SAIDA muda a pasta dos resultados, para comparar variantes lado a lado. */
const OUT = process.env.SAIDA ?? import.meta.dirname;

/** Pontos de criação: espalhados nos quatro atributos fora da assinatura (soma 30). */
type Build = "espalhado" | "tudo-carisma" | "sem-carisma";
function points(archetype: ArchetypeId, build: Build): AttributePoints {
  const { signature } = ARCHETYPES.find((a) => a.id === archetype)!;
  const ring = (["for", "vel", "tec", "res"] as const).filter((k) => k !== signature);
  if (build === "tudo-carisma") return { car: 30 };
  if (build === "sem-carisma") return Object.fromEntries(ring.map((k) => [k, 10]));
  return { [ring[0]]: 8, [ring[1]]: 8, [ring[2]]: 7, car: 7 };
}

interface Year {
  age: number;
  year: number;
  brand: string;
  rank: number;
  kind: string;
  headline: string;
  accepted: boolean;
  outcome: string;
  label: string;
  tone: OutcomeTone;
  ovr: number;
  pop: number;
  won: number;
  worldWon: number;
  lost: number;
  holding: boolean;
  moved: boolean;
  news: string[];
  injuryOvr: number;
  /** A tela não mostrava o custo: lesão que veio de um desfecho sem número. */
  hiddenInjury: boolean;
  briefcaseWon: boolean;
  cash: "" | "won" | "failed";
  match: boolean | null;
  titles: string[];
  partner: boolean;
  faction: number;
  eventful: boolean;
  /** Um lado é igual ou melhor nos dois números da tela. Null sem escolha ou na luta pelo título. */
  dominated: boolean | null;
  evGap: [number, number] | null;
}

interface Career {
  bot: string;
  archetype: ArchetypeId;
  seed: number;
  build: Build;
  final: CareerState;
  years: Year[];
}

const EVENT_OUTCOMES = new Set([
  "rumble:vence", "torneio:coroado", "manager:traicao", "dupla:quimica", "dupla:traicao", "criar-faccao:funda",
  "criar-faccao:piada", "recruta:espiao", "motim:limpa", "motim:racha", "motim:reconcilia", "motim:golpe",
  "virada:pega", "virada:vaia", "trair:choque", "trair:isolado", "provocar:pega", "provocar:humilhado",
  "clamor:cede", "despedida:comove", "despedida:surpresa", "ultima-luta:vence", "ultima-luta:perde", "ultima-luta:tocha",
]);

function play(bot: Bot, archetype: ArchetypeId, seed: number, build: Build = "espalhado"): Career {
  const rng = createRng(seed * 7919 + 13);
  let state = createCareer(
    {
      ringName: "Bot", nickname: null, countryCode: "BRA", archetypeId: archetype,
      lookId: looksFor(archetype)[0].id, points: points(archetype, build), themeId: STARTER_THEMES[0].id,
    },
    seed,
  );
  const years: Year[] = [];
  while (!state.retired) {
    if (bot.focus) state = setFocus(state, bot.focus);
    let cash: Year["cash"] = "";
    const target = state.briefcase === null ? null : bot.cash(state, rng);
    if (target) {
      state = cashIn(state, target);
      cash = state.lastResult!.beltsWon.length > 0 ? "won" : "failed";
    }
    const before = state;
    const action = bot.act?.(before, rng) ?? null;
    const proposal = before.proposal!;
    const a = shown(before, "accept");
    const r = shown(before, "refuse");
    const free = r.length > 0 && proposal.kind !== "luta-titulo";
    const dOvr = expected(a, "ovr") - expected(r, "ovr");
    const dPop = expected(a, "pop") - expected(r, "pop");
    state = action ? takeAction(before, action) : resolveYear(before, bot.accept(before, rng));
    const res = state.lastResult!;
    const kind = action ? action.type : proposal.kind;
    const event = `${kind}:${res.outcome.id}`;
    const injury = res.injury ? injuryId(res.injury) : null;
    const moved = state.brand !== before.brand;
    years.push({
      age: before.age, year: before.year, brand: before.brand, rank: brandRank(before, overallOf(before.attributes)),
      kind, headline: action ? "(iniciativa)" : proposal.headline, accepted: res.accepted,
      outcome: res.outcome.id, label: res.outcome.label, tone: res.outcome.tone,
      ovr: res.ovrAfter, pop: res.popAfter,
      won: res.beltsWon.length, worldWon: res.beltsWon.filter((b) => beltById(b).tier === "mundial").length,
      lost: res.beltsLost.length, holding: state.reigns.some((x) => x.active), moved, news: res.news,
      injuryOvr: injury ? injuryById(injury).ovr : 0, hiddenInjury: !!injury && proposal.kind !== "lesao",
      briefcaseWon: res.briefcaseWon, cash, match: res.match ? res.match.won : null,
      titles: res.titleEvents.map((e) => `${e.type === "won" ? "+" : e.type === "lost" ? "-" : "~"}${beltById(e.beltId).shortName}${e.how ? `[${e.how}]` : ""}${e.opponent ? ` (${e.opponent})` : ""}`),
      partner: !!state.tagPartnerId, faction: state.faction ? 1 + state.faction.members.length : 0,
      eventful: res.titleEvents.length > 0 || moved || res.briefcaseWon || cash !== "" || !!injury || res.match !== null ||
        EVENT_OUTCOMES.has(event) || res.news.some((n) => n.includes("traiu")),
      dominated: free && !action ? (dOvr >= -1e-9 && dPop >= -1e-9) || (dOvr <= 1e-9 && dPop <= 1e-9) : null,
      evGap: free && !action ? [dOvr, dPop] : null,
    });
  }
  return { bot: bot.id, archetype, seed, build, final: state, years };
}

function injuryId(name: string): string {
  const ids = ["concussao", "ombro", "menisco", "peitoral", "lca", "biceps", "hernia", "pescoco", "aquiles"];
  return ids.find((id) => injuryById(id).name === name)!;
}

// ---------------------------------------------------------------------------
// Estatística.

const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
const mean = (v: number[]) => (v.length ? sum(v) / v.length : 0);
const round = (n: number, d = 2) => Number(n.toFixed(d));
const avg = (v: number[], d = 2) => round(mean(v), d);
const pct = (hit: number, total: number) => (total ? round((hit / total) * 100, 1) : 0);
const share = <T,>(list: T[], f: (x: T) => boolean) => pct(list.filter(f).length, list.length);
function quantiles(v: number[]) {
  const s = [...v].sort((a, b) => a - b);
  const q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { min: s[0], p10: q(0.1), p50: q(0.5), p90: q(0.9), max: s[s.length - 1] };
}
function corr(x: number[], y: number[]) {
  const mx = mean(x);
  const my = mean(y);
  const cov = sum(x.map((v, i) => (v - mx) * (y[i] - my)));
  return round(cov / Math.sqrt(sum(x.map((v) => (v - mx) ** 2)) * sum(y.map((v) => (v - my) ** 2))));
}
function longest(years: Year[], f: (y: Year) => boolean) {
  let run = 0;
  let max = 0;
  for (const y of years) max = Math.max(max, (run = f(y) ? run + 1 : 0));
  return max;
}
const groupBy = <T,>(list: T[], key: (x: T) => string) => {
  const out: Record<string, T[]> = {};
  for (const x of list) (out[key(x)] ??= []).push(x);
  return out;
};
const mapValues = <T, R>(o: Record<string, T>, f: (v: T, k: string) => R) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v, k)]));

const titles = (c: Career) => careerTotals(c.final).titles;
const worlds = (c: Career) => reignStats(c.final).counts.mundial;
const mainTitles = (c: Career) => c.final.reigns.filter((r) => beltById(r.beltId).brand !== "nxt").length;
const peak = (c: Career) => careerLegacy(c.final).peakOverall;
const hof = (c: Career) => careerLegacy(c.final).hallOfFame;

/** Quanto da variância vem do bot, da seed e do resto (mesmas seeds para todos os bots). */
function variance(careers: Career[], metric: (c: Career) => number) {
  const parts = Object.values(groupBy(careers, (c) => c.archetype)).map((list) => {
    const m = mean(list.map(metric));
    const total = sum(list.map((c) => (metric(c) - m) ** 2));
    const between = (key: (c: Career) => string) =>
      sum(Object.values(groupBy(list, key)).map((g) => g.length * (mean(g.map(metric)) - m) ** 2));
    const bot = between((c) => c.bot) / total;
    const seed = between((c) => String(c.seed)) / total;
    return { bot, seed };
  });
  const bot = mean(parts.map((p) => p.bot));
  const seed = mean(parts.map((p) => p.seed));
  return { estrategia: round(bot * 100, 1), seed: round(seed * 100, 1), resto: round((1 - bot - seed) * 100, 1) };
}

/**
 * Erro padrão com uma média por seed: os arquétipos usam as mesmas seeds e dão carreiras
 * quase iguais, então a amostra independente é o número de seeds, não o de carreiras.
 */
function seedError(list: Career[], metric: (c: Career) => number) {
  const v = Object.values(groupBy(list, (c) => String(c.seed))).map((g) => mean(g.map(metric)));
  const m = mean(v);
  return round(Math.sqrt(sum(v.map((x) => (x - m) ** 2)) / (v.length - 1) / v.length));
}

function summary(list: Career[]) {
  const reigns = list.flatMap((c) => c.final.reigns);
  return {
    carreiras: list.length,
    titulos: avg(list.map(titles)),
    titulosErroPadrao: seedError(list, titles),
    mundiaisErroPadrao: seedError(list, worlds),
    titulosForaDoNxt: avg(list.map(mainTitles)),
    titulosQ: quantiles(list.map(titles)),
    mundiais: avg(list.map(worlds)),
    porNivel: mapValues({ nxt: 0, secundario: 0, duplas: 0, mundial: 0 }, (_, t) => avg(list.map((c) => reignStats(c.final).counts[t as "nxt"]))),
    reinadosNoNxt: avg(list.map((c) => c.final.reigns.filter((r) => beltById(r.beltId).brand === "nxt").length)),
    hofSemMundial: share(list, (c) => hof(c) && worlds(c) === 0),
    ganhouMundial: share(list, (c) => worlds(c) > 0),
    semTitulo: share(list, (c) => titles(c) === 0),
    hof: share(list, hof),
    apice: avg(list.map(peak), 1),
    apiceQ: quantiles(list.map(peak)),
    ovr60: avg(list.map((c) => c.years.at(-1)!.ovr), 1),
    popMedia: avg(list.flatMap((c) => c.years.map((y) => y.pop)), 1),
    vitorias: avg(list.map((c) => (careerTotals(c.final).wins / careerTotals(c.final).matches) * 100), 1),
    maiorReinado: quantiles(list.map((c) => reignStats(c.final).longest)),
    reinadosAte60dias: share(reigns, (r) => r.days <= 60),
    aceitou: share(list.flatMap((c) => c.years), (y) => y.accepted),
    secaTitulo: avg(list.map((c) => longest(c.years, (y) => y.won === 0 && !y.holding)), 1),
    secaShow: avg(list.map((c) => longest(c.years, (y) => !y.moved)), 1),
    secaEvento: avg(list.map((c) => longest(c.years, (y) => !y.eventful)), 1),
    secaEventoMax: Math.max(...list.map((c) => longest(c.years, (y) => !y.eventful))),
    anosAposUltimoTitulo: avg(list.filter((c) => titles(c) > 0).map((c) => c.years.at(-1)!.age - c.years.findLast((y) => y.won > 0)!.age), 1),
    semTituloDepoisDos45: share(list, (c) => !c.years.some((y) => y.age >= 46 && y.won > 0)),
    pop95: share(list.flatMap((c) => c.years.filter((y) => y.age >= 30)), (y) => y.pop >= 95),
    anosNoNxt: avg(list.map((c) => c.years.filter((y) => y.brand === "nxt").length), 1),
  };
}

const bandOf = (age: number) => (age < 28 ? "23-27" : age < 34 ? "28-33" : age < 40 ? "34-39" : age < 46 ? "40-45" : age < 53 ? "46-52" : "53-60");

function curve(list: Career[]) {
  return mapValues(groupBy(list.flatMap((c) => c.years), (y) => bandOf(y.age)), (ys) => ({
    ovr: avg(ys.map((y) => y.ovr), 1),
    pop: avg(ys.map((y) => y.pop), 1),
    titulosPorAno: avg(ys.map((y) => y.won), 3),
    mundiaisPorAno: avg(ys.map((y) => y.worldWon), 3),
    anosComEvento: share(ys, (y) => y.eventful),
    lutaTitulo: share(ys, (y) => y.kind === "luta-titulo"),
    rank: avg(ys.map((y) => y.rank), 1),
  }));
}

function proposals(list: Career[]) {
  const all = list.flatMap((c) => c.years);
  const table = Object.entries(groupBy(all, (y) => y.kind)).map(([kind, ys]) => {
    const per = list.map((c) => c.years.filter((y) => y.kind === kind).length);
    const gaps = ys.filter((y) => y.evGap).map((y) => y.evGap!);
    return {
      kind, share: pct(ys.length, all.length), porCarreira: avg(per), presenteEm: share(per, (n) => n > 0), max: Math.max(...per),
      evOvr: avg(gaps.map((g) => g[0])), evPop: avg(gaps.map((g) => g[1])),
      dominada: share(ys.filter((y) => y.dominated !== null), (y) => y.dominated!),
    };
  });
  return table.sort((a, b) => b.share - a.share);
}

function story(c: Career, title: string) {
  const l = careerLegacy(c.final);
  const lines = c.years.map((y) =>
    `${y.age} ${y.brand.padEnd(9)} #${String(y.rank).padEnd(2)} OVR ${y.ovr} POP ${String(y.pop).padEnd(3)} ${y.cash ? `[CASH-IN ${y.cash}] ` : ""}` +
    `{${y.kind}} ${y.headline} -> ${y.accepted ? "SIM" : "NAO"}: ${y.label} (${y.tone})` +
    `${y.titles.length ? ` | ${y.titles.join("; ")}` : ""}${y.injuryOvr ? ` | lesao ${y.injuryOvr}` : ""}${y.news.length ? ` | ${y.news.join(" ")}` : ""}`,
  );
  return `=== ${title}: seed ${c.seed}, ${c.bot}, ${c.archetype}, perfil ${c.final.profile}\n` +
    `titulos ${titles(c)}, mundiais ${worlds(c)}, apice ${l.peakOverall} aos ${l.peakAge}, HoF ${l.hallOfFame} (${l.reasons.join("; ")}), ` +
    `maior reinado ${l.longestReign}, seca sem evento ${longest(c.years, (y) => !y.eventful)}\n${lines.join("\n")}\n`;
}

describe.skipIf(!process.env.SIMULAR)("simulação de carreiras", () => {
  it("roda os bots e grava as métricas", { timeout: 1_800_000 }, () => {
    const seeds = Array.from({ length: SEEDS }, (_, i) => i + 1);
    const run = (bot: Bot, build: Build = "espalhado") =>
      ARCHETYPES.flatMap((a) => seeds.map((seed) => play(bot, a.id, seed, build)));
    const everything = BOTS.flatMap((b) => run(b));
    const main = everything.filter((c) => !BOTS.find((b) => b.id === c.bot)!.extra);
    const optimizer = BOTS.find((b) => b.id === "otimizador")!;
    const builds = Object.fromEntries(
      (["espalhado", "tudo-carisma", "sem-carisma"] as const).map((b) => [
        b, mapValues(groupBy(run(optimizer, b), (c) => c.archetype), (l) => ({ titulos: avg(l.map(titles)), mundiais: avg(l.map(worlds)), hof: share(l, hof), lutas: matchRate(l) })),
      ]),
    );
    const byBot = groupBy(everything, (c) => c.bot);
    const years = main.flatMap((c) => c.years);
    const noRefuse = main.filter((c) => c.bot !== "sempre-recusa");

    // Quem fez mais reinados em cada seed e arquétipo (empate divide).
    const rounds = Object.values(groupBy(main, (c) => `${c.archetype}:${c.seed}`));
    const winners = (metric: (c: Career) => number) => {
      const wins: Record<string, number> = {};
      for (const round of rounds) {
        const top = Math.max(...round.map(metric));
        const best = round.filter((c) => metric(c) === top);
        for (const c of best) wins[c.bot] = (wins[c.bot] ?? 0) + 1 / best.length;
      }
      return mapValues(wins, (n) => pct(n, rounds.length));
    };
    // Diferença média de cada bot contra outro, na mesma seed e arquétipo, com erro padrão por seed.
    const paired = (a: string, b: string) => {
      const base = new Map(byBot[b].map((c) => [`${c.archetype}:${c.seed}`, c]));
      const diff = (metric: (c: Career) => number) => {
        const other = (c: Career) => metric(base.get(`${c.archetype}:${c.seed}`)!);
        const list = byBot[a];
        return { dif: avg(list.map((c) => metric(c) - other(c))), erro: seedError(list, (c) => metric(c) - other(c)) };
      };
      return { titulos: diff(titles), titulosForaDoNxt: diff(mainTitles), mundiais: diff(worlds), apice: diff(peak) };
    };
    // Quantos adversários diferentes trocam cinturões com você, e quanto pesam os cinco mais comuns.
    const rivals = main.map((c) => c.final.timeline.flatMap((e) => e.titleEvents.filter((t) => t.opponent).map((t) => t.opponent!))).filter((l) => l.length >= 20);
    const topFive = rivals.map((l) => sum(Object.values(groupBy(l, (n) => n)).map((g) => g.length).sort((a, b) => b - a).slice(0, 5)) / l.length);
    // Venceu o Royal Rumble: a luta garantida apareceu mesmo no ano seguinte?
    const rumbles = main.flatMap((c) => c.years.flatMap((y, i) => (y.kind === "rumble" && y.outcome === "vence" && c.years[i + 1] ? [{ y, next: c.years[i + 1] }] : [])));
    const repeats = (text: string, list = main) => share(list, (c) => c.years.filter((y) => y.headline === text).length >= 2);
    const wonYears = main.flatMap((c) => c.years.filter((y) => y.match === true));
    const fights = main.flatMap((c) => c.years.filter((y) => y.match !== null));
    const actions = everything.flatMap((c) => c.years.filter((y) => ["trair", "provocar"].includes(y.kind)).map((y) => ({ bot: c.bot, y })));

    const result = {
      config: { seeds: SEEDS, arquetipos: ARCHETYPES.map((a) => a.id), bots: BOTS.map((b) => b.id), carreiras: everything.length, carreirasPrincipais: main.length },
      geral: summary(main),
      porBot: mapValues(byBot, summary),
      porArquetipo: mapValues(groupBy(main, (c) => c.archetype), (l) => ({ ...summary(l), lutas: matchRate(l) })),
      porCombinacao: mapValues(groupBy(everything, (c) => `${c.bot}/${c.archetype}`), (l) => ({ n: l.length, titulos: avg(l.map(titles)), mundiais: avg(l.map(worlds)), hof: share(l, hof), apice: avg(l.map(peak), 1) })),
      porPerfil: mapValues(groupBy(main, (c) => c.final.profile), (l) => ({ n: l.length, titulos: avg(l.map(titles)), hof: share(l, hof), apice: avg(l.map(peak), 1) })),
      criacao: builds,
      variancia: {
        titulos: variance(main, titles), mundiais: variance(main, worlds), apice: variance(main, peak), hof: variance(main, (c) => Number(hof(c))),
        titulosForaDoNxtSemRecusa: variance(noRefuse, mainTitles), mundiaisSemRecusa: variance(noRefuse, worlds),
        titulosSemRecusa: variance(noRefuse, titles), apiceSemRecusa: variance(noRefuse, peak), hofSemRecusa: variance(noRefuse, (c) => Number(hof(c))),
      },
      vitoriasPorSeed: { titulos: winners(titles), mundiais: winners(worlds), titulosForaDoNxt: winners(mainTitles) },
      pareadas: {
        "cacador - otimizador": paired("cacador", "otimizador"), "x-so-ovr - otimizador": paired("x-so-ovr", "otimizador"),
        "x-provocador - cacador": paired("x-provocador", "cacador"), "otimizador - aleatorio": paired("otimizador", "aleatorio"),
        "cauteloso - sempre-aceita": paired("cauteloso", "sempre-aceita"), "x-eterno-nxt - otimizador": paired("x-eterno-nxt", "otimizador"),
        "x-duplista - otimizador": paired("x-duplista", "otimizador"), "x-so-ovr - x-informado": paired("x-so-ovr", "x-informado"), "x-aposenta - otimizador": paired("x-aposenta", "otimizador"),
      },
      adversarios: { carreiras: rivals.length, distintos: avg(rivals.map((l) => new Set(l).size), 1), fatiaDosCincoMaisComuns: round(mean(topFive) * 100, 1) },
      rumble: { vitorias: rumbles.length, anoSeguinteFoiLutaPorTitulo: share(rumbles, (x) => x.next.kind === "luta-titulo" || (x.next.kind === "trair" || x.next.kind === "provocar")), ganhouOMundialAntes: share(rumbles, (x) => x.y.worldWon > 0) },
      correlacaoApiceTitulos: corr(main.map(peak), main.map(titles)),
      hofPorApice: mapValues(groupBy(main, (c) => (peak(c) < 75 ? "a <75" : peak(c) < 80 ? "b 75-79" : peak(c) < 85 ? "c 80-84" : peak(c) < 90 ? "d 85-89" : peak(c) < 95 ? "e 90-94" : "f 95+")), (l) => ({ fatia: pct(l.length, main.length), hof: share(l, hof), titulos: avg(l.map(titles)) })),
      motivosHof: {
        mundiais3: share(main.filter(hof), (c) => worlds(c) >= 3), apice95: share(main.filter(hof), (c) => peak(c) >= 95),
        muitosReinados: share(main.filter(hof), (c) => mainTitles(c) >= HOF_REIGNS), soApice: share(main.filter(hof), (c) => worlds(c) === 0 && mainTitles(c) < HOF_REIGNS),
      },
      curva: curve(main),
      curvaPorBot: mapValues(byBot, curve),
      titulosPorAnoPorShow: mapValues(groupBy(years, (y) => y.brand), (ys) => ({ anos: ys.length, titulosPorAno: avg(ys.map((y) => y.won)), ovr: avg(ys.map((y) => y.ovr), 1), rank: avg(ys.map((y) => y.rank), 1) })),
      porAnosNoNxt: mapValues(groupBy(main, (c) => { const n = c.years.filter((y) => y.brand === "nxt").length; return n <= 5 ? "a 1-5" : n <= 10 ? "b 6-10" : n <= 20 ? "c 11-20" : "d 21+"; }), (l) => ({ n: l.length, titulos: avg(l.map(titles)), hof: share(l, hof), apice: avg(l.map(peak), 1) })),
      ultimoTitulo: {
        idadeMedia: avg(main.filter((c) => titles(c) > 0).map((c) => c.years.findLast((y) => y.won > 0)!.age), 1),
        depoisDos45: share(main, (c) => c.years.some((y) => y.age >= 46 && y.won > 0)),
        mundialDepoisDos45: share(main, (c) => c.years.some((y) => y.age >= 46 && y.worldWon > 0)),
      },
      propostas: proposals(main),
      propostasOtimizador: proposals(byBot.otimizador),
      propostas46mais: Object.entries(groupBy(years.filter((y) => y.age >= 46), (y) => y.kind)).map(([k, v]) => [k, pct(v.length, years.filter((y) => y.age >= 46).length)] as const).sort((a, b) => b[1] - a[1]).slice(0, 10),
      tiposDistintos: avg(main.map((c) => new Set(c.years.map((y) => y.kind)).size), 1),
      tiposDistintosPorBot: mapValues(byBot, (l) => avg(l.map((c) => new Set(c.years.map((y) => y.kind)).size), 1)),
      escolhas: {
        dominadas: share(years.filter((y) => y.dominated !== null), (y) => y.dominated!),
        aceitarDominaAmbos: share(years.filter((y) => y.evGap), (y) => y.evGap![0] >= -1e-9 && y.evGap![1] >= -1e-9),
        semEscolha: share(years, (y) => y.kind === "lesao"),
      },
      incoerencias: {
        primeiroFilho2x: repeats("Seu primeiro filho vai nascer no meio da turnê"),
        paiDoente2x: repeats("Seu pai ficou doente"),
        casamento2x: repeats("Seu casamento pode virar um reality show"),
        primeiroFilhoDepoisDos50: share(main, (c) => c.years.some((y) => y.age >= 50 && y.headline.startsWith("Seu primeiro filho"))),
        algumaDasTres2x: share(main, (c) => ["Seu primeiro filho vai nascer no meio da turnê", "Seu pai ficou doente", "Seu casamento pode virar um reality show"].some((t) => c.years.filter((y) => y.headline === t).length >= 2)),
      },
      lesoes: {
        porCarreira: avg(main.map((c) => c.years.filter((y) => y.injuryOvr < 0).length)),
        custoMedio: avg(years.filter((y) => y.injuryOvr < 0).map((y) => y.injuryOvr)),
        escondidas: share(years.filter((y) => y.injuryOvr < 0), (y) => y.hiddenInjury),
        custoMedioEscondidas: avg(years.filter((y) => y.hiddenInjury).map((y) => y.injuryOvr)),
        escondidasPorCarreira: avg(main.map((c) => c.years.filter((y) => y.hiddenInjury).length)),
      },
      tomTitulo: mapValues(groupBy(years.filter((y) => y.kind !== "luta-titulo" && y.brand !== "nxt"), (y) => y.tone), (l) => ({ n: l.length, anosComTitulo: share(l, (y) => y.won > 0) })),
      lutas: {
        porCarreira: avg(main.map((c) => c.years.filter((y) => y.match !== null).length)), vitoria: share(fights, (y) => y.match!),
        perdidoNoMesmoAno: share(wonYears, (y) => y.lost > 0 && !y.holding),
        nenhumaNaCarreira: share(main, (c) => !c.years.some((y) => y.match !== null)),
      },
      reinados: {
        dias: quantiles(main.flatMap((c) => c.final.reigns.map((r) => r.days))),
        ate60: share(main.flatMap((c) => c.final.reigns), (r) => r.days <= 60),
        ate120: share(main.flatMap((c) => c.final.reigns), (r) => r.days <= 120),
        umAnoOuMais: share(main.flatMap((c) => c.final.reigns), (r) => r.days >= 365),
        mundialUmAno: share(main.flatMap((c) => c.final.reigns.filter((r) => beltById(r.beltId).tier === "mundial")), (r) => r.days >= 365),
        mundialUmAnoApice95: share(main.filter((c) => peak(c) >= 95).flatMap((c) => c.final.reigns.filter((r) => beltById(r.beltId).tier === "mundial")), (r) => r.days >= 365),
        mesmoAno: share(main.flatMap((c) => c.years.filter((y) => y.won > 0)), (y) => !y.holding),
        carreirasComReinadoDeUmAno: share(main, (c) => c.final.reigns.some((r) => r.days >= 365)),
      },
      sistemas: mapValues(byBot, (l) => ({
        faccao: share(l, (c) => !!c.final.faction), anosComMembros: avg(l.map((c) => c.years.filter((y) => y.faction >= 2).length), 1),
        faccaoViva60: share(l, (c) => (c.final.faction?.members.length ?? 0) > 0),
        teveParceiro: share(l, (c) => c.years.some((y) => y.partner)), anosComParceiro: avg(l.map((c) => c.years.filter((y) => y.partner).length), 1),
        titulosDuplas: avg(l.map((c) => reignStats(c.final).counts.duplas)),
        traicoesFaccao: avg(l.map((c) => sum(c.years.map((y) => y.news.filter((n) => n.includes("traiu")).length)))),
        maletas: avg(l.map((c) => c.years.filter((y) => y.briefcaseWon).length)), ganhouMaleta: share(l, (c) => c.years.some((y) => y.briefcaseWon)),
        cashins: avg(l.map((c) => c.years.filter((y) => y.cash).length)), cashinSucesso: share(l.flatMap((c) => c.years.filter((y) => y.cash)), (y) => y.cash === "won"),
        iniciativas: avg(l.map((c) => c.years.filter((y) => ["trair", "provocar", "paz", "transferencia", "despedida"].includes(y.kind)).length), 1),
        viradas: avg(l.map((c) => c.years.filter((y) => y.kind === "virada" && y.accepted).length)),
        amigosFim: avg(l.map((c) => c.final.friends.length), 1), inimigosFim: avg(l.map((c) => c.final.enemies.length), 1),
      })),
      iniciativas: mapValues(groupBy(actions, (x) => `${x.bot}:${x.y.kind}`), (l) => ({ n: l.length, sucesso: share(l, (x) => ["choque", "pega"].includes(x.y.outcome)) })),
      lutasPorBot: mapValues(byBot, matchRate),
      noticiasPorCarreira: avg(main.map((c) => sum(c.years.map((y) => y.news.length))), 1),
    };
    writeFileSync(join(OUT, "resultado.json"), JSON.stringify(result, null, 1) + "\n");

    // Seis carreiras para ler. Nota: mundiais valem 5, reinados 1, meio ponto por OVR de ápice.
    const score = (c: Career) => worlds(c) * 5 + titles(c) + (peak(c) - 62) * 0.5;
    const ranked = [...main].sort((a, b) => score(b) - score(a) || a.seed - b.seed);
    const dull = (c: Career) => longest(c.years, (y) => !y.eventful) * 100 - c.years.filter((y) => y.eventful).length;
    const wild = (c: Career) => c.years.filter((y) => y.eventful).length * 100 + sum(c.years.map((y) => y.titles.length + y.news.length));
    const max = (f: (c: Career) => number) => main.reduce((m, c) => (f(c) > f(m) ? c : m));
    const picks: [string, Career][] = [
      ["MELHOR", ranked[0]], ["PIOR", ranked.at(-1)!], ["MEDIANA", ranked[Math.floor(ranked.length / 2)]],
      ["MAIS MONOTONA", max(dull)], ["MAIS CAOTICA", max(wild)],
      ["ALEATORIA", main[Math.floor(createRng(2026)() * main.length)]],
    ];
    writeFileSync(join(OUT, "historias.txt"), picks.map(([t, c]) => story(c, t)).join("\n"));

    for (const c of everything) {
      if (c.bot === "x-aposenta") expect(c.years.length).toBeGreaterThanOrEqual(19);
      else expect(c.years).toHaveLength(38);
    }
    for (const l of Object.values(groupBy(everything, (c) => `${c.bot}/${c.archetype}`))) expect(l).toHaveLength(SEEDS);
  });
});

/** Lutas especiais pelo título: quantas por carreira e quantas vence. */
function matchRate(list: Career[]) {
  const f = list.flatMap((c) => c.years.filter((y) => y.match !== null));
  return { porCarreira: round(f.length / list.length), vitoria: share(f, (y) => y.match!) };
}
