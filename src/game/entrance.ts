// As entradas antes da luta pelo título: o campeão primeiro, sem música, e você depois, com a
// sua. A torcida reage ao OVR do rival e à sua popularidade; vilão leva vaia.

import { COUNTRIES, beltById, type ArchetypeId, type BeltId } from "./data";
import { clamp, pick, type Rng } from "./rng";
import { themeById } from "./themes";
import type { Alignment, CareerState } from "./types";

/** Como a arena recebe quem está entrando. */
export type Reaction = "cheer" | "mixed" | "boo" | "quiet";

export interface EntranceLine {
  /** Segundo da entrada em que a fala aparece. */
  at: number;
  text: string;
  /** Pirotecnia junto com a fala. */
  pyro?: boolean;
}

export interface Entrance {
  alignment: Alignment;
  reaction: Reaction;
  /** Barulho da torcida, de 0 a 100. */
  noise: number;
  lines: EntranceLine[];
  /** Gritos que pulam da arquibancada. */
  chants: string[];
}

export interface EntranceScript {
  themeId: string;
  opp: Entrance;
  player: Entrance;
}

export const RIVAL_ENTRANCE_SECONDS = 15;
export const PLAYER_ENTRANCE_SECONDS = 60;
/** Quando as luzes voltam e o lutador aparece, na sua entrada. */
export const REVEAL_SECOND = 9;

/** O rival: quanto maior o OVR, mais barulho. Vilão é vaiado, mas um craque divide a arena. */
export function rivalReaction(alignment: Alignment, ovr: number): Pick<Entrance, "reaction" | "noise"> {
  const noise = Math.round(clamp((ovr - 55) * 2.3, 10, 100));
  if (alignment === "heel") return { reaction: ovr >= 88 ? "mixed" : "boo", noise: Math.max(30, noise) };
  return { reaction: noise < 35 ? "quiet" : "cheer", noise };
}

/** Você: quanto maior a popularidade, mais a torcida abraça, até um vilão. */
export function playerReaction(alignment: Alignment, popularity: number): Pick<Entrance, "reaction" | "noise"> {
  if (alignment === "face") return { reaction: popularity < 40 ? "quiet" : "cheer", noise: Math.max(10, popularity) };
  if (popularity >= 75) return { reaction: "cheer", noise: popularity };
  return { reaction: popularity >= 50 ? "mixed" : "boo", noise: clamp(popularity + 30, 45, 90) };
}

const RIVAL_LINES: Record<Reaction, (name: string) => [string, string]> = {
  cheer: (n) => [`A arena levanta para receber ${n}!`, `Todo mundo canta o nome do campeão. Vai ser difícil calar esse povo.`],
  mixed: (n) => [`Metade vaia, metade aplaude: ${n} é bom demais para ser ignorado.`, `"VOCÊ É PODRE!", grita um lado. "VOCÊ É O CARA!", responde o outro.`],
  boo: (n) => [`BUUUUU! A vaia engole a arena quando ${n} aparece!`, `O campeão debocha da torcida, e a vaia só aumenta.`],
  quiet: (n) => [`Aplausos tímidos para ${n}.`, `Parte da arena ainda está comprando pipoca.`],
};

const PLAYER_LINES: Record<Reaction, { wait: string; main: string; signs: string }> = {
  cheer: {
    wait: "A arena já sabe quem vem aí. O barulho começa antes da música.",
    main: "A ARENA EXPLODE! Ninguém fica sentado!",
    signs: "Cartazes com o seu nome por todo lado, e uma criança chora de emoção na primeira fila.",
  },
  mixed: {
    wait: "Um burburinho corre a arquibancada: amor e ódio, meio a meio.",
    main: "Metade vaia, metade canta junto. Indiferente, ninguém fica!",
    signs: "Um cartaz diz “TE ODEIO”, o do lado diz “MEU VILÃO FAVORITO”.",
  },
  boo: {
    wait: "As primeiras vaias começam no escuro.",
    main: "BUUUUU! A arena inteira quer ver você cair!",
    signs: "“VAI PRA CASA!”, canta a arquibancada. Você sorri: é isso que um vilão quer.",
  },
  quiet: {
    wait: "Cochichos na arquibancada: “quem é esse mesmo?”",
    main: "Palmas aqui e ali. Essa torcida ainda precisa ser conquistada.",
    signs: "Um único cartaz com o seu nome, lá no alto. Já é um começo.",
  },
};

