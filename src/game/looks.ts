import type { ArchetypeId } from "./data";

/** Aparência do lutador do jogador. */
export interface FighterLook {
  id: string;
  archetypeId: ArchetypeId;
  photo: string;
}

/**
 * Lutadores que o jogador pode ser, por arquétipo. O primeiro de cada um é o padrão.
 * Para adicionar: coloque a imagem (fundo transparente, cortada na cintura) em
 * public/fighters e acrescente uma linha. Com mais de um no mesmo arquétipo, a
 * criação mostra as setas de escolha sozinha.
 */
export const FIGHTER_LOOKS: readonly FighterLook[] = [
  { id: "powerhouse-1", archetypeId: "powerhouse", photo: "/fighters/powerhouse-1.webp" },
  { id: "high-flyer-1", archetypeId: "high-flyer", photo: "/fighters/high-flyer-1.webp" },
  { id: "tecnico-1", archetypeId: "tecnico", photo: "/fighters/tecnico-1.webp" },
  { id: "brawler-1", archetypeId: "brawler", photo: "/fighters/brawler-1.webp" },
];

export function looksFor(archetypeId: ArchetypeId): FighterLook[] {
  return FIGHTER_LOOKS.filter((look) => look.archetypeId === archetypeId);
}

export function lookPhoto(lookId: string): string | null {
  return FIGHTER_LOOKS.find((look) => look.id === lookId)?.photo ?? null;
}
