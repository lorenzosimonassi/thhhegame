// Gera src/game/wwe-roster.json com o elenco masculino da WWE (Raw, SmackDown, NXT).
//
// Fontes:
// - Wikipédia (CC BY-SA 4.0), pela API do MediaWiki: "List of WWE personnel" (elenco e
//   marca), "List of current champions in WWE" (campeões) e as visualizações das páginas
//   nos últimos 60 dias (popularidade, usada no OVR).
// - WWE.com: foto de perfil de cada lutador e imagem de cada cinturão (só a URL é
//   guardada; nada é copiado para o repositório).
//
// Uso: npm run data:wwe   (Node 22+, roda em ~3 minutos por causa das pausas entre páginas)

import { writeFile } from "node:fs/promises";

const UA = "MainEventGame/0.1 (fan-made portfolio game; data import script)";
const WIKI_API = "https://en.wikipedia.org/w/api.php";
const WWE = "https://www.wwe.com";
const OUT = new URL("../src/game/wwe-roster.json", import.meta.url);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, as = "text") {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.ok) return as === "json" ? res.json() : res.text();
    if (attempt >= 3 || res.status === 404) throw new Error(`${res.status} em ${url}`);
    await sleep(2000 * attempt);
  }
}

async function wikitext(page) {
  const url = `${WIKI_API}?action=parse&page=${encodeURIComponent(page)}&prop=wikitext&format=json&formatversion=2&redirects=1`;
  return (await get(url, "json")).parse.wikitext;
}

/** Recorta o texto entre um cabeçalho e o próximo do mesmo nível ou acima. */
function section(text, heading, level) {
  const eq = "=".repeat(level);
  const start = text.search(new RegExp(`^${eq}\\s*${heading}\\s*${eq}\\s*$`, "m"));
  if (start < 0) throw new Error(`seção não encontrada: ${heading}`);
  const rest = text.slice(text.indexOf("\n", start) + 1);
  const end = rest.search(new RegExp(`^={2,${level}}[^=]`, "m"));
  return end < 0 ? rest : rest.slice(0, end);
}

const slugify = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Primeira célula de cada linha de tabela: nome no ringue e link da Wikipédia. */
function parseRosterTable(text) {
  const rows = text.split(/^\|-\s*$/m).slice(1);
  const out = [];
  for (const row of rows) {
    const firstCell = row.split(/^\|/m)[1];
    if (!firstCell) continue;
    let name;
    let wiki;
    const sortname = firstCell.match(/\{\{sortname\|([^}]*)\}\}/i);
    const link = firstCell.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
    if (sortname) {
      // {{sortname|Nome|Sobrenome|Página|dab=desambiguação}}
      const params = sortname[1].split("|");
      const positional = params.filter((p) => !p.includes("="));
      const dab = params.find((p) => p.startsWith("dab="))?.slice(4);
      name = [positional[0], positional[1]].filter(Boolean).join(" ").trim();
      wiki = (positional[2] || (dab ? `${name} (${dab})` : name)).trim();
    } else if (link) {
      wiki = link[1].trim();
      name = (link[2] || link[1]).trim();
    } else continue;
    const wweSlug = row.match(/wwe\.com\/superstars\/([a-z0-9-]+)/i)?.[1] ?? null;
    const notes = row.split(/^\|/m)[3] ?? "";
    out.push({ name, wiki, wweSlug, notes: notes.replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, "") });
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. Elenco

const BRAND_SECTIONS = [
  { brand: "raw", heading: "Raw" },
  { brand: "smackdown", heading: "SmackDown" },
  { brand: "nxt", heading: "NXT" },
];

console.log("Wikipédia: elenco…");
const personnel = await wikitext("List of WWE personnel");
const wrestlers = new Map();
for (const { brand, heading } of BRAND_SECTIONS) {
  const brandText = section(personnel, heading, 3);
  const men = section(brandText, "Men's division", 4);
  for (const w of parseRosterTable(men)) {
    const id = w.wweSlug ?? slugify(w.name);
    if (wrestlers.has(id)) continue;
    wrestlers.set(id, { id, name: w.name, wiki: w.wiki, wweSlug: w.wweSlug, brand, injured: /injur/i.test(w.notes) });
  }
}
console.log(`  ${wrestlers.size} lutadores`);

// ---------------------------------------------------------------------------
// 2. Campeões atuais

