"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Film, ImageIcon, Plus, Trash2, Youtube } from "lucide-react";
import { ImageAdjust } from "@/components/admin/editor/ImageAdjust";
import { MediaPicker } from "@/components/admin/editor/MediaPicker";
import { VideoPicker } from "@/components/admin/editor/VideoPicker";
import { imageFocus, videoFileUrl, youtubeEmbed } from "@/lib/themeStyle";
import { ICON_OPTIONS, type Field } from "@/lib/sectionSchemas";
import type { NavLink } from "@/types/zellpro";

export interface PickerData {
  categories: { slug: string; name: string }[];
  products: { slug: string; title: string; image?: string }[];
  links: NavLink[];
  /** Product photos sellers can reuse in sections without uploading. */
  productImages?: { url: string; label: string }[];
}

type Obj = Record<string, unknown>;

const inputCls =
  "w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-[#162338] placeholder:text-slate-400 focus:border-[#162338] focus:outline-none";

/** Renders the settings form for a section from its schema. */
export function FieldList({ fields, value, onChange, data }: { fields: Field[]; value: Obj; onChange: (next: Obj) => void; data: PickerData }) {
  return (
    <div className="space-y-5">
      {fields.map((f) => (
        <FieldRow key={f.key} field={f} value={value[f.key]} data={data} onChange={(v) => onChange({ ...value, [f.key]: v })} />
      ))}
    </div>
  );
}

function Label({ field }: { field: Field }) {
  return (
    <div className="mb-1.5">
      <p className="text-xs font-semibold text-[#162338]">{field.label}</p>
      {field.hint && <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{field.hint}</p>}
    </div>
  );
}

