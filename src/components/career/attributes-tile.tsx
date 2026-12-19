import { ATTRIBUTE_LABELS, type AttributeKey, type Attributes } from "@/game/data";
import { PERK_TEXT } from "@/game/perks";
import type { CareerState } from "@/game/types";
import { cn } from "@/lib/utils";

// Ordem do radar no Figma: FOR no topo, depois sentido horário.
const AXES: AttributeKey[] = ["for", "vel", "tec", "res", "car"];

function point(index: number, radius: number, center: number) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / AXES.length;
  return [center + Math.cos(angle) * radius, center + Math.sin(angle) * radius] as const;
}

function polygon(values: number[], radius: number, center: number) {
  return values.map((v, i) => point(i, (v / 100) * radius, center).join(",")).join(" ");
}

function Radar({ attributes }: { attributes: Attributes }) {
  const size = 200;
  const c = size / 2;
  const r = 70;
  const rings = [1, 0.66, 0.33];
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="mx-auto h-full max-h-[280px] min-h-[110px] w-auto [@media(max-height:620px)]:hidden"
      role="img"
      aria-label={AXES.map((k) => `${ATTRIBUTE_LABELS[k]} ${attributes[k]}`).join(", ")}
    >
      {rings.map((f) => (
        <polygon
          key={f}
          points={polygon(AXES.map(() => f * 100), r, c)}
          fill={f === 1 ? "#0d0d0d" : "none"}
          stroke="#2e2e2e"
          strokeWidth="1.5"
        />
      ))}
      {AXES.map((_, i) => {
        const [x, y] = point(i, r, c);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="#2e2e2e" strokeWidth="1" />;
      })}
      <polygon
        points={polygon(AXES.map((k) => attributes[k]), r, c)}
        style={{ fill: "color-mix(in srgb, var(--primary) 35%, transparent)" }}
        stroke="var(--primary)"
        strokeWidth="3"
        strokeLinejoin="round"
        className="transition-all duration-500 motion-reduce:transition-none"
      />
      {AXES.map((k, i) => {
        const [x, y] = point(i, r + 18, c);
        return (
          <text
            key={k}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="middle"
            className="fill-muted-foreground text-[11.5px] font-bold uppercase"
          >
            {k}
          </text>
        );
      })}
    </svg>
  );
}

export function attributeTrend(career: CareerState) {
  const { timeline } = career;
  const last = timeline.at(-1)?.overall;
  const before = timeline.at(-2)?.overall ?? 62;
  if (last === undefined || last === before) {
    return { text: "ESTÁVEL ■", className: "text-muted-foreground" };
  }
  return last > before
    ? { text: "EM ALTA ▲", className: "text-cream" }
    : { text: "EM QUEDA ▼", className: "text-bad-bright" };
}

/** Atributos (Figma 4:43): radar + barras. */
export function AttributesContent({ career }: { career: CareerState }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Radar attributes={career.attributes} />
      </div>
      <dl className="flex flex-col gap-2">
        {AXES.map((key) => {
          const value = career.attributes[key];
          return (
            <div key={key} title={PERK_TEXT[key](value)} className="grid grid-cols-[96px_1fr_30px] items-center gap-2.5">
              <dt className="text-[13px] font-bold tracking-[0.06em] text-[#c9c5be] uppercase">
                {ATTRIBUTE_LABELS[key]}
              </dt>
              <span className="h-3.5 border-2 border-black bg-ink" aria-hidden>
                <span
                  className={cn(
                    "block h-full transition-[width] duration-500 motion-reduce:transition-none",
                    value >= 80 ? "bg-primary" : "bg-cream",
                  )}
                  style={{ width: `${value}%` }}
                />
              </span>
              <dd className="text-right font-display text-xl leading-none text-cream">{value}</dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
