import { newSection } from "@/lib/sectionSchemas";
import type { ThemeConfig, ThemeSection } from "@/types/zellpro";

export interface PresetContext {
  storeName: string;
  categories: { slug: string; name: string }[];
  products: { slug: string; title: string }[];
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  bestFor: string;
  /** Swatches for the picker: [page, brand, dark, accent] */
  swatches: string[];
  settings: Partial<ThemeConfig>;
  sections: (ctx: PresetContext) => ThemeSection[];
}

const firstCat = (ctx: PresetContext, i = 0) => ctx.categories[i]?.slug || "";
const firstProduct = (ctx: PresetContext) => ctx.products[0]?.slug || "";

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "luxe",
    name: "Luxe",
    description: "Elegant serif type, warm gold and deep chocolate bands.",
    bestFor: "Gifting, sweets, jewellery, perfume",
    swatches: ["#FFFFFF", "#C9A46A", "#2A1B14", "#F7F1E8"],
    settings: {
      template_name: "Luxe",
      brand_color: "#C9A46A",
      accent_color: "#B08A4E",
      background_color: "#FFFFFF",
      font_family: "Lora",
      heading_font: "Cormorant Garamond",
      palette: { dark: "#2A1B14", cream: "#F7F1E8", text: "#1F1A17" },
      footer: { scheme: "dark" },
      header: { layout: "logo_center", sticky: true, uppercase_menu: false },
      product_card: { image_ratio: "square", style: "card", text_align: "center", show_quick_add: false },
      corner_style: "rounded",
      page_width: "normal",
    },
    sections: (ctx) => [
      newSection("slideshow", {
        slides: [
          { image_url: "", heading: "The art of gifting", subheading: `Handpicked by ${ctx.storeName}, wrapped with care`, cta_text: "Shop gifts", cta_href: "/products", align: "left" },
          { image_url: "", heading: "Made for every occasion", subheading: "Celebrate with something special", cta_text: "Explore", cta_href: "/products", align: "center" },
        ],
      }),
      newSection("featured_collection", { title: "Signature collection", category_slug: firstCat(ctx), scheme: "light" }),
      newSection("multicolumn", {
        items: [
          { icon: "star", title: "Crafted to perfection", text: "Made in small batches and checked by hand." },
          { icon: "leaf", title: "Finest ingredients", text: "Only natural, premium materials." },
          { icon: "gift", title: "Gift-ready packaging", text: "Beautiful boxes, ready to give." },
        ],
        scheme: "cream",
      }),
      newSection("featured_product", { product_slug: firstProduct(ctx), eyebrow: "Customer favourite", scheme: "light" }),
      newSection("collection_list", { title: "Shop by category", scheme: "light" }),
      newSection("rich_text", {
        eyebrow: "Our story",
        heading: `Welcome to ${ctx.storeName}`,
        body: "Tell your story here: how you started, what you make and why customers love it.",
        cta_text: "Read more",
        cta_href: "/pages/about",
        scheme: "light",
      }),
      newSection("featured_collection", { title: "This month's best sellers", category_slug: "", scheme: "dark" }),
      newSection("faq", { scheme: "light" }),
      newSection("newsletter", { scheme: "cream" }),
    ],
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Black and white, lots of space, product photos front and centre.",
    bestFor: "Fashion, accessories, lifestyle",
    swatches: ["#FFFFFF", "#111111", "#111111", "#F3F3F3"],
    settings: {
      template_name: "Minimal",
      brand_color: "#111111",
      accent_color: "#111111",
      background_color: "#FFFFFF",
      font_family: "Inter",
      heading_font: "Inter",
      palette: { dark: "#111111", cream: "#F3F3F1", text: "#111111" },
      footer: { scheme: "light" },
      header: { layout: "logo_left", sticky: true, uppercase_menu: true },
      product_card: { image_ratio: "portrait", style: "minimal", text_align: "left", show_quick_add: true },
      corner_style: "square",
      page_width: "wide",
    },
    sections: (ctx) => [
      newSection("image_banner", { heading: "New arrivals", subheading: "The season's essentials", cta_text: "Shop now", align: "left", height: "full" }),
      newSection("featured_collection", { title: "Just in", category_slug: "", limit: 8, columns: 4, scheme: "light" }),
      newSection("collection_list", { title: "Shop the edit", style: "overlay", columns: 3, scheme: "light" }),
      newSection("image_with_text", { heading: "Designed to be worn", eyebrow: "The brand", scheme: "cream" }),
      newSection("featured_collection", { title: "Best sellers", category_slug: firstCat(ctx), limit: 4, scheme: "light" }),
      newSection("newsletter", { scheme: "dark" }),
    ],
  },
  {
    id: "fresh",
    name: "Fresh",
    description: "Bright, friendly colours with soft rounded shapes.",
    bestFor: "Beauty, skincare, food, kids",
    swatches: ["#FFFBF5", "#E85D4A", "#1F3D36", "#FCE9DF"],
    settings: {
      template_name: "Fresh",
      brand_color: "#E85D4A",
      accent_color: "#2F9E77",
      background_color: "#FFFBF5",
      font_family: "Outfit",
      heading_font: "Outfit",
      palette: { dark: "#1F3D36", cream: "#FCE9DF", text: "#1F2A2A" },
      footer: { scheme: "cream" },
      header: { layout: "logo_left", sticky: true, uppercase_menu: false },
      product_card: { image_ratio: "square", style: "card", text_align: "left", show_quick_add: true },
      corner_style: "pill",
      page_width: "normal",
    },
    sections: (ctx) => [
      newSection("slideshow", {
        height: "md",
        overlay: 20,
        slides: [
          { image_url: "", heading: "Feel-good favourites", subheading: "Clean, simple, made for you", cta_text: "Shop now", cta_href: "/products", align: "left" },
        ],
        scheme: "cream",
      }),
      newSection("multicolumn", {
        items: [
          { icon: "leaf", title: "Natural", text: "Thoughtfully sourced ingredients." },
          { icon: "heart", title: "Loved by customers", text: "Made with care in small batches." },
          { icon: "truck", title: "Fast delivery", text: "Tracked across India." },
          { icon: "refresh", title: "Easy returns", text: "Hassle-free within 7 days." },
        ],
      }),
      newSection("featured_collection", { title: "Bestsellers", category_slug: "", scheme: "default" }),
      newSection("image_with_text", { heading: `Why ${ctx.storeName}?`, eyebrow: "Our promise", image_position: "right", scheme: "cream" }),
      newSection("collection_list", { title: "Shop by need" }),
      newSection("faq", {}),
      newSection("newsletter", { scheme: "brand" }),
    ],
  },
  {
    id: "bold",
    name: "Bold",
    description: "Big type, sharp edges and a dark, confident look.",
    bestFor: "Streetwear, sneakers, gadgets",
    swatches: ["#F4F4F2", "#111111", "#111111", "#D7F94A"],
    settings: {
      template_name: "Bold",
      brand_color: "#111111",
      accent_color: "#7A8C00",
      background_color: "#F4F4F2",
      font_family: "Space Grotesk",
      heading_font: "Space Grotesk",
      palette: { dark: "#111111", cream: "#D7F94A", text: "#111111" },
      footer: { scheme: "dark" },
      header: { layout: "logo_left", sticky: true, uppercase_menu: true },
      product_card: { image_ratio: "portrait", style: "card", text_align: "left", show_quick_add: true },
      corner_style: "square",
      page_width: "wide",
    },
    sections: (ctx) => [
      newSection("image_banner", { heading: "DROP 01 IS LIVE", subheading: "Limited pieces. Once they're gone, they're gone.", cta_text: "Shop the drop", align: "left", height: "full", overlay: 40 }),
      newSection("featured_collection", { title: "New drop", category_slug: firstCat(ctx), limit: 8, columns: 4, scheme: "default" }),
      newSection("rich_text", { heading: "MADE DIFFERENT.", body: "Say what your brand stands for in one bold line.", align: "left", scheme: "cream" }),
      newSection("collection_list", { title: "Categories", style: "overlay", columns: 2, scheme: "dark" }),
      newSection("featured_product", { product_slug: firstProduct(ctx), eyebrow: "Spotlight" }),
      newSection("newsletter", { title: "GET EARLY ACCESS", scheme: "dark" }),
    ],
  },
  {
    id: "classic",
    name: "Classic",
    description: "Zellpro's original clean layout with a full catalogue on the home page.",
    bestFor: "Any store, large catalogues",
    swatches: ["#FAFAF8", "#162338", "#162338", "#04CE78"],
    settings: {
      template_name: "Classic",
      brand_color: "#162338",
      accent_color: "#04CE78",
      background_color: "#FAFAF8",
      font_family: "Plus Jakarta Sans",
      heading_font: "Plus Jakarta Sans",
      palette: { dark: "#162338", cream: "#F1EFE8", text: "#162338" },
      footer: { scheme: "light" },
      header: { layout: "logo_left", sticky: true, uppercase_menu: true },
      product_card: { image_ratio: "square", style: "card", text_align: "left", show_quick_add: true },
      corner_style: "rounded",
      page_width: "normal",
    },
    sections: () => [
      newSection("hero_banner", { headline: "Crafted for everyday quality", subheadline: "Shop our curated collection with fast, tracked delivery across India.", cta_text: "Shop Now" }),
      newSection("product_grid", { title: "Featured Products" }),
      newSection("trust_badges"),
    ],
  },
];

export function presetById(id: string | undefined): ThemePreset | undefined {
  return THEME_PRESETS.find((p) => p.id === id);
}
