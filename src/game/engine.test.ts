import { existsSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { ARCHETYPES, BELTS, REAL_CHAMPIONS, RETIREMENT_AGE, beltById, overallOf, startingAttributes, type AttributeKey, type Attributes, type BeltId } from "./data";
import { careerLegacy, careerTotals, cashIn, cashInTargets, createCareer, resolveYear, setFocus, takeAction } from "./engine";
import { rosterAttributes } from "./archetype-examples";
import { fightChance, simulateFight } from "./fight";
import { scalePopularity } from "./perks";
import { FIGHTER_LOOKS, looksFor } from "./looks";
import { FINISHER_POOL, buildMatch, defaultFinisher } from "./match";
import { careerMoments } from "./moments";
import { canAnnounceFarewell, canTakeInitiative, farewellTargets, generateProposal } from "./proposals";
import { createRng } from "./rng";
import { playerReaction, rivalReaction } from "./entrance";
import { CAREER_THEMES, STARTER_THEMES } from "./themes";
import { activeIn, initialRoster } from "./world";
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
    // Reinados curtos: o mesmo cinturão vai e volta no ano, então são muitos reinados.
    expect(avgTitles).toBeLessThan(16);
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
        // Nenhum tipo de proposta volta dentro de 4 anos. Exceções de propósito: a luta pelo
        // título garantida (Royal Rumble, lealdade…) e a reinvenção do veterano em queda.
        if (kinds[i] === "luta-titulo" || kinds[i] === "reinvencao") continue;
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

describe("finalizador, foco, relações e iniciativas", () => {
  /** Carreira com uma proposta específica na mesa. */
  function withProposal(seed: number, kind: string): CareerState | null {
    let state = createCareer(identity("powerhouse"), seed);
    while (!state.retired) {
      if (state.proposal!.kind === kind) return state;
      state = resolveYear(state, true);
    }
    return null;
  }

  it("aceitar o finalizador novo troca o golpe da narração; recusar mantém", () => {
    const state = [...Array(200).keys()].map((i) => withProposal(i + 1, "moveset")).find(Boolean)!;
    const offered = state.proposal!.finisher!;
    expect(FINISHER_POOL.powerhouse).toContain(offered);
    expect(offered).not.toBe(state.finisher);
    expect(resolveYear(state, false).finisher).toBe(state.finisher);
    const after = resolveYear(state, true);
    expect(after.finisher).toBe(offered);
    // A luta pelo título fecha com o finalizador atual.
    const belt = BELTS.find((b) => b.brand === after.brand && b.tier !== "duplas")!;
    let checked = 0;
    for (let i = 0; i < 40 && checked === 0; i++) {
      const match = buildMatch(after, createRng(i), belt.id, true, 0.5);
      if (match.finish === "pin" && match.finisher) {
        expect(match.finisher).toBe(offered);
        checked += 1;
      }
    }
    expect(checked).toBe(1);
    expect(createCareer(identity("tecnico"), 1).finisher).toBe(defaultFinisher("tecnico"));
  });

  it("foco é livre: não avança o ano nem troca a proposta", () => {
    const state = createCareer(identity("tecnico"), 3);
    const focused = setFocus(state, "midcard");
    expect(focused.focus).toBe("midcard");
    expect(focused.year).toBe(state.year);
    expect(focused.proposal).toEqual(state.proposal);
  });

  it("foco no meio de card rende mais cinturões secundários que foco no mundial", () => {
    const count = (focus: "midcard" | "mundial") => {
      let secondary = 0;
      for (let seed = 1; seed <= 300; seed++) {
        let state = setFocus(createCareer(identity("tecnico"), seed), focus);
        while (!state.retired) state = resolveYear(state, true);
        secondary += state.reigns.filter((r) => beltById(r.beltId).tier === "secundario").length;
      }
      return secondary;
    };
    expect(count("midcard")).toBeGreaterThan(count("mundial") * 1.2);
  }, 60_000);

  it("trair um amigo pula a proposta, vira inimizade e respeita o intervalo entre iniciativas", () => {
    let tested = 0;
    for (let seed = 1; seed <= 400 && tested < 20; seed++) {
      let state = createCareer(identity("brawler"), seed);
      while (!state.retired && state.friends.length === 0) state = resolveYear(state, true);
      if (state.retired || state.proposal!.kind === "lesao" || state.age >= RETIREMENT_AGE) continue;
      const friend = state.friends[0];
      const after = takeAction(state, { type: "trair", wrestlerId: friend });
      expect(after.year).toBe(state.year + 1);
      expect(after.enemies).toContain(friend);
      expect(after.friends).not.toContain(friend);
      expect(after.timeline.at(-1)!.decision).toMatch(/^Iniciativa:/);
      expect(after.lastInitiative).toBe(state.year);
      // Dois anos seguidos não pode.
      expect(takeAction(after, { type: "paz", wrestlerId: friend })).toBe(after);
      tested += 1;
    }
    expect(tested).toBe(20);
  }, 60_000);

  it("provocar um campeão que pega fogo vira luta pelo cinturão dele", () => {
    let shots = 0;
    for (let seed = 1; seed <= 300; seed++) {
      let state = createCareer(identity("tecnico"), seed);
      for (let i = 0; i < 6; i++) state = resolveYear(state, true);
      if (state.proposal!.kind === "lesao") continue;
      const belt = BELTS.find((b) => b.brand === state.brand && b.tier !== "duplas" && !state.champions[b.id].includes("player"));
      if (!belt) continue;
      const champ = state.champions[belt.id][0];
      if (state.friends.includes(champ) || state.enemies.includes(champ)) continue;
      const after = takeAction(state, { type: "provocar", wrestlerId: champ });
      if (after.lastResult!.outcome.id !== "pega" || after.brand !== state.brand || after.retired) continue;
      if (after.champions[belt.id].includes(champ) && !after.reigns.some((r) => r.beltId === belt.id && r.active)) {
        expect(after.proposal!.kind).toBe("luta-titulo");
        expect(after.proposal!.beltId).toBe(belt.id);
        shots += 1;
      }
    }
    expect(shots).toBeGreaterThan(5);
  }, 60_000);

  it("pedir transferência pode mudar de show", () => {
    let moved = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let state = createCareer(identity("tecnico"), seed);
      while (!state.retired && state.brand === "nxt") state = resolveYear(state, true);
      if (state.retired || state.proposal!.kind === "lesao") continue;
      const after = takeAction(state, { type: "transferencia" });
      if (after.lastResult!.outcome.id === "aprovada") {
        expect(after.brand).not.toBe(state.brand);
        expect(after.brandSince).toBe(state.year);
        moved += 1;
      }
    }
    expect(moved).toBeGreaterThan(20);
  }, 60_000);

  it("relações têm força de 1 a 3, e só de quem está nas listas", () => {
    for (const c of randomCareers.slice(0, 300)) {
      const ids = [...c.friends, ...c.enemies].sort();
      expect(Object.keys(c.bonds).sort()).toEqual(ids);
      for (const level of Object.values(c.bonds)) {
        expect(level).toBeGreaterThanOrEqual(1);
        expect(level).toBeLessThanOrEqual(3);
      }
    }
  });

  it("propostas variam: a maioria dos tipos aparece, e nenhum domina", () => {
    const counts = new Map<string, number>();
    for (const c of randomCareers.slice(0, 500)) for (const e of c.timeline) {
      const label = e.decision;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    const kinds = new Map<string, number>();
    for (let seed = 1; seed <= 300; seed++) {
      let state = createCareer(identity("high-flyer"), seed);
      while (!state.retired) {
        kinds.set(state.proposal!.kind, (kinds.get(state.proposal!.kind) ?? 0) + 1);
        state = resolveYear(state, seed % 3 !== 0);
      }
    }
    const total = [...kinds.values()].reduce((a, b) => a + b, 0);
    console.log(`${kinds.size} tipos de proposta em 300 carreiras · mais comum: ${Math.max(...kinds.values()) / total}`);
    expect(kinds.size).toBeGreaterThanOrEqual(40);
    expect(Math.max(...kinds.values()) / total).toBeLessThan(0.12);
    // Usado só para não acusar variável sem uso.
    expect(counts.size).toBeGreaterThan(0);
    expect(activeIn(createCareer(identity("tecnico"), 1), "raw").length).toBeGreaterThan(0);
    expect(generateProposal(createCareer(identity("tecnico"), 1), createRng(1)).accept.length).toBeGreaterThan(0);
  }, 60_000);
});

describe("cinturões em ordem cronológica", () => {
  it("cada ano lista conquistas e perdas na ordem certa, batendo com os reinados", () => {
    let multi = 0;
    for (const c of randomCareers.slice(0, 500)) {
      // Quem segura cada cinturão, ao longo da carreira inteira.
      const holding = new Set<BeltId>();
      for (const entry of c.timeline) {
        const days = entry.titleEvents.map((e) => e.day);
        expect(days).toEqual([...days].sort((a, b) => a - b));
        expect(entry.titleEvents.filter((e) => e.type === "won").length).toBe(entry.beltsWon.length);
        for (const e of entry.titleEvents) {
          if (e.type === "won") {
            expect(holding.has(e.beltId)).toBe(false);
            holding.add(e.beltId);
          } else {
            expect(holding.has(e.beltId)).toBe(true);
            holding.delete(e.beltId);
          }
        }
        if (entry.titleEvents.length >= 3) multi += 1;
      }
      expect([...holding].sort()).toEqual(c.reigns.filter((r) => r.active).map((r) => r.beltId).sort());
    }
    expect(multi).toBeGreaterThan(0);
  });
});

describe("reinados e duplas", () => {
  it("reinados curtos são a regra: gigantes de 900+ dias quase não existem", () => {
    const days = randomCareers.flatMap((c) => c.reigns.map((r) => r.days)).sort((a, b) => a - b);
    const median = days[Math.floor(days.length / 2)];
    const huge = days.filter((d) => d >= 900).length / days.length;
    console.log(`reinado mediano ${median} dias · 900+ dias: ${(huge * 100).toFixed(2)}%`);
    expect(median).toBeGreaterThan(60);
    expect(median).toBeLessThan(200);
    expect(huge).toBeLessThan(0.01);
    // E dá para ganhar e perder o mesmo cinturão várias vezes no mesmo ano.
    const swings = randomCareers.some((c) =>
      c.timeline.some((e) => BELTS.some((b) => e.titleEvents.filter((t) => t.beltId === b.id && t.type === "won").length >= 2)),
    );
    expect(swings).toBe(true);
  });

  it("com foco em duplas, sobram propostas de dupla com gente de OVR parecido", () => {
    const gaps = { focused: [] as number[], free: [] as number[] };
    let focusedOffers = 0;
    let focusedYears = 0;
    for (let seed = 1; seed <= 200; seed++) {
      for (const focus of ["duplas", "none"] as const) {
        let state = setFocus(createCareer(identity("tecnico"), seed), focus);
        for (let year = 0; year < 15 && !state.retired; year++) {
          const p = state.proposal!;
          if (focus === "duplas" && !state.tagPartnerId) focusedYears += 1;
          if (p.kind === "dupla") {
            const gap = Math.abs(activeIn(state, state.brand).find((w) => w.id === p.wrestlerId)!.overall - overallOf(state.attributes));
            gaps[focus === "duplas" ? "focused" : "free"].push(gap);
            if (focus === "duplas") focusedOffers += 1;
          }
          // Recusa a dupla para continuar recebendo propostas.
          state = resolveYear(state, p.kind !== "dupla");
          if (focus === "duplas" && state.focus !== "duplas") state = setFocus(state, "duplas");
        }
      }
    }
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    console.log(
      `duplas: ${((focusedOffers / focusedYears) * 100).toFixed(0)}% dos anos com foco · diferença de OVR ${avg(gaps.focused).toFixed(1)} (com foco) vs ${avg(gaps.free).toFixed(1)} (sem)`,
    );
    expect(focusedOffers / focusedYears).toBeGreaterThan(0.25);
    expect(avg(gaps.focused)).toBeLessThan(avg(gaps.free) * 0.6);
  }, 60_000);
});

describe("veteranos e facção", () => {
  it("o fim de carreira não é ladeira abaixo: OVR cai devagar e ainda sai cinturão", () => {
    const at = (age: number) => avgOvrAt(randomCareers, age);
    const late = randomCareers.filter((c) => c.timeline.some((e) => e.age >= 40 && e.beltsWon.length > 0)).length;
    console.log(
      `OVR médio: 34 → ${at(34).toFixed(1)} · 45 → ${at(45).toFixed(1)} · 60 → ${at(60).toFixed(1)} · título depois dos 40: ${((late / CAREERS) * 100).toFixed(0)}% das carreiras`,
    );
    expect(at(34) - at(60)).toBeLessThan(16);
    expect(late / CAREERS).toBeGreaterThan(0.25);
    // Quase ninguém termina despencado: 95% acabam a menos de 30 do próprio ápice.
    const drops = randomCareers.map((c) => c.peakOverall - c.timeline.at(-1)!.overall).sort((a, b) => a - b);
    const p95 = drops[Math.floor(drops.length * 0.95)];
    console.log(`queda do ápice ao fim: mediana ${drops[drops.length >> 1]} · p95 ${p95}`);
    expect(p95).toBeLessThan(30);
  });

  it("em queda, aparecem propostas que devolvem OVR", () => {
    let declining = 0;
    let ovrOffers = 0;
    for (let seed = 1; seed <= 300; seed++) {
      let state = createCareer(identity("brawler"), seed);
      while (!state.retired) {
        const p = state.proposal!;
        if (state.age >= 36 && overallOf(state.attributes) <= state.peakOverall - 3) {
          declining += 1;
          if ([...p.accept, ...p.refuse].some((o) => (o.ovr ?? 0) >= 2)) ovrOffers += 1;
        }
        state = resolveYear(state, true);
      }
    }
    console.log(`em queda: ${((ovrOffers / declining) * 100).toFixed(0)}% das propostas podem dar +2 OVR ou mais`);
    expect(ovrOffers / declining).toBeGreaterThan(0.25);
  }, 60_000);

  it("facção: dá para fundar, recrutar, e membros podem trair", () => {
    let founded = 0;
    let recruited = 0;
    let betrayed = 0;
    for (let seed = 1; seed <= 400; seed++) {
      let state = createCareer(identity("brawler"), seed);
      while (!state.retired) {
        const kind = state.proposal!.kind;
        state = resolveYear(state, true);
        if (kind === "criar-faccao") founded += 1;
        if (kind === "recruta" && state.lastResult!.outcome.id === "leal") recruited += 1;
        if (state.lastResult!.news.some((n) => n.includes("traiu"))) betrayed += 1;
        if (state.faction) {
          for (const id of state.faction.members) expect(state.friends).toContain(id);
        }
      }
    }
    console.log(`facção: fundada em ${founded} de 400 carreiras · ${recruited} recrutas · ${betrayed} traições`);
    expect(founded).toBeGreaterThan(100);
    expect(recruited).toBeGreaterThan(100);
    expect(betrayed).toBeGreaterThan(10);
  }, 60_000);

  it("com foco em duplas e sem parceiro, a proposta de dupla chega logo", () => {
    for (let seed = 1; seed <= 100; seed++) {
      let state = setFocus(createCareer(identity("tecnico"), seed), "duplas");
      state = resolveYear(state, false);
      if (state.tagPartnerId || state.focus !== "duplas") continue;
      // No ano seguinte à escolha do foco (ou no outro), vem alguém querendo fazer dupla.
      const next = state.proposal!.kind === "dupla" ? state : resolveYear(state, false);
      expect([state.proposal!.kind, next.proposal!.kind]).toContain("dupla");
    }
  });
});

describe("NXT, torcida, despedida e momentos", () => {
  const until = (seed: number, stop: (s: CareerState) => boolean, accept = true): CareerState | null => {
    let state = createCareer(identity("tecnico"), seed);
    while (!state.retired) {
      if (stop(state)) return state;
      state = resolveYear(state, accept);
    }
    return null;
  };

  it("dá para adiar o main roster uma vez só, e iniciativa não escapa da segunda chamada", () => {
    let finals = 0;
    for (let seed = 1; seed <= 100; seed++) {
      let state = createCareer(identity("tecnico"), seed);
      while (state.brand === "nxt") {
        const p = state.proposal!;
        if (p.kind === "convocacao" && state.nxtRefusals > 0) {
          finals += 1;
          expect(p.refuse).toEqual([]);
          expect(takeAction(state, { type: "transferencia" })).toBe(state);
        }
        state = resolveYear(state, false);
        expect(state.age).toBeLessThan(36);
      }
      expect(state.nxtRefusals).toBe(1);
    }
    expect(finals).toBe(100);
  }, 60_000);

  it("reinados do NXT não contam para o Hall da Fama", () => {
    const state = createCareer(identity("tecnico"), 1);
    const reign = (beltId: BeltId) => ({ beltId, startYear: 2030, days: 100, active: false, shield: 0 });
    const nxt = BELTS.find((b) => b.brand === "nxt")!.id;
    const main = BELTS.find((b) => b.brand === "raw" && b.tier === "secundario")!.id;
    expect(careerLegacy({ ...state, reigns: Array.from({ length: 40 }, () => reign(nxt)) }).hallOfFame).toBe(false);
    expect(careerLegacy({ ...state, reigns: Array.from({ length: 12 }, () => reign(main)) }).hallOfFame).toBe(true);
  }, 60_000);

  it("o clamor da torcida, quando a diretoria cede, vira luta pelo cinturão", () => {
    let checked = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const state = until(seed, (s) => s.proposal!.kind === "clamor");
      if (!state) continue;
      expect(state.popularity).toBeGreaterThanOrEqual(75);
      const after = resolveYear(state, true);
      // Se ganhou o cinturão no mesmo ano, não há mais o que desafiar.
      if (after.lastResult!.outcome.id !== "cede" || after.champions[state.proposal!.beltId!].includes("player")) continue;
      expect(after.proposal).toMatchObject({ kind: "luta-titulo", beltId: state.proposal!.beltId });
      checked += 1;
    }
    expect(checked).toBeGreaterThan(10);
  }, 60_000);

  it("quem vence a luta especial termina o ano com o cinturão, salvo se ficar fora", () => {
    let wins = 0;
    for (let seed = 1; seed <= 300; seed++) {
      let state = createCareer(identity("brawler"), seed);
      while (!state.retired) {
        state = resolveYear(state, true);
        const m = state.lastResult!.match;
        if (!m?.won || beltById(m.beltId).tier === "duplas") continue;
        wins += 1;
        expect(state.champions[m.beltId]).toContain("player");
      }
    }
    expect(wins).toBeGreaterThan(20);
  }, 60_000);

  it("aposentadoria: só a partir dos 40, com última luta no ano seguinte", () => {
    const young = createCareer(identity("tecnico"), 1);
    const anyone = activeIn(young, young.brand)[0].id;
    expect(takeAction(young, { type: "despedida", wrestlerId: anyone })).toBe(young);
    let checked = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const state = until(seed, (s) => canAnnounceFarewell(s));
      if (!state) continue;
      const rival = farewellTargets(state)[0].id;
      const announced = takeAction(state, { type: "despedida", wrestlerId: rival });
      expect(announced.proposal).toMatchObject({ kind: "ultima-luta", wrestlerId: rival });
      expect(canTakeInitiative(announced)).toBe(false);
      const fought = resolveYear(announced, true);
      const torch = resolveYear(announced, false);
      expect(fought.retired && torch.retired).toBe(true);
      expect(["venceu", "perdeu"]).toContain(fought.farewell!.result);
      expect(torch.farewell!.result).toBe("tocha");
      expect(torch.age).toBe(state.age + 1);
      expect(careerMoments(torch).at(-1)!.title).toBe("Passou a tocha");
      checked += 1;
    }
    expect(checked).toBeGreaterThan(30);
  }, 60_000);

  it("quem chega aos 60 também tem uma última luta", () => {
    for (const c of randomCareers.slice(0, 200)) {
      expect(c.timeline.at(-1)!.kind).toBe("ultima-luta");
      expect(c.farewell!.result).not.toBeNull();
    }
  }, 60_000);

  it("toda carreira tem 5 momentos, em ordem e um por ano", () => {
    for (const c of randomCareers.slice(0, 500)) {
      const moments = careerMoments(c);
      expect(moments).toHaveLength(5);
      const years = moments.map((m) => m.year);
      expect(years).toEqual([...new Set(years)].sort((a, b) => a - b));
      if (c.reigns.some((r) => beltById(r.beltId).tier === "mundial"))
        expect(moments.some((m) => ["Campeão mundial", "Cash-in!", "O grande reinado", "Saiu por cima", "Caiu lutando", "Passou a tocha"].includes(m.title))).toBe(true);
    }
  }, 60_000);

  it("musculação, lifestyle e artes marciais sobem ou derrubam o OVR", () => {
    for (const kind of ["musculacao", "lifestyle", "artes-marciais"]) {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 200 && seen.size < 2; seed++) {
        const state = until(seed, (s) => s.proposal!.kind === kind);
        if (!state) continue;
        const [good, bad] = state.proposal!.accept;
        expect(good.ovr).toBeGreaterThan(0);
        expect(bad.ovr).toBeLessThan(0);
        seen.add(resolveYear(state, true).lastResult!.outcome.tone);
      }
      expect([...seen].sort()).toEqual(["bad", "good"]);
    }
  }, 60_000);
});
