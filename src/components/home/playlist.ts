export type Track = { title: string; artist: string; src: string };

/**
 * Músicas do menu. Para adicionar: coloque o .mp3 em public/music (nome sem
 * espaços nem acentos) e acrescente uma linha aqui.
 */
export const PLAYLIST: readonly Track[] = [
  { title: "Break the Walls Down", artist: "Chris Jericho", src: "/music/break-the-walls-down.mp3" },
  { title: "Bodies", artist: "Drowning Pool", src: "/music/bodies.mp3" },
  { title: "I Don't Like", artist: "Chief Keef", src: "/music/i-dont-like.mp3" },
  { title: "Hate Bein' Sober", artist: "Chief Keef", src: "/music/hate-bein-sober.mp3" },
  { title: "Rollin' (Air Raid Vehicle)", artist: "Limp Bizkit", src: "/music/rollin.mp3" },
];
