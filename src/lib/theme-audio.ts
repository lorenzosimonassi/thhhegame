"use client";

import { useSyncExternalStore } from "react";

import type { EntranceTheme } from "@/game/themes";

// Um único <audio> para todas as músicas de entrada (prévia e luta): nunca tocam duas ao
// mesmo tempo, e só baixa a que for tocada.

const FADE_OUT_MS = 1200;

let audio: HTMLAudioElement | null = null;
let context: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let bins: Uint8Array<ArrayBuffer> | null = null;
let endTimer = 0;
let fadeTimer = 0;
let playingId: string | null = null;
let muted = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function setPlaying(id: string | null) {
  playingId = id;
  emit();
}

/** Toca a música do começo, por `seconds`, e some aos poucos no fim. */
export function playTheme(theme: EntranceTheme, seconds: number) {
  audio ??= new Audio();
  const el = audio;
  clearTimeout(endTimer);
  clearInterval(fadeTimer);
  if (el.getAttribute("src") !== theme.src) el.src = theme.src;
  el.currentTime = 0;
  el.volume = theme.volume;
  el.muted = muted;
  void context?.resume();
  setPlaying(theme.id);
  el.play().then(
    () => {
      if (playingId !== theme.id) return;
      clearTimeout(endTimer);
      endTimer = window.setTimeout(() => stopTheme(FADE_OUT_MS), seconds * 1000 - FADE_OUT_MS);
    },
    (error: DOMException) => {
      // AbortError: outra música entrou no lugar. O resto: bloqueada ou sem arquivo.
      if (error.name !== "AbortError" && playingId === theme.id) setPlaying(null);
    },
  );
}

export function stopTheme(fadeMs = 250) {
  if (!audio || playingId === null) return;
  const el = audio;
  clearTimeout(endTimer);
  clearInterval(fadeTimer);
  setPlaying(null);
  const from = el.volume;
  const start = performance.now();
  fadeTimer = window.setInterval(() => {
    const left = 1 - (performance.now() - start) / fadeMs;
    if (left > 0) el.volume = from * left;
    else {
      clearInterval(fadeTimer);
      el.pause();
    }
  }, 40);
}

export function setThemeMuted(value: boolean) {
  muted = value;
  if (audio) audio.muted = value;
  emit();
}

/** Id da música tocando agora, ou null. */
export function usePlayingTheme(): string | null {
  return useSyncExternalStore(subscribe, () => playingId, () => null);
}

export function useThemeMuted(): boolean {
  return useSyncExternalStore(subscribe, () => muted, () => false);
}

/**
 * Liga o medidor de graves, que faz as luzes da entrada pulsarem com a música. Se o
 * navegador não liberar, a música toca normal e as luzes seguem sem ela.
 */
export async function connectAnalyser() {
  if (analyser || typeof AudioContext === "undefined") return;
  try {
    audio ??= new Audio();
    context ??= new AudioContext();
    await context.resume();
    // Ligar o áudio a um contexto parado deixaria a música muda.
    if (context.state !== "running" || analyser) return;
    const node = context.createAnalyser();
    node.fftSize = 256;
    node.smoothingTimeConstant = 0.7;
    context.createMediaElementSource(audio).connect(node).connect(context.destination);
    bins = new Uint8Array(node.frequencyBinCount);
    analyser = node;
  } catch {
    // Sem medidor.
  }
}

/** Força dos graves agora, de 0 a 1 (null = sem medidor ou sem música). */
export function readBass(): number | null {
  if (!analyser || !bins || playingId === null || muted) return null;
  analyser.getByteFrequencyData(bins);
  return (bins[0] + bins[1]) / 510;
}
