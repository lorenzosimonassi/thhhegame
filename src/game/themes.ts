/** Música de entrada do jogador. Os arquivos têm 1 minuto. */
export interface EntranceTheme {
  id: string;
  title: string;
  credit: string;
  src: string;
  /** Volume (0 a 1) que deixa todas com a mesma altura: as gravações variam muito. */
  volume: number;
}

const theme = (id: string, title: string, credit: string, volume: number): EntranceTheme => ({
  id,
  title,
  credit,
  src: `/music/entrances/${id}.mp3`,
  volume,
});

/** As duas opções da criação do lutador. */
export const STARTER_THEMES: readonly EntranceTheme[] = [
  theme("the-only-thing-they-fear", "The Only Thing They Fear Is You", "Mick Gordon · Doom Eternal", 0.35),
  theme("clavar-la-espada", "Clavar La Espada", "Música inicial", 0.65),
];

/**
 * As que chegam por proposta durante a carreira. Para adicionar: corte 1 minuto com
 * `node scripts/cut-theme.mjs "musica.mp3" nome-do-arquivo` e acrescente uma linha.
 */
export const CAREER_THEMES: readonly EntranceTheme[] = [
  theme("just-close-your-eyes", "Just Close Your Eyes", "Tema do Christian", 0.9),
  theme("burn-in-my-light", "Burn In My Light", "Tema do Randy Orton", 0.45),
  theme("broken-dreams", "Broken Dreams", "Tema do Drew McIntyre", 1),
  theme("whatever", "Whatever", "Tema do Chris Benoit", 0.4),
  theme("beretta", "Beretta", "De Los Cerros La Escuela", 0.55),
  theme("i-walk-alone", "I Walk Alone", "Tema do Batista", 0.42),
];

export function themeById(id: string): EntranceTheme {
  return [...STARTER_THEMES, ...CAREER_THEMES].find((t) => t.id === id) ?? STARTER_THEMES[0];
}
