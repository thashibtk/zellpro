import type { ThemeSection } from "@/types/zellpro";

/* ------------------------------------------------------------------ */
/* Field types the visual editor knows how to render                   */
/* ------------------------------------------------------------------ */

export type Option = { value: string; label: string };

export type Field =
  | { key: string; label: string; type: "text"; placeholder?: string; max?: number; hint?: string }
  | { key: string; label: string; type: "textarea"; placeholder?: string; max?: number; hint?: string; rows?: number }
  | { key: string; label: string; type: "select"; options: Option[]; hint?: string }
  | { key: string; label: string; type: "segmented"; options: Option[]; hint?: string }
  | { key: string; label: string; type: "toggle"; hint?: string }
  | { key: string; label: string; type: "range"; min: number; max: number; step?: number; unit?: string; hint?: string }
  | { key: string; label: string; type: "image"; hint?: string }
  | { key: string; label: string; type: "video"; hint?: string; allowYoutube?: boolean }
  | { key: string; label: string; type: "link"; placeholder?: string; hint?: string }
  | { key: string; label: string; type: "category"; allowAll?: boolean; hint?: string }
  | { key: string; label: string; type: "product"; hint?: string }
  | { key: string; label: string; type: "icon"; hint?: string }
  | {
      key: string;
      label: string;
      type: "list";
      itemLabel: string;
      itemTitleKey: string;
      fields: Field[];
      newItem: Record<string, unknown>;
      max: number;
      hint?: string;
    };

export const SCHEME_OPTIONS: Option[] = [
  { value: "default", label: "Page" },
  { value: "light", label: "White" },
  { value: "cream", label: "Cream" },
  { value: "dark", label: "Dark" },
  { value: "brand", label: "Brand" },
];

const COMMON: Field[] = [
  { key: "scheme", label: "Colour scheme", type: "segmented", options: SCHEME_OPTIONS },
  {
    key: "padding",
    label: "Spacing",
    type: "segmented",
    options: [
      { value: "sm", label: "Small" },
      { value: "md", label: "Medium" },
      { value: "lg", label: "Large" },
    ],
  },
];

export const ICON_OPTIONS: Option[] = [
  { value: "star", label: "Star" },
  { value: "sparkles", label: "Sparkles" },
  { value: "leaf", label: "Leaf" },
  { value: "heart", label: "Heart" },
  { value: "gift", label: "Gift" },
  { value: "truck", label: "Delivery" },
  { value: "shield", label: "Shield" },
  { value: "award", label: "Award" },
  { value: "package", label: "Package" },
  { value: "map-pin", label: "Location" },
  { value: "clock", label: "Clock" },
  { value: "smile", label: "Smile" },
  { value: "rupee", label: "Price" },
  { value: "refresh", label: "Returns" },
];

const ALIGN: Option[] = [
  { value: "left", label: "Left" },
  { value: "center", label: "Centre" },
  { value: "right", label: "Right" },
];

const HEIGHT: Option[] = [
  { value: "sm", label: "Small" },
  { value: "md", label: "Medium" },
  { value: "lg", label: "Large" },
  { value: "full", label: "Full screen" },
];

/* ------------------------------------------------------------------ */
/* Section library                                                     */
/* ------------------------------------------------------------------ */

export interface SectionSchema {
  type: string;
  label: string;
  description: string;
  icon: string; // lucide icon key, resolved in the editor
  category: "Banners" | "Products" | "Story" | "Trust" | "Engage";
  fields: Field[];
  defaults: Record<string, unknown>;
}

