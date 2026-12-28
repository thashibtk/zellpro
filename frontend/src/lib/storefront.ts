import type { NavLink, Product, ProductVariant, PublicCategory, Store, StorePage } from "@/types/zellpro";

/* ---------------- links ---------------- */

/**
 * Turn a store path ("/", "/products/tee", "/pages/about") into a URL that works for this
 * storefront. External https:// links are returned unchanged; anything else unsafe becomes "#".
 */
export function storeHref(hostOrSlug: string, href: string): string {
  const h = (href || "").trim();
  if (/^https?:\/\//i.test(h)) return h;
  if (h.startsWith("#")) return h;
  if (!h.startsWith("/")) return "#";
  const base = `/sites/${encodeURIComponent(hostOrSlug)}`;
  return h === "/" ? base : `${base}${h}`;
}

export const isExternalHref = (href: string) => /^https?:\/\//i.test(href || "");

/* ---------------- menus ---------------- */

export function defaultHeaderNav(categories: PublicCategory[]): NavLink[] {
  return [
    { id: "shop", label: "Shop", href: "/products" },
    ...categories.slice(0, 3).map((c) => ({ id: `cat-${c.slug}`, label: c.name, href: `/categories/${c.slug}` })),
    { id: "track", label: "Track Order", href: "/track" },
  ];
}

/** Menu links the seller can pick from in the Navigation editor. */
export function linkSuggestions(categories: PublicCategory[], pages: StorePage[]): NavLink[] {
  return [
    { id: "home", label: "Home", href: "/" },
    { id: "shop", label: "All Products", href: "/products" },
    ...categories.map((c) => ({ id: `cat-${c.slug}`, label: c.name, href: `/categories/${c.slug}` })),
    ...pages.filter((p) => p.enabled).map((p) => ({ id: `page-${p.slug}`, label: p.title, href: `/pages/${p.slug}` })),
    { id: "track", label: "Track Order", href: "/track" },
  ];
}

/* ---------------- cart (kept in the browser per store) ---------------- */

export interface StoredCartLine {
  productId: number;
  variantId: number | null;
  quantity: number;
}

export interface CartLine {
  key: string;
  product: Product;
  variant: ProductVariant | null;
  unitPrice: number;
  quantity: number;
}

const cartKey = (slug: string) => `zellpro_cart_${slug}`;

export function loadCart(slug: string, products: Product[]): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(cartKey(slug)) || "[]") as StoredCartLine[];
    return raw.flatMap((l) => {
      const product = products.find((p) => p.id === l.productId);
      if (!product || l.quantity < 1) return [];
      const variant = l.variantId ? product.variants.find((v) => v.id === l.variantId) || null : null;
      if (l.variantId && !variant) return [];
      return [
        {
          key: `${product.id}-${variant?.id ?? "base"}`,
          product,
          variant,
          unitPrice: Number(variant ? variant.price : product.base_price),
          quantity: Math.min(100, l.quantity),
        },
      ];
    });
  } catch {
    return [];
  }
}

export function saveCart(slug: string, lines: CartLine[]) {
  if (typeof window === "undefined") return;
  const stored: StoredCartLine[] = lines.map((l) => ({ productId: l.product.id, variantId: l.variant?.id ?? null, quantity: l.quantity }));
  localStorage.setItem(cartKey(slug), JSON.stringify(stored));
}

/* ---------------- pages ---------------- */

export const PAGE_KINDS: { kind: NonNullable<StorePage["kind"]>; title: string; slug: string; description: string }[] = [
  { kind: "about", title: "About Us", slug: "about", description: "Your story and what makes your products special" },
  { kind: "contact", title: "Contact Us", slug: "contact", description: "How customers can reach you" },
  { kind: "shipping", title: "Shipping Policy", slug: "shipping-policy", description: "Delivery times, charges and areas" },
  { kind: "returns", title: "Return & Refund Policy", slug: "refund-policy", description: "Returns, exchanges and refunds" },
  { kind: "privacy", title: "Privacy Policy", slug: "privacy-policy", description: "What customer data you collect and why" },
  { kind: "terms", title: "Terms & Conditions", slug: "terms", description: "Rules for using your store" },
];

/**
 * Starter text for a page, filled with the store's details. Sellers must review it: it is a
 * template, not legal advice.
 */
