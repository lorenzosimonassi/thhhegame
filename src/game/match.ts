// Luta especial pelo título: a chance vem da comparação de OVR, e o roteiro da luta
// (golpes, torcida, quase-vitórias e o desfecho) é gerado para ser narrado na tela.
// O resultado é sorteado antes; a narração só conta como ele aconteceu.

import { ARCHETYPES, beltById, overallOf, type ArchetypeId, type BeltId } from "./data";
import { clamp, pick, randInt, type Rng } from "./rng";
import type { CareerState } from "./types";
import { holderName, wrestlerOverall, wrestlerPhoto } from "./world";

export type Side = "player" | "opp";

export interface MatchEvent {
  /** Momento na animação, de 0 a 1. */
  at: number;
  /** Relógio da luta, "12:34". */
  clock: string;
  text: string;
  /** Quem fez a ação (ou a torcida e o árbitro). */
  side: Side | "crowd" | "ref";
  /** 0 normal, 1 golpe grande, 2 quase-vitória ou finalização. */
  impact: 0 | 1 | 2;
  /** Quem domina a luta: -1 o adversário, +1 você. */
  momentum: number;
}

export type FinishKind = "pin" | "submission" | "cheat";

export interface MatchScript {
  beltId: BeltId;
  playerName: string;
  playerOvr: number;
  /** Fotos do seu lado (você não tem foto; o parceiro de dupla, sim). */
  playerPhotos: (string | null)[];
  opponentIds: string[];
  opponentPhotos: (string | null)[];
  opponentName: string;
  opponentOvr: number;
  /** Chance de vitória do jogador, de 0 a 1. */
  winChance: number;
  won: boolean;
  finish: FinishKind;
  finisher: string;
  /** Duração da luta "de verdade", em minutos. */
  minutes: number;
  /** Para quem a torcida está. */
  crowd: Side | "split";
  events: MatchEvent[];
}

/**
 * Chance de vitória pelo OVR (curva logística): 5 pontos de diferença dão ~73%.
 * A popularidade pesa um pouco. Fica sempre entre 8% e 92%.
 */
export function titleMatchChance(playerOvr: number, popularity: number, opponentOvr: number): number {
  const diff = playerOvr + (popularity - 50) * 0.05 - opponentOvr;
  const p = 1 / (1 + Math.exp(-diff / 5));
  return Math.round(clamp(p, 0.08, 0.92) * 100) / 100;
}

// ---------------------------------------------------------------------------
// Golpes.

const PLAYER_FINISHERS: Record<ArchetypeId, { name: string; submission: boolean }> = {
  powerhouse: { name: "Powerbomb", submission: false },
  "high-flyer": { name: "Shooting Star Press", submission: false },
  tecnico: { name: "Crossface", submission: true },
  brawler: { name: "Lariat", submission: false },
};

const ARCHETYPE_MOVES: Record<ArchetypeId, string[]> = {
  powerhouse: ["um spinebuster", "um suplex em pé por dez segundos", "um shoulder tackle que derruba como um caminhão", "uma powerslam"],
  "high-flyer": ["um hurricanrana", "um 450 splash", "um springboard dropkick", "um suicide dive por cima das cordas"],
  tecnico: ["uma sequência de German suplexes", "uma chave de braço no centro do ringue", "um dragon screw", "um figure-four"],
  brawler: ["socos na arquibancada", "uma cadeirada nas costas", "uma cabeçada seca", "um DDT no chão de fora do ringue"],
};

const GENERIC_MOVES = [
  "um chop no peito que ecoa na arena",
  "um dropkick",
  "uma clothesline",
  "um DDT",
  "um neckbreaker",
  "um superplex do topo das cordas",
  "um big boot",
  "um facebuster",
  "uma spear contra a barricada",
  "um suplex de costas no ringue",
  "uma joelhada voadora",
];

