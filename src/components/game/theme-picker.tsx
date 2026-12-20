"use client";

import { PauseIcon, PlayIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLayoutEffect } from "react";

import type { EntranceTheme } from "@/game/themes";
import { playTheme, stopTheme, usePlayingTheme } from "@/lib/theme-audio";
import { cn } from "@/lib/utils";

/** Metade da música (que tem 1 minuto). */
const PREVIEW_SECONDS = 30;

/** Lista de músicas de entrada: escolher uma, e ouvir a prévia de qualquer uma. */
export function ThemePicker({
  themes,
  value,
  onChange,
  name,
  labelledBy,
  className,
}: {
  themes: readonly EntranceTheme[];
  value: string;
  onChange: (id: string) => void;
  name: string;
  labelledBy: string;
  className?: string;
}) {
  const playing = usePlayingTheme();

  // Sair da tela (o Next mantém a página escondida) ou fechar a proposta para a prévia.
  useLayoutEffect(() => () => stopTheme(), []);

  return (
    <fieldset aria-labelledby={labelledBy} className={cn("flex min-w-0 flex-col gap-2", className)}>
      {themes.map((theme) => {
        const selected = theme.id === value;
        const on = playing === theme.id;
        return (
          <div
            key={theme.id}
            className={cn(
              "relative flex min-w-0 border-2 transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-cream",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-[#2e2e2e] bg-ink text-cream hover:border-[#5a5a5a]",
            )}
          >
            <button
              type="button"
              aria-label={on ? `Parar ${theme.title}` : `Ouvir ${theme.title}`}
              onClick={() => (on ? stopTheme() : playTheme(theme, PREVIEW_SECONDS))}
              className={cn(
                "grid w-11 shrink-0 cursor-pointer place-items-center outline-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current",
                selected ? "bg-black/25 hover:bg-black/45" : "bg-[#232323] hover:bg-[#383838]",
              )}
            >
              <HugeiconsIcon icon={on ? PauseIcon : PlayIcon} size={18} strokeWidth={2.2} />
            </button>
            <label className="min-w-0 flex-1 cursor-pointer px-2.5 py-1.5">
              <input
                type="radio"
                name={name}
                value={theme.id}
                checked={selected}
                onChange={() => onChange(theme.id)}
                className="sr-only"
              />
              <span className="block truncate text-sm font-bold" title={theme.title}>
                {theme.title}
              </span>
              <span className="block truncate text-xs font-semibold opacity-80">{theme.credit}</span>
            </label>
            {on && (
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-[3px] origin-left animate-[entrance-progress_linear_forwards] bg-current"
                style={{ animationDuration: `${PREVIEW_SECONDS}s` }}
              />
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
