import { existsSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { ARCHETYPES, BELTS, REAL_CHAMPIONS, RETIREMENT_AGE, beltById, overallOf, startingAttributes, type AttributeKey, type Attributes, type BeltId } from "./data";
import { careerLegacy, careerTotals, cashIn, cashInTargets, createCareer, resolveYear } from "./engine";
import { rosterAttributes } from "./archetype-examples";
import { fightChance, simulateFight } from "./fight";
import { scalePopularity } from "./perks";
import { FIGHTER_LOOKS, looksFor } from "./looks";
import { buildMatch } from "./match";
import { createRng } from "./rng";
import { playerReaction, rivalReaction } from "./entrance";
import { CAREER_THEMES, STARTER_THEMES } from "./themes";
import { initialRoster } from "./world";
import type { CareerState, FighterIdentity } from "./types";

const identity = (archetypeId: FighterIdentity["archetypeId"]): FighterIdentity => ({
  ringName: "Teste",
  nickname: null,
  countryCode: "BRA",
  archetypeId,
  lookId: looksFor(archetypeId)[0].id,
  points: { for: 8, vel: 8, tec: 8, res: 8, car: 8 },
  themeId: STARTER_THEMES[0].id,
});

/** Joga uma carreira inteira com decisões aleatórias (ou fixas). */
function playCareer(seed: number, decide: (s: CareerState) => boolean): CareerState {
  const archetype = ARCHETYPES[seed % ARCHETYPES.length].id;
  let state = createCareer(identity(archetype), seed);
  let guard = 0;
  while (!state.retired && guard++ < 100) {
    // Com a maleta, o jogador usa no cinturão principal do show assim que pode.
    const targets = cashInTargets(state);
    if (targets.length > 0) state = cashIn(state, targets[0]);
    state = resolveYear(state, decide(state));
  }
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

  it("as chances de cada lado de toda proposta somam 100%", { timeout: 60_000 }, () => {
    for (let seed = 1; seed <= 300; seed++) {
      let state = createCareer(identity("tecnico"), seed);
      while (!state.retired) {
        // Lesão não tem lado de recusar: o lado vazio não conta.
        for (const side of [state.proposal!.accept, state.proposal!.refuse].filter((x) => x.length > 0)) {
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
        // Suspensão e lesão grave podem quase zerar o ano; agenda cheia passa de 52.
        expect(e.matches).toBeGreaterThanOrEqual(1);
        expect(e.matches).toBeLessThanOrEqual(68);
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
    expect(Math.abs(at(34) - at(31))).toBeLessThan(4);
    expect(at(45)).toBeLessThan(at(34) - 5);
    expect(at(60)).toBeGreaterThanOrEqual(45);
    expect(at(60)).toBeLessThanOrEqual(68);
  });

  it("carreiras variam: 99 é possível, mas raro", () => {
    const peaks = randomCareers.map((c) => c.peakOverall);
    const share = (min: number) => peaks.filter((p) => p >= min).length / CAREERS;
    const sorted = [...peaks].sort((a, b) => a - b);
    console.log(
      `pico de OVR → mín ${sorted[0]} · mediana ${sorted[CAREERS / 2]} · máx ${sorted[CAREERS - 1]} · ` +
        `90+ ${(share(90) * 100).toFixed(1)}% · 95+ ${(share(95) * 100).toFixed(1)}% · 99 ${(share(99) * 100).toFixed(1)}%`,
    );
    const byProfile = (["precoce", "normal", "tardio"] as const).map((p) => {
      const list = randomCareers.filter((c) => c.profile === p);
      const avg = list.reduce((s, c) => s + c.peakOverall, 0) / list.length;
      const peakAge = list.reduce((s, c) => s + c.timeline.find((e) => e.overall === c.peakOverall)!.age, 0) / list.length;
      return `${p} ${(list.length / CAREERS * 100).toFixed(0)}%: pico ${avg.toFixed(1)} aos ${peakAge.toFixed(1)}`;
    });
    console.log("perfis →", byProfile.join(" | "));

    // Chegar a 99 acontece, mas em poucas carreiras.
    expect(share(99)).toBeGreaterThan(0.005);
    expect(share(99)).toBeLessThan(0.06);
    // Uma parte boa vira elite, mas não a maioria.
    expect(share(90)).toBeGreaterThan(0.12);
    expect(share(90)).toBeLessThan(0.5);
    // E há carreiras que não decolam.
    expect(sorted[Math.floor(CAREERS * 0.1)]).toBeLessThan(80);
  });

  it("vitórias e títulos ficam numa faixa jogável", () => {
    const rates = randomCareers.map((c) => {
      const t = careerTotals(c);
      return t.wins / t.matches;
    });
    const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;
    const titles = randomCareers.map((c) => careerTotals(c).titles);
    const avgTitles = titles.reduce((a, b) => a + b, 0) / titles.length;
    const worldShare = randomCareers.filter((c) => c.reigns.some((r) => beltById(r.beltId).tier === "mundial")).length / CAREERS;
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

  it("começa com os campeões reais, e os campeões do elenco vêm do topo do OVR", () => {
    expect(createCareer(identity("powerhouse"), 1).champions).toEqual(REAL_CHAMPIONS);
    const ranks: number[] = [];
    const worldOvrs: number[] = [];
    let changes = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let state = createCareer(identity("tecnico"), seed);
      let previous = state.champions;
      while (!state.retired) {
        state = resolveYear(state, seed % 2 === 0);
        for (const [id, holders] of Object.entries(state.champions) as [BeltId, string[]][]) {
          if (holders.join() !== previous[id].join()) changes += 1;
          if (holders.includes("player")) continue;
          const belt = beltById(id);
          const brand = state.roster
            .filter((w) => !w.retired && w.brand === belt.brand)
            .sort((a, b) => b.overall - a.overall);
          for (const h of holders) {
            const w = state.roster.find((x) => x.id === h)!;
            // Campeão ativo, da marca do cinturão.
            expect(w.retired).toBe(false);
            expect(w.brand).toBe(belt.brand);
            const rank = brand.findIndex((x) => x.id === h) + 1;
            if (belt.tier === "mundial") {
              ranks.push(rank);
              worldOvrs.push(w.overall);
            }
          }
        }
        previous = state.champions;
      }
    }
    const avgRank = ranks.reduce((a, b) => a + b, 0) / ranks.length;
    const avgOvr = worldOvrs.reduce((a, b) => a + b, 0) / worldOvrs.length;
    console.log(
      `campeões mundiais do elenco: posição média ${avgRank.toFixed(1)} na marca, OVR médio ${avgOvr.toFixed(1)} · ` +
        `${(changes / 60).toFixed(1)} trocas de cinturão por carreira`,
    );
    // O campeão mundial está quase sempre entre os melhores da marca.
    expect(avgRank).toBeLessThan(4);
    // E os cinturões trocam de mãos ao longo dos anos.
    expect(changes / 60).toBeGreaterThan(38);
  }, 60_000);

  it("propostas não se repetem em sequência", () => {
    for (const career of randomCareers.slice(0, 200)) {
      const kinds = career.recentKinds;
      for (let i = 1; i < kinds.length; i++) {
        // Nenhum tipo de proposta volta dentro de 4 anos.
        expect(kinds.slice(Math.max(0, i - 4), i)).not.toContain(kinds[i]);
      }
    }
  });

  it("Money in the Bank: a maleta aparece, e o cash-in rouba o cinturão em ~85% das vezes", () => {
    let attempts = 0;
    let wins = 0;
    let withBriefcase = 0;
    for (let seed = 1; seed <= 600; seed++) {
      let state = createCareer(identity("tecnico"), seed);
      let got = false;
      while (!state.retired) {
        const targets = cashInTargets(state);
        if (targets.length > 0) {
          got = true;
          state = cashIn(state, targets[0]);
          attempts += 1;
          if (state.lastResult!.beltsWon.length > 0) wins += 1;
          expect(state.briefcase).toBeNull();
          expect(state.lastResult!.kind).toBe("cashin");
          // Nunca sobra uma luta contra si mesmo pelo cinturão recém-roubado.
          if (state.proposal!.kind === "luta-titulo") expect(state.champions[state.proposal!.beltId!]).not.toContain("player");
        }
        state = resolveYear(state, true);
      }
      if (got) withBriefcase += 1;
    }
    console.log(`maleta em ${((withBriefcase / 600) * 100).toFixed(0)}% das carreiras · cash-in ${((wins / attempts) * 100).toFixed(0)}%`);
    expect(withBriefcase / 600).toBeGreaterThan(0.1);
    expect(wins / attempts).toBeGreaterThan(0.75);
    expect(wins / attempts).toBeLessThan(0.93);
  }, 60_000);

  it("um ano pode ter mais de um título, e o Hall da Fama é para poucos", () => {
    const multi = randomCareers.filter((c) => c.timeline.some((e) => e.beltsWon.length >= 2)).length;
    const hof = randomCareers.filter((c) => careerLegacy(c).hallOfFame).length;
    console.log(
      `carreiras com 2+ títulos num ano: ${((multi / CAREERS) * 100).toFixed(1)}% · Hall da Fama: ${((hof / CAREERS) * 100).toFixed(1)}%`,
    );
    expect(multi).toBeGreaterThan(0);
    expect(hof / CAREERS).toBeGreaterThan(0.1);
    expect(hof / CAREERS).toBeLessThan(0.45);
    for (const c of randomCareers.slice(0, 100)) {
      const legacy = careerLegacy(c);
      expect(legacy.titles.reduce((s, t) => s + t.count, 0)).toBe(c.reigns.length);
      expect(c.timeline.find((e) => e.age === legacy.peakAge)!.overall).toBe(legacy.peakOverall);
    }
  });

  it("o elenco real fica igual a carreira inteira: ninguém envelhece nem se aposenta", () => {
    const start = initialRoster(2026);
    for (const c of randomCareers.slice(0, 50)) {
      expect(c.roster).toEqual(start);
    }
    const names = start.map((w) => w.name);
    for (const star of ["Roman Reigns", "Seth Rollins", "CM Punk", "Penta", "Cody Rhodes", "Gunther", "Randy Orton"]) {
      expect(names).toContain(star);
    }
  });

  it("recusar também pode dar bom", () => {
    let choices = 0;
    let goodRefuse = 0;
    for (const c of randomCareers.slice(0, 200)) {
      // Refaz a carreira olhando cada proposta.
      let state = createCareer(identity(ARCHETYPES[0].id), c.seed);
      while (!state.retired) {
        const p = state.proposal!;
        if (p.refuse.length > 0) {
          choices += 1;
          if (p.refuse.some((o) => o.tone === "good")) goodRefuse += 1;
        }
        state = resolveYear(state, true);
      }
    }
    console.log(`propostas com desfecho bom ao recusar: ${((goodRefuse / choices) * 100).toFixed(0)}%`);
    expect(goodRefuse / choices).toBeGreaterThan(0.8);
  }, 60_000);

  it("criação: tudo em 50, +30 na assinatura, 30 pontos nos outros", () => {
    expect(startingAttributes("powerhouse", {})).toEqual({ for: 80, vel: 50, tec: 50, res: 50, car: 50 });
    expect(startingAttributes("powerhouse", { vel: 10, car: 20 })).toEqual({ for: 80, vel: 60, tec: 50, res: 50, car: 70 });
    // Pontos na assinatura, negativos ou acima do limite não passam.
    expect(startingAttributes("tecnico", { tec: 30, for: -5, vel: 99 })).toEqual({ for: 50, vel: 80, tec: 80, res: 50, car: 50 });
  });

  it("cada atributo do ringue aumenta a chance de vencer, e o carisma rende popularidade", () => {
    const flat = (v: number): Attributes => ({ for: v, vel: v, tec: v, res: v, car: v });
    const winRate = (player: Attributes) => {
      const rng = createRng(7);
      let wins = 0;
      for (let i = 0; i < 6000; i++) if (simulateFight({ player, opp: flat(75) }, 50, rng).winner === "player") wins += 1;
      return wins / 6000;
    };
    // Mesmo OVR: 20 pontos saem do carisma e vão para um atributo do ringue.
    const rates = Object.fromEntries(
      (["for", "vel", "tec", "res"] as AttributeKey[]).map((k) => [k, winRate({ ...flat(75), car: 55, [k]: 95 })]),
    );
    console.log("vitória com +20 em cada atributo →", JSON.stringify(rates), "equilibrado", winRate(flat(75)));
    for (const rate of Object.values(rates)) {
      expect(rate).toBeGreaterThan(0.52);
      expect(rate).toBeLessThan(0.72);
    }
    expect(scalePopularity(10, 80)).toBe(13);
    expect(scalePopularity(-6, 80)).toBe(-6);
    expect(overallOf(rosterAttributes("Penta", 89))).toBe(89);
  });

  it("luta especial pelo título: chance pela simulação, e a narração bate com o resultado", () => {
    const flat = (v: number): Attributes => ({ for: v, vel: v, tec: v, res: v, car: v });
    const chance = (me: number, opp: number) => fightChance({ player: flat(me), opp: flat(opp) }, 50);
    console.log("chance por diferença de OVR →", [-15, -10, -5, 0, 5, 10, 15].map((d) => `${d}: ${chance(80 + d, 80)}`).join(" | "));
    expect(Math.abs(chance(80, 80) - 0.5)).toBeLessThan(0.07);
    expect(chance(90, 80)).toBeGreaterThan(0.8);
    expect(chance(70, 95)).toBeLessThan(0.1);
    let lines = 0;
    let matches = 0;
    let wins = 0;
    for (let seed = 1; seed <= 400; seed++) {
      let state = createCareer(identity("powerhouse"), seed);
      while (!state.retired) {
        state = resolveYear(state, true);
        const m = state.lastResult!.match;
        if (!m) continue;
        matches += 1;
        if (m.won) wins += 1;
        if (m.won) expect(state.lastResult!.beltsWon).toContain(m.beltId);
        lines += m.events.length;
        const last = m.events.at(-1)!.hp;
        // Quem perde por pin acaba sem HP; numa submissão fatal ainda pode sobrar algum.
        if (m.finish === "pin") expect(m.won ? last.opp : last.player).toBe(0);
        expect(m.won ? last.player : last.opp).toBeGreaterThan(0);
        expect(m.events.at(-1)!.text).toMatch(m.won ? /NOVO CAMPEÃO/ : /continua campeão/);
        for (let i = 1; i < m.events.length; i++) expect(m.events[i].at).toBeGreaterThan(m.events[i - 1].at);
      }
    }
    console.log(`${(lines / matches).toFixed(1)} falas por luta · lutas pelo título: ${(matches / 400).toFixed(1)} por carreira, ${((wins / matches) * 100).toFixed(0)}% de vitórias`);
    expect(matches / 400).toBeGreaterThan(1);
  }, 60_000);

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

describe("aparência do lutador", () => {
  it("todo arquétipo tem um lutador, e toda foto existe em public", () => {
    for (const a of ARCHETYPES) expect(looksFor(a.id).length).toBeGreaterThan(0);
    for (const look of FIGHTER_LOOKS) expect(existsSync(`public${look.photo}`), look.photo).toBe(true);
    expect(new Set(FIGHTER_LOOKS.map((l) => l.id)).size).toBe(FIGHTER_LOOKS.length);
  });

  it("a foto escolhida aparece na disputa de cinturão", () => {
    const state = createCareer(identity("brawler"), 3);
    const match = buildMatch(state, createRng(1), BELTS[0].id, true, 0.5);
    expect(match.playerPhotos).toEqual(["/fighters/brawler-1.webp"]);
  });
});

describe("música de entrada", () => {
  it("todo arquivo existe, e a carreira começa com a música escolhida", () => {
    for (const t of [...STARTER_THEMES, ...CAREER_THEMES]) expect(existsSync(`public${t.src}`), t.src).toBe(true);
    expect(createCareer({ ...identity("brawler"), themeId: STARTER_THEMES[1].id }, 1).themeId).toBe(STARTER_THEMES[1].id);
  });

  it("subir ao main roster traz a proposta; aceitar troca a música, recusar mantém", () => {
    let offers = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let state = createCareer(identity("tecnico"), seed);
      let calledUp: number | null = null;
      while (!state.retired) {
        const p = state.proposal!;
        if (p.kind === "entrada") {
          offers += 1;
          expect(new Set(p.themeIds).size).toBe(3);
          expect(p.themeIds).not.toContain(state.themeId);
          // Os dois lados podem dar certo ou errado.
          for (const side of [p.accept, p.refuse]) expect(side.map((o) => o.tone)).toEqual(["good", "bad"]);
          expect(resolveYear(state, true, p.themeIds![2]).themeId).toBe(p.themeIds![2]);
          expect(resolveYear(state, true, "nao-existe").themeId).toBe(p.themeIds![0]);
          expect(resolveYear(state, false, p.themeIds![2]).themeId).toBe(state.themeId);
          if (calledUp !== null) calledUp = Infinity;
        }
        // Chega no ano seguinte, ou quando passar o intervalo de 4 anos sem repetir.
        if (calledUp !== null) expect(state.year - calledUp).toBeLessThanOrEqual(5);
        const wasNxt = state.brand === "nxt";
        state = resolveYear(state, true);
        if (wasNxt && state.brand !== "nxt" && calledUp === null) calledUp = state.year - 1;
      }
    }
    expect(offers).toBeGreaterThan(60);
  });

  it("a torcida reage ao OVR do rival e à sua popularidade", () => {
    expect(rivalReaction("face", 95).noise).toBeGreaterThan(rivalReaction("face", 75).noise);
    expect(rivalReaction("heel", 80).reaction).toBe("boo");
    expect(rivalReaction("heel", 95).reaction).toBe("mixed");
    expect(playerReaction("face", 90)).toEqual({ reaction: "cheer", noise: 90 });
    expect(playerReaction("face", 20).reaction).toBe("quiet");
    expect(playerReaction("heel", 30).reaction).toBe("boo");
    expect(playerReaction("heel", 85).reaction).toBe("cheer");
  });
});