/** Finalizadores conhecidos do elenco real (o resto usa um genérico). */
const KNOWN_FINISHERS: Record<string, { name: string; submission?: boolean }> = {
  "Roman Reigns": { name: "Spear" },
  "Seth Rollins": { name: "Stomp" },
  "CM Punk": { name: "GTS" },
  "Cody Rhodes": { name: "Cross Rhodes" },
  Gunther: { name: "powerbomb" },
  "Randy Orton": { name: "RKO" },
  "Kevin Owens": { name: "Stunner" },
  "Drew McIntyre": { name: "Claymore" },
  "Sami Zayn": { name: "Helluva Kick" },
  "Jey Uso": { name: "Spear" },
  "Jimmy Uso": { name: "Superkick" },
  "LA Knight": { name: "BFT" },
  "Bron Breakker": { name: "Spear" },
  Penta: { name: "Penta Driver" },
  "Rey Mysterio": { name: "619" },
  "Dominik Mysterio": { name: "Frog Splash" },
  "Finn Bálor": { name: "Coup de Grâce" },
  "Damian Priest": { name: "South of Heaven" },
  "The Miz": { name: "Skull Crushing Finale" },
  "Jacob Fatu": { name: "moonsault" },
  "Solo Sikoa": { name: "Samoan Spike" },
  "Logan Paul": { name: "soco nocauteador" },
  "Chad Gable": { name: "Chaos Theory" },
  "Shinsuke Nakamura": { name: "Kinshasa" },
  "Johnny Gargano": { name: "One Final Beat" },
  "Trick Williams": { name: "Trick Shot" },
  "Oba Femi": { name: "Fall From Grace" },
  "Carmelo Hayes": { name: "Nothing But Net" },
  "Je'Von Evans": { name: "OG Cutter" },
  Rusev: { name: "Accolade", submission: true },
  "Grayson Waller": { name: "Rolling Stunner" },
  "Rey Fénix": { name: "Fénix Driver" },
  "Tama Tonga": { name: "Gun Stun" },
  "Ethan Page": { name: "Ego's Edge" },
  "Austin Theory": { name: "A-Town Down" },
  "Baron Corbin": { name: "End of Days" },
  "R-Truth": { name: "Lie Detector" },
};

const OPPONENT_GENERIC_FINISHERS = ["piledriver", "superkick", "Styles Clash", "lariat", "brainbuster", "powerbomb"];

