"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

/** Page heading shared by the Couriers, WhatsApp and Billing & Setup pages. */
export function SettingsHeader({
  icon,
  title,
  description,
  badge,
  accent = "#04CE78",
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  badge?: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
      <div
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-[0.12] blur-2xl"
        style={{ backgroundColor: accent }}
        aria-hidden
      />
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#162338]">
        <ArrowLeft className="h-3.5 w-3.5" /> Overview
      </Link>
      <div className="mt-4 flex flex-wrap items-start gap-4">
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg"
          style={{ backgroundColor: accent, boxShadow: `0 10px 24px -10px ${accent}` }}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-[#162338]">{title}</h1>
            {badge}
          </div>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p>
        </div>
      </div>
    </div>
  );
}

export function SettingsCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-6 py-4">
        <h2 className="font-semibold text-[#162338]">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      </div>
      <div className="space-y-4 p-6">{children}</div>
      {footer && <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 bg-[#FAFAF8] px-6 py-4">{footer}</div>}
    </section>
  );
}

export function LabeledInput({
  label,
  hint,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-[#162338]">{label}</span>
      <input
        {...props}
        className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#162338] placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
      />
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

export function SwitchRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3 transition hover:bg-[#FAFAF8]">
      <span>
        <span className="block text-sm font-semibold text-[#162338]">{label}</span>
        {description && <span className="block text-xs text-slate-500">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-[#04CE78] peer-focus-visible:ring-2 peer-focus-visible:ring-[#162338]/30" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function PrimaryButton({ busy, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button
      {...props}
      disabled={busy || props.disabled}
      className="inline-flex items-center gap-2 rounded-lg bg-[#162338] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0f1a2b] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function Notice({ tone, children }: { tone: "ok" | "error"; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
        tone === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"
      }`}
    >
      {tone === "ok" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
      <span>{children}</span>
    </div>
  );
}

export function StatusPill({ live, liveText = "Live", offText = "Test mode" }: { live: boolean; liveText?: string; offText?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
        live ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-emerald-500" : "bg-amber-500"}`} />
      {live ? liveText : offText}
    </span>
  );
}

export type NoticeState = { tone: "ok" | "error"; text: string } | null;

export function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}
