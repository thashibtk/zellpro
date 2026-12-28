import type { ThemeConfig } from "@/types/zellpro";

export type SchemeName = "default" | "light" | "cream" | "dark" | "brand";

export interface SchemeColors {
  bg: string;
  text: string;
  muted: string;
  border: string;
  buttonBg: string;
  buttonText: string;
  cardBg: string;
}

/** Black or white, whichever reads better on the given colour. */
export function readableOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || "").trim());
  if (!m) return "#FFFFFF";
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#141414" : "#FFFFFF";
}

function withAlpha(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || "").trim());
  if (!m) return `rgba(0,0,0,${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Colours for a section's colour scheme, derived from the theme. */
export function schemeColors(theme: ThemeConfig | undefined, scheme: string | undefined): SchemeColors {
  const brand = theme?.brand_color || "#162338";
  const text = theme?.palette?.text || "#162338";
  const page = theme?.background_color || "#FAFAF8";
  const cream = theme?.palette?.cream || "#F6F1E9";
  const dark = theme?.palette?.dark || "#141414";
  const onBrand = readableOn(brand);
  switch (scheme as SchemeName) {
    case "light":
      return { bg: "#FFFFFF", text, muted: withAlpha(text, 0.62), border: withAlpha(text, 0.1), buttonBg: brand, buttonText: onBrand, cardBg: page };
    case "cream":
      return { bg: cream, text, muted: withAlpha(text, 0.65), border: withAlpha(text, 0.12), buttonBg: brand, buttonText: onBrand, cardBg: "#FFFFFF" };
    case "dark": {
      const onDark = readableOn(dark);
      const btnBg = readableOn(brand) === "#FFFFFF" && brand.toLowerCase() === dark.toLowerCase() ? "#FFFFFF" : brand;
      return { bg: dark, text: onDark, muted: withAlpha(onDark === "#FFFFFF" ? "#FFFFFF" : "#141414", 0.7), border: withAlpha(onDark === "#FFFFFF" ? "#FFFFFF" : "#141414", 0.15), buttonBg: btnBg, buttonText: readableOn(btnBg), cardBg: withAlpha("#FFFFFF", 0.06) };
    }
    case "brand": {
      const inverse = onBrand === "#FFFFFF" ? "#FFFFFF" : "#141414";
      return { bg: brand, text: onBrand, muted: withAlpha(inverse, 0.78), border: withAlpha(inverse, 0.2), buttonBg: inverse, buttonText: brand, cardBg: withAlpha(inverse, 0.08) };
    }
    default:
      return { bg: page, text, muted: withAlpha(text, 0.62), border: withAlpha(text, 0.1), buttonBg: brand, buttonText: onBrand, cardBg: "#FFFFFF" };
  }
}

export const PADDING_CLASS: Record<string, string> = {
  sm: "py-8 sm:py-10",
  md: "py-12 sm:py-16",
  lg: "py-16 sm:py-24",
};

export const WIDTH_CLASS: Record<string, string> = {
  narrow: "max-w-5xl",
  normal: "max-w-6xl",
  wide: "max-w-7xl",
};

/** Only allow http(s) and site-relative image URLs. */
export function safeImageUrl(url: unknown): string {
  const u = String(url || "").trim();
  return /^(https?:\/\/|\/)/i.test(u) ? u : "";
}

/**
 * Images chosen in the editor can carry a focus point in the URL fragment ("…/photo.webp#focus=30,60").
 * The fragment is never sent to the server; it only tells the page which part of the photo to keep in view.
 */
export function imageFocus(url: unknown): { src: string; position?: string } {
  const src = safeImageUrl(url);
  const m = src.match(/#focus=(\d{1,3}(?:\.\d+)?),(\d{1,3}(?:\.\d+)?)$/);
  if (!m) return { src };
  const x = Math.min(100, Number(m[1]));
  const y = Math.min(100, Number(m[2]));
  return { src, position: `${x}% ${y}%` };
}

export function withFocus(url: string, x: number, y: number): string {
  const base = url.replace(/#.*$/, "");
  return `${base}#focus=${Math.round(x)},${Math.round(y)}`;
}

export function stripFocus(url: string): string {
  return url.replace(/#.*$/, "");
}

/** YouTube watch/share/shorts URL → privacy-friendly embed URL, or "" if it isn't one. */
/** A direct video file (.mp4 / .webm / .mov) that can play in a <video> tag, or "" when the link is not one. */
export function videoFileUrl(url: unknown): string {
  const u = safeImageUrl(url);
  return /\.(mp4|webm|mov)(\?[^#]*)?(#.*)?$/i.test(u) ? u : "";
}

export function youtubeEmbed(url: unknown): string {
  const u = String(url || "").trim();
  const m =
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(u);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0` : "";
}
