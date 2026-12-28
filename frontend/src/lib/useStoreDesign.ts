"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { Store, ThemeConfig } from "@/types/zellpro";

export interface DesignSave {
  /** Top-level theme keys to change. Merged onto the latest saved theme, so pages don't overwrite each other. */
  theme?: Partial<ThemeConfig>;
  /** Plain store fields (name, gstin, support_email, …). */
  store?: Record<string, unknown>;
  /** Image uploads / removals, sent as multipart (logo, favicon, remove_logo, remove_favicon). */
  files?: Record<string, File | string>;
}

/** Loads the merchant's store + theme and saves one design page at a time. */
export function useStoreDesign() {
  const [store, setStore] = useState<Store | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<Store>("/api/v1/store/", { auth: true })
      .then(setStore)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load your store"));
  }, []);

  const save = useCallback(async ({ theme, store: fields, files }: DesignSave): Promise<Store> => {
    let latest = await apiFetch<Store>("/api/v1/store/", { auth: true });
    if (fields && Object.keys(fields).length) {
      latest = await apiFetch<Store>("/api/v1/store/", { method: "PATCH", auth: true, body: JSON.stringify(fields) });
    }
    if (files && Object.keys(files).length) {
      const fd = new FormData();
      Object.entries(files).forEach(([k, v]) => fd.append(k, v));
      latest = await apiFetch<Store>("/api/v1/store/", { method: "PATCH", auth: true, body: fd });
    }
    if (theme) {
      const merged = { ...latest.theme_config, ...theme } as ThemeConfig;
      await apiFetch("/api/v1/store/theme/", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ theme_config: merged }),
      });
      latest = { ...latest, theme_config: merged };
    }
    setStore(latest);
    return latest;
  }, []);

  return { store, error, save };
}