export function pageTemplate(kind: NonNullable<StorePage["kind"]>, store: Store): string {
  const name = store.name;
  const email = store.support_email || "[your email]";
  const phone = store.support_phone || "[your phone]";
  const city = store.pickup_city ? `${store.pickup_city}${store.pickup_state ? `, ${store.pickup_state}` : ""}` : "[your city]";
  const ship = Number(store.flat_shipping_fee || 0);
  switch (kind) {
    case "about":
      return `## Welcome to ${name}\n\nTell your customers who you are, how you started and what makes your products special.\n\n## What we believe in\n\n- Quality products we use ourselves\n- Honest prices\n- Friendly support on WhatsApp\n\nWe ship from ${city} to customers across India.`;
    case "contact":
      return `We'd love to hear from you.\n\n## Get in touch\n\n- Phone / WhatsApp: ${phone}\n- Email: ${email}\n- Based in: ${city}\n\nWe usually reply within one working day.`;
    case "shipping":
      return `## Delivery areas\n\nWe deliver across India through trusted courier partners.\n\n## Processing time\n\nOrders are packed and dispatched within 1–3 working days of confirmation.\n\n## Delivery time\n\nMost orders arrive within 3–7 working days after dispatch, depending on your pin code.\n\n## Shipping charges\n\n${ship > 0 ? `A flat shipping fee of ₹${ship} applies to every order.` : "Shipping is free on all orders."}\n\n## Tracking\n\nYou will receive your tracking number on WhatsApp once your order ships. You can also track it on our Track Order page.\n\nQuestions? Contact us at ${email} or ${phone}.`;
    case "returns":
      return `## Returns\n\nIf you are not happy with your order, contact us within 7 days of delivery. Items must be unused, with original tags and packaging.\n\n## Damaged or wrong items\n\nIf you receive a damaged or wrong item, send us photos within 48 hours of delivery and we will replace it or refund you.\n\n## Refunds\n\n- Online payments are refunded to the original payment method within 5–7 working days after we receive the return.\n- Cash on Delivery orders are refunded by UPI or bank transfer.\n\n## Non-returnable items\n\n- Personalised or custom-made products\n- Items marked as final sale\n\nTo start a return, contact us at ${email} or ${phone}.`;
    case "privacy":
      return `${name} respects your privacy. This page explains what information we collect and how we use it.\n\n## What we collect\n\n- Your name, phone number, email and delivery address when you place an order\n- Payment status from our payment partner (we never see or store your card details)\n\n## How we use it\n\n- To deliver your order and send order updates, including on WhatsApp\n- To answer your questions and handle returns\n\n## Sharing\n\nWe share your details only with the courier delivering your order and our payment partner. We never sell your data.\n\n## Contact\n\nTo access or delete your information, contact us at ${email}.`;
    case "terms":
      return `By placing an order with ${name} you agree to these terms.\n\n## Orders\n\nAll orders are subject to availability. We may cancel an order and refund you if an item is out of stock or the price was shown incorrectly.\n\n## Prices and payment\n\nPrices are in Indian Rupees (₹). Online payments are processed securely by our payment partner.\n\n## Shipping and returns\n\nPlease see our Shipping Policy and Return & Refund Policy.\n\n## Contact\n\nFor any questions, contact us at ${email} or ${phone}.`;
    default:
      return "Write your page here.\n\n## A heading\n\nA paragraph of text.\n\n- A list item\n- Another item";
  }
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "page"
  );
}

/* ---------------- simple text → blocks (no HTML is ever injected) ---------------- */

export type TextBlock = { type: "h2"; text: string } | { type: "p"; text: string } | { type: "ul"; items: string[] };

export function parsePageText(body: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  const lines = (body || "").replace(/\r\n/g, "\n").split("\n");
  let para: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    if (list.length) blocks.push({ type: "ul", items: list });
    para = [];
    list = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
    } else if (/^#{1,3}\s+/.test(line)) {
      flush();
      blocks.push({ type: "h2", text: line.replace(/^#{1,3}\s+/, "") });
    } else if (/^[-*•]\s+/.test(line)) {
      if (para.length) {
        blocks.push({ type: "p", text: para.join(" ") });
        para = [];
      }
      list.push(line.replace(/^[-*•]\s+/, ""));
    } else {
      if (list.length) {
        blocks.push({ type: "ul", items: list });
        list = [];
      }
      para.push(line);
    }
  }
  flush();
  return blocks;
}
