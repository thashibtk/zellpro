"use client";

import Link from "next/link";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Eye, PackageCheck, ShoppingBag, Truck } from "lucide-react";
import { AnimatedBellIcon } from "@/components/AnimatedIcons";
import { apiFetch } from "@/lib/api";
import type { ActivityNotification, Order } from "@/types/zellpro";

const POLL_MS = 60_000;

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

export interface NotificationBellHandle {
  toggle: () => void;
}

/**
 * Bell with an unread badge. "Read" is tracked as the time the merchant last pressed
 * "Mark all read" (per store), so anything newer than that shows as unread again.
 * Refreshes every minute while the tab is visible.
 */
export const NotificationBell = forwardRef<NotificationBellHandle, { storeSlug: string }>(function NotificationBell(
  { storeSlug },
  ref
) {
  const seenKey = `zellpro_notif_seen_${storeSlug}`;
  const [items, setItems] = useState<ActivityNotification[]>([]);
  const [unshipped, setUnshipped] = useState(0);
  const [lastSeen, setLastSeen] = useState<number>(0);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useImperativeHandle(ref, () => ({ toggle: () => setOpen((v) => !v) }), []);

  const load = useCallback(async () => {
    const [feed, orders] = await Promise.all([
      apiFetch<ActivityNotification[]>("/api/v1/notifications/feed/", { auth: true }).catch(() => null),
      apiFetch<Order[]>("/api/v1/orders/", { auth: true }).catch(() => null),
    ]);
    if (feed) setItems(feed);
    if (orders) {
      setUnshipped(orders.filter((o) => !o.awb_number && !["pending", "cancelled", "delivered", "rto"].includes(o.status)).length);
    }
  }, []);

  useEffect(() => {
    // The old flag hid the badge forever once set; replace it with a timestamp.
    localStorage.removeItem("zellpro_notif_read");
    setLastSeen(Number(localStorage.getItem(seenKey) || 0));
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, seenKey]);

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const isUnread = (n: ActivityNotification) => new Date(n.timestamp).getTime() > lastSeen;
  const unreadCount = items.filter(isUnread).length;

  function markAllRead() {
    const newest = items.reduce((max, n) => Math.max(max, new Date(n.timestamp).getTime()), Date.now());
    localStorage.setItem(seenKey, String(newest));
    setLastSeen(newest);
  }

  const today = items.filter((n) => isToday(n.timestamp));
  const earlier = items.filter((n) => !isToday(n.timestamp));

  function renderItem(item: ActivityNotification) {
    const unread = isUnread(item);
    return (
      <Link
        key={item.id}
        href={item.href}
        onClick={() => setOpen(false)}
        className={`flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-[#FAFAF8] ${
          unread ? "bg-emerald-50/40" : ""
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
              item.type === "view"
                ? "bg-indigo-50 text-indigo-600"
                : item.type === "shipping"
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-amber-50 text-amber-600"
            }`}
          >
            {item.type === "view" ? (
              <Eye className="h-4 w-4" />
            ) : item.type === "shipping" ? (
              <Truck className="h-4 w-4" />
            ) : (
              <ShoppingBag className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0 text-xs leading-snug">
            <p className="text-slate-600">
              {item.title} <span className="font-bold text-[#162338]">{item.highlight}</span>
            </p>
            {item.subtitle && <p className="mt-0.5 text-[11px] text-slate-400">{item.subtitle}</p>}
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
              {unread && <span className="h-1.5 w-1.5 rounded-full bg-[#04CE78]" />}
              {formatRelativeTime(item.timestamp)}
            </p>
          </div>
        </div>
        {item.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.image_url}
            alt=""
            className="h-11 w-11 shrink-0 rounded-lg border border-stone-200 bg-[#F4F3EF] object-cover"
          />
        )}
      </Link>
    );
  }

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="group relative rounded-lg border border-stone-200 bg-white p-2 text-[#162338] transition hover:border-[#04CE78]"
        title="Notifications (N)"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
      >
        <AnimatedBellIcon className="h-4 w-4" active={unreadCount > 0} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[360px] overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl sm:w-[410px]">
          <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3.5">
            <span className="text-sm font-extrabold text-[#162338]">
              Notifications{unreadCount > 0 ? ` (${unreadCount} new)` : ""}
            </span>
            <button
              type="button"
              onClick={markAllRead}
              disabled={unreadCount === 0}
              className="text-xs font-medium text-slate-400 hover:text-[#162338] disabled:hover:text-slate-400"
            >
              {unreadCount === 0 ? "All caught up" : "Mark all read"}
            </button>
          </div>

          {unshipped > 0 && (
            <Link
              href="/admin/orders"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 border-b border-stone-100 bg-amber-50 px-5 py-3 text-xs text-amber-800 hover:bg-amber-100"
            >
              <PackageCheck className="h-4 w-4 shrink-0" />
              <span>
                <span className="font-bold">{unshipped}</span> order{unshipped === 1 ? "" : "s"} waiting to be shipped
              </span>
            </Link>
          )}

          <div className="max-h-[400px] overflow-y-auto">
            {today.length > 0 && (
              <>
                <div className="px-5 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Today</div>
                <div className="divide-y divide-stone-100">{today.map(renderItem)}</div>
              </>
            )}
            {earlier.length > 0 && (
              <>
                <div className="px-5 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Earlier</div>
                <div className="divide-y divide-stone-100">{earlier.map(renderItem)}</div>
              </>
            )}
            {items.length === 0 && (
              <div className="px-5 py-10 text-center text-xs text-slate-400">No notifications yet.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
