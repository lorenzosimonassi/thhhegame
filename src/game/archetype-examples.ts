// Lutadores que representam cada arquétipo, mostrados na criação, e o estilo de luta do
// elenco atual. Lendas fora do elenco têm OVR de auge escolhido à mão; quem está no elenco
// usa o OVR do jogo. As fotos são só URLs do WWE.com, como no resto do elenco.

import { ARCHETYPES, ATTRIBUTE_KEYS, ROSTER, type ArchetypeId, type Attributes } from "./data";

export interface ArchetypeExample {
  name: string;
  overall: number;
  photo: string | null;
}

const PHOTOS = "https://www.wwe.com/f/styles/talent_champion_m/public/";

const legend = (name: string, overall: number, photo: string): ArchetypeExample => ({
  name,
  overall,
  photo: PHOTOS + photo,
});

/** Um lutador do elenco; some da lista se sair dele numa atualização dos dados. */
const current = (name: string): ArchetypeExample[] => ROSTER.filter((w) => w.name === name);

const byOverall = (list: ArchetypeExample[]) => [...list].sort((a, b) => b.overall - a.overall);

export const ARCHETYPE_EXAMPLES: Record<ArchetypeId, ArchetypeExample[]> = {
  powerhouse: byOverall([
    legend("Brock Lesnar", 97, "2025/09/brock_lesnar_Profile.png"),
    legend("Big Show", 92, "all/2019/12/Big_Show_Pro--d9e95033fbd8c3000fe07c132d6240c5.png"),
    legend("Mark Henry", 90, "rd-talent/Profile/Mark_Henry_pro.png"),
    legend("Braun Strowman", 89, "all/2024/07/Braun_Strowman_05202024rf_014_Profile--6ef09652f2e342d96b008bbc82655f42.png"),
  ]),
  "high-flyer": byOverall([
    legend("AJ Styles", 93, "all/2025/03/AJ_03102025ca_7152_Profile--1988356d35d8e7ecddea1904a93f8629.png"),
    legend("Jeff Hardy", 91, "all/2020/10/JHAR_05122020jg_0020_Profile--7b1854f84d9bf46fc484c87f50d77980.png"),
    legend("Rob Van Dam", 90, "rd-talent/Profile/Rob_Van_Dam_pro.png"),
    ...current("Rey Mysterio"),
  ]),
  tecnico: byOverall([
    legend("Kurt Angle", 96, "all/2019/04/Kurt_Angle_Pro--fbea630c97a81dc7c4d0a9717a90cb0e.png"),
    legend("Bret Hart", 95, "rd-talent/Profile/Bret_Hart_pro.png"),
    legend("Daniel Bryan", 94, "all/2020/01/Daniel_Bryan_Pro--bfcf96f308903d00574ccf88318215f0.png"),
    ...current("Chad Gable"),
  ]),
  brawler: byOverall([
    legend("Stone Cold Steve Austin", 98, "rd-talent/Profile/Stone_Cold_Steve_Austin_pro.png"),
    legend("Mick Foley", 91, "all/2017/01/Mick_Foley_pro--c1befb9f840bb7d13c0fbf682f0d4a1e.png"),
    legend("Dean Ambrose", 90, "all/2018/12/Dean_Ambrose_Pro--7400785d2983a6022aab03bf6ef154d5.png"),
    legend("Sheamus", 89, "all/2021/08/69640_Sheamus_12202019rf_056_Profile--e78f54cfb27b1ded3e1663a36ddc3175.png"),
  ]),
};

/** Estilo dos nomes mais conhecidos do elenco; os outros são equilibrados. */
const ROSTER_STYLES: Record<ArchetypeId, string[]> = {
  powerhouse: ["Oba Femi", "Bron Breakker", "Bronco Nima", "Big Cass", "Talla Tonga", "Drew McIntyre", "Royce Keys", "Otis", "Roman Reigns"],
  "high-flyer": ["Rey Mysterio", "Penta", "Rey Fénix", "Je'Von Evans", "Logan Paul", "Dragon Lee", "Axiom", "Montez Ford"],
  tecnico: ["Chad Gable", "Gunther", "Seth Rollins", "Johnny Gargano", "El Grande Americano", "Finn Bálor"],
  brawler: ["Kevin Owens", "Jacob Fatu", "Solo Sikoa", "Damian Priest", "Rusev", "Sami Zayn"],
};

/** Atributos de um lutador do elenco. A média é sempre o OVR dele. */
export function rosterAttributes(name: string, overall: number): Attributes {
  const signature = ARCHETYPES.find((a) => ROSTER_STYLES[a.id].includes(name))?.signature;
  // A assinatura sobe até 8 (sem passar de 99) e os outros quatro pagam por igual.
  const step = signature ? Math.min(2, Math.floor((99 - overall) / 4)) : 0;
  return Object.fromEntries(
    ATTRIBUTE_KEYS.map((key) => [key, overall + (key === signature ? step * 4 : -step)]),
  ) as Attributes;
}
