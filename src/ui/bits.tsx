/** Small shared pieces: the logo, the ring, icons, and number formatting. */

import type { ReactNode, SVGProps } from "react";

export function Logo({ light = false, className = "" }: { light?: boolean; className?: string }) {
  return (
    <img
      src={light ? "/brand/hakase-ai-light.png" : "/brand/hakase-ai.png"}
      alt="Hakase AI"
      className={`logo ${className}`}
      width={1239}
      height={293}
    />
  );
}

/** The benzene ring from the Hakase site, faint, behind a page. */
export function Ring({ className = "", stroke = "currentColor", width = 10 }: { className?: string; stroke?: string; width?: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 220 240" className={`ring ${className}`} fill="none" stroke={stroke}
         strokeWidth={width} strokeLinejoin="round" strokeLinecap="round">
      <path d="M110 24 193.1 72v96L110 216 26.9 168V72z" />
      <path d="M119.8 54.6 161.7 78.8M161.7 161.2 119.8 185.4M48.5 144.2V95.8" />
    </svg>
  );
}

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const base = (size: number, props: IconProps) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, ...props,
});

export const ArrowRight = ({ size = 16, ...props }: IconProps) => (
  <svg {...base(size, props)} strokeWidth={2.2}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const ArrowLeft = ({ size = 16, ...props }: IconProps) => (
  <svg {...base(size, props)} strokeWidth={2.2}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>);
export const Check = ({ size = 14, ...props }: IconProps) => (
  <svg {...base(size, props)} strokeWidth={3.2}><path d="M5 12.5l4.5 4.5L19 7" /></svg>);
export const Cross = ({ size = 14, ...props }: IconProps) => (
  <svg {...base(size, props)} strokeWidth={3}><path d="M6 6l12 12M18 6 6 18" /></svg>);
export const Play = ({ size = 14, ...props }: IconProps) => (
  <svg {...base(size, props)} fill="currentColor" stroke="none"><path d="M7 4.5v15l12.5-7.5z" /></svg>);
export const Hand = ({ size = 16, ...props }: IconProps) => (
  <svg {...base(size, props)}><path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8a8 8 0 0 0 16 0v-3a2 2 0 0 0-4 0" /></svg>);
export const Lock = ({ size = 15, ...props }: IconProps) => (
  <svg {...base(size, props)}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>);
export const Screen = ({ size = 16, ...props }: IconProps) => (
  <svg {...base(size, props)}><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M12 16v4M8 20h8" /></svg>);
export const Download = ({ size = 16, ...props }: IconProps) => (
  <svg {...base(size, props)}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>);
export const Alert = ({ size = 16, ...props }: IconProps) => (
  <svg {...base(size, props)}><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.01" /></svg>);
export const Copy = ({ size = 14, ...props }: IconProps) => (
  <svg {...base(size, props)}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>);
export const Bulb = ({ size = 15, ...props }: IconProps) => (
  <svg {...base(size, props)}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></svg>);
export const Star = ({ size = 18, filled = true, ...props }: IconProps & { filled?: boolean }) => (
  <svg {...base(size, props)} fill={filled ? "currentColor" : "none"} strokeWidth={1.6}>
    <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
  </svg>);
export const Spinner = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="spin" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
    <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>);

/** **bold** in a sentence, as text and <b>, never as HTML. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return <>{parts.map((part, index) => (part.startsWith("**") && part.endsWith("**")
    ? <b key={index}>{part.slice(2, -2)}</b> : <span key={index}>{part}</span>))}</>;
}

/** A number for people: three significant figures, no trailing zeros. */
export function fmt(value: number | null | undefined, digits = 3): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "–";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1000) return Math.round(value).toLocaleString("en-GB");
  if (abs >= 100) return String(Math.round(value));
  return String(Number(value.toPrecision(digits)));
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function Stars({ count, of = 3, size = 18 }: { count: number; of?: number; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${count} of ${of} stars`}>
      {Array.from({ length: of }, (_, index) => <Star key={index} size={size} filled={index < count} />)}
    </span>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "good" | "warn" | "bad"; children: ReactNode }) {
  return <div className={`notice notice--${tone}`} role={tone === "bad" ? "alert" : "status"}>{children}</div>;
}
