import { RemoteImg } from "@/components/game/remote-img";
import { beltById } from "@/game/data";
import type { TitleEvent } from "@/game/types";
import { cn } from "@/lib/utils";

const MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];

export function monthOf(day: number): string {
  return MONTHS[Math.min(11, Math.floor((day / 365) * 12))];
}

/** "Conquistou o Intercontinental de Gunther", "Perdeu … para …". */
export function describeTitleEvent(event: TitleEvent, short = false): string {
  const belt = beltById(event.beltId);
  const name = short ? belt.shortName : belt.name;
  const who = event.opponent && event.opponent !== "Você" ? event.opponent : null;
  if (event.type === "won") {
    const how = event.how === "cashin" ? " no cash-in" : event.how === "luta" ? " na luta marcada" : "";
    return `Conquistou o ${name}${who ? ` de ${who}` : ""}${short ? "" : how}`;
  }
  if (event.type === "lost") return `Perdeu o ${name}${who ? ` para ${who}` : ""}`;
  return `Deixou o ${name} ao trocar de show`;
}

/** Cada conquista e perda do ano, na ordem em que aconteceram. */
export function TitleEventList({
  events,
  animate = false,
  className,
}: {
  events: TitleEvent[];
  animate?: boolean;
  className?: string;
}) {
  if (events.length === 0) return null;
  // Cinturões ganhos duas vezes no ano: a segunda é reconquista.
  const seen = new Map<string, number>();
  return (
    <ol className={cn("relative flex flex-col gap-1.5 text-left", className)} aria-label="Cinturões do ano, em ordem">
      <span aria-hidden className="absolute top-3 bottom-3 left-[23px] w-0.5 bg-[#2e2e2e]" />
      {events.map((e, i) => {
        const belt = beltById(e.beltId);
        const won = e.type === "won";
        const count = (seen.get(e.beltId) ?? 0) + (won ? 1 : 0);
        seen.set(e.beltId, count);
        const again = won && count > 1;
        return (
          <li
            key={`${e.day}-${e.beltId}-${i}`}
            style={animate ? { animationDelay: `${300 + i * 260}ms` } : undefined}
            className={cn(
              "relative flex items-center gap-3",
              animate && "animate-in duration-500 fill-mode-backwards fade-in slide-in-from-left-3 motion-reduce:animate-none",
            )}
          >
            <span
              className={cn(
                "z-10 w-12 shrink-0 border-2 border-black py-0.5 text-center font-mono text-sm leading-tight",
                won ? "bg-[#f5c542] text-ink" : e.type === "lost" ? "bg-bad text-white" : "bg-[#3a3a3a] text-cream",
              )}
            >
              {monthOf(e.day)}
            </span>
            <RemoteImg
              src={belt.image}
              fallback={belt.icon}
              alt=""
              width={72}
              height={40}
              className={cn("h-9 w-16 shrink-0 object-contain", !won && "opacity-50 grayscale")}
            />
            <span className="min-w-0 flex-1">
              <span
                className={cn(
                  "block text-[11px] font-extrabold tracking-[0.12em] uppercase",
                  won ? "text-[#f5c542]" : e.type === "lost" ? "text-bad-bright" : "text-ash",
                )}
              >
                {won ? (again ? "▲ Reconquista" : "▲ Conquista") : e.type === "lost" ? "▼ Perdeu" : "■ Ficou para trás"}
              </span>
              <span className="block text-sm leading-snug font-bold text-cream">{describeTitleEvent(e)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
