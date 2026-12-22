// O que cada atributo faz. Estas fórmulas são a única fonte: a luta, a carreira e os
// textos das telas usam os mesmos números. 50 é o ponto neutro (sem bônus nem punição).

import { overallOf, type AttributeKey, type Attributes } from "./data";
import { clamp } from "./rng";

/** Força: multiplica o dano do finalizador. */
export const finisherPower = (strength: number) => 1 + (strength - 50) / 50;

/** Técnica: multiplica o dano da submissão. */
export const submissionPower = (technique: number) => 1 + (technique - 50) / 50;

/** Técnica alta: chance de a submissão acabar a luta na hora, com o rival abaixo de metade do HP. */
export const fatalSubmissionChance = (technique: number) => clamp((technique - 60) * 0.01, 0, 0.4);

/** Velocidade: chance de reverter cada golpe que vem na sua direção. */
export const reversalChance = (speed: number) => clamp(0.1 + (speed - 50) * 0.0035, 0.03, 0.28);

/** Resistência: HP total na luta. */
export const maxHp = (stamina: number) => 100 + (stamina - 50);

/** Resistência: quanto do dano de finalizador e submissão passa (fórmula de razão: nunca zera). */
export const specialDamageTaken = (stamina: number) => 100 / (100 + (stamina - 50) * 0.6);

/** Carisma: multiplica toda popularidade ganha (as perdas não mudam). */
export const popularityGain = (charisma: number) => 1 + (charisma - 50) / 100;

export function scalePopularity(pop: number, charisma: number): number {
  return pop > 0 ? Math.max(1, Math.round(pop * popularityGain(charisma))) : pop;
}

/** Quantos pontos de popularidade valem 1 de OVR na disputa por cinturões. A tela mostra este número. */
export const POP_PER_OVR = 3;

/** A partir daqui a torcida te dá tempo de TV: o sorteio da sua evolução melhora. */
export const TV_TIME_HIGH = 65;
/** Abaixo disto, no main roster, você some da TV: o sorteio piora. */
export const TV_TIME_LOW = 55;

/** O que a torcida soma (ou tira) da sua força nas disputas e nas lutas especiais. 50 é o ponto neutro. */
export const crowdBonus = (popularity: number) => (popularity - 50) / POP_PER_OVR;

/** Quanto os atributos de ringue estão acima (ou abaixo) do OVR: pesa nas vitórias do ano. */
export function ringEdge(a: Attributes): number {
  return (a.for + a.vel + a.tec + a.res) / 4 - overallOf(a);
}

const percent = (multiplier: number) => {
  const p = Math.round((multiplier - 1) * 100);
  return `${p < 0 ? "−" : "+"}${Math.abs(p)}%`;
};

/** A vantagem de cada atributo, com o número real naquele valor. */
export const PERK_TEXT: Record<AttributeKey, (value: number) => string> = {
  for: (v) => `Finalizador: ${percent(finisherPower(v))} de dano.`,
  vel: (v) => `Reação: reverte ${Math.round(reversalChance(v) * 100)}% dos golpes do rival.`,
  tec: (v) =>
    `Submissão: ${percent(submissionPower(v))} de dano` +
    (fatalSubmissionChance(v) > 0
      ? ` e ${Math.round(fatalSubmissionChance(v) * 100)}% de chance de ser fatal.`
      : ". Acima de 60, pode ser fatal."),
  res: (v) => `${maxHp(v)} de HP e ${percent(specialDamageTaken(v))} de dano de finalizador e submissão.`,
  car: (v) => `Popularidade: ${percent(popularityGain(v))} em tudo que você ganha.`,
};
