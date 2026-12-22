import Link from "next/link";
import { ArrowRight, Check, Layers, MessageSquare, Printer, Truck } from "lucide-react";
import { ZellproLogoFull, ZellproLockup } from "@/components/ZellproBrand";

const PLANS = [
  {
    name: "Starter",
    price: "₹499",
    cadence: "/month",
    note: "For emerging D2C brands",
    features: [
      "Up to 50 products (auto WebP VPS storage)",
      "Customizable storefront + *.zellpro.in",
      "Shiprocket, Delhivery & DTDC auto-AWB",
      "BYO WhatsApp Business alerts",
      "Zero-storage bulk thermal & A4 print",
    ],
  },
  {
    name: "Growth",
    price: "₹1,499",
    cadence: "/month",
    note: "Most popular for scaling stores",
    featured: true,
    features: [
      "Up to 500 products",
      "Custom domain (shop.yourbrand.com)",
      "Automated multi-courier tracking sync",
      "COD verification & WhatsApp order alerts",
      "Cashfree autopay billing management",
    ],
  },
  {
    name: "Scale",
    price: "₹2,999",
    cadence: "/month",
    note: "For high-volume fulfillment",
    features: [
      "Up to 5,000 products",
      "Custom domain + full theme JSON editor",
      "Multi-order bulk courier AWB dispatch",
      "WhatsApp delivery & webhook logs",
      "Priority Boomspace onboarding",
    ],
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#162338]">
      {/* Top Bar */}
      <header className="border-b border-stone-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center">
            <ZellproLockup />
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#workflow" className="hover:text-[#162338]">
              Workflow
            </a>
            <a href="#pricing" className="hover:text-[#162338]">
              Pricing
            </a>
            <Link href="/sites/demo" className="hover:text-[#162338]">
              Demo Store
            </Link>
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/auth" className="font-semibold text-[#162338] hover:text-emerald-700">
              Sign in
            </Link>
            <Link
              href="/auth?mode=signup"
              className="rounded-lg bg-[#04CE78] px-4 py-2 font-semibold text-[#0F241B] transition hover:bg-[#03b86b]"
            >
              Launch Store
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Asymmetric Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 border-l-2 border-[#04CE78] pl-3 text-xs font-bold uppercase tracking-[0.16em] text-slate-600">
              Built by Boomspace for Indian D2C
            </p>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#162338] sm:text-[54px] sm:leading-[1.06]">
              Your storefront, couriers &amp; WhatsApp — one operating desk.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              Launch a customizable online store on your own domain, auto-generate AWB tracking codes via
              Shiprocket, Delhivery, or DTDC with Cash on Delivery, send updates straight from your own WhatsApp
              Business number, and bulk print labels in seconds.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/auth?mode=signup"
                className="inline-flex items-center gap-2 rounded-lg bg-[#162338] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1f314d]"
              >
                Start 14-day free trial
                <ArrowRight className="h-4 w-4 text-[#04CE78]" />
              </Link>
              <Link
                href="/auth"
                className="rounded-lg border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-[#162338] transition hover:border-stone-400"
              >
                Open Merchant Studio
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 border-t border-stone-200 pt-6 text-xs font-medium text-slate-500">
              <span>• Cashfree Subscriptions</span>
              <span>• BYO Meta WhatsApp Cloud</span>
              <span>• Zero-Storage Thermal Print</span>
            </div>
          </div>

          {/* Tactile Dispatch Ticket Preview */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-[0_12px_36px_-12px_rgba(22,35,56,0.12)]">
              <div className="flex items-center justify-between border-b border-stone-100 pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Live Order Ticket
                  </p>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#162338]">#ZP-AURA-4821</p>
                </div>
                <span className="rounded-md bg-amber-50 px-2.5 py-1 font-mono text-xs font-semibold text-amber-800">
                  COD • ₹1,598
                </span>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-lg bg-[#F7F7F4] px-3.5 py-2.5">
                  <span className="text-slate-500">Storefront Checkout</span>
                  <span className="font-semibold text-[#162338]">auracrafts.zellpro.in</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#F7F7F4] px-3.5 py-2.5">
                  <span className="text-slate-500">Auto-AWB (Shiprocket / Delhivery / DTDC)</span>
                  <span className="font-mono font-bold text-[#059669]">SR-8824109</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#F7F7F4] px-3.5 py-2.5">
                  <span className="text-slate-500">Merchant WhatsApp</span>
                  <span className="font-semibold text-[#162338]">Template Sent ✓</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-dashed border-stone-300 px-3.5 py-2.5">
                  <span className="text-slate-500">Bulk Print Queue</span>
                  <span className="font-mono font-semibold text-[#162338]">4×6 Label + A4 Invoice</span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-4">
                <span className="text-[11px] text-slate-400">Zero PDF server storage</span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
                  <span className="h-2 w-2 rounded-full bg-[#04CE78]" />
                  Ready to dispatch
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Architectural Feature Grid (1px hairline dividers) */}
        <section id="workflow" className="border-y border-stone-200 bg-white">
          <div className="mx-auto grid max-w-6xl divide-y divide-stone-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            {[
              {
                icon: Layers,
                title: "Visual Store Builder",
                body: "Customize brand colors, hero banners, section order, and custom domains without touching code.",
              },
              {
                icon: Truck,
                title: "Multi-Courier Dispatch",
                body: "Connect Shiprocket, Delhivery, or DTDC to book COD & prepaid AWBs and sync live tracking.",
              },
              {
                icon: MessageSquare,
                title: "Your Own WhatsApp",
                body: "Plug in your Meta WhatsApp Business API so order and tracking alerts come from your brand.",
              },
              {
                icon: Printer,
                title: "Instant Bulk Printing",
                body: "Print batches of 4×6 thermal labels and A4 GST invoices straight from the browser.",
              },
            ].map((item) => (
              <div key={item.title} className="p-8">
                <item.icon className="h-5 w-5 text-[#04CE78]" />
                <h3 className="mt-4 text-sm font-bold text-[#162338]">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl px-6 py-20">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#059669]">Cashfree Subscriptions</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#162338]">
              Transparent monthly pricing in INR
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Every store starts with a 14-day free trial. Upgrade seamlessly via Cashfree Autopay.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col rounded-2xl border p-7 ${
                  plan.featured
                    ? "border-[#162338] bg-[#162338] text-white"
                    : "border-stone-200 bg-white text-[#162338]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{plan.name}</h3>
                  {plan.featured && (
                    <span className="rounded-md bg-[#04CE78] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0F241B]">
                      Popular
                    </span>
                  )}
                </div>
                <p className={`mt-1 text-xs ${plan.featured ? "text-slate-300" : "text-slate-500"}`}>
                  {plan.note}
                </p>
                <p className="mt-6 font-mono text-4xl font-bold">
                  {plan.price}
                  <span className={`text-xs font-normal ${plan.featured ? "text-slate-300" : "text-slate-500"}`}>
                    {plan.cadence}
                  </span>
                </p>

                <ul className="mt-6 flex-1 space-y-3 text-xs">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#04CE78]" />
                      <span className={plan.featured ? "text-slate-200" : "text-slate-600"}>{f}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href="/auth?mode=signup"
                  className={`mt-8 block rounded-lg py-2.5 text-center text-xs font-bold transition ${
                    plan.featured
                      ? "bg-[#04CE78] text-[#0F241B] hover:bg-[#03b86b]"
                      : "bg-[#162338] text-white hover:bg-[#1f314d]"
                  }`}
                >
                  Start 14-day trial
                </Link>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
          <ZellproLogoFull className="h-14 w-auto" />
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} Boomspace. Built for modern Indian commerce.</p>
        </div>
      </footer>
    </div>
  );
}