/** Cinturões masculinos que o jogo usa, com o nome como aparece na Wikipédia. */
const BELTS = [
  { id: "nxt-championship", wiki: /^NXT Championship$/, wweTitle: /^NXT Championship$/ },
  { id: "nxt-north-american", wiki: /^NXT North American Championship$/, wweTitle: /North American/ },
  { id: "nxt-tag-team", wiki: /^NXT Tag Team Championship$/, wweTitle: /^NXT Tag Team/ },
  { id: "intercontinental", wiki: /^WWE Intercontinental Championship$/, wweTitle: /^Intercontinental Championship$/ },
  { id: "world-tag-team", wiki: /^World Tag Team Championship/, wweTitle: /^World Tag Team Championship$/ },
  { id: "world-heavyweight", wiki: /^World Heavyweight Championship/, wweTitle: /^World Heavyweight Championship$/ },
  { id: "united-states", wiki: /^WWE United States Championship$/, wweTitle: /^United States Championship$/ },
  { id: "wwe-tag-team", wiki: /^WWE Tag Team Championship$/, wweTitle: /^WWE Tag Team Championship$/ },
  { id: "undisputed-wwe", wiki: /^Undisputed WWE Championship$/, wweTitle: /^(Undisputed )?WWE Championship$/ },
];

