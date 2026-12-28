"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, Save } from "lucide-react";

/** Full-page design editor: "← Design › Title", heading, Save Changes (enabled only when something changed). */
export function DesignPage({
  title,
  description,
  dirty,
  onSave,
  loading,
  error,
  children,
  hideSave,
  parent,
  actions,
}: {
  /** Extra breadcrumb level between "Design" and this page, e.g. { label: "Pages", href: "/admin/builder/pages" }. */
  parent?: { label: string; href: string };
  /** Extra buttons shown next to Save Changes. */
  actions?: React.ReactNode;
  title: string;
  description: string;
  dirty: boolean;
  onSave?: () => Promise<void>;
  loading?: boolean;
  error?: string;
  children?: React.ReactNode;
  hideSave?: boolean;
}) {
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  async function handleSave() {
    if (!onSave) return;
    setSaving(true);
    setNotice(null);
    try {
      await onSave();
      setNotice({ tone: "ok", text: "Saved. Your site is updated." });
    } catch (e) {
      setNotice({ tone: "error", text: e instanceof Error ? e.message : "Could not save" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-7 pb-16">
      <nav className="flex items-center gap-2 text-sm text-slate-500">
        <Link
          href={parent ? parent.href : "/admin/builder"}
          onClick={(e) => {
            if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) e.preventDefault();
          }}
          className="inline-flex items-center gap-1.5 hover:text-[#162338]"
        >
          <ArrowLeft className="h-4 w-4" /> {parent ? parent.label : "Design"}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-[#162338]">{title}</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#162338] sm:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <div className="flex items-center gap-2">
        {actions}
        {!hideSave && (
          <button
            type="button"
            disabled={!dirty || saving || loading}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-[#162338] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f1a2b] disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving…" : "Save Changes"}
          </button>
        )}
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl px-4 py-3 text-sm ${
            notice.tone === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      {error ? (
        <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      ) : loading ? (
        <div className="text-sm text-slate-500">Loading…</div>
      ) : (
        children
      )}
    </div>
  );
}

export function GroupTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-sm font-bold text-[#162338]">{children}</h2>;
}

/** White rounded card whose children are separated by dividers. */
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white ${className}`}>
      {children}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 p-5">
      <div>
        <p className="text-sm font-semibold text-[#162338]">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export const inputClass =
  "w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm text-[#162338] placeholder:text-slate-400 focus:border-[#162338] focus:outline-none";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className || ""}`} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={`${inputClass} resize-y ${props.className || ""}`} />;
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-[#162338]" : "bg-stone-300"}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-6" : "left-1"}`} />
    </button>
  );
}

/** Icon + title + description + switch, as one card row. */
export function ToggleRow({
  icon,
  title,
  description,
  on,
  onChange,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-4 p-5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[#162338]">{title}</p>
        <p className="mt-0.5 text-xs text-slate-500">{description}</p>
      </div>
      <Toggle on={on} onChange={onChange} label={title} />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex w-full rounded-xl bg-stone-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-lg px-3 py-2 text-sm transition ${
            value === o.value ? "bg-white font-semibold text-[#162338] shadow-sm" : "text-slate-500 hover:text-[#162338]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Tracks a draft copy of some data and whether it differs from the saved version. */
export function useDraft<T>(saved: T | null) {
  const [draft, setDraft] = useState<T | null>(saved);
  const [base, setBase] = useState<string>(JSON.stringify(saved));
  useEffect(() => {
    if (saved !== null && draft === null) {
      setDraft(saved);
      setBase(JSON.stringify(saved));
    }
  }, [saved, draft]);
  const dirty = draft !== null && JSON.stringify(draft) !== base;
  const markSaved = (value: T) => {
    setDraft(value);
    setBase(JSON.stringify(value));
  };
  return { draft, setDraft, dirty, markSaved };
}
