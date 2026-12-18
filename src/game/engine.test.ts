import { describe, expect, it } from "vitest";

import { ARCHETYPES, RETIREMENT_AGE, overallOf } from "./data";
import { careerTotals, createCareer, resolveYear } from "./engine";
import { createRng } from "./rng";
import type { CareerState, FighterIdentity } from "./types";

const identity = (archetypeId: FighterIdentity["archetypeId"]): FighterIdentity => ({
  ringName: "Teste",
  nickname: null,
  countryCode: "BRA",
  archetypeId,
  themeId: "thunder-gate",
});

/** Joga uma carreira inteira com decisões aleatórias (ou fixas). */
function playCareer(seed: number, decide: (s: CareerState) => boolean): CareerState {
  const archetype = ARCHETYPES[seed % ARCHETYPES.length].id;
  let state = createCareer(identity(archetype), seed);
  let guard = 0;
  while (!state.retired && guard++ < 100) state = resolveYear(state, decide(state));
  return state;
}

const CAREERS = 2000;

function sample(decide: (rng: () => number) => (s: CareerState) => boolean) {
  return Array.from({ length: CAREERS }, (_, i) => {
    const rng = createRng(i * 7919 + 1);
    return playCareer(i + 1, decide(rng));
  });
}

const randomCareers = sample((rng) => () => rng() < 0.6);

function avgOvrAt(careers: CareerState[], age: number) {
  const values = careers.map((c) => c.timeline.find((e) => e.age === age)!.overall);
  return values.reduce((a, b) => a + b, 0) / values.length;
}

describe("carreira", () => {
  it("começa aos 23 com OVR 62 e uma proposta esperando", () => {
    for (const a of ARCHETYPES) {
      const state = createCareer(identity(a.id), 1);
      expect(state.age).toBe(23);
      expect(overallOf(state.attributes)).toBe(62);
      expect(state.proposal).not.toBeNull();
    }
  });

  it("toda carreira vai dos 23 aos 60, um ano por decisão", () => {
    for (const c of randomCareers) {
      expect(c.retired).toBe(true);
      expect(c.timeline.map((e) => e.age)).toEqual(
        Array.from({ length: RETIREMENT_AGE - 22 }, (_, i) => 23 + i),
      );
    }
  });

  it("as chances de cada lado de toda proposta somam 100%", () => {
    for (let seed = 1; seed <= 300; seed++) {
      let state = createCareer(identity("tecnico"), seed);
      while (!state.retired) {
        for (const side of [state.proposal!.accept, state.proposal!.refuse]) {
          const total = side.reduce((s, o) => s + o.chance, 0);
          expect(total).toBeCloseTo(1, 5);
          for (const o of side) expect(o.chance).toBeGreaterThan(0);
        }
        state = resolveYear(state, seed % 2 === 0);
      }
    }
  });

  it("números de cada ano ficam dentro dos limites", () => {
    for (const c of randomCareers) {
      for (const e of c.timeline) {
        expect(e.matches).toBeGreaterThanOrEqual(15);
        expect(e.matches).toBeLessThanOrEqual(52);
        expect(e.wins + e.losses).toBe(e.matches);
        expect(e.wins).toBeGreaterThanOrEqual(0);
        expect(e.overall).toBeGreaterThanOrEqual(30);
        expect(e.overall).toBeLessThanOrEqual(99);
      }
      expect(c.friends.length).toBeLessThanOrEqual(4);
      expect(c.enemies.length).toBeLessThanOrEqual(4);
      expect(c.friends.some((f) => c.enemies.includes(f))).toBe(false);
    }
  });

  it("curva de OVR: sobe até os 30, auge entre 31 e 34, cai depois", () => {
    const at = (age: number) => avgOvrAt(randomCareers, age);
    const table = [23, 26, 30, 32, 34, 40, 45, 50, 55, 60].map((age) => `${age}: ${at(age).toFixed(1)}`);
    console.log("OVR médio por idade →", table.join(" | "));

    expect(at(30)).toBeGreaterThan(at(23) + 12);
    expect(at(32)).toBeGreaterThanOrEqual(78);
    expect(at(32)).toBeLessThanOrEqual(90);
    expect(Math.abs(at(34) - at(31))).toBeLessThan(3);
    expect(at(45)).toBeLessThan(at(34) - 5);
    expect(at(60)).toBeGreaterThanOrEqual(50);
    expect(at(60)).toBeLessThanOrEqual(68);
  });

  it("vitórias e títulos ficam numa faixa jogável", () => {
    const rates = randomCareers.map((c) => {
      const t = careerTotals(c);
      return t.wins / t.matches;
    });
    const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;
    const titles = randomCareers.map((c) => careerTotals(c).titles);
    const avgTitles = titles.reduce((a, b) => a + b, 0) / titles.length;
    const worldShare = randomCareers.filter((c) => c.reigns.some((r) => r.beltId === "mundial")).length / CAREERS;
    console.log(
      `vitórias ${(avgRate * 100).toFixed(1)}% · títulos por carreira ${avgTitles.toFixed(1)} · ganham o Mundial ${(worldShare * 100).toFixed(0)}%`,
    );

    expect(avgRate).toBeGreaterThan(0.45);
    expect(avgRate).toBeLessThan(0.7);
    expect(avgTitles).toBeGreaterThan(1.5);
    expect(avgTitles).toBeLessThan(12);
    // O Mundial é raro, mas alcançável.
    expect(worldShare).toBeGreaterThan(0.1);
    expect(worldShare).toBeLessThan(0.8);
  });

  it("é determinística: mesma semente e decisões, mesma carreira", () => {
    const a = playCareer(42, () => true);
    const b = playCareer(42, () => true);
    expect(a).toEqual(b);
  });

  it("não altera o estado anterior", () => {
    const state = createCareer(identity("brawler"), 9);
    const copy = structuredClone(state);
    resolveYear(state, true);
    expect(state).toEqual(copy);
  });
});
