// Bots da simulação de carreiras. Cada um decide só com o que a tela da carreira mostra:
// textos, tons, chances e números da proposta, foco, maleta, relações, popularidade, ranking
// e o OVR do elenco (a lista de "Provocar" e a do cash-in mostram). Exceção tratada: na luta
// pelo título a tela esconde as chances ("?"), então os bots supõem 50%.

import type { BeltId } from "../../src/game/data";
import { cashInTargets } from "../../src/game/engine";
import { canAnnounceFarewell, canTakeInitiative, farewellTargets, provokeTargets } from "../../src/game/proposals";
import { bondOf } from "../../src/game/relations";
import { pick, type Rng } from "../../src/game/rng";
import type { CareerAction, CareerState, Focus, OutcomeOption } from "../../src/game/types";

export interface Bot {
  id: string;
  /** Pedido na especificação, ou extra para testar uma suspeita. */
  extra?: boolean;
  focus?: Focus;
  /** Cinturão do cash-in, ou null para guardar a maleta. */
  cash: (s: CareerState, rng: Rng) => BeltId | null;
  /** Iniciativa no lugar da proposta, ou null para responder a ela. */
  act?: (s: CareerState, rng: Rng) => CareerAction | null;
  accept: (s: CareerState, rng: Rng) => boolean;
}

type Side = "accept" | "refuse";

/** As opções de um lado como a tela mostra: na luta pelo título, aceitar vira 50/50. */
export function shown(s: CareerState, side: Side): OutcomeOption[] {
  const p = s.proposal!;
  if (p.kind !== "luta-titulo" || side === "refuse") return p[side];
  return p.accept.map((o) => ({ ...o, chance: 1 / p.accept.length }));
}

export function expected(options: OutcomeOption[], key: "ovr" | "pop"): number {
  return options.reduce((sum, o) => sum + o.chance * (o[key] ?? 0), 0);
}

const badChance = (options: OutcomeOption[]) =>
  options.reduce((sum, o) => sum + (o.tone === "bad" ? o.chance : 0), 0);

const value = (options: OutcomeOption[], popWeight: number) =>
  expected(options, "ovr") + popWeight * expected(options, "pop");

const best = (popWeight: number) => (s: CareerState) =>
  value(shown(s, "accept"), popWeight) >= value(shown(s, "refuse"), popWeight);

const top = (s: CareerState) => {
  const targets = cashInTargets(s);
  const order: BeltId[] = ["world-heavyweight", "undisputed-wwe", "intercontinental", "united-states"];
  return order.find((b) => targets.includes(b)) ?? targets[0] ?? null;
};
/** "Último ano para usar!" (a tela avisa). */
const lastYear = (s: CareerState) => s.briefcase !== null && s.year >= s.briefcase + 2;

const TITLE_KINDS = ["luta-titulo", "mitb", "rumble", "torneio"];

const chaos = (s: CareerState, rng: Rng): CareerAction | null => {
  if (!canTakeInitiative(s)) return null;
  const friend = [...s.friends].sort((a, b) => bondOf(s, b) - bondOf(s, a))[0];
  if (friend) return { type: "trair", wrestlerId: friend };
  const targets = provokeTargets(s);
  return targets.length > 0 ? { type: "provocar", wrestlerId: pick(rng, targets).id } : null;
};

// Fora a provocação, é igual ao "cacador": a diferença entre os dois mede só a iniciativa.
/** Provoca o campeão principal do show, se ele estiver na lista ("· campeão"). */
const provokeChampion = (s: CareerState): CareerAction | null => {
  if (!canTakeInitiative(s) || s.proposal!.kind === "luta-titulo") return null;
  const belt: BeltId = s.brand === "nxt" ? "nxt-championship" : s.brand === "raw" ? "world-heavyweight" : "undisputed-wwe";
  const champion = provokeTargets(s).find((w) => s.champions[belt].includes(w.id));
  return champion ? { type: "provocar", wrestlerId: champion.id } : null;
};

/** Anuncia a aposentadoria depois de 3 temporadas seguidas sem ganhar nem segurar cinturão. */
const retireWhenDry = (s: CareerState): CareerAction | null => {
  if (!canAnnounceFarewell(s) || s.reigns.some((r) => r.active)) return null;
  if (s.timeline.slice(-3).some((e) => e.titleEvents.length > 0)) return null;
  const rival = farewellTargets(s)[0];
  return rival ? { type: "despedida", wrestlerId: rival.id } : null;
};

export const BOTS: Bot[] = [
  {
    id: "aleatorio",
    cash: (s, rng) => (rng() < 0.5 && cashInTargets(s).length > 0 ? pick(rng, cashInTargets(s)) : null),
    accept: (_, rng) => rng() < 0.5,
  },
  { id: "sempre-aceita", cash: top, accept: () => true },
  { id: "sempre-recusa", cash: () => null, accept: () => false },
  { id: "otimizador", cash: top, accept: best(1) },
  {
    id: "cauteloso",
    cash: (s) => (lastYear(s) ? top(s) : null),
    accept: (s) => {
      const a = badChance(shown(s, "accept"));
      const r = badChance(shown(s, "refuse"));
      return a === r ? best(1)(s) : a < r;
    },
  },
  { id: "caotico", cash: top, act: chaos, accept: (_, rng) => rng() < 0.5 },
  {
    id: "cacador",
    focus: "mundial",
    cash: top,
    accept: (s) => TITLE_KINDS.includes(s.proposal!.kind) || best(1)(s),
  },
  // Extras: não fazem parte das comparações principais.
  { id: "x-so-ovr", extra: true, cash: top, accept: best(0.05) },
  // Usa a troca que a tela informa: 3 POP valem 1 OVR.
  { id: "x-informado", extra: true, cash: top, accept: best(1 / 3) },
  {
    id: "x-provocador",
    extra: true,
    focus: "mundial",
    cash: top,
    act: provokeChampion,
    accept: (s) => TITLE_KINDS.includes(s.proposal!.kind) || best(1)(s),
  },
  {
    id: "x-duplista",
    extra: true,
    focus: "duplas",
    cash: top,
    accept: (s) => s.proposal!.kind === "dupla" || s.proposal!.kind === "luta-titulo" || best(1)(s),
  },
  // Igual ao otimizador, mas usa a aposentadoria antecipada. Os outros bots vão até os 60.
  { id: "x-aposenta", extra: true, cash: top, act: retireWhenDry, accept: best(1) },
  {
    id: "x-eterno-nxt",
    extra: true,
    cash: top,
    accept: (s) => (s.proposal!.kind === "convocacao" ? false : s.proposal!.kind === "luta-titulo" || best(1)(s)),
  },
];
