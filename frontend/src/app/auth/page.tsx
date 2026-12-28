"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, ChevronRight, Eye, EyeOff } from "lucide-react";
import { ZellproLockup } from "@/components/ZellproBrand";
import { HeroStoreDemo } from "@/components/landing/HeroAnimation";
import { ClickRipple } from "@/components/ui/ClickRipple";
import { apiFetch, saveAuthSession } from "@/lib/api";

const FEATURES = [
  "Your own store on yourname.zellpro.in",
  "Product, collection & policy pages",
  "COD, Razorpay, Cashfree & UPI payments",
  "Shiprocket, Delhivery & DTDC booking",
  "WhatsApp order updates for customers",
  "Shipping labels & GST invoices",
];

/** Store name → subdomain the same way the server does (letters, digits, hyphens). */
function toSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 40);
}

const inputCls =
  "mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm text-[#111] placeholder:text-slate-400 focus:border-[#111] focus:outline-none focus:ring-4 focus:ring-black/5";

function AuthFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"login" | "signup">(params.get("mode") === "signup" ? "signup" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeSlug, setStoreSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [supportPhone, setSupportPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const effectiveSlug = slugEdited ? storeSlug : toSlug(storeName);

  function switchMode(next: "login" | "signup") {
    setMode(next);
    setError("");
    router.replace(next === "signup" ? "/auth?mode=signup" : "/auth", { scroll: false });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "signup") {
        const res = await apiFetch<{ tokens: { access: string; refresh: string }; store: unknown }>("/api/v1/auth/signup/", {
          method: "POST",
          body: JSON.stringify({
            email,
            password,
            full_name: fullName,
            store_name: storeName,
            store_slug: effectiveSlug || undefined,
            support_phone: supportPhone,
          }),
        });
        saveAuthSession(res);
      } else {
        const res = await apiFetch<{ tokens: { access: string; refresh: string }; store: unknown }>("/api/v1/auth/login/", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        saveAuthSession(res);
      }
      router.push("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const signup = mode === "signup";

  return (
    <div className="zp-motion grid min-h-screen bg-[#F4F4F4] text-[#111] lg:grid-cols-2">
      <ClickRipple />
      {/* Form */}
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Zellpro home">
            <ZellproLockup />
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#111]">
            <ArrowLeft className="h-4 w-4" /> Back to site
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl">
            {signup ? (
              <>
                Start your store
                <br />
                <span className="bg-gradient-to-r from-[#04CE78] via-[#0EA5A0] to-[#5B5BD6] bg-clip-text text-transparent">in minutes.</span>
              </>
            ) : (
              <>Welcome back.</>
            )}
          </h1>
          <p className="mt-3 text-[15px] text-slate-600">
            {signup ? "14-day free trial. No card needed to start." : "Log in to manage your products, orders and store design."}
          </p>

          <div className="mt-7 grid grid-cols-2 rounded-full bg-white p-1 text-sm font-semibold shadow-sm ring-1 ring-black/5">
            {(["login", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`rounded-full py-2.5 transition ${mode === m ? "bg-[#111] text-white" : "text-slate-500 hover:text-[#111]"}`}
              >
                {m === "login" ? "Log in" : "Create store"}
              </button>
            ))}
          </div>

          {error && <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {signup && (
              <>
                <label className="block text-sm font-semibold">
                  Your name
                  <input required autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} placeholder="Aarav Mehta" />
                </label>
                <label className="block text-sm font-semibold">
                  Store name
                  <input required value={storeName} onChange={(e) => setStoreName(e.target.value)} className={inputCls} placeholder="Aura Crafts" />
                </label>
                <label className="block text-sm font-semibold">
                  Store address
                  <div className="mt-1.5 flex items-stretch overflow-hidden rounded-xl border border-stone-300 bg-white focus-within:border-[#111] focus-within:ring-4 focus-within:ring-black/5">
                    <input
                      value={effectiveSlug}
                      onChange={(e) => {
                        setSlugEdited(true);
                        setStoreSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40));
                      }}
                      className="min-w-0 flex-1 px-4 py-3 font-mono text-sm focus:outline-none"
                      placeholder="auracrafts"
                      aria-describedby="slug-help"
                    />
                    <span className="flex items-center border-l border-stone-200 bg-stone-50 px-3 font-mono text-xs text-slate-500">.zellpro.in</span>
                  </div>
                  <span id="slug-help" className="mt-1 block text-xs font-normal text-slate-500">
                    Letters, numbers and hyphens. You can connect your own domain later.
                  </span>
                </label>
                <label className="block text-sm font-semibold">
                  WhatsApp / phone
                  <input type="tel" autoComplete="tel" value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} className={inputCls} placeholder="9876543210" />
                </label>
              </>
            )}

            <label className="block text-sm font-semibold">
              Email
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="you@yourstore.in" />
            </label>
            <label className="block text-sm font-semibold">
              Password
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete={signup ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputCls} pr-12`}
                  placeholder={signup ? "At least 6 characters" : "Your password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 mt-[3px] -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-[#111]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#111] py-3.5 text-sm font-bold text-white transition hover:bg-black disabled:opacity-60"
            >
              {loading ? "Please wait…" : signup ? "Create store & start free trial" : "Log in"}
              {!loading && <ChevronRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {signup ? "Already have a store? " : "New to Zellpro? "}
            <button type="button" onClick={() => switchMode(signup ? "login" : "signup")} className="font-semibold text-[#111] underline-offset-4 hover:underline">
              {signup ? "Log in" : "Create your store"}
            </button>
          </p>
        </div>

        <p className="text-center text-xs text-slate-400">© {new Date().getFullYear()} Zellpro by Boomspace</p>
      </div>

      {/* Showcase */}
      <div className="relative hidden overflow-hidden p-4 lg:block">
        <div className="flex h-full flex-col justify-between rounded-[32px] bg-[#B9BCF3] p-10 xl:p-14">
          <div className="max-w-md">
            <p className="text-sm font-semibold text-[#3F3FA8]">Everything you need to sell online</p>
            <ul className="mt-5 grid gap-2.5">
              {FEATURES.map((f) => (
                <li key={f} className="flex items-center gap-2.5 text-[15px] font-medium text-[#111]">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white">
                    <Check className="h-3 w-3 text-[#04A863]" />
                  </span>
                  {f}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-12 origin-bottom scale-[0.82] px-10 pb-6 xl:scale-90">
            <HeroStoreDemo />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F4F4F4]" />}>
      <AuthFormInner />
    </Suspense>
  );
}
