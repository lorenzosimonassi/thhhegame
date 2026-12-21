// Luta especial pelo título: a chance vem de simular a luta com os atributos dos dois
// lados (fight.ts). O resultado é sorteado com essa chance, e uma luta simulada que termina
// assim vira a narração da tela: cada golpe, reversão e ponto de HP vem da simulação.

import { rosterAttributes } from "./archetype-examples";
import { ATTRIBUTE_KEYS, beltById, overallOf, type ArchetypeId, type Attributes, type BeltId } from "./data";
import { buildEntrances, type EntranceScript } from "./entrance";
import { fightWithWinner, otherSide, type Side } from "./fight";
import { maxHp } from "./perks";
import { pick, randInt, type Rng } from "./rng";
import type { CareerState } from "./types";
import { holderName, wrestlerName, wrestlerOverall, wrestlerPhoto } from "./world";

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
  /** HP de cada lado depois do lance. */
  hp: Record<Side, number>;
}

export type FinishKind = "pin" | "submission" | "cheat";

export interface MatchScript {
  beltId: BeltId;
  playerName: string;
  playerOvr: number;
  /** Fotos do seu lado: você e, em duplas, o parceiro. */
  playerPhotos: (string | null)[];
  opponentIds: string[];
  opponentPhotos: (string | null)[];
  opponentName: string;
  opponentOvr: number;
  maxHp: Record<Side, number>;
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
  /** As entradas, antes do sino. */
  entrances: EntranceScript;
}

/** Média dos dois lutadores, para as lutas de duplas. */
function average(list: Attributes[]): Attributes {
  return Object.fromEntries(
    ATTRIBUTE_KEYS.map((k) => [k, Math.round(list.reduce((s, a) => s + a[k], 0) / list.length)]),
  ) as Attributes;
}

/** Atributos dos dois lados numa luta por `beltId` contra quem o segura agora. */
export function titleMatchStats(state: CareerState, beltId: BeltId): Record<Side, Attributes> {
  const of = (id: string) => rosterAttributes(wrestlerName(state, id), wrestlerOverall(state, id));
  const partner = beltById(beltId).tier === "duplas" ? state.tagPartnerId : null;
  return {
    player: partner ? average([state.attributes, of(partner)]) : state.attributes,
    opp: average(state.champions[beltId].filter((id) => id !== "player").map(of)),
  };
}

// ---------------------------------------------------------------------------
// Golpes.

/** As duas armas de cada lutador; a força ou a técnica decide qual aparece mais. */
interface Arsenal {
  finisher: string;
  submission: string;
}

const PLAYER_ARSENAL: Record<ArchetypeId, Arsenal> = {
  powerhouse: { finisher: "Powerbomb", submission: "Bear Hug" },
  "high-flyer": { finisher: "Shooting Star Press", submission: "Octopus Hold" },
  tecnico: { finisher: "Dragon Suplex", submission: "Crossface" },
  brawler: { finisher: "Lariat", submission: "Sleeper Hold" },
};

/** O finalizador de estreia de cada arquétipo. */
export function defaultFinisher(archetype: ArchetypeId): string {
  return PLAYER_ARSENAL[archetype].finisher;
}

/** Finalizadores que o treinador pode propor, por estilo. */
export const FINISHER_POOL: Record<ArchetypeId, string[]> = {
  powerhouse: ["Jackhammer", "Chokeslam", "Military Press Slam", "Spear", "Pumphandle Slam", "Running Powerslam", "Torture Rack Bomb"],
  "high-flyer": ["450 Splash", "Phoenix Splash", "Swanton Bomb", "Canadian Destroyer", "Springboard Cutter", "Frog Splash", "Corkscrew Moonsault"],
  tecnico: ["Tiger Driver", "Brainbuster", "Fisherman Suplex", "Rainmaker", "Package Piledriver", "Bridging German Suplex", "Styles Clash"],
  brawler: ["Stunner", "Pedigree", "Curb Stomp", "Running Knee", "Superkick", "Piledriver", "Discus Lariat"],
};

