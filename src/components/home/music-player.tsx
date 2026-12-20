"use client";

import {
  NextIcon,
  PauseIcon,
  PlayIcon,
  VolumeHighIcon,
  VolumeLowIcon,
  VolumeMute01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { useLayoutEffect, useRef, useState } from "react";

import { PLAYLIST, type Track } from "@/components/home/playlist";
import ElasticSlider from "@/components/ui/elastic-slider";
import { cn } from "@/lib/utils";

const DEFAULT_VOLUME = 0.5;
/** Respiro antes de a música entrar, para não assustar. */
const START_DELAY_MS = 1000;
const LAST_TRACK_KEY = "last-track";

/** Sorteia uma música diferente da última, inclusive entre visitas. */
function pickTrack(): Track {
  let last: string | null = null;
  try {
    last = localStorage.getItem(LAST_TRACK_KEY);
  } catch {}
  const others = PLAYLIST.filter((track) => track.src !== last);
  const pool = others.length > 0 ? others : PLAYLIST;
  const track = pool[Math.floor(Math.random() * pool.length)];
  try {
    localStorage.setItem(LAST_TRACK_KEY, track.src);
  } catch {}
  return track;
}

/**
 * Música do menu: sorteia ao abrir e emenda outra quando acaba. O <audio> nativo
 * baixa aos poucos, e só a música da vez.
 *
 * Navegadores costumam bloquear som antes de a pessoa interagir com a página.
 * Nesse caso, a música começa no primeiro clique ou tecla.
 */
export function MusicPlayer({ className }: { className?: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  /** Fica false quando a pessoa pausa, para não voltar a tocar sozinho. */
  const wantsMusic = useRef(true);
  const [track, setTrack] = useState<Track | null>(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);

  function play() {
    wantsMusic.current = true;
    // Rejeita se o navegador bloquear ou se a música for trocada no meio.
    audioRef.current?.play().catch(() => {});
  }

  function playNext() {
    if (!audioRef.current) return;
    audioRef.current.src = pickTrack().src;
    play();
  }

  function toggle() {
    if (playing) {
      wantsMusic.current = false;
      audioRef.current?.pause();
    } else {
      play();
    }
  }

  // O Next mantém a página viva (escondida) ao navegar: o cleanup pausa a música
  // ao sair do menu, e o effect roda de novo na volta, do ponto em que parou.
  useLayoutEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.hasAttribute("src")) {
      audio.volume = DEFAULT_VOLUME;
      audio.src = pickTrack().src;
    }

    let ready = false;
    const start = () => {
      if (ready && wantsMusic.current) audio.play().catch(() => {});
    };
    const startOnInteraction = (event: Event) => {
      // Links saem do menu, e os botões do player já sabem o que fazer.
      if (event.target instanceof Element && event.target.closest("a, [data-music-player]")) return;
      start();
    };
    const stopWaiting = () => {
      document.removeEventListener("click", startOnInteraction);
      document.removeEventListener("keydown", startOnInteraction);
    };

    document.addEventListener("click", startOnInteraction);
    document.addEventListener("keydown", startOnInteraction);
    audio.addEventListener("playing", stopWaiting, { once: true });
    const timer = setTimeout(() => {
      ready = true;
      start();
    }, START_DELAY_MS);

    return () => {
      clearTimeout(timer);
      stopWaiting();
      audio.removeEventListener("playing", stopWaiting);
      audio.pause();
    };
  }, []);

  return (
    <div
      data-music-player
      role="group"
      aria-label="Música do menu"
      className={cn(
        "relative flex h-10 w-[272px] xl:w-[340px] items-center gap-1 border-2 border-border bg-ink/85 px-1",
        className,
      )}
    >
      <audio
        ref={audioRef}
        preload="none"
        onLoadStart={(event) => {
          const src = event.currentTarget.getAttribute("src");
          setTrack(PLAYLIST.find((item) => item.src === src) ?? null);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={playNext}
        onVolumeChange={(event) => setVolume(event.currentTarget.volume)}
        onTimeUpdate={({ currentTarget: { currentTime, duration } }) => {
          // Direto no DOM: a barra anda sem renderizar o React de novo.
          if (progressRef.current)
            progressRef.current.style.scale = `${duration ? currentTime / duration : 0} 1`;
        }}
      />

      <PlayerButton
        label={playing ? "Pausar música" : "Tocar música"}
        icon={playing ? PauseIcon : PlayIcon}
        onClick={toggle}
        className="bg-primary text-primary-foreground hover:bg-primary-bright hover:text-ink"
      />
      <p
        className="min-w-0 flex-1 px-1 leading-tight"
        title={track ? `${track.title} — ${track.artist}` : undefined}
      >
        <span className="block truncate text-[11px] font-bold text-cream">{track?.title}</span>
        <span className="block truncate text-[10px] text-muted-foreground">
          {track?.artist}
        </span>
      </p>
      <PlayerButton label="Próxima música" icon={NextIcon} onClick={playNext} />
      <ElasticSlider
        ariaLabel="Volume"
        value={Math.round(volume * 100)}
        onChange={(value) => {
          if (audioRef.current) audioRef.current.volume = value / 100;
        }}
        formatValue={(value) => `${Math.round(value)}%`}
        valuePosition="bubble"
        leftIcon={
          <HugeiconsIcon
            icon={volume === 0 ? VolumeMute01Icon : VolumeLowIcon}
            size={16}
            strokeWidth={2}
          />
        }
        rightIcon={<HugeiconsIcon icon={VolumeHighIcon} size={16} strokeWidth={2} />}
        thickness={5}
        activeThickness={10}
        maxStretch={16}
        restOpacity={0.85}
        rangeColor="var(--primary)"
        className="mr-1 w-[104px] shrink-0 text-cream xl:w-[124px] [&>div]:gap-2"
      />

      <span
        ref={progressRef}
        aria-hidden
        className="absolute inset-x-0 -bottom-0.5 h-0.5 origin-left bg-primary"
        style={{ scale: "0 1" }}
      />
    </div>
  );
}

function PlayerButton({
  label,
  icon,
  onClick,
  className,
}: {
  label: string;
  icon: IconSvgElement;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "grid size-7 shrink-0 cursor-pointer place-items-center text-muted-foreground outline-none hover:text-cream focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <HugeiconsIcon icon={icon} size={16} strokeWidth={2} />
    </button>
  );
}