export const SECTION_SCHEMAS: SectionSchema[] = [
  {
    type: "slideshow",
    label: "Slideshow",
    description: "Full-width photos that slide, each with a heading and button",
    icon: "images",
    category: "Banners",
    defaults: {
      height: "lg",
      autoplay: 6,
      overlay: 30,
      slides: [
        { image_url: "", heading: "Crafted with care", subheading: "Discover our latest collection", cta_text: "Shop now", cta_href: "/products", align: "left" },
        { image_url: "", heading: "Gifts they'll remember", subheading: "Beautifully packed, delivered across India", cta_text: "Explore gifts", cta_href: "/products", align: "center" },
      ],
      scheme: "dark",
      padding: "sm",
    },
    fields: [
      {
        key: "slides",
        label: "Slides",
        type: "list",
        itemLabel: "Slide",
        itemTitleKey: "heading",
        max: 6,
        newItem: { image_url: "", heading: "New slide", subheading: "", cta_text: "Shop now", cta_href: "/products", align: "left" },
        fields: [
          { key: "image_url", label: "Image", type: "image", hint: "Wide photo, at least 1920×900 px" },
          { key: "video_url", label: "Background video (optional)", type: "video", hint: "Plays silently on a loop. The image above shows while it loads." },
          { key: "heading", label: "Heading", type: "text", max: 80 },
          { key: "subheading", label: "Text", type: "textarea", max: 200, rows: 2 },
          { key: "cta_text", label: "Button text", type: "text", max: 30 },
          { key: "cta_href", label: "Button link", type: "link" },
          { key: "align", label: "Text position", type: "segmented", options: ALIGN },
        ],
      },
      { key: "height", label: "Height", type: "segmented", options: HEIGHT },
      { key: "overlay", label: "Darken photos", type: "range", min: 0, max: 70, step: 5, unit: "%", hint: "Makes white text easier to read" },
      { key: "autoplay", label: "Change slide every", type: "range", min: 0, max: 12, step: 1, unit: " sec", hint: "0 = don't change automatically" },
    ],
  },
  {
    type: "image_banner",
    label: "Image banner",
    description: "One big photo with a heading and button on top",
    icon: "image",
    category: "Banners",
    defaults: {
      image_url: "",
      heading: "New season is here",
      subheading: "Fresh designs, made to last",
      cta_text: "Shop the collection",
      cta_href: "/products",
      align: "center",
      height: "lg",
      overlay: 30,
      scheme: "dark",
      padding: "sm",
    },
    fields: [
      { key: "image_url", label: "Image", type: "image", hint: "Wide photo, at least 1920×900 px" },
      { key: "video_url", label: "Background video (optional)", type: "video", hint: "Plays silently on a loop. The image above shows while it loads." },
      { key: "heading", label: "Heading", type: "text", max: 80 },
      { key: "subheading", label: "Text", type: "textarea", max: 200, rows: 2 },
      { key: "cta_text", label: "Button text", type: "text", max: 30 },
      { key: "cta_href", label: "Button link", type: "link" },
      { key: "align", label: "Text position", type: "segmented", options: ALIGN },
      { key: "height", label: "Height", type: "segmented", options: HEIGHT },
      { key: "overlay", label: "Darken photo", type: "range", min: 0, max: 70, step: 5, unit: "%" },
    ],
  },
  {
    type: "video_banner",
    label: "Video banner",
    description: "A full-width video playing silently behind your heading",
    icon: "play",
    category: "Banners",
    defaults: {
      video_url: "",
      image_url: "",
      heading: "See it in motion",
      subheading: "Made by hand, made to last",
      cta_text: "Shop now",
      cta_href: "/products",
      align: "center",
      height: "full",
      overlay: 40,
      scheme: "dark",
      padding: "sm",
    },
    fields: [
      { key: "video_url", label: "Video", type: "video", hint: "Upload a short clip (10–30 sec). Smaller files load faster on phones." },
      { key: "image_url", label: "Cover image", type: "image", hint: "Shown while the video loads, and to visitors who turn off motion" },
      { key: "heading", label: "Heading", type: "text", max: 80 },
      { key: "subheading", label: "Text", type: "textarea", max: 200, rows: 2 },
      { key: "cta_text", label: "Button text", type: "text", max: 30 },
      { key: "cta_href", label: "Button link", type: "link" },
      { key: "align", label: "Text position", type: "segmented", options: ALIGN },
      { key: "height", label: "Height", type: "segmented", options: HEIGHT },
      { key: "overlay", label: "Darken video", type: "range", min: 0, max: 70, step: 5, unit: "%", hint: "Makes white text easier to read" },
    ],
  },
  {
    type: "hero_banner",
    label: "Classic hero",
    description: "Headline, text and buttons next to a featured product",
    icon: "layout",
    category: "Banners",
    defaults: { headline: "Crafted for everyday quality", subheadline: "Shop our curated collection.", cta_text: "Shop Now" },
    fields: [
      { key: "headline", label: "Heading", type: "text", max: 80 },
      { key: "subheadline", label: "Text", type: "textarea", max: 200, rows: 2 },
      { key: "cta_text", label: "Button text", type: "text", max: 30 },
    ],
  },
  {
    type: "featured_collection",
    label: "Featured collection",
    description: "A row of products from one category (or your newest)",
    icon: "shopping-bag",
    category: "Products",
    defaults: { title: "Best sellers", subtitle: "", category_slug: "", limit: 4, columns: 4, show_view_all: true, scheme: "default", padding: "md" },
    fields: [
      { key: "title", label: "Heading", type: "text", max: 60 },
      { key: "subtitle", label: "Text", type: "text", max: 140 },
      { key: "category_slug", label: "Products from", type: "category", allowAll: true },
      { key: "limit", label: "Products to show", type: "range", min: 2, max: 12, step: 1 },
      { key: "columns", label: "Per row (desktop)", type: "segmented", options: [{ value: "2", label: "2" }, { value: "3", label: "3" }, { value: "4", label: "4" }] },
      { key: "show_view_all", label: "Show “View all” button", type: "toggle" },
    ],
  },
  {
    type: "product_grid",
    label: "Full catalogue",
    description: "Every product with category filters, search and sorting",
    icon: "grid",
    category: "Products",
    defaults: { title: "Shop all" },
    fields: [{ key: "title", label: "Heading", type: "text", max: 60 }],
  },
  {
    type: "collection_list",
    label: "Shop by category",
    description: "Photo cards that link to your categories",
    icon: "folder",
    category: "Products",
    defaults: { title: "Shop by category", columns: 3, style: "card", items: [], scheme: "default", padding: "md" },
    fields: [
      { key: "title", label: "Heading", type: "text", max: 60 },
      { key: "style", label: "Card style", type: "segmented", options: [{ value: "card", label: "Label below" }, { value: "overlay", label: "Label on photo" }] },
      { key: "columns", label: "Per row (desktop)", type: "segmented", options: [{ value: "2", label: "2" }, { value: "3", label: "3" }, { value: "4", label: "4" }] },
      {
        key: "items",
        label: "Categories",
        type: "list",
        itemLabel: "Category",
        itemTitleKey: "label",
        max: 8,
        hint: "Leave empty to show all your categories automatically.",
        newItem: { category_slug: "", image_url: "", label: "" },
        fields: [
          { key: "category_slug", label: "Category", type: "category" },
          { key: "label", label: "Label (optional)", type: "text", max: 40 },
          { key: "image_url", label: "Image (optional)", type: "image", hint: "Uses the category image if empty" },
        ],
      },
    ],
  },
  {
    type: "featured_product",
    label: "Featured product",
    description: "One product with photos, price and Add to Bag",
    icon: "star",
    category: "Products",
    defaults: { product_slug: "", eyebrow: "Featured", scheme: "default", padding: "md" },
    fields: [
      { key: "product_slug", label: "Product", type: "product" },
      { key: "eyebrow", label: "Small label above", type: "text", max: 30 },
    ],
  },
  {
    type: "image_with_text",
    label: "Image with text",
    description: "A photo next to a short story and button",
    icon: "columns",
    category: "Story",
    defaults: {
      image_url: "",
      eyebrow: "Our story",
      heading: "Made by hand, made to last",
      body: "Tell customers what makes your products special: where they come from, who makes them and why you care.",
      cta_text: "About us",
      cta_href: "/pages/about",
      image_position: "left",
      scheme: "cream",
      padding: "lg",
    },
    fields: [
      { key: "image_url", label: "Image", type: "image" },
      { key: "image_position", label: "Image on the", type: "segmented", options: [{ value: "left", label: "Left" }, { value: "right", label: "Right" }] },
      { key: "eyebrow", label: "Small label", type: "text", max: 40 },
      { key: "heading", label: "Heading", type: "text", max: 80 },
      { key: "body", label: "Text", type: "textarea", max: 800, rows: 4 },
      { key: "cta_text", label: "Button text", type: "text", max: 30 },
      { key: "cta_href", label: "Button link", type: "link" },
    ],
  },
  {
    type: "rich_text",
    label: "Rich text",
    description: "A heading and paragraph, great for your brand story",
    icon: "type",
    category: "Story",
    defaults: {
      eyebrow: "",
      heading: "Talk about your brand",
      body: "Share what your store is about, what makes it different, and why customers love it.",
      cta_text: "",
      cta_href: "",
      align: "center",
      scheme: "default",
      padding: "lg",
    },
    fields: [
      { key: "eyebrow", label: "Small label", type: "text", max: 40 },
      { key: "heading", label: "Heading", type: "text", max: 100 },
      { key: "body", label: "Text", type: "textarea", max: 2000, rows: 6, hint: "Leave a blank line between paragraphs." },
      { key: "align", label: "Alignment", type: "segmented", options: [{ value: "left", label: "Left" }, { value: "center", label: "Centre" }] },
      { key: "cta_text", label: "Button text (optional)", type: "text", max: 30 },
      { key: "cta_href", label: "Button link", type: "link" },
    ],
  },
  {
    type: "multicolumn",
    label: "Icons & values",
    description: "Short points with icons, like “Handmade · Natural · Fast delivery”",
    icon: "sparkles",
    category: "Trust",
    defaults: {
      title: "",
      items: [
        { icon: "sparkles", title: "Crafted with care", text: "Every piece is made and checked by hand." },
        { icon: "leaf", title: "Quality materials", text: "Only materials we'd use ourselves." },
        { icon: "truck", title: "Delivered across India", text: "Tracked shipping with WhatsApp updates." },
      ],
      scheme: "default",
      padding: "md",
    },
    fields: [
      { key: "title", label: "Heading (optional)", type: "text", max: 60 },
      {
        key: "items",
        label: "Columns",
        type: "list",
        itemLabel: "Column",
        itemTitleKey: "title",
        max: 6,
        newItem: { icon: "star", title: "New point", text: "" },
        fields: [
          { key: "icon", label: "Icon", type: "icon" },
          { key: "title", label: "Title", type: "text", max: 50 },
          { key: "text", label: "Text", type: "textarea", max: 200, rows: 2 },
        ],
      },
    ],
  },
  {
    type: "trust_badges",
    label: "Trust badges",
    description: "A strip of short promises: shipping, COD, secure checkout",
    icon: "shield",
    category: "Trust",
    defaults: {
      items: [
        { title: "Fast Shipping", subtitle: "Tracked delivery with WhatsApp updates" },
        { title: "Cash on Delivery", subtitle: "Pay when your order arrives" },
        { title: "Secure Checkout", subtitle: "UPI, cards & netbanking" },
      ],
    },
    fields: [
      {
        key: "items",
        label: "Badges",
        type: "list",
        itemLabel: "Badge",
        itemTitleKey: "title",
        max: 4,
        newItem: { title: "New badge", subtitle: "" },
        fields: [
          { key: "title", label: "Title", type: "text", max: 40 },
          { key: "subtitle", label: "Text", type: "text", max: 60 },
        ],
      },
    ],
  },
  {
    type: "testimonials",
    label: "Testimonials",
    description: "Quotes from your real customers",
    icon: "quote",
    category: "Trust",
    defaults: { title: "What our customers say", items: [], scheme: "cream", padding: "lg" },
    fields: [
      { key: "title", label: "Heading", type: "text", max: 60 },
      {
        key: "items",
        label: "Quotes",
        type: "list",
        itemLabel: "Quote",
        itemTitleKey: "name",
        max: 9,
        hint: "Only add real reviews from real customers.",
        newItem: { quote: "", name: "", detail: "" },
        fields: [
          { key: "quote", label: "What they said", type: "textarea", max: 400, rows: 3 },
          { key: "name", label: "Name", type: "text", max: 40 },
          { key: "detail", label: "Detail (optional)", type: "text", max: 40, placeholder: "e.g. Kochi · Bought the hoodie" },
        ],
      },
    ],
  },
  {
    type: "video",
    label: "Video",
    description: "A YouTube video or your own video file, e.g. how your products are made",
    icon: "play",
    category: "Story",
    defaults: { title: "", subtitle: "", video_url: "", poster_url: "", autoplay: true, caption: "", scheme: "default", padding: "md" },
    fields: [
      { key: "title", label: "Heading (optional)", type: "text", max: 60 },
      { key: "subtitle", label: "Text under heading (optional)", type: "text", max: 140 },
      { key: "video_url", label: "Video", type: "video", allowYoutube: true, hint: "Upload a video, or paste a YouTube link" },
      { key: "poster_url", label: "Cover image (video files only)", type: "image" },
      { key: "autoplay", label: "Play silently on a loop (video files only)", type: "toggle", hint: "Turn off to show play controls instead" },
      { key: "caption", label: "Caption (optional)", type: "text", max: 140 },
    ],
  },
  {
    type: "faq",
    label: "FAQ",
    description: "Questions and answers that open and close",
    icon: "help",
    category: "Engage",
    defaults: {
      title: "Frequently asked questions",
      items: [
        { q: "How long does delivery take?", a: "Most orders arrive within 3–7 working days after dispatch." },
        { q: "Do you offer Cash on Delivery?", a: "Yes, Cash on Delivery is available on most orders." },
      ],
      scheme: "default",
      padding: "md",
    },
    fields: [
      { key: "title", label: "Heading", type: "text", max: 60 },
      {
        key: "items",
        label: "Questions",
        type: "list",
        itemLabel: "Question",
        itemTitleKey: "q",
        max: 15,
        newItem: { q: "New question", a: "" },
        fields: [
          { key: "q", label: "Question", type: "text", max: 120 },
          { key: "a", label: "Answer", type: "textarea", max: 600, rows: 3 },
        ],
      },
    ],
  },
  {
    type: "logo_list",
    label: "Logo list",
    description: "Logos of press, partners or marketplaces you sell on",
    icon: "badge",
    category: "Trust",
    defaults: { title: "As featured in", items: [], scheme: "default", padding: "sm" },
    fields: [
      { key: "title", label: "Heading", type: "text", max: 60 },
      {
        key: "items",
        label: "Logos",
        type: "list",
        itemLabel: "Logo",
        itemTitleKey: "alt",
        max: 10,
        newItem: { image_url: "", alt: "" },
        fields: [
          { key: "image_url", label: "Logo image", type: "image" },
          { key: "alt", label: "Name", type: "text", max: 40 },
        ],
      },
    ],
  },
  {
    type: "newsletter",
    label: "WhatsApp signup",
    description: "Invite shoppers to get offers on WhatsApp",
    icon: "message",
    category: "Engage",
    defaults: {
      title: "Be the first to know",
      text: "New drops, restocks and offers, straight to your WhatsApp.",
      button_text: "Join on WhatsApp",
      scheme: "brand",
      padding: "lg",
    },
    fields: [
      { key: "title", label: "Heading", type: "text", max: 60 },
      { key: "text", label: "Text", type: "textarea", max: 200, rows: 2 },
      { key: "button_text", label: "Button text", type: "text", max: 30, hint: "Opens a WhatsApp chat with your store number (set in Social Links)." },
    ],
  },
];

export function schemaFor(type: string): SectionSchema | undefined {
  return SECTION_SCHEMAS.find((s) => s.type === type);
}

export function fieldsFor(type: string): Field[] {
  const schema = schemaFor(type);
  if (!schema) return [];
  // The classic sections keep their own fixed look.
  const legacy = ["hero_banner", "product_grid", "trust_badges"].includes(type);
  return legacy ? schema.fields : [...schema.fields, ...COMMON];
}

export const newSectionId = () => `s-${Math.random().toString(36).slice(2, 9)}`;

export function newSection(type: string, overrides: Record<string, unknown> = {}): ThemeSection {
  const schema = schemaFor(type);
  return {
    id: newSectionId(),
    type,
    enabled: true,
    props: { ...(schema ? JSON.parse(JSON.stringify(schema.defaults)) : {}), ...overrides },
  };
}