const ARCHETYPE_MOVES: Record<ArchetypeId, string[]> = {
  powerhouse: ["um spinebuster", "um suplex em pé por dez segundos", "um shoulder tackle que derruba como um caminhão", "uma powerslam"],
  "high-flyer": ["um hurricanrana", "um 450 splash", "um springboard dropkick", "um suicide dive por cima das cordas"],
  tecnico: ["uma sequência de German suplexes", "um dragon screw", "um snap suplex", "um gutwrench suplex"],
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
const KNOWN_FINISHERS: Record<string, string> = {
  "Roman Reigns": "Spear",
  "Seth Rollins": "Stomp",
  "CM Punk": "GTS",
  "Cody Rhodes": "Cross Rhodes",
  Gunther: "powerbomb",
  "Randy Orton": "RKO",
  "Kevin Owens": "Stunner",
  "Drew McIntyre": "Claymore",
  "Sami Zayn": "Helluva Kick",
  "Jey Uso": "Spear",
  "Jimmy Uso": "Superkick",
  "LA Knight": "BFT",
  "Bron Breakker": "Spear",
  Penta: "Penta Driver",
  "Rey Mysterio": "619",
  "Dominik Mysterio": "Frog Splash",
  "Finn Bálor": "Coup de Grâce",
  "Damian Priest": "South of Heaven",
  "The Miz": "Skull Crushing Finale",
  "Jacob Fatu": "moonsault",
  "Solo Sikoa": "Samoan Spike",
  "Logan Paul": "soco nocauteador",
  "Chad Gable": "Chaos Theory",
  "Shinsuke Nakamura": "Kinshasa",
  "Johnny Gargano": "One Final Beat",
  "Trick Williams": "Trick Shot",
  "Oba Femi": "Fall From Grace",
  "Carmelo Hayes": "Nothing But Net",
  "Je'Von Evans": "OG Cutter",
  Rusev: "Machka Kick",
  "Grayson Waller": "Rolling Stunner",
  "Rey Fénix": "Fénix Driver",
  "Tama Tonga": "Gun Stun",
  "Ethan Page": "Ego's Edge",
  "Austin Theory": "A-Town Down",
  "Baron Corbin": "End of Days",
  "R-Truth": "Lie Detector",
};

const KNOWN_SUBMISSIONS: Record<string, string> = {
  Rusev: "Accolade",
  "Roman Reigns": "Guillotine",
  "CM Punk": "Anaconda Vise",
  "Chad Gable": "Ankle Lock",
  Gunther: "Sleeper Hold",
};

const GENERIC_FINISHERS = ["piledriver", "superkick", "Styles Clash", "lariat", "brainbuster", "powerbomb"];
const GENERIC_SUBMISSIONS = ["Boston Crab", "Ankle Lock", "Sleeper Hold", "Figure-Four"];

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
  const stats = titleMatchStats(state, beltId);
  const archetype = state.identity.archetypeId;
  const lead = wrestlerName(state, holders[0]);
  const arsenal: Record<Side, Arsenal> = {
    player: { ...PLAYER_ARSENAL[archetype], finisher: state.finisher || PLAYER_ARSENAL[archetype].finisher },
    opp: {
      finisher: KNOWN_FINISHERS[lead] ?? pick(rng, GENERIC_FINISHERS),
      submission: KNOWN_SUBMISSIONS[lead] ?? pick(rng, GENERIC_SUBMISSIONS),
    },
  };

  // A torcida: face popular é abraçado; heel muito popular também ("cheered heel").
  const crowd: Side | "split" =
    state.alignment === "face" ? (state.popularity >= 40 ? "player" : "split") : state.popularity >= 75 ? "player" : "opp";

  const minutes = randInt(rng, 14, 32);
  const name = (side: Side) => (side === "player" ? me : opponentName.split(" & ")[0]);
  const winner: Side = won ? "player" : "opp";
  const full = { player: maxHp(stats.player.res), opp: maxHp(stats.opp.res) };

  const lines: Omit<MatchEvent, "at" | "clock">[] = [];
  let hp = full;
  const push = (side: MatchEvent["side"], text: string, impact: MatchEvent["impact"]) =>
    lines.push({ side, text, impact, hp });
  const move = (side: Side) =>
    side === "player" && rng() < 0.5 ? pick(rng, ARCHETYPE_MOVES[archetype]) : pick(rng, GENERIC_MOVES);

  // Abertura.
  push("ref", `O sino toca! ${belt.name} em jogo.`, 0);
  if (crowd === "split") push("crowd", `Metade da arena canta "${me}!", a outra metade "${name("opp")}!"`, 0);
  else push("crowd", `A arena inteira canta "${name(crowd)}! ${name(crowd)}!"`, 0);

  // Os lances da luta simulada.
  const { beats } = fightWithWinner(stats, state.popularity, rng, winner);
  const heelWinner = (won && state.alignment === "heel") || (!won && state.alignment === "face");
  let finish: FinishKind = "pin";
  let finisher = "";
  let chanted = false;
  for (const beat of beats) {
    const a = beat.attacker;
    const d = otherSide(a);
    const attacker = name(a);
    const defender = name(d);
    const special = beat.kind === "strike" ? null : arsenal[a][beat.kind];
    hp = beat.hp;

    if (beat.reversed) {
      push(d, `${attacker} tenta ${special ? `o ${special}` : move(a)}, mas ${defender} reverte!`, special ? 2 : 1);
    } else if (!special) {
      push(a, `${attacker} acerta ${move(a)}${beat.big ? "!" : "."}`, beat.big ? 1 : 0);
    } else if (beat !== beats.at(-1)) {
      // Finalizador ou submissão que não acabou a luta: o momento em que todo mundo acredita.
      if (beat.kind === "finisher") push(a, `${attacker} encaixa o ${special}! 1… 2… ${defender} tira o ombro!`, 2);
      else push(a, `${attacker} trava o ${special}! ${defender} se arrasta… e alcança a corda!`, 2);
      if (!chanted) push("crowd", `"THIS IS AWESOME!" ecoa pela arena.`, 0);
      chanted = true;
    } else {
      finisher = special;
      if (heelWinner && rng() < 0.2) {
        finish = "cheat";
        push(a, `${attacker} rola o adversário com os pés na corda! O árbitro não vê! 1… 2… 3!`, 2);
      } else if (beat.kind === "submission") {
        finish = "submission";
        push(
          a,
          beat.fatal
            ? `${special} perfeito de ${attacker}! Não tem saída: ${defender} bate na hora!`
            : `${attacker} trava o ${special} no centro do ringue… ${defender} não aguenta e bate!`,
          2,
        );
      } else {
        push(a, `${attacker} acerta o ${special}! 1… 2… 3!`, 2);
      }
    }
  }
  push(won ? "crowd" : "ref", won ? `${me.toUpperCase()} É O NOVO CAMPEÃO!` : `${opponentName} continua campeão.`, 2);

  // Espalha os eventos pelos 30 segundos e pelo relógio da luta.
  const step = 1 / (lines.length - 1);
  const events: MatchEvent[] = lines.map((line, i) => ({
    ...line,
    at: 0.03 + i * step * 0.94,
    clock: mmss((i + (i === 0 ? 0 : rng() * 0.6)) * step * minutes),
  }));

  return {
    beltId,
    playerName,
    playerOvr: overallOf(stats.player),
    playerPhotos: (tag ? ["player", state.tagPartnerId] : ["player"]).map((id) => wrestlerPhoto(state, id)),
    opponentIds: holders,
    opponentPhotos: holders.map((id) => wrestlerPhoto(state, id)),
    opponentName,
    opponentOvr: overallOf(stats.opp),
    maxHp: full,
    winChance,
    won,
    finish,
    finisher,
    minutes,
    crowd,
    events,
    entrances: buildEntrances(
      state,
      rng,
      beltId,
      { name: opponentName, ovr: overallOf(stats.opp) },
      tag ? wrestlerName(state, state.tagPartnerId) : null,
    ),
  };
}