function mmss(minutes: number): string {
  const total = Math.max(0, Math.round(minutes * 60));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Monta a luta: o resultado já vem decidido (`won`), a narração conta como foi. */
export function buildMatch(state: CareerState, rng: Rng, beltId: BeltId, won: boolean, winChance: number): MatchScript {
  const belt = beltById(beltId);
  const tag = belt.tier === "duplas" && state.tagPartnerId;
  const holders = state.champions[beltId].filter((id) => id !== "player");
  const me = state.identity.ringName;
  const playerName = tag ? `${me} & ${holderName(state, [state.tagPartnerId!])}` : me;
  const opponentName = holderName(state, holders);
  const opponentOvr = Math.round(holders.reduce((s, id) => s + wrestlerOverall(state, id), 0) / Math.max(1, holders.length));
  const archetype = ARCHETYPES.find((a) => a.id === state.identity.archetypeId)!.id;
  const playerFinisher = PLAYER_FINISHERS[archetype];
  const known = KNOWN_FINISHERS[holderName(state, holders.slice(0, 1))];
  const oppFinisher = known ?? { name: pick(rng, OPPONENT_GENERIC_FINISHERS), submission: false };
  const playerOvr = overallOf(state.attributes);

  // A torcida: face popular é abraçado; heel muito popular também ("cheered heel").
  const crowd: Side | "split" =
    state.alignment === "face" ? (state.popularity >= 40 ? "player" : "split") : state.popularity >= 75 ? "player" : "opp";

  const minutes = randInt(rng, 14, 32);
  const name = (side: Side) => (side === "player" ? me : opponentName.split(" & ")[0]);
  const other = (side: Side): Side => (side === "player" ? "opp" : "player");
  const winner: Side = won ? "player" : "opp";
  const loser = other(winner);

  const lines: Omit<MatchEvent, "at" | "clock">[] = [];
  let momentum = 0;
  const push = (side: MatchEvent["side"], text: string, impact: MatchEvent["impact"], shift: number) => {
    momentum = clamp(momentum + shift, -1, 1);
    lines.push({ side, text, impact, momentum });
  };
  const sign = (side: Side) => (side === "player" ? 1 : -1);
  const move = (side: Side) =>
    side === "player" && rng() < 0.5 ? pick(rng, ARCHETYPE_MOVES[archetype]) : pick(rng, GENERIC_MOVES);

  // Abertura.
  push("ref", `O sino toca! ${belt.name} em jogo.`, 0, 0);
  if (crowd === "split") push("crowd", `Metade da arena canta "${me}!", a outra metade "${name("opp")}!"`, 0, 0);
  else push("crowd", `A arena inteira canta "${name(crowd)}! ${name(crowd)}!"`, 0, sign(crowd) * 0.1);
  push(rng() < 0.5 ? "player" : "opp", "Troca de chaves no centro do ringue, ninguém cede.", 0, 0);

  // Meio da luta: domínio que vai e volta, puxando aos poucos para quem vai vencer.
  const exchanges = randInt(rng, 6, 8);
  for (let i = 0; i < exchanges; i++) {
    const favored = rng() < 0.45 + (i / exchanges) * 0.25 ? winner : loser;
    const big = rng() < 0.3;
    push(
      favored,
      `${name(favored)} acerta ${move(favored)}${big ? "!" : "."}`,
      big ? 1 : 0,
      sign(favored) * (big ? 0.35 : 0.2),
    );
    if (i === Math.floor(exchanges / 2)) {
      // A quase-vitória de quem vai perder: o momento em que todo mundo acredita.
      const loserFinisher = loser === "player" ? playerFinisher.name : oppFinisher.name;
      push(loser, `${name(loser)} encaixa o ${loserFinisher}! 1… 2… ${name(winner)} tira o ombro no último segundo!`, 2, sign(loser) * 0.5);
      push("crowd", `"THIS IS AWESOME!" ecoa pela arena.`, 0, 0);
    }
  }
  // A quase-vitória de quem vai vencer.
  push(winner, `${name(winner)} vem com tudo: ${move(winner)}! 1… 2… não! ${name(loser)} sobrevive!`, 2, sign(winner) * 0.45);

  // Desfecho.
  const winnerFinisher = winner === "player" ? playerFinisher : oppFinisher;
  const heelWinner = (winner === "player" && state.alignment === "heel") || (winner === "opp" && state.alignment === "face");
  let finish: FinishKind = winnerFinisher.submission ? "submission" : "pin";
  if (heelWinner && rng() < 0.2) finish = "cheat";
  const result = won ? `${me.toUpperCase()} É O NOVO CAMPEÃO!` : `${opponentName} continua campeão.`;
  if (finish === "cheat") {
    push(winner, `${name(winner)} rola o adversário com os pés na corda! O árbitro não vê! 1… 2… 3!`, 2, sign(winner));
  } else if (finish === "submission") {
    push(winner, `${name(winner)} trava o ${winnerFinisher.name} no centro do ringue…`, 1, sign(winner) * 0.6);
    push(winner, `${name(loser)} tenta alcançar a corda… e bate! Acabou!`, 2, sign(winner));
  } else {
    push(winner, `${name(winner)} acerta o ${winnerFinisher.name}! 1… 2… 3!`, 2, sign(winner));
  }
  push(won ? "crowd" : "ref", result, 2, sign(winner));

  // Espalha os eventos pelos 30 segundos e pelo relógio da luta.
  const events: MatchEvent[] = lines.map((line, i) => {
    const t = i / (lines.length - 1);
    const at = 0.03 + t * 0.94;
    return { ...line, at, clock: mmss(t * minutes + (i === 0 ? 0 : rng() * 0.6)) };
  });

  return {
    beltId,
    playerName,
    playerOvr,
    playerPhotos: tag ? [null, wrestlerPhoto(state, state.tagPartnerId!)] : [null],
    opponentIds: holders,
    opponentPhotos: holders.map((id) => wrestlerPhoto(state, id)),
    opponentName,
    opponentOvr,
    winChance,
    won,
    finish,
    finisher: winnerFinisher.name,
    minutes,
    crowd,
    events,
  };
}
