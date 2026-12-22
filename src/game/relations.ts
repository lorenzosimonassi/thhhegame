// Relações: amigos e inimigos têm força (1 a 3). Quem está no mesmo show que você
// aproxima ou acirra a relação com o tempo; quem está longe vai se afastando.
// Amigos ajudam no ringue, rivalidades vendem ingresso.

import { MAX_ENEMIES, MAX_FRIENDS } from "./data";
import { pick, type Rng } from "./rng";
import type { CareerState } from "./types";
import { findWrestler } from "./world";

export const MAX_BOND = 3;

export const BOND_LABELS: Record<"friend" | "enemy", string[]> = {
  friend: ["", "Colega", "Amigo", "Irmão de estrada"],
  enemy: ["", "Desafeto", "Rival", "Inimigo mortal"],
};

export function bondOf(state: CareerState, id: string): number {
  return state.bonds[id] ?? 1;
}

function setBond(state: CareerState, id: string, level: number) {
  state.bonds[id] = Math.max(1, Math.min(MAX_BOND, level));
}

/** Vira amigo (ou fortalece a amizade, se já era). */
export function addFriend(state: CareerState, id: string, gain = 1) {
  const already = state.friends.includes(id);
  state.enemies = state.enemies.filter((e) => e !== id);
  state.friends = [id, ...state.friends.filter((f) => f !== id)].slice(0, MAX_FRIENDS);
  setBond(state, id, already ? bondOf(state, id) + gain : gain);
  cleanBonds(state);
}

/** Vira inimigo (ou acirra a rivalidade). Parceiro de dupla que vira inimigo desfaz a dupla. */
export function addEnemy(state: CareerState, id: string, gain = 1) {
  const already = state.enemies.includes(id);
  state.friends = state.friends.filter((f) => f !== id);
  state.enemies = [id, ...state.enemies.filter((e) => e !== id)].slice(0, MAX_ENEMIES);
  setBond(state, id, already ? bondOf(state, id) + gain : gain);
  if (state.tagPartnerId === id) {
    state.tagPartnerId = null;
    if (state.focus === "duplas") state.focus = "none";
  }
  cleanBonds(state);
}

/** Tira alguém das duas listas (vira neutro). */
export function forget(state: CareerState, id: string) {
  state.friends = state.friends.filter((f) => f !== id);
  state.enemies = state.enemies.filter((e) => e !== id);
  if (state.tagPartnerId === id) {
    state.tagPartnerId = null;
    if (state.focus === "duplas") state.focus = "none";
  }
  cleanBonds(state);
}

function cleanBonds(state: CareerState) {
  // Membro da facção é sempre amigo: quem deixou de ser sai da facção.
  if (state.faction) state.faction.members = state.faction.members.filter((id) => state.friends.includes(id));
  const keep = new Set([...state.friends, ...state.enemies]);
  for (const id of Object.keys(state.bonds)) if (!keep.has(id)) delete state.bonds[id];
}

/** Um amigo ao acaso (fora de `except`), ou null. */
export function randomFriend(state: CareerState, rng: Rng, except: (string | null)[] = []): string | null {
  const pool = state.friends.filter((f) => !except.includes(f));
  return pool.length > 0 ? pick(rng, pool) : null;
}

function sameShow(state: CareerState, id: string): boolean {
  const w = findWrestler(state, id);
  return !!w && !w.retired && w.brand === state.brand;
}

export function friendsInShow(state: CareerState): string[] {
  return state.friends.filter((id) => sameShow(state, id));
}

export function factionInShow(state: CareerState): string[] {
  return (state.faction?.members ?? []).filter((id) => sameShow(state, id));
}

export function enemiesInShow(state: CareerState): string[] {
  return state.enemies.filter((id) => sameShow(state, id));
}

/**
 * Uma vez por ano: no mesmo show a relação cresce; em shows diferentes ela esfria e
 * pode acabar. O parceiro de dupla nunca esfria. Devolve quem se afastou.
 */
export function evolveRelations(state: CareerState, rng: Rng): string[] {
  const faded: string[] = [];
  for (const id of [...state.friends]) {
    // Parceiro de dupla e membros da facção convivem toda semana: não esfriam.
    if (id === state.tagPartnerId || state.faction?.members.includes(id)) {
      if (rng() < 0.5) setBond(state, id, bondOf(state, id) + 1);
      continue;
    }
    if (sameShow(state, id)) {
      if (rng() < 0.35) setBond(state, id, bondOf(state, id) + 1);
    } else if (rng() < 0.35) {
      if (bondOf(state, id) <= 1) {
        forget(state, id);
        faded.push(id);
      } else setBond(state, id, bondOf(state, id) - 1);
    }
  }
  for (const id of [...state.enemies]) {
    if (sameShow(state, id)) {
      if (rng() < 0.25) setBond(state, id, bondOf(state, id) + 1);
    } else if (rng() < 0.4) {
      if (bondOf(state, id) <= 1) {
        forget(state, id);
        faded.push(id);
      } else setBond(state, id, bondOf(state, id) - 1);
    }
  }
  return faded;
}

export interface RelationPerks {
  /** Somado à taxa de vitórias do ano (amigos no show te ajudam nas lutas). */
  winBonus: number;
  /** Popularidade por ano (rivalidades no show vendem ingresso). */
  popBonus: number;
  /** Somado à força da dupla nas disputas de cinturão de duplas. */
  tagBonus: number;
}

/** O que as suas relações rendem por temporada, no show atual. */
export function relationPerks(state: CareerState): RelationPerks {
  const friendLevels = friendsInShow(state).reduce((s, id) => s + bondOf(state, id), 0);
  const rivals = enemiesInShow(state).filter((id) => bondOf(state, id) >= 2).length;
  const members = factionInShow(state).length;
  return {
    winBonus: Math.min(0.04, friendLevels * 0.004) + members * 0.01,
    popBonus: Math.min(2, Math.round((rivals + members) / 2)),
    tagBonus: state.tagPartnerId ? bondOf(state, state.tagPartnerId) : 0,
  };
}
