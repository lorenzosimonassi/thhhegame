import type { StaticImageData } from "next/image";

import ajStyles from "../../../public/home/heroes/aj-styles.webp";
import johnCena from "../../../public/home/heroes/john-cena.webp";
import randyOrton from "../../../public/home/heroes/randy-orton.webp";
import reyMysterio from "../../../public/home/heroes/rey-mysterio.webp";
import romanReigns from "../../../public/home/heroes/roman-reigns.webp";
import tripleH from "../../../public/home/heroes/triple-h.webp";
import undertaker from "../../../public/home/heroes/undertaker.webp";

type Hero = { id: string; name: string; image: StaticImageData };

/** Lutadores da tela inicial. A paleta de cada um fica em globals.css, pelo mesmo id. */
export const HEROES: readonly Hero[] = [
  { id: "undertaker", name: "The Undertaker", image: undertaker },
  { id: "roman-reigns", name: "Roman Reigns", image: romanReigns },
  { id: "rey-mysterio", name: "Rey Mysterio", image: reyMysterio },
  { id: "triple-h", name: "Triple H", image: tripleH },
  { id: "aj-styles", name: "AJ Styles", image: ajStyles },
  { id: "randy-orton", name: "Randy Orton", image: randyOrton },
  { id: "john-cena", name: "John Cena", image: johnCena },
];

/** Usado no HTML estático, antes do sorteio (e para quem está sem JavaScript). */
export const DEFAULT_HERO = "randy-orton";

/**
 * Sorteia o lutador a cada carregamento, sem repetir o anterior, e grava em
 * <html data-hero>. Roda no <head>, antes da primeira pintura, para a tela não
 * piscar com a cor errada.
 */
export const HERO_SCRIPT = `(function(){
var ids=${JSON.stringify(HEROES.map((hero) => hero.id))},last=null;
try{last=localStorage.getItem("last-hero")}catch(e){}
var pool=ids.filter(function(id){return id!==last});
var id=pool[Math.floor(Math.random()*pool.length)];
document.documentElement.setAttribute("data-hero",id);
try{localStorage.setItem("last-hero",id)}catch(e){}
})()`;
