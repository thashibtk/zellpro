/** Fonts sellers can pick for their storefront (all free Google Fonts). */
export const STORE_FONTS: { name: string; fallback: string }[] = [
  { name: "Plus Jakarta Sans", fallback: "sans-serif" },
  { name: "Inter", fallback: "sans-serif" },
  { name: "Poppins", fallback: "sans-serif" },
  { name: "Montserrat", fallback: "sans-serif" },
  { name: "DM Sans", fallback: "sans-serif" },
  { name: "Manrope", fallback: "sans-serif" },
  { name: "Nunito", fallback: "sans-serif" },
  { name: "Outfit", fallback: "sans-serif" },
  { name: "Playfair Display", fallback: "serif" },
  { name: "Lora", fallback: "serif" },
  { name: "Cormorant Garamond", fallback: "serif" },
  { name: "Space Grotesk", fallback: "sans-serif" },
];

export function fontFallback(name: string): string {
  return STORE_FONTS.find((f) => f.name === name)?.fallback || "sans-serif";
}

/** Google Fonts stylesheet URL for the given families (400–700 weights: every font in the list has these). Unknown names are ignored. */
export function googleFontHref(names: string[]): string {
  const known = names.filter((n) => STORE_FONTS.some((f) => f.name === n));
  const families = known.map((n) => `family=${encodeURIComponent(n).replace(/%20/g, "+")}:wght@400;500;600;700`);
  return `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap`;
}
