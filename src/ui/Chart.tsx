/** A drug level over time, drawn as SVG: the line from the student's own
 *  functions, the target range as a band, the doses as ticks, and samples
 *  as dots. Plain and readable at the back of a room. */

import { useId } from "react";

type Pt = [number, number];

export interface ChartProps {
  /** [x, y] pairs, as the API sends them. */
  line?: Pt[];
  dots?: Pt[];
  dashed?: Pt[];
  band?: { low: number; high: number };
  /** A stretch of time to pick out, such as the days a plan is scored on. */
  window?: { from: number; to: number; label: string };
  doses?: number[];
  xLabel?: string;
  yLabel?: string;
  height?: number;
  title: string;
  dark?: boolean;
}

function niceMax(value: number): number {
  if (!(value > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (value <= step * power) return step * power;
  return 10 * power;
}

/** Hours read best in steps of 2, 4, 6, 12 or 24. */
function hourTicks(max: number): number[] {
  const step = max <= 12 ? 2 : max <= 24 ? 4 : max <= 48 ? 6 : max <= 96 ? 12 : 24;
  const out: number[] = [];
  for (let value = 0; value <= max + 1e-9; value += step) out.push(value);
  return out;
}

function ticks(max: number, count: number): number[] {
  const raw = max / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((one) => one * power).find((one) => one >= raw) ?? raw;
  const out: number[] = [];
  for (let value = 0; value <= max + 1e-9; value += step) out.push(Number(value.toFixed(6)));
  return out;
}

export function Chart({ line = [], dots = [], dashed = [], band, window: span, doses = [], xLabel = "hours", yLabel = "mg/L", height = 280, title, dark = false }: ChartProps) {
  const id = useId();
  const width = 640;
  const pad = { left: 48, right: 16, top: 26, bottom: 40 };
  const all = [...line, ...dots, ...dashed];
  const maxX = Math.max(1, ...all.map((p) => p[0]), span?.to ?? 0);
  const maxY = niceMax(Math.max(band ? band.high * 1.15 : 0, ...all.map((p) => p[1])) * 1.08);
  const xTicks = xLabel === "hours" && maxX > 8 ? hourTicks(maxX) : ticks(maxX, 6);
  const yTicks = ticks(maxY, 5);
  const sx = (x: number) => pad.left + (x / maxX) * (width - pad.left - pad.right);
  const sy = (y: number) => height - pad.bottom - (Math.min(y, maxY) / maxY) * (height - pad.top - pad.bottom);
  const path = (points: Pt[]) => points.map((p, index) => `${index ? "L" : "M"}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join("");
  const colors = dark
    ? { axis: "#5d6f91", grid: "#1c2c52", text: "#9fb2cf", line: "#33c5f4", dot: "#ffffff", band: "rgba(31,138,76,0.28)", bandLine: "#3fb470", span: "rgba(51,197,244,0.08)" }
    : { axis: "#8794a6", grid: "#e6eaef", text: "#5a6678", line: "#0d1b33", dot: "#066d94", band: "rgba(31,138,76,0.10)", bandLine: "#1f8a4c", span: "rgba(51,197,244,0.10)" };
  return (
    <figure className="chart" aria-labelledby={`${id}-t`}>
      <figcaption id={`${id}-t`} className="sr-only">{title}</figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title} preserveAspectRatio="xMidYMid meet">
        {span && (
          <g>
            <rect x={sx(span.from)} y={pad.top} width={sx(span.to) - sx(span.from)} height={height - pad.top - pad.bottom} fill={colors.span} />
            <text x={(sx(span.from) + sx(span.to)) / 2} y={pad.top - 8} textAnchor="middle" fontSize="12" fill={colors.text}>{span.label}</text>
          </g>
        )}
        {yTicks.map((value) => (
          <g key={`y${value}`}>
            <line x1={pad.left} x2={width - pad.right} y1={sy(value)} y2={sy(value)} stroke={colors.grid} />
            <text x={pad.left - 8} y={sy(value) + 4} textAnchor="end" fontSize="12" fill={colors.text}>{value}</text>
          </g>
        ))}
        {band && (
          <g>
            <rect x={pad.left} width={width - pad.left - pad.right} y={sy(band.high)} height={sy(band.low) - sy(band.high)} fill={colors.band} />
            <line x1={pad.left} x2={width - pad.right} y1={sy(band.high)} y2={sy(band.high)} stroke={colors.bandLine} strokeDasharray="4 4" strokeOpacity="0.7" />
            <line x1={pad.left} x2={width - pad.right} y1={sy(band.low)} y2={sy(band.low)} stroke={colors.bandLine} strokeDasharray="4 4" strokeOpacity="0.7" />
            <text x={width - pad.right} y={sy(band.high) - 6} textAnchor="end" fontSize="12" fill={colors.bandLine}>target {band.low}–{band.high} mg/L</text>
          </g>
        )}
        {xTicks.map((value) => (
          <text key={`x${value}`} x={sx(value)} y={height - pad.bottom + 18} textAnchor="middle" fontSize="12" fill={colors.text}>{value}</text>
        ))}
        <line x1={pad.left} x2={width - pad.right} y1={height - pad.bottom} y2={height - pad.bottom} stroke={colors.axis} />
        {doses.map((x, index) => (
          <path key={`d${index}`} d={`M${sx(x)},${height - pad.bottom} l-4,7 h8 z`} fill={colors.dot} opacity="0.8" />
        ))}
        <text x={width - pad.right} y={height - 4} textAnchor="end" fontSize="12" fill={colors.text}>{xLabel}</text>
        <text x={pad.left - 8} y={10} textAnchor="end" fontSize="12" fill={colors.text}>{yLabel}</text>
        {line.length > 1 && <path d={path(line)} fill="none" stroke={colors.line} strokeWidth="2.4" strokeLinejoin="round" />}
        {dashed.length > 1 && <path d={path(dashed)} fill="none" stroke={colors.dot} strokeWidth="2" strokeDasharray="5 5" />}
        {dots.map((p, index) => <circle key={`p${index}`} cx={sx(p[0])} cy={sy(p[1])} r="4.5" fill={colors.dot} stroke={dark ? "#0b1530" : "#fff"} strokeWidth="1.5" />)}
      </svg>
    </figure>
  );
}
