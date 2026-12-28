"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Megaphone, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, DesignPage, Field, Segmented, TextInput, ToggleRow, useDraft } from "@/components/admin/design/ui";
import { useStoreDesign } from "@/lib/useStoreDesign";
import type { AnnouncementMessage } from "@/types/zellpro";

interface Draft {
  enabled: boolean;
  messages: AnnouncementMessage[];
  bg_color: string;
  text_color: string;
  rotate_seconds: number;
}

const newId = () => Math.random().toString(36).slice(2, 10);

export default function AnnouncementsPage() {
  const { store, error, save } = useStoreDesign();
  const saved = useMemo<Draft | null>(() => {
    if (!store) return null;
    const bar = store.theme_config.announcement_bar || { enabled: false, text: "" };
    const messages = bar.messages?.length
      ? bar.messages
      : bar.text
        ? [{ id: "legacy", text: bar.text }]
        : [];
    return {
      enabled: Boolean(bar.enabled),
      messages,
      bg_color: bar.bg_color || store.theme_config.brand_color || "#162338",
      text_color: bar.text_color || "#FFFFFF",
      rotate_seconds: bar.rotate_seconds || 4,
    };
  }, [store]);
  const { draft, setDraft, dirty, markSaved } = useDraft(saved);
  const [tab, setTab] = useState<"messages" | "appearance">("messages");
  const [editing, setEditing] = useState<AnnouncementMessage | null>(null);
  const [preview, setPreview] = useState(0);

  async function onSave() {
    if (!draft) return;
    if (draft.enabled && draft.messages.length === 0) throw new Error("Add at least one message, or turn the bar off.");
    await save({
      theme: {
        announcement_bar: {
          enabled: draft.enabled,
          text: draft.messages[0]?.text || "", // kept for older storefront code
          messages: draft.messages,
          bg_color: draft.bg_color,
          text_color: draft.text_color,
          rotate_seconds: draft.rotate_seconds,
        },
      },
    });
    markSaved(draft);
  }

  function upsert(msg: AnnouncementMessage) {
    if (!draft) return;
    const exists = draft.messages.some((m) => m.id === msg.id);
    setDraft({ ...draft, messages: exists ? draft.messages.map((m) => (m.id === msg.id ? msg : m)) : [...draft.messages, msg] });
    setEditing(null);
  }

  function move(i: number, dir: -1 | 1) {
    if (!draft) return;
    const j = i + dir;
    if (j < 0 || j >= draft.messages.length) return;
    const next = [...draft.messages];
    [next[i], next[j]] = [next[j], next[i]];
    setDraft({ ...draft, messages: next });
  }

  const previewMsg = draft?.messages[preview % Math.max(1, draft.messages.length)];

  return (
    <DesignPage
      title="Announcements"
      description="Configure the announcement bar at the top of your storefront."
      dirty={dirty}
      onSave={onSave}
      loading={!draft}
      error={error}
    >
      {draft && (
        <div className="space-y-6">
          <Card>
            <ToggleRow
              icon={<Megaphone className="h-5 w-5" />}
              title="Show announcement bar"
              description="Display rotating messages at the top of your site"
              on={draft.enabled}
              onChange={(v) => setDraft({ ...draft, enabled: v })}
            />
          </Card>

          {draft.messages.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-stone-200">
              <p className="bg-stone-50 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Preview</p>
              <button
                type="button"
                onClick={() => setPreview((p) => p + 1)}
                title="Click to see the next message"
                className="block w-full px-4 py-2 text-center text-xs font-semibold"
                style={{ backgroundColor: draft.bg_color, color: draft.text_color }}
              >
                {previewMsg?.text}
                {previewMsg?.link ? " →" : ""}
              </button>
            </div>
          )}

          <div className="max-w-sm">
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: "messages", label: "Messages" },
                { value: "appearance", label: "Appearance" },
              ]}
            />
          </div>

          {tab === "messages" && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setEditing({ id: newId(), text: "", link: "" })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-[#162338] hover:bg-stone-50"
                >
                  <Plus className="h-4 w-4" /> New message
                </button>
              </div>
              <Card>
                {draft.messages.length === 0 && (
                  <p className="p-10 text-center text-sm text-slate-500">No messages yet. Add one to get started.</p>
                )}
                {draft.messages.map((m, i) => (
                  <div key={m.id} className="flex items-center gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#162338]">{m.text}</p>
                      {m.link && <p className="truncate text-xs text-slate-400">{m.link}</p>}
                    </div>
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-100 disabled:opacity-30" aria-label="Move up">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(i, 1)}
                      disabled={i === draft.messages.length - 1}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-100 disabled:opacity-30"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => setEditing(m)} className="rounded-lg p-1.5 text-slate-500 hover:bg-stone-100" aria-label="Edit">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, messages: draft.messages.filter((x) => x.id !== m.id) })}
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                      aria-label="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </Card>
            </div>
          )}

          {tab === "appearance" && (
            <Card>
              <Field label="Background colour">
                <ColorInput value={draft.bg_color} onChange={(v) => setDraft({ ...draft, bg_color: v })} />
              </Field>
              <Field label="Text colour">
                <ColorInput value={draft.text_color} onChange={(v) => setDraft({ ...draft, text_color: v })} />
              </Field>
              <Field label="Change message every" hint="Only used when you have more than one message.">
                <Segmented
                  value={String(draft.rotate_seconds)}
                  onChange={(v) => setDraft({ ...draft, rotate_seconds: Number(v) })}
                  options={[
                    { value: "3", label: "3 sec" },
                    { value: "4", label: "4 sec" },
                    { value: "6", label: "6 sec" },
                    { value: "8", label: "8 sec" },
                  ]}
                />
              </Field>
            </Card>
          )}
        </div>
      )}

      {editing && <MessageModal message={editing} onCancel={() => setEditing(null)} onSave={upsert} />}
    </DesignPage>
  );
}

function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="inline-flex items-center gap-3 rounded-xl border border-stone-200 px-3 py-2">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-7 w-10 cursor-pointer border-0 bg-transparent p-0" />
      <span className="font-mono text-sm uppercase text-slate-600">{value}</span>
    </label>
  );
}

function MessageModal({
  message,
  onCancel,
  onSave,
}: {
  message: AnnouncementMessage;
  onCancel: () => void;
  onSave: (m: AnnouncementMessage) => void;
}) {
  const [text, setText] = useState(message.text);
  const [link, setLink] = useState(message.link || "");
  const [err, setErr] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4" onMouseDown={onCancel}>
      <form
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          const l = link.trim();
          if (l && !/^(https?:\/\/|\/|#)/.test(l)) return setErr("Links must start with https://, / or #");
          onSave({ id: message.id, text: text.trim(), link: l || undefined });
        }}
        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h3 className="text-lg font-extrabold text-[#162338]">{message.text ? "Edit message" : "New message"}</h3>
        <label className="block space-y-1 text-sm font-semibold text-[#162338]">
          Message
          <TextInput required maxLength={140} value={text} onChange={(e) => setText(e.target.value)} placeholder="Free shipping on orders above ₹999" />
        </label>
        <label className="block space-y-1 text-sm font-semibold text-[#162338]">
          Link (optional)
          <TextInput value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://… or #catalog" />
        </label>
        {err && <p className="text-xs text-rose-600">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium">
            Cancel
          </button>
          <button type="submit" className="rounded-xl bg-[#162338] px-4 py-2 text-sm font-semibold text-white">
            Done
          </button>
        </div>
      </form>
    </div>
  );
}
