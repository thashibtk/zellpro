"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check } from "lucide-react";
import { ZellproLockup, ZellproLogoFull } from "@/components/ZellproBrand";
import { apiFetch, saveAuthSession } from "@/lib/api";

function AuthFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"login" | "signup">(
    params.get("mode") === "signup" ? "signup" : "login"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeSlug, setStoreSlug] = useState("");
  const [supportPhone, setSupportPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "signup") {
        const res = await apiFetch<{ tokens: { access: string; refresh: string }; store: unknown }>(
          "/api/v1/auth/signup/",
          {
            method: "POST",
            body: JSON.stringify({
              email,
              password,
              full_name: fullName,
              store_name: storeName,
              store_slug: storeSlug || undefined,
              support_phone: supportPhone,
            }),
          }
        );
        saveAuthSession(res);
      } else {
        const res = await apiFetch<{ tokens: { access: string; refresh: string }; store: unknown }>(
          "/api/v1/auth/login/",
          {
            method: "POST",
            body: JSON.stringify({ email, password }),
          }
        );
        saveAuthSession(res);
      }
      router.push("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Brand Column */}
      <div className="hidden flex-col justify-between bg-[#131E30] p-10 text-white lg:col-span-5 lg:flex">
        <Link href="/" className="inline-flex">
          <ZellproLockup dark />
        </Link>

        <div className="max-w-sm space-y-5">
          <h2 className="text-3xl font-extrabold leading-tight">
            One workspace for your storefront, couriers, and WhatsApp.
          </h2>
          <ul className="space-y-3 text-sm text-slate-300">
            {[
              "Custom subdomain & visual theme editor",
              "Shiprocket, Delhivery & DTDC auto-AWB",
              "BYO Meta WhatsApp Business notifications",
              "Zero-storage bulk 4×6 & A4 printing",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <Check className="h-4 w-4 shrink-0 text-[#04CE78]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-400">Zellpro by Boomspace • Cashfree Powered Subscriptions</p>
      </div>

      {/* Right Form Column */}
      <div className="flex items-center justify-center bg-[#FAFAF8] px-6 py-12 lg:col-span-7">
        <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-8 shadow-xs">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <ZellproLogoFull className="h-12 w-auto" />
          </div>

          <Link href="/" className="text-xs font-semibold text-slate-500 hover:text-[#162338]">
            ← Back to Zellpro
          </Link>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#162338]">
            {mode === "signup" ? "Launch your Zellpro store" : "Sign in to Merchant Studio"}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {mode === "signup"
              ? "14-day free trial included. No credit card required to start."
              : "Manage catalog, orders, couriers, and storefront design."}
          </p>

          <div className="mt-5 grid grid-cols-2 rounded-lg border border-stone-200 bg-[#F7F7F4] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`rounded-md py-2 transition ${
                mode === "login" ? "bg-[#162338] text-white" : "text-slate-600"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode("signup")}
              className={`rounded-md py-2 transition ${
                mode === "signup" ? "bg-[#162338] text-white" : "text-slate-600"
              }`}
            >
              Create Store
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "signup" && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#162338]">Your Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#04CE78] focus:outline-none"
                    placeholder="Aarav Mehta"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#162338]">Store Name</label>
                  <input
                    required
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#04CE78] focus:outline-none"
                    placeholder="Aura Crafts"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#162338]">Subdomain</label>
                    <input
                      value={storeSlug}
                      onChange={(e) => setStoreSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs focus:border-[#04CE78] focus:outline-none"
                      placeholder="auracrafts"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#162338]">Phone</label>
                    <input
                      value={supportPhone}
                      onChange={(e) => setSupportPhone(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#04CE78] focus:outline-none"
                      placeholder="9876543210"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#162338]">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#04CE78] focus:outline-none"
                placeholder="founder@yourstore.in"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#162338]">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#04CE78] focus:outline-none"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#04CE78] py-2.5 text-sm font-bold text-[#0F241B] transition hover:bg-[#03b86b] disabled:opacity-50"
            >
              {loading ? "Please wait..." : mode === "signup" ? "Create Store & Start Trial" : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAFAF8]" />}>
      <AuthFormInner />
    </Suspense>
  );
}
