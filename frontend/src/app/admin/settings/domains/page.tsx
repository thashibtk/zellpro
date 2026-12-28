"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Clock, Copy, ExternalLink, Globe, Lock, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { LabeledInput, Notice, PrimaryButton, SettingsCard, SettingsHeader, errorText, type NoticeState } from "@/components/admin/settings/ui";
import type { DnsRecord, DomainInfo } from "@/types/zellpro";

const PROVIDERS = ["GoDaddy", "Hostinger", "Namecheap", "BigRock", "Google / Squarespace", "Cloudflare"];

function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          window.setTimeout(() => setDone(false), 1500);
        });
      }}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-[#162338] hover:text-[#162338]"
      aria-label={`Copy ${label}`}
    >
      {done ? <Check className="h-3 w-3 text-[#04CE78]" /> : <Copy className="h-3 w-3" />}
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function when(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function StatusBadge({ info }: { info: DomainInfo }) {
  if (!info.domain) return null;
  if (info.domain_error) return <Badge tone="error">Needs fixing</Badge>;
  if (info.status === "connected") return <Badge tone="ok">Connected</Badge>;
  return <Badge tone="wait">Waiting for DNS</Badge>;
}

function Badge({ tone, children }: { tone: "ok" | "wait" | "error"; children: React.ReactNode }) {
  const cls = { ok: "bg-emerald-100 text-emerald-700", wait: "bg-amber-100 text-amber-700", error: "bg-rose-100 text-rose-700" }[tone];
  const dot = { ok: "bg-emerald-500", wait: "bg-amber-500 animate-pulse", error: "bg-rose-500" }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {children}
    </span>
  );
}

function RecordsTable({ records }: { records: DnsRecord[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div className="hidden grid-cols-[80px_1fr_1.6fr_90px] gap-3 bg-[#FAFAF8] px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 sm:grid">
        <span>Type</span>
        <span>Name / Host</span>
        <span>Value / Points to</span>
        <span>TTL</span>
      </div>
      {records.map((r) => (
        <div key={`${r.type}-${r.name}`} className="grid gap-3 border-t border-slate-100 px-4 py-3 text-sm first:border-t-0 sm:grid-cols-[80px_1fr_1.6fr_90px] sm:items-center sm:first:border-t">
          <span>
            <span className="rounded-md bg-[#162338] px-2 py-0.5 font-mono text-xs font-bold text-white">{r.type}</span>
          </span>
          <span className="flex min-w-0 items-center justify-between gap-2">
            <code className="truncate font-mono text-[13px] text-[#162338]">{r.name}</code>
            <CopyButton value={r.name} label={`${r.type} name`} />
          </span>
          <span className="flex min-w-0 items-center justify-between gap-2">
            <code className="truncate font-mono text-[13px] text-[#162338]" title={r.value}>{r.value}</code>
            <CopyButton value={r.value} label={`${r.type} value`} />
          </span>
          <span className="text-xs text-slate-500">Auto or 1 hour</span>
          <span className="text-[11px] text-slate-400 sm:col-span-4 sm:-mt-1">Makes {r.for} open your store.</span>
        </div>
      ))}
    </div>
  );
}

export default function DomainsPage() {
  const [info, setInfo] = useState<DomainInfo | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<"" | "connect" | "check" | "remove">("");
  const [notice, setNotice] = useState<NoticeState>(null);

  useEffect(() => {
    apiFetch<DomainInfo>("/api/v1/store/domain/", { auth: true })
      .then(setInfo)
      .catch((e) => setNotice({ tone: "error", text: errorText(e, "Could not load your domain settings") }));
  }, []);

  function applyResult(next: DomainInfo, connectedText: string) {
    setInfo(next);
    if (next.check) setNotice({ tone: next.check.connected ? "ok" : "error", text: next.check.connected ? connectedText : next.check.message });
  }

  async function connect(domain: string) {
    setBusy("connect");
    setNotice(null);
    try {
      const next = await apiFetch<DomainInfo>("/api/v1/store/domain/", { method: "PUT", auth: true, body: JSON.stringify({ domain }) });
      setInput("");
      setInfo(next);
      setNotice(
        next.check?.connected
          ? { tone: "ok", text: `${next.domain} already points to your store. You're all set.` }
          : { tone: "ok", text: `${next.domain} saved. Now add the DNS record below at your domain provider.` }
      );
    } catch (e) {
      setNotice({ tone: "error", text: errorText(e, "Could not save that domain") });
    } finally {
      setBusy("");
    }
  }

  async function check() {
    setBusy("check");
    setNotice(null);
    try {
      const next = await apiFetch<DomainInfo>("/api/v1/store/domain/check/", { method: "POST", auth: true });
      applyResult(next, `${next.domain} points to your store.`);
    } catch (e) {
      setNotice({ tone: "error", text: errorText(e, "Could not check the domain") });
    } finally {
      setBusy("");
    }
  }

  async function remove() {
    if (!info?.domain) return;
    if (!window.confirm(`Disconnect ${info.domain}? Your store stays open at ${info.address}.`)) return;
    setBusy("remove");
    setNotice(null);
    try {
      setInfo(await apiFetch<DomainInfo>("/api/v1/store/domain/", { method: "DELETE", auth: true }));
      setNotice({ tone: "ok", text: "Domain disconnected." });
    } catch (e) {
      setNotice({ tone: "error", text: errorText(e, "Could not disconnect the domain") });
    } finally {
      setBusy("");
    }
  }

  const connected = info?.status === "connected" && !info.domain_error;
  const apexOnlyWww = Boolean(info?.is_apex && !info.apex_supported);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SettingsHeader
        icon={<Globe className="h-6 w-6" />}
        title="Domains"
        description="Open your store on your own web address, like shop.mybrand.com, instead of the free Zellpro address."
        accent="#6366F1"
        badge={info ? <StatusBadge info={info} /> : undefined}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      {!info ? (
        <p className="text-sm text-slate-400">Loading…</p>
      ) : (
        <>
          <SettingsCard title="Your free Zellpro address" description="Always works, even after you connect your own domain.">
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-[#FAFAF8] px-4 py-3">
              <Lock className="h-4 w-4 text-[#04CE78]" />
              <code className="min-w-0 flex-1 truncate font-mono text-sm font-semibold text-[#162338]">{info.address}</code>
              <CopyButton value={info.address} label="Zellpro address" />
              <a
                href={`https://${info.address}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                Open <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </SettingsCard>

          {!info.plan_allows && (
            <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-white p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#162338]">Custom domains come with the Growth and Scale plans</p>
                <p className="text-sm text-slate-500">You&apos;re on {info.plan_name || "Starter"}. Upgrade to use your own web address.</p>
              </div>
              <Link href="/admin/settings" className="rounded-lg bg-[#162338] px-4 py-2 text-xs font-bold text-white hover:bg-[#0f1a2b]">
                See plans
              </Link>
            </section>
          )}

          {info.plan_allows && !info.domain && (
            <SettingsCard
              title="Connect a domain you own"
              description="Bought a domain from GoDaddy, Hostinger, Namecheap or similar? Enter it here."
              footer={
                <PrimaryButton busy={busy === "connect"} disabled={!input.trim()} onClick={() => connect(input)}>
                  Connect domain
                </PrimaryButton>
              }
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (input.trim()) connect(input);
                }}
              >
                <LabeledInput
                  label="Domain"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="shop.mybrand.com"
                  autoCapitalize="none"
                  spellCheck={false}
                  hint="We recommend www.mybrand.com or shop.mybrand.com. Don't include https://."
                />
              </form>
            </SettingsCard>
          )}

          {info.domain && info.domain_error && (
            <SettingsCard
              title="Fix your saved domain"
              footer={
                <>
                  <PrimaryButton busy={busy === "connect"} disabled={!input.trim() || !info.plan_allows} onClick={() => connect(input)}>
                    Save domain
                  </PrimaryButton>
                  <button type="button" onClick={remove} disabled={busy !== ""} className="text-xs font-semibold text-rose-600 hover:underline">
                    Remove it
                  </button>
                </>
              }
            >
              <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong className="font-mono">{info.domain}</strong> can&apos;t be used: {info.domain_error}
                </span>
              </div>
              <LabeledInput label="Correct domain" value={input} onChange={(e) => setInput(e.target.value)} placeholder="shop.mybrand.com" autoCapitalize="none" spellCheck={false} />
            </SettingsCard>
          )}

          {info.domain && !info.domain_error && (
            <SettingsCard
              title={info.domain}
              description={
                connected
                  ? `Connected${info.verified_at ? ` since ${when(info.verified_at)}` : ""}. Visitors on this address see your store.`
                  : "Follow these steps once. DNS changes usually show up within an hour, sometimes up to 24 hours."
              }
              footer={
                <>
                  <PrimaryButton busy={busy === "check"} onClick={check}>
                    <RefreshCw className="h-3.5 w-3.5" /> Check connection
                  </PrimaryButton>
                  {info.checked_at && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3 w-3" /> Last checked {when(info.checked_at)}
                    </span>
                  )}
                  <button type="button" onClick={remove} disabled={busy !== ""} className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline">
                    <Trash2 className="h-3.5 w-3.5" /> Disconnect
                  </button>
                </>
              }
            >
              {connected ? (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span className="min-w-0 flex-1 text-sm text-emerald-800">
                    <strong>{info.domain}</strong> points to your store. Secure HTTPS is set up automatically within a few minutes.
                  </span>
                  <a
                    href={`https://${apexOnlyWww ? `www.${info.domain}` : info.domain}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Open <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ) : null}

              <ol className="space-y-5">
                <li className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">1</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#162338]">Open DNS settings where you bought the domain</p>
                    <p className="mt-0.5 text-xs text-slate-500">Look for &quot;DNS&quot;, &quot;DNS records&quot; or &quot;Manage DNS&quot;.</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {PROVIDERS.map((p) => (
                        <span key={p} className="rounded-full bg-[#F4F3EF] px-2.5 py-0.5 text-[11px] font-medium text-slate-600">{p}</span>
                      ))}
                    </div>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">2</span>
                  <div className="min-w-0 flex-1 space-y-3">
                    <p className="text-sm font-semibold text-[#162338]">
                      Add {info.records.length > 1 ? "these records" : "this record"}
                    </p>
                    <RecordsTable records={info.records} />
                    <ul className="space-y-1 text-xs text-slate-500">
                      <li>• Delete any older A, AAAA or CNAME records with the same name first, or they&apos;ll conflict.</li>
                      <li>• On Cloudflare, set the record to &quot;DNS only&quot; (grey cloud), not &quot;Proxied&quot;.</li>
                      {apexOnlyWww && (
                        <li>
                          • Root domains like {info.domain} can&apos;t use a CNAME, so your store opens on <strong>www.{info.domain}</strong>. To send
                          visitors who type {info.domain} there too, turn on <em>domain forwarding</em> to https://www.{info.domain} at your provider.
                        </li>
                      )}
                    </ul>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">3</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#162338]">Check the connection</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Press &quot;Check connection&quot; below. Once it says Connected, we set up HTTPS for you, with nothing else to do.
                    </p>
                    {info.check && !info.check.connected && (
                      <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{info.check.message}</p>
                    )}
                  </div>
                </li>
              </ol>
            </SettingsCard>
          )}
        </>
      )}
    </div>
  );
}
