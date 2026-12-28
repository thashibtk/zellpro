import { getApiBaseUrl } from "@/lib/api";
import type { Store } from "@/types/zellpro";

/** /llms.txt on a store's domain: the seller's description for AI assistants (404 when empty). */
export async function GET(_req: Request, { params }: { params: Promise<{ host: string }> }) {
  const { host } = await params;
  const decoded = decodeURIComponent(host);
  const query = decoded.includes(".") ? `host=${encodeURIComponent(decoded)}` : `slug=${encodeURIComponent(decoded)}`;
  const res = await fetch(`${getApiBaseUrl()}/api/v1/storefront/resolve/?${query}`, { cache: "no-store" });
  if (!res.ok) return new Response("Not found", { status: 404 });
  const store = (await res.json()) as Store;
  const text = store.theme_config?.seo?.llms_description?.trim();
  if (!text) return new Response("Not found", { status: 404 });
  const body = `# ${store.name}\n\n${store.tagline ? `> ${store.tagline}\n\n` : ""}${text}\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