function FieldRow({ field, value, onChange, data }: { field: Field; value: unknown; onChange: (v: unknown) => void; data: PickerData }) {
  const [picking, setPicking] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const str = value == null ? "" : String(value);

  switch (field.type) {
    case "text":
      return (
        <div>
          <Label field={field} />
          <input className={inputCls} value={str} maxLength={field.max} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
    case "textarea":
      return (
        <div>
          <Label field={field} />
          <textarea className={`${inputCls} resize-y`} rows={field.rows || 3} value={str} maxLength={field.max} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
    case "select":
      return (
        <div>
          <Label field={field} />
          <select className={inputCls} value={str} onChange={(e) => onChange(e.target.value)}>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      );
    case "segmented":
      return (
        <div>
          <Label field={field} />
          <div className="flex flex-wrap gap-1 rounded-lg bg-stone-100 p-1">
            {field.options.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => onChange(o.value)}
                className={`flex-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs transition ${
                  (str || field.options[0].value) === o.value ? "bg-white font-semibold text-[#162338] shadow-sm" : "text-slate-500 hover:text-[#162338]"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      );
    case "toggle":
      return (
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span>
            <span className="block text-xs font-semibold text-[#162338]">{field.label}</span>
            {field.hint && <span className="block text-[11px] text-slate-400">{field.hint}</span>}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={value !== false}
            onClick={() => onChange(value === false)}
            className={`relative h-6 w-10 shrink-0 rounded-full transition ${value !== false ? "bg-[#162338]" : "bg-stone-300"}`}
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${value !== false ? "left-[18px]" : "left-0.5"}`} />
          </button>
        </label>
      );
    case "range": {
      const n = Number.isFinite(Number(value)) ? Number(value) : field.min;
      return (
        <div>
          <div className="flex items-center justify-between">
            <Label field={field} />
            <span className="font-mono text-xs text-slate-500">
              {n}
              {field.unit || ""}
            </span>
          </div>
          <input type="range" className="w-full accent-[#162338]" min={field.min} max={field.max} step={field.step || 1} value={n} onChange={(e) => onChange(Number(e.target.value))} />
        </div>
      );
    }
    case "image":
      return (
        <div>
          <Label field={field} />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPicking(true)}
              className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-stone-300 bg-stone-50 text-slate-400 hover:border-[#162338]"
              aria-label="Choose image"
            >
              {str ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={str} alt="" style={{ objectPosition: imageFocus(str).position }} className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-5 w-5" />
              )}
            </button>
            <div className="flex flex-col items-start gap-1 text-xs">
              <button type="button" onClick={() => setPicking(true)} className="font-semibold text-indigo-600 hover:underline">
                {str ? "Change image" : "Choose image"}
              </button>
              {str && (
                <button type="button" onClick={() => setAdjusting(true)} className="font-semibold text-slate-600 hover:underline">
                  Crop / focus point
                </button>
              )}
              {str && (
                <button type="button" onClick={() => onChange("")} className="text-rose-600 hover:underline">
                  Remove
                </button>
              )}
            </div>
          </div>
          {adjusting && str && <ImageAdjust url={str} onChange={(u) => onChange(u)} onClose={() => setAdjusting(false)} />}
          {picking && (
            <MediaPicker
              productImages={data.productImages}
              onClose={() => setPicking(false)}
              onPick={(url) => {
                onChange(url);
                setPicking(false);
              }}
            />
          )}
        </div>
      );
    case "video": {
      const file = videoFileUrl(str);
      const youtube = !file && youtubeEmbed(str);
      const name = file ? decodeURIComponent(file.split("/").pop()?.split("?")[0] || "") : youtube ? "YouTube video" : str;
      return (
        <div>
          <Label field={field} />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPicking(true)}
              className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-stone-300 bg-stone-50 text-slate-400 hover:border-[#162338]"
              aria-label="Choose video"
            >
              {file ? (
                <video src={`${file}#t=0.5`} muted playsInline preload="metadata" className="h-full w-full bg-black object-cover" />
              ) : youtube ? (
                <Youtube className="h-6 w-6 text-rose-500" />
              ) : (
                <Film className="h-5 w-5" />
              )}
            </button>
            <div className="flex min-w-0 flex-col items-start gap-1 text-xs">
              {str && <span className="max-w-[150px] truncate text-slate-500" title={str}>{name}</span>}
              <button type="button" onClick={() => setPicking(true)} className="font-semibold text-indigo-600 hover:underline">
                {str ? "Change video" : "Choose video"}
              </button>
              {str && (
                <button type="button" onClick={() => onChange("")} className="text-rose-600 hover:underline">
                  Remove
                </button>
              )}
            </div>
          </div>
          {picking && (
            <VideoPicker
              allowYoutube={field.allowYoutube}
              onClose={() => setPicking(false)}
              onPick={(url) => {
                onChange(url);
                setPicking(false);
              }}
            />
          )}
        </div>
      );
    }
    case "link": {
      const listId = `links-${field.key}`;
      return (
        <div>
          <Label field={field} />
          <input className={inputCls} list={listId} value={str} placeholder={field.placeholder || "/products or https://…"} onChange={(e) => onChange(e.target.value)} />
          <datalist id={listId}>
            {data.links.map((l) => (
              <option key={l.id} value={l.href}>{l.label}</option>
            ))}
          </datalist>
        </div>
      );
    }
    case "category":
      return (
        <div>
          <Label field={field} />
          <select className={inputCls} value={str} onChange={(e) => onChange(e.target.value)}>
            <option value="">{field.allowAll ? "All products (newest first)" : "Choose a category…"}</option>
            {data.categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>
      );
    case "product":
      return (
        <div>
          <Label field={field} />
          <select className={inputCls} value={str} onChange={(e) => onChange(e.target.value)}>
            <option value="">First product</option>
            {data.products.map((p) => (
              <option key={p.slug} value={p.slug}>{p.title}</option>
            ))}
          </select>
        </div>
      );
    case "icon":
      return (
        <div>
          <Label field={field} />
          <select className={inputCls} value={str || "star"} onChange={(e) => onChange(e.target.value)}>
            {ICON_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      );
    case "list":
      return <ListField field={field} value={Array.isArray(value) ? (value as Obj[]) : []} onChange={onChange} data={data} />;
    default:
      return null;
  }
}

function ListField({ field, value, onChange, data }: { field: Extract<Field, { type: "list" }>; value: Obj[]; onChange: (v: unknown) => void; data: PickerData }) {
  const [open, setOpen] = useState<number | null>(value.length ? 0 : null);
  const set = (i: number, item: Obj) => onChange(value.map((v, idx) => (idx === i ? item : v)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
    setOpen(j);
  };
  return (
    <div>
      <Label field={field} />
      <div className="space-y-2">
        {value.map((item, i) => {
          const title = String(item[field.itemTitleKey] || "").trim() || `${field.itemLabel} ${i + 1}`;
          const isOpen = open === i;
          return (
            <div key={i} className="overflow-hidden rounded-lg border border-stone-200 bg-white">
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button type="button" onClick={() => setOpen(isOpen ? null : i)} className="flex min-w-0 flex-1 items-center gap-2 px-1 py-1 text-left text-xs font-semibold text-[#162338]">
                  <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition ${isOpen ? "" : "-rotate-90"}`} />
                  <span className="truncate">{title}</span>
                </button>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-1 text-slate-400 hover:bg-stone-100 disabled:opacity-30" aria-label="Move up">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} className="rounded p-1 text-slate-400 hover:bg-stone-100 disabled:opacity-30" aria-label="Move down">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => onChange(value.filter((_, idx) => idx !== i))} className="rounded p-1 text-rose-500 hover:bg-rose-50" aria-label={`Remove ${field.itemLabel}`}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              {isOpen && (
                <div className="border-t border-stone-100 bg-[#FAFAF8] p-3">
                  <FieldList fields={field.fields} value={item} onChange={(next) => set(i, next)} data={data} />
                </div>
              )}
            </div>
          );
        })}
        {value.length < field.max && (
          <button
            type="button"
            onClick={() => {
              onChange([...value, JSON.parse(JSON.stringify(field.newItem))]);
              setOpen(value.length);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-stone-300 py-2 text-xs font-semibold text-indigo-600 hover:border-indigo-400 hover:bg-indigo-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add {field.itemLabel.toLowerCase()}
          </button>
        )}
      </div>
    </div>
  );
}
