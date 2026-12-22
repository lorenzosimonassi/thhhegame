// A luta em si: turnos com HP, reversões, finalizadores e submissões. Não conhece textos
// nem cinturões; match.ts transforma os lances em narração.

import { overallOf, type Attributes } from "./data";
import {
  crowdBonus,
  fatalSubmissionChance,
  finisherPower,
  maxHp,
  reversalChance,
  specialDamageTaken,
  submissionPower,
} from "./perks";
import { clamp, createRng, type Rng } from "./rng";

export type Side = "player" | "opp";

export const otherSide = (side: Side): Side => (side === "player" ? "opp" : "player");

export interface Beat {
  kind: "strike" | "finisher" | "submission";
  attacker: Side;
  big: boolean;
  /** O defensor reverteu: quem atacou é que levou o dano. */
  reversed: boolean;
  /** A submissão acabou a luta com o rival ainda com HP. */
  fatal: boolean;
  /** HP de cada lado depois do lance. */
  hp: Record<Side, number>;
}

export interface Fight {
  winner: Side;
  beats: Beat[];
}

/** Diferença de OVR que vale um passo da curva de iniciativa: menor = OVR decide mais. */
const INITIATIVE_SCALE = 15;
/** Golpes encaixados até o finalizador ficar pronto. */
const SPECIAL_CHARGE = 3;
/** Com o rival abaixo disto, quem ataca já tenta acabar a luta. */
const FINISH_RANGE = 0.2;
/** Depois deste lance todo ataque é finalizador ou submissão: a luta não se arrasta. */
const LATE_BEAT = 20;

/** Uma luta inteira. `push` empurra um dos lados (usado só para casar com um resultado raro). */
export function simulateFight(
  stats: Record<Side, Attributes>,
  popularity: number,
  rng: Rng,
  push?: { side: Side; amount: number },
): Fight {
  const max = { player: maxHp(stats.player.res), opp: maxHp(stats.opp.res) };
  const hp = { ...max };
  const charge = { player: 0, opp: 0 };
  // A torcida ajuda um pouco, como na disputa por cinturões.
  const diff = overallOf(stats.player) + crowdBonus(popularity) - overallOf(stats.opp);
  const initiative = 1 / (1 + Math.exp(-diff / INITIATIVE_SCALE));
  const boost = (attacker: Side) =>
    !push ? 1 : attacker === push.side ? 1 + push.amount : 1 / (1 + push.amount);
  const beats: Beat[] = [];

  for (;;) {
    const attacker: Side = rng() < initiative ? "player" : "opp";
    const defender = otherSide(attacker);
    const a = stats[attacker];
    const d = stats[defender];
    const special =
      charge[attacker] >= SPECIAL_CHARGE || hp[defender] <= max[defender] * FINISH_RANGE || beats.length >= LATE_BEAT;
    // Cada um usa a arma em que é melhor: força pede finalizador, técnica pede submissão.
    const kind = !special
      ? "strike"
      : rng() < clamp(0.5 + (a.tec - a.for) * 0.02, 0.05, 0.95)
        ? "submission"
        : "finisher";
    const big = special || rng() < 0.3;
    const variance = 0.9 + rng() * 0.2;

    if (rng() < reversalChance(d.vel)) {
      // Reverter machuca, mas não acaba a luta.
      hp[attacker] = Math.max(1, Math.round(hp[attacker] - 10 * variance * boost(defender)));
      if (special) charge[attacker] = 0;
      charge[defender] += 1;
      beats.push({ kind, attacker, big, reversed: true, fatal: false, hp: { ...hp } });
      continue;
    }

    if (kind === "strike") {
      hp[defender] = Math.max(1, Math.round(hp[defender] - (big ? 18 : 12) * variance * boost(attacker)));
      charge[attacker] += 1;
      beats.push({ kind, attacker, big, reversed: false, fatal: false, hp: { ...hp } });
      continue;
    }

    charge[attacker] = 0;
    const power = kind === "finisher" ? 24 * finisherPower(a.for) : 24 * submissionPower(a.tec);
    const weakened = hp[defender] < max[defender] / 2;
    const damage = power * specialDamageTaken(d.res) * variance * boost(attacker);
    hp[defender] = Math.max(0, Math.round(hp[defender] - damage));
    const fatal =
      kind === "submission" && hp[defender] > 0 && weakened && rng() < fatalSubmissionChance(a.tec);
    beats.push({ kind, attacker, big, reversed: false, fatal, hp: { ...hp } });
    if (fatal || hp[defender] === 0) return { winner: attacker, beats };
  }
}

const CHANCE_SAMPLES = 300;

/** Chance de vitória do jogador: simula a mesma luta várias vezes. Fica entre 8% e 92%. */
export function fightChance(stats: Record<Side, Attributes>, popularity: number): number {
  const rng = createRng(20260);
  let wins = 0;
  for (let i = 0; i < CHANCE_SAMPLES; i++) {
    if (simulateFight(stats, popularity, rng).winner === "player") wins += 1;
  }
  return Math.round(clamp(wins / CHANCE_SAMPLES, 0.08, 0.92) * 100) / 100;
}

/** Uma luta que termina com o resultado já sorteado. */
export function fightWithWinner(
  stats: Record<Side, Attributes>,
  popularity: number,
  rng: Rng,
  winner: Side,
): Fight {
  for (let attempt = 0; ; attempt++) {
    // Zebra quase impossível: depois de 60 tentativas, quem vai vencer começa a bater mais forte.
    const amount = Math.max(0, attempt - 60) * 0.02;
    const fight = simulateFight(stats, popularity, rng, amount > 0 ? { side: winner, amount } : undefined);
    if (fight.winner === winner) return fight;
  }
}
