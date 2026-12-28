"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Homepage sections are now edited in the visual editor. */
export default function SectionsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/admin/builder/editor");
  }, [router]);
  return <p className="text-sm text-slate-500">Opening the visual editor…</p>;
}
