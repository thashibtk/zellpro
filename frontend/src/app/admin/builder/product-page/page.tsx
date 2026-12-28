"use client";

import { useMemo } from "react";
import { BadgePercent, LayoutGrid, ShoppingCart } from "lucide-react";
import { Card, DesignPage, GroupTitle, ToggleRow, useDraft } from "@/components/admin/design/ui";
import { useStoreDesign } from "@/lib/useStoreDesign";

export default function ProductPageSettings() {
  const { store, error, save } = useStoreDesign();
  const saved = useMemo(
    () =>
      store
        ? {
            show_stock_details: store.theme_config.show_stock_details !== false,
            show_discount_badge: store.theme_config.show_discount_badge !== false,
            show_related_products: store.theme_config.show_related_products !== false,
          }
        : null,
    [store]
  );
  const { draft, setDraft, dirty, markSaved } = useDraft(saved);

  async function onSave() {
    if (!draft) return;
    await save({ theme: draft });
    markSaved(draft);
  }

  return (
    <DesignPage
      title="Product Page"
      description="Settings for every product page on your store."
      dirty={dirty}
      onSave={onSave}
      loading={!draft}
      error={error}
    >
      {draft && (
        <div>
          <GroupTitle>Show / Hide</GroupTitle>
          <Card>
            <ToggleRow
              icon={<ShoppingCart className="h-5 w-5" />}
              title="Stock details"
              description="Show remaining stock on products when 5 or fewer items are left"
              on={draft.show_stock_details}
              onChange={(v) => setDraft({ ...draft, show_stock_details: v })}
            />
            <ToggleRow
              icon={<BadgePercent className="h-5 w-5" />}
              title="Discount badge"
              description="Show “% OFF” on products that have a compare-at price"
              on={draft.show_discount_badge}
              onChange={(v) => setDraft({ ...draft, show_discount_badge: v })}
            />
            <ToggleRow
              icon={<LayoutGrid className="h-5 w-5" />}
              title="Related products"
              description="Show “You may also like” at the bottom of each product page"
              on={draft.show_related_products}
              onChange={(v) => setDraft({ ...draft, show_related_products: v })}
            />
          </Card>
        </div>
      )}
    </DesignPage>
  );
}