console.log("Wikipédia: campeões…");
const championsText = await wikitext("List of current champions in WWE");
const byWiki = new Map([...wrestlers.values()].map((w) => [w.wiki.toLowerCase(), w.id]));
const byName = new Map([...wrestlers.values()].map((w) => [w.name.toLowerCase(), w.id]));
const champions = {};
for (const row of championsText.split(/^\|-\s*$/m)) {
  const cells = row.split(/^\|/m).slice(1);
  if (cells.length < 4) continue;
  const titleLink = cells[0].match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
  if (!titleLink) continue;
  const title = (titleLink[2] || titleLink[1]).trim();
  const belt = BELTS.find((b) => b.wiki.test(title));
  if (!belt || champions[belt.id]) continue;
  // A célula do campeão é a primeira sem imagem depois do título.
  const holderCell = cells.slice(1).find((c) => !/\[\[File:/i.test(c) && /\[\[/.test(c));
  const ids = [...(holderCell ?? "").matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)]
    .map((m) => byWiki.get(m[1].trim().toLowerCase()) ?? byName.get((m[2] || m[1]).trim().toLowerCase()))
    .filter(Boolean)
    .slice(0, 2);
  if (ids.length > 0) champions[belt.id] = ids;
}
for (const b of BELTS) {
  console.log(`  ${b.id}: ${champions[b.id]?.map((id) => wrestlers.get(id).name).join(" & ") ?? "(sem campeão no elenco)"}`);
}

// ---------------------------------------------------------------------------
// 3. Popularidade: visualizações da página na Wikipédia (últimos 60 dias)

console.log("Wikipédia: visualizações…");
const all = [...wrestlers.values()];
for (let i = 0; i < all.length; i += 50) {
  const batch = all.slice(i, i + 50);
  const url = `${WIKI_API}?action=query&prop=pageviews&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(batch.map((w) => w.wiki).join("|"))}`;
  const data = await get(url, "json");
  const redirects = new Map((data.query.redirects ?? []).map((r) => [r.from, r.to]));
  const normalized = new Map((data.query.normalized ?? []).map((n) => [n.from, n.to]));
  const views = new Map(
    data.query.pages.map((p) => [p.title, Object.values(p.pageviews ?? {}).reduce((s, v) => s + (v ?? 0), 0)]),
  );
  for (const w of batch) {
    const n = normalized.get(w.wiki) ?? w.wiki;
    w.views = views.get(redirects.get(n) ?? n) ?? 0;
  }
  await sleep(500);
}

// ---------------------------------------------------------------------------
// 3b. Ano de nascimento (Wikidata, P569): os lutadores envelhecem durante a carreira.

console.log("Wikidata: nascimentos…");
for (let i = 0; i < all.length; i += 50) {
  const batch = all.slice(i, i + 50);
  const url = `${WIKI_API}?action=query&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(batch.map((w) => w.wiki).join("|"))}`;
  const data = await get(url, "json");
  const redirects = new Map((data.query.redirects ?? []).map((r) => [r.from, r.to]));
  const normalized = new Map((data.query.normalized ?? []).map((n) => [n.from, n.to]));
  const items = new Map(data.query.pages.map((p) => [p.title, p.pageprops?.wikibase_item]));
  for (const w of batch) {
    const n = normalized.get(w.wiki) ?? w.wiki;
    w.wikidata = items.get(redirects.get(n) ?? n) ?? null;
  }
  const ids = batch.map((w) => w.wikidata).filter(Boolean);
  if (ids.length > 0) {
    const entities = await get(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&props=claims&format=json&ids=${ids.join("|")}`,
      "json",
    );
    for (const w of batch) {
      const time = entities.entities?.[w.wikidata]?.claims?.P569?.[0]?.mainsnak?.datavalue?.value?.time;
      w.birthYear = time ? Number(time.slice(1, 5)) : null;
    }
  }
  await sleep(500);
}
console.log(`  ${all.filter((w) => w.birthYear).length}/${all.length} com ano de nascimento`);

// ---------------------------------------------------------------------------
// 4. WWE.com: imagens dos cinturões e fotos de perfil

console.log("WWE.com: cinturões…");
const superstarsPage = await get(`${WWE}/superstars`);
const beltImages = {};
for (const slide of superstarsPage.split(/class="slick__slide/).slice(1)) {
  const title = slide.match(/superstars-belts--title[^>]*>([^<]+)</)?.[1]?.trim();
  const img = slide.match(/data-src="(\/f\/styles\/[^"]+)"/)?.[1];
  if (!title || !img) continue;
  const belt = BELTS.find((b) => b.wweTitle.test(title));
  if (belt && !beltImages[belt.id]) beltImages[belt.id] = WWE + img.replace(/wwe_16_9_xs/, "wwe_16_9_s");
}
console.log(`  ${Object.keys(beltImages).length}/${BELTS.length} imagens`);

console.log("WWE.com: fotos de perfil…");
let done = 0;
for (const w of all) {
  if (w.wweSlug) {
    try {
      const html = await get(`${WWE}/superstars/${w.wweSlug}`);
      const hero = html.match(/\/f\/styles\/talent_[a-z_]*?_m\/public\/[^"'\s]+?\.(?:png|jpe?g)/i)?.[0];
      const og = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
      w.photo = hero ? WWE + hero : (og ?? null);
    } catch (err) {
      console.warn(`  sem foto para ${w.name}: ${err.message}`);
      w.photo = null;
    }
    await sleep(400);
  } else {
    w.photo = null;
  }
  if (++done % 20 === 0) console.log(`  ${done}/${all.length}`);
}

// ---------------------------------------------------------------------------
// 5. OVR: marca + estrelato (visualizações) + cinturão atual. Campeões ficam no topo.

/** Bônus e piso de OVR de quem segura cada cinturão: o Mundial é o topo do jogo. */
const CHAMPION_BOOST = {
  "world-heavyweight": { bonus: 8, floor: 91 },
  "undisputed-wwe": { bonus: 8, floor: 91 },
  intercontinental: { bonus: 5, floor: 84 },
  "united-states": { bonus: 5, floor: 84 },
  "world-tag-team": { bonus: 3, floor: 80 },
  "wwe-tag-team": { bonus: 3, floor: 80 },
  "nxt-championship": { bonus: 6, floor: 78 },
  "nxt-north-american": { bonus: 4, floor: 74 },
  "nxt-tag-team": { bonus: 3, floor: 72 },
};
const BRAND_RANGE = { raw: [72, 88], smackdown: [72, 88], nxt: [62, 76] };

const sortedViews = all.map((w) => w.views).sort((a, b) => a - b);
const percentile = (v) => sortedViews.filter((x) => x <= v).length / sortedViews.length;
const heldBy = {};
for (const [belt, ids] of Object.entries(champions)) for (const id of ids) heldBy[id] = belt;

for (const w of all) {
  const [lo, hi] = BRAND_RANGE[w.brand];
  // Curva suave: os mais vistos se destacam, a base do elenco fica perto do mínimo.
  let ovr = lo + (hi - lo) * Math.pow(percentile(w.views), 1.4);
  const belt = heldBy[w.id];
  if (belt) {
    const { bonus, floor } = CHAMPION_BOOST[belt];
    ovr = Math.max(ovr + bonus, floor);
  }
  w.overall = Math.min(97, Math.round(ovr));
}

// ---------------------------------------------------------------------------

const output = {
  generatedAt: new Date().toISOString().slice(0, 10),
  sources: [
    "Wikipédia (CC BY-SA 4.0): List of WWE personnel, List of current champions in WWE, visualizações de página",
    "WWE.com: fotos de perfil e imagens dos cinturões",
  ],
  wrestlers: all
    .sort((a, b) => b.overall - a.overall || a.name.localeCompare(b.name))
    .map(({ id, name, brand, overall, photo, birthYear }) => ({ id, name, brand, overall, photo, birthYear })),
  champions,
  beltImages,
};
await writeFile(OUT, JSON.stringify(output, null, 2) + "\n");
console.log(`\nOK: ${output.wrestlers.length} lutadores em src/game/wwe-roster.json`);
console.log("Top 12:", output.wrestlers.slice(0, 12).map((w) => `${w.name} ${w.overall}`).join(", "));
