// Corta 1 minuto de um MP3 para virar música de entrada, sem recodificar (sem perda).
// Uso: node scripts/cut-theme.mjs "C:/caminho/musica.mp3" nome-do-arquivo [segundo-inicial]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const [, , input, name, start = "0"] = process.argv;
if (!input || !name) {
  console.error('Uso: node scripts/cut-theme.mjs "musica.mp3" nome-do-arquivo [segundo-inicial]');
  process.exit(1);
}

const SECONDS = 60;
const BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const RATES = [44100, 48000, 32000, 0];

const data = readFileSync(input);
// Pula a etiqueta ID3 (título, capa).
let i = data.toString("latin1", 0, 3) === "ID3" ? ((data[6] << 21) | (data[7] << 14) | (data[8] << 7) | data[9]) + 10 : 0;
let time = 0;
let first = true;
const frames = [];
while (i + 4 < data.length && time < Number(start) + SECONDS) {
  const bitrate = BITRATES[data[i + 2] >> 4];
  const rate = RATES[(data[i + 2] >> 2) & 3];
  // Só MPEG-1 Layer III, o MP3 comum.
  if (data[i] !== 0xff || (data[i + 1] & 0xfe) !== 0xfa || !bitrate || !rate) {
    i += 1;
    continue;
  }
  const size = Math.floor((144000 * bitrate) / rate) + ((data[i + 2] >> 1) & 1);
  const frame = data.subarray(i, i + size);
  i += size;
  // O primeiro quadro costuma ser um índice com a duração da música inteira.
  const index = first && /Xing|Info/.test(frame.toString("latin1", 0, 64));
  first = false;
  if (index) continue;
  if (time >= Number(start)) frames.push(frame);
  time += 1152 / rate;
}
if (frames.length === 0) {
  console.error("Não achei áudio MP3 nesse trecho.");
  process.exit(1);
}

mkdirSync("public/music/entrances", { recursive: true });
const output = `public/music/entrances/${name}.mp3`;
writeFileSync(output, Buffer.concat(frames));
console.log(`${output}: ${(time - Number(start)).toFixed(1)} s`);