const WALK: Record<ArchetypeId, [ramp: string, ring: string]> = {
  powerhouse: ["desce a rampa batendo no peito, e cada passo parece tremer o palco.", "agarra as cordas e sacode o ringue inteiro."],
  "high-flyer": ["desce a rampa correndo e bate na mão de quem alcança.", "voa por cima da corda e cai de pé no meio do ringue."],
  tecnico: ["caminha sem pressa, ajeitando as faixas dos punhos, de olho no cinturão.", "limpa as botas na lona e testa as cordas, uma por uma."],
  brawler: ["atravessa a rampa encarando a primeira fila, pronto para brigar com qualquer um.", "entra por baixo da corda e chuta a proteção do canto."],
};

const CHANTS: Record<Reaction, (name: string) => string[]> = {
  cheer: (n) => [`${n}!`, "ÔÔÔÔ!", "VAMOS!", `${n}! ${n}!`, "É HOJE!"],
  mixed: (n) => [`${n}!`, "BUUU!", "É O CARA!", "FORA!", "ÔÔÔ!"],
  boo: () => ["BUUU!", "FORA!", "BUUUUU!", "VAZA!", "PODRE!"],
  quiet: () => ["quem?", "…", "boa sorte!", "clap clap"],
};

export function buildEntrances(state: CareerState, rng: Rng, beltId: BeltId, rival: { name: string; ovr: number }, partnerName: string | null): EntranceScript {
  const { identity } = state;
  const belt = beltById(beltId);
  const name = identity.ringName;
  const country = COUNTRIES.find((c) => c.code === identity.countryCode)!;
  // Na história, campeão e desafiante estão sempre em lados opostos (como na luta).
  const rivalSide: Alignment = state.alignment === "face" ? "heel" : "face";
  const opp = rivalReaction(rivalSide, rival.ovr);
  const me = playerReaction(state.alignment, state.popularity);
  const [rivalMain, rivalMore] = RIVAL_LINES[opp.reaction](rival.name);
  const mine = PLAYER_LINES[me.reaction];
  const [ramp, ring] = WALK[identity.archetypeId];
  const short = rival.name.split(" & ")[0];

  return {
    themeId: state.themeId,
    opp: {
      alignment: rivalSide,
      ...opp,
      chants: CHANTS[opp.reaction](short.toUpperCase()),
      lines: [
        { at: 0, text: `Primeiro, quem defende o ${belt.name}: ${rival.name}!` },
        { at: 4, text: rivalMain },
        { at: 8, text: rivalMore },
        { at: 12, text: "O cinturão sobe bem alto no meio do ringue. Agora falta você." },
      ],
    },
    player: {
      alignment: state.alignment,
      ...me,
      chants: CHANTS[me.reaction](name.toUpperCase()),
      lines: [
        { at: 0, text: "As luzes da arena se apagam…" },
        { at: 4, text: mine.wait },
        { at: REVEAL_SECOND, text: `“${themeById(state.themeId).title}” estoura nos alto-falantes!`, pyro: true },
        { at: 14, text: mine.main },
        { at: 21, text: `${name} ${ramp}` },
        { at: 28, text: mine.signs },
        {
          at: 35,
          text: `“Representando: ${country.name}! ${identity.nickname ? `${identity.nickname}… ` : ""}${name.toUpperCase()}!”${partnerName ? ` E ao lado, ${partnerName}!` : ""}`,
          pyro: true,
        },
        { at: 42, text: `${name} ${ring}` },
        {
          at: 49,
          text: pick(rng, [
            `Cara a cara com ${short}. Ninguém pisca.`,
            `${short} levanta o cinturão na sua cara. Você nem olha para ele.`,
            `Você aponta para o cinturão. ${short} balança a cabeça: “hoje não”.`,
          ]),
        },
        { at: 55, text: "O árbitro chama os dois ao centro. Vai começar!" },
      ],
    },
  };
}
