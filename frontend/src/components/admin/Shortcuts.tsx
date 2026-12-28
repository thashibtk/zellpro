"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** "G then <key>" navigation targets. Keep in sync with the help list below. */
export const GOTO_SHORTCUTS: { key: string; label: string; href: string }[] = [
  { key: "h", label: "Overview", href: "/admin" },
  { key: "o", label: "Orders", href: "/admin/orders" },
  { key: "p", label: "Products", href: "/admin/products" },
  { key: "c", label: "Categories", href: "/admin/categories" },
  { key: "d", label: "Site design", href: "/admin/builder" },
  { key: "s", label: "Settings", href: "/admin/settings" },
];

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export function isMacPlatform(): boolean {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
}

/**
 * Global dashboard shortcuts:
 *  Ctrl/⌘+K or /  → search      ?  → shortcuts help      N → notifications
 *  V → visit site               G then H/O/P/C/D/S → go to a page
 * Single-key shortcuts are ignored while typing in a field.
 */
export function useAdminShortcuts(handlers: {
  openSearch: () => void;
  toggleHelp: () => void;
  toggleNotifications: () => void;
  visitSite: () => void;
  disabled?: boolean;
}) {
  const router = useRouter();
  const pendingG = useRef<number>(0);
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const h = ref.current;
      if (h.disabled) return;
      const key = e.key.toLowerCase();

      if ((e.ctrlKey || e.metaKey) && key === "k") {
        e.preventDefault();
        h.openSearch();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;

      if (pendingG.current && Date.now() - pendingG.current < 1200) {
        pendingG.current = 0;
        const target = GOTO_SHORTCUTS.find((s) => s.key === key);
        if (target) {
          e.preventDefault();
          router.push(target.href);
        }
        return;
      }

      if (e.key === "?") {
        e.preventDefault();
        h.toggleHelp();
      } else if (key === "/") {
        e.preventDefault();
        h.openSearch();
      } else if (key === "g") {
        pendingG.current = Date.now();
      } else if (key === "n") {
        e.preventDefault();
        h.toggleNotifications();
      } else if (key === "v") {
        e.preventDefault();
        h.visitSite();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
}

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="flex items-center gap-1">
      {keys.map((k, i) => (
        <kbd
          key={i}
          className="min-w-6 rounded border border-stone-200 bg-[#FAFAF8] px-1.5 py-0.5 text-center text-[11px] font-semibold text-slate-600"
        >
          {k}
        </kbd>
      ))}
    </span>
  );
}

export function ShortcutsHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  if (!open) return null;
  const mod = isMacPlatform() ? "⌘" : "Ctrl";
  const general: { keys: string[]; label: string }[] = [
    { keys: [mod, "K"], label: "Search everything" },
    { keys: ["/"], label: "Search everything" },
    { keys: ["N"], label: "Open notifications" },
    { keys: ["V"], label: "Visit your live site" },
    { keys: ["?"], label: "Show this list" },
    { keys: ["Esc"], label: "Close a popup" },
  ];

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
      onMouseDown={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-[#162338]">Keyboard shortcuts</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-[#162338]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2">
          {general.map((s) => (
            <div key={s.label + s.keys.join()} className="flex items-center justify-between text-xs text-slate-600">
              <span>{s.label}</span>
              <Keys keys={s.keys} />
            </div>
          ))}
        </div>
        <p className="mb-2 mt-5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Go to (press G, then…)</p>
        <div className="space-y-2">
          {GOTO_SHORTCUTS.map((s) => (
            <div key={s.key} className="flex items-center justify-between text-xs text-slate-600">
              <span>{s.label}</span>
              <Keys keys={["G", s.key.toUpperCase()]} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
