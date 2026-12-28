import type { Metadata } from "next";
import { StorefrontView } from "@/components/StorefrontView";
import { StoreNotFound } from "@/components/storefront/StoreNotFound";
import { storeHref } from "@/lib/storefront";
import { fetchStoreData, storeIcons } from "@/lib/storeServer";

type Params = { params: Promise<{ host: string; slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { host, slug } = await params;
  const { store, products } = await fetchStoreData(host);
  const product = products.find((p) => p.slug === decodeURIComponent(slug));
  if (!store || !product) return { title: "Product not found" };
  const description = (product.description || `Buy ${product.title} at ${store.name}.`).slice(0, 160);
  return {
    title: `${product.title} — ${store.name}`,
    description,
    ...storeIcons(store),
    openGraph: { title: product.title, description, ...(product.images[0]?.url ? { images: [product.images[0].url] } : {}) },
  };
}

export default async function ProductPage({ params }: Params) {
  const { host, slug } = await params;
  const { store, products, categories } = await fetchStoreData(host);
  if (!store) return <StoreNotFound host={host} />;
  const product = products.find((p) => p.slug === decodeURIComponent(slug));
  if (!product) return <StoreNotFound host={host} what="Product" backHref={storeHref(host, "/products")} />;
  return <StorefrontView store={store} products={products} categories={categories} hostOrSlug={host} view={{ type: "product", product }} />;
}
