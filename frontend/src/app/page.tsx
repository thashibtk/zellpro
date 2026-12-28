import Link from "next/link";
import {
  ArrowRight,
  BadgeIndianRupee,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Megaphone,
  MessageCircle,
  Package,
  Palette,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  Smartphone,
  Truck,
  X,
} from "lucide-react";
import { ZellproLockup } from "@/components/ZellproBrand";
import { HeroStoreDemo, RotatingWord } from "@/components/landing/HeroAnimation";
import { ScrollAnimator } from "@/components/landing/ScrollAnimator";

/* ------------------------------------------------------------------ */
/* Content: everything here describes features Zellpro really has.     */
/* ------------------------------------------------------------------ */

const PLANS = [
  {
    name: "Starter",
    price: "₹499",
    note: "For new sellers going online",
    yes: ["Online store on yourname.zellpro.in", "Up to 50 products", "Product, collection & policy pages", "COD, Razorpay, Cashfree & UPI", "Shiprocket, Delhivery & DTDC", "WhatsApp order updates", "Bulk shipping labels & GST invoices"],
    no: ["No custom domain"],
  },
  {
    name: "Growth",
    price: "₹1,499",
    note: "For growing brands",
    featured: true,
    yes: ["Everything in Starter", "Up to 500 products", "Connect your own domain", "Automatic courier tracking updates", "Refunds from the order page"],
    no: [],
  },
  {
    name: "Scale",
    price: "₹2,999",
    note: "For high-volume stores",
    yes: ["Everything in Growth", "Up to 5,000 products", "Bulk courier booking for many orders", "WhatsApp & webhook logs", "Priority onboarding support"],
    no: [],
  },
];

const FAQS = [
  {
    q: "What exactly is Zellpro?",
    a: "Zellpro lets you open your own online store in minutes. You get a website for your brand, a dashboard for products and orders, courier booking, WhatsApp order updates and online payments in one place.",
  },
  {
    q: "How much does it cost?",
    a: "Plans start at ₹499/month, and every new store gets a 14-day free trial. You only pay Zellpro the plan fee. Payment gateways (Razorpay/Cashfree) charge their own small fee on online payments, which goes to them, not us.",
  },
  {
    q: "Do I receive the money from online payments directly?",
    a: "Yes. You connect your own Razorpay or Cashfree account (or a UPI ID), so customer payments go straight to your bank. Zellpro never holds your money.",
  },
  {
    q: "Which couriers can I use?",
    a: "Shiprocket, Delhivery and DTDC. Connect your courier account once, then book shipments and print 4×6 labels for one order or many at a time.",
  },
  {
    q: "Can I use my own domain?",
    a: "Yes, on the Growth and Scale plans you can connect a domain like shop.yourbrand.com. Every store also gets a free yourname.zellpro.in address.",
  },
  {
    q: "I'm not tech-savvy. Can I still do this?",
    a: "Yes. Everything is point-and-click: upload a logo, pick a template and colours, add products with photos, and you're live. No coding needed.",
  },
  {
    q: "Can I change my store's design later?",
    a: "Anytime. The Design section lets you change your logo, colours, font, announcements, homepage sections, pages, menus and SEO. Changes go live as soon as you save.",
  },
  {
    q: "Do I need shipping and refund policy pages?",
    a: "Payment gateways like Razorpay and Cashfree ask for them before approving live payments. Zellpro gives you ready templates for shipping, returns, privacy and terms, already filled in with your store details. Just review and publish.",
  },
];

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function BigHeading({ children }: { children: string }) {
  const words = children.split(" ");
  return (
    <h2
      data-reveal-words
      aria-label={children}
      className="text-center text-[44px] font-bold leading-none tracking-[-0.04em] text-[#111] sm:text-6xl lg:text-[72px]"
    >
      {words.map((w, i) => (
        <span key={i} aria-hidden className="word" style={{ ["--i" as string]: i }}>
          {w}
          {i < words.length - 1 ? "\u00a0" : ""}
        </span>
      ))}
    </h2>
  );
}

function Bubble({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span className={`relative inline-block -rotate-2 rounded-2xl px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm ${color}`}>
      {children}
      <span className={`absolute -bottom-1.5 left-6 h-3 w-3 rotate-45 ${color}`} />
    </span>
  );
}

function PrimaryButton({ href, children, light }: { href: string; children: React.ReactNode; light?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-1.5 rounded-full px-6 py-3 text-sm font-bold transition ${
        light ? "bg-white text-[#111] hover:bg-white/90" : "bg-[#111] text-white hover:bg-black"
      }`}
    >
      {children} <ChevronRight className="h-4 w-4" />
    </Link>
  );
}

/** A feature panel: pastel background, white text card on the left, a mock-up on the right. */
function FeaturePanel({
  tint,
  badge,
  badgeColor,
  title,
  body,
  points,
  children,
}: {
  tint: string;
  badge: string;
  badgeColor: string;
  title: string;
  body: string;
  points?: string[];
  children: React.ReactNode;
}) {
  return (
    <div data-reveal="zoom" className={`grid gap-4 rounded-[32px] p-3 sm:p-4 lg:grid-cols-2 ${tint}`}>
      <div data-reveal="left" className="flex flex-col justify-center rounded-[26px] bg-white p-7 sm:p-10">
        <div>
          <Bubble color={badgeColor}>{badge}</Bubble>
        </div>
        <h3 className="mt-6 text-3xl font-bold leading-[1.1] tracking-[-0.03em] text-[#111] sm:text-[38px]">{title}</h3>
        <p className="mt-4 text-[15px] leading-relaxed text-slate-600">{body}</p>
        {points && (
          <ul className="mt-5 space-y-2">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-2 text-sm text-slate-700">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {p}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div data-reveal="right" className="flex min-h-[340px] items-center justify-center p-4 sm:p-8">{children}</div>
    </div>
  );
}

function Phone({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`w-[250px] rounded-[38px] border-[7px] border-[#1d1d1f] bg-white shadow-2xl ${className}`}>
      <div className="mx-auto mt-2 h-5 w-20 rounded-full bg-[#1d1d1f]" />
      <div className="px-4 pb-5 pt-3 text-[11px]">{children}</div>
    </div>
  );
}

function SmallCard({ icon, title, body, children }: { icon: React.ReactNode; title: React.ReactNode; body: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[28px] bg-white px-7 py-10 text-center">
      {children || <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-dashed border-stone-300 text-[#111]">{icon}</span>}
      <h3 className="mt-6 text-2xl font-bold leading-tight tracking-[-0.03em] text-[#111]">{title}</h3>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600">{body}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F4F4F4] text-[#111]">
      <ScrollAnimator />
      {/* Nav */}
      <header className="sticky top-0 z-40 bg-[#F4F4F4]/85 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
          <div className="flex items-center gap-9">
            <Link href="/" aria-label="Zellpro home">
              <ZellproLockup />
            </Link>
            <nav className="hidden items-center gap-7 text-sm font-semibold text-[#111] lg:flex">
              <a href="#features" className="hover:opacity-70">Why Zellpro</a>
              <a href="#pages" className="hover:opacity-70">Store Pages</a>
              <a href="#payments" className="hover:opacity-70">Payments</a>
              <a href="#pricing" className="hover:opacity-70">Pricing</a>
              <a href="#faq" className="hover:opacity-70">FAQ</a>
            </nav>
          </div>
          <div className="flex items-center gap-2.5">
            <Link href="/auth" className="rounded-full border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold hover:border-[#111]">
              Login
            </Link>
            <PrimaryButton href="/auth?mode=signup">Get Started</PrimaryButton>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden px-5 pb-28 pt-12 sm:px-8 sm:pt-16">
        <div className="pointer-events-none absolute inset-0 -z-0 bg-[radial-gradient(#d9d9d9_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10">
          <div className="text-center lg:text-left">
            <span className="zp-pop inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#04CE78] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#04CE78]" />
              </span>
              Built for Indian sellers
            </span>
            <h1 className="mt-6 text-[46px] font-semibold leading-[1.02] tracking-[-0.045em] text-[#111] sm:text-7xl xl:text-[84px]">
              Sell your
              <br />
              <RotatingWord />
              <br />
              online.
            </h1>
            <p className="mx-auto mt-6 max-w-md text-lg leading-relaxed text-slate-600 lg:mx-0">
              Your own store with couriers, payments and WhatsApp updates built in. Live in minutes, from ₹499/month.
            </p>
            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <PrimaryButton href="/auth?mode=signup">Start free trial</PrimaryButton>
              <a href="#features" className="inline-flex items-center gap-1.5 rounded-full px-5 py-3 text-sm font-semibold text-[#111] hover:bg-white">
                See how it works <ArrowRight className="h-4 w-4" />
              </a>
            </div>
            <p className="mt-5 text-xs text-slate-500">14-day free trial · No coding · Cancel anytime</p>
          </div>
          <div className="px-4 sm:px-14 lg:px-6">
            <HeroStoreDemo />
          </div>
        </div>
      </section>

      <main id="features" className="mx-auto max-w-6xl space-y-28 px-5 py-24 sm:px-8">
        {/* Build */}
        <section className="space-y-10">
          <BigHeading>Build Easy.</BigHeading>
          <FeaturePanel
            tint="bg-[#B9BCF3]"
            badge="Live in minutes"
            badgeColor="bg-[#5B5BD6]"
            title="A store that sells more, with zero tech skills"
            body="Pick a template, add your logo and colours, and your mobile-friendly store is ready. Every design setting has its own simple page: no developers, no confusing builders."
            points={["6 ready-made templates and 12 fonts", "Announcement bar, trust badges and homepage sections", "Favicon, Google title and description"]}
          >
            <Phone>
              <p className="text-center text-[10px] text-slate-400">Design › Basic Info</p>
              <p className="mt-2 text-center text-sm font-bold text-[#111]">What&apos;s your business called?</p>
              <div className="mt-3 rounded-lg border border-stone-300 px-3 py-2 text-xs text-[#111]">Urban Threads</div>
              <p className="mt-4 text-[10px] font-semibold text-slate-500">Logo size</p>
              <div className="mt-1 grid grid-cols-3 rounded-lg bg-stone-100 p-1 text-center text-[10px]">
                <span className="py-1 text-slate-400">Small</span>
                <span className="rounded-md bg-white py-1 font-semibold shadow-sm">Medium</span>
                <span className="py-1 text-slate-400">Large</span>
              </div>
              <p className="mt-4 text-[10px] font-semibold text-slate-500">Button colour</p>
              <div className="mt-1.5 flex gap-1.5">
                {["#111", "#5B5BD6", "#04CE78", "#E07A6B", "#C9A27A"].map((c) => (
                  <span key={c} className="h-6 w-6 rounded-md" style={{ backgroundColor: c }} />
                ))}
              </div>
              <div className="mt-6 rounded-lg bg-[#111] py-2 text-center text-[11px] font-bold text-white">Save Changes</div>
            </Phone>
          </FeaturePanel>
        </section>

        {/* Products */}
        <section className="space-y-10">
          <BigHeading>Add Products Easy.</BigHeading>
          <FeaturePanel
            tint="bg-[#BDE3B5]"
            badge="Upload in seconds"
            badgeColor="bg-[#D9774B]"
            title="Add products as easily as posting a photo"
            body="Upload images, set a price and publish. Photos are resized and compressed automatically so your store stays fast. Manage sizes, colours, stock and categories from one place."
            points={["Variants with their own price and stock", "Categories with cover images", "“Only 3 left” stock alerts for shoppers"]}
          >
            <Phone>
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#111]">Products</p>
                <span className="rounded-full border border-stone-300 px-2 py-0.5 text-[9px]">+ New Product</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {["#E9C9B5", "#B9CDE6", "#D8E6C3", "#EBD3E4"].map((c, i) => (
                  <div key={c}>
                    <div className="aspect-[4/5] rounded-lg" style={{ backgroundColor: c }} />
                    <p className="mt-1 text-[10px] font-semibold text-[#111]">{["Linen Shirt", "Denim Jacket", "Cotton Tee", "Silk Scarf"][i]}</p>
                    <p className="text-[9px] text-slate-500">{["₹1,299", "₹2,499", "₹599", "₹899"][i]} · {[12, 3, 40, 8][i]} in stock</p>
                  </div>
                ))}
              </div>
            </Phone>
          </FeaturePanel>
        </section>

        {/* Store pages */}
        <section id="pages" className="scroll-mt-24 space-y-10">
          <BigHeading>Every Page, Ready.</BigHeading>
          <FeaturePanel
            tint="bg-[#F6C9D6]"
            badge="Policies in one click"
            badgeColor="bg-[#D9467A]"
            title="Product pages, collections and policies, done for you"
            body="Every product gets its own shareable page, every category its own collection. Add About, Contact, Shipping, Refund, Privacy and Terms pages from ready templates, then pick what shows in your menu."
            points={[
              "Photo gallery, sizes, “Only 3 left” and related products",
              "Policy templates filled with your store details",
              "Header & footer menu editor",
              "Shopping bag remembered across pages",
            ]}
          >
            <div className="w-[290px] overflow-hidden rounded-2xl border border-black/5 bg-white shadow-2xl">
              <div className="flex items-center gap-1.5 border-b border-stone-100 bg-[#FAFAFA] px-3 py-2">
                <span className="h-2 w-2 rounded-full bg-[#FF5F57]" />
                <span className="h-2 w-2 rounded-full bg-[#FEBC2E]" />
                <span className="h-2 w-2 rounded-full bg-[#28C840]" />
                <span className="ml-2 truncate font-mono text-[9px] text-slate-400">urbanthreads.zellpro.in/products/linen-shirt</span>
              </div>
              <div className="p-4 text-[11px]">
                <p className="text-[9px] text-slate-400">Home › Shirts › Linen Shirt</p>
                <div className="mt-2 aspect-[4/3] rounded-lg bg-[#E9C9B5]" />
                <div className="mt-1.5 flex gap-1.5">
                  {["#E9C9B5", "#D6B39C", "#F2DED1"].map((c) => (
                    <span key={c} className="h-7 w-7 rounded-md border border-stone-200" style={{ backgroundColor: c }} />
                  ))}
                </div>
                <p className="mt-3 text-sm font-bold text-[#111]">Linen Shirt</p>
                <p className="font-mono text-sm font-bold text-[#111]">
                  ₹1,299 <span className="text-[10px] font-normal text-slate-400 line-through">₹1,799</span>
                </p>
                <div className="mt-2 flex gap-1.5">
                  {["S", "M", "L", "XL"].map((sz) => (
                    <span key={sz} className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${sz === "M" ? "border-[#111] bg-[#111] text-white" : "border-stone-300"}`}>{sz}</span>
                  ))}
                </div>
                <p className="mt-2 text-[10px] font-semibold text-amber-700">Hurry, only 3 left</p>
                <div className="mt-2 rounded-lg bg-[#111] py-2 text-center text-[10px] font-bold text-white">ADD TO BAG</div>
                <div className="mt-3 flex flex-wrap gap-1 border-t border-stone-100 pt-2 text-[9px] text-slate-500">
                  {["Shipping Policy", "Refunds", "Privacy", "Terms"].map((p) => (
                    <span key={p} className="rounded bg-stone-100 px-1.5 py-0.5">{p}</span>
                  ))}
                </div>
              </div>
            </div>
          </FeaturePanel>
        </section>

        {/* Customers */}
        <section className="space-y-10">
          <BigHeading>Get Customers Easy.</BigHeading>
          <div data-reveal-group="up" className="grid gap-5 md:grid-cols-2">
            <SmallCard icon={<Megaphone className="h-6 w-6" />} title={<>Announcements that <u className="decoration-[#E07A6B] decoration-2 underline-offset-4">convert</u>.</>} body="Rotating messages for offers and free-shipping thresholds, plus trust badges for COD, fast shipping and secure checkout." />
            <SmallCard icon={<Search className="h-6 w-6" />} title={<><u className="decoration-[#E07A6B] decoration-2 underline-offset-4">SEO</u> & AI search, ready.</>} body="Set your Google title, description and favicon, and an llms.txt description so AI assistants can recommend your store too." />
            <SmallCard icon={<MessageCircle className="h-6 w-6" />} title="Social links & WhatsApp chat." body="Link Instagram, Facebook, YouTube and more, and add a floating WhatsApp button so shoppers can ask before they buy." />
            <SmallCard icon={<Palette className="h-6 w-6" />} title="Your brand, your domain." body="Use your own logo, colours and font, and connect shop.yourbrand.com on Growth and Scale plans." />
          </div>
        </section>

        {/* Orders */}
        <section className="space-y-10">
          <BigHeading>Manage Orders Easy.</BigHeading>
          <div data-reveal="tilt" className="rounded-[32px] bg-white p-3 sm:p-4">
            <div className="relative flex min-h-[360px] items-center justify-center overflow-hidden rounded-[26px] bg-[#FCE7C3] px-4 py-10">
              <div className="absolute left-6 top-8 hidden md:block">
                <Bubble color="bg-[#6A86E8]">
                  <Bell className="mr-1 inline h-3.5 w-3.5" /> Instant notifications
                </Bubble>
              </div>
              <Phone>
                <p className="font-mono text-[11px] font-bold text-[#111]">ZP-URBN-4F2A91</p>
                <span className="mt-1 inline-block rounded-full bg-orange-50 px-2 py-0.5 text-[9px] font-semibold text-orange-700">Confirmed</span>
                <div className="mt-3 space-y-1.5 rounded-lg bg-stone-50 p-2.5 text-[10px]">
                  {[
                    ["Payment", "UPI · Paid"],
                    ["Courier", "Delhivery"],
                    ["AWB", "1490 2231 8842"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <span className="text-slate-500">{k}</span>
                      <span className="font-semibold text-[#111]">{v}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-center text-[10px] font-semibold">
                  <span className="rounded-lg border border-stone-300 py-1.5">Print label</span>
                  <span className="rounded-lg bg-[#111] py-1.5 text-white">Book courier</span>
                </div>
              </Phone>
              <div className="absolute bottom-8 right-6 hidden w-56 rotate-3 rounded-lg border border-dashed border-stone-400 bg-white p-3 text-[9px] shadow-lg md:block">
                <div className="flex justify-between font-bold">
                  <span>URBAN THREADS</span>
                  <span>SHIPPING LABEL</span>
                </div>
                <p className="mt-2 text-[8px] text-slate-400">DELIVER TO</p>
                <p className="text-xs font-bold">Ananya Iyer</p>
                <p className="text-slate-500">18 Church Street, Bengaluru 560001</p>
                <div className="mt-2 h-6 bg-[repeating-linear-gradient(90deg,#111_0_2px,transparent_2px_4px)]" />
              </div>
            </div>
            <div data-reveal-group="up" className="grid gap-8 px-4 py-12 text-center md:grid-cols-3">
              {[
                { icon: <Package className="h-6 w-6" />, t: "Track every order", b: "Filters, search, Ctrl+K quick search and a notification bell that tells you about new orders and payments." },
                { icon: <Truck className="h-6 w-6" />, t: "Book couriers in one click", b: "Connect your Shiprocket, Delhivery or DTDC account and get tracking numbers instantly, even for many orders at once." },
                { icon: <Printer className="h-6 w-6" />, t: "Labels & GST invoices", b: "Print 4×6 shipping labels with barcodes and A4 GST invoices straight from your browser." },
              ].map((c) => (
                <div key={c.t}>
                  <span className="mx-auto flex h-11 w-11 items-center justify-center text-[#111]">{c.icon}</span>
                  <h3 className="mt-3 text-lg font-bold text-[#111]">{c.t}</h3>
                  <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-600">{c.b}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pb-10 text-xs font-semibold text-slate-600">
              <span className="text-slate-400">Works with</span>
              {["Shiprocket", "Delhivery", "DTDC"].map((c) => (
                <span key={c} className="rounded-full border border-stone-200 bg-[#FAFAFA] px-3 py-1">{c}</span>
              ))}
            </div>
          </div>
          <div data-reveal-group="blur" className="grid gap-5 md:grid-cols-2">
            <SmallCard
              icon={<MessageCircle className="h-6 w-6" />}
              title={<>Customers get updates on <u className="decoration-[#25D366] decoration-2 underline-offset-4">WhatsApp</u>, automatically.</>}
              body="From “Order confirmed” to “Out for delivery”, updates go out from your own WhatsApp Business number."
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-stone-300">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#25D366] text-white">
                  <MessageCircle className="h-6 w-6" />
                </span>
              </span>
            </SmallCard>
            <div className="flex items-center justify-center rounded-[28px] bg-white p-8">
              <div className="w-full max-w-xs overflow-hidden rounded-2xl border border-stone-200">
                <div className="bg-[#0B6B5D] px-4 py-2.5 text-xs font-semibold text-white">Urban Threads ✓</div>
                <div className="space-y-2 bg-[#EFE7DD] p-3 text-[11px]">
                  {["✅ Order ZP-URBN-4F2A91 confirmed! Total ₹1,898.", "📦 Shipped with Delhivery. Track: 1490 2231 8842", "🚚 Out for delivery today."].map((m) => (
                    <p key={m} className="max-w-[85%] rounded-lg rounded-tl-none bg-white px-3 py-2 shadow-sm">{m}</p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Payments */}
        <section id="payments" className="scroll-mt-24 space-y-10">
          <BigHeading>Collect Payments Easy.</BigHeading>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div data-reveal="zoom" className="flex items-center justify-center rounded-[32px] border-2 border-dashed border-stone-300 p-8">
              <Phone>
                <p className="text-sm font-bold text-[#111]">Payment</p>
                <div className="mt-3 space-y-2">
                  {[
                    { t: "Pay Online", d: "UPI, cards & netbanking", on: true },
                    { t: "Pay via UPI", d: "Scan QR or use any UPI app" },
                    { t: "Cash on Delivery", d: "Pay when it arrives · +₹40" },
                  ].map((o) => (
                    <div key={o.t} className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 ${o.on ? "border-[#111] bg-stone-50" : "border-stone-200"}`}>
                      <span className={`mt-0.5 h-3 w-3 rounded-full border-2 ${o.on ? "border-[#111] bg-[#111]" : "border-stone-300"}`} />
                      <span>
                        <span className="block font-semibold text-[#111]">{o.t}</span>
                        <span className="block text-[9px] text-slate-500">{o.d}</span>
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-lg bg-[#111] py-2 text-center text-[11px] font-bold text-white">Continue to Pay · ₹1,898</div>
              </Phone>
            </div>
            <div data-reveal-group="right" className="space-y-4">
              {[
                { icon: <CreditCard className="h-5 w-5" />, t: "Your own Razorpay or Cashfree account", b: "Connect your gateway in a minute. Money goes straight to your bank. Orders confirm only after the payment succeeds.", tags: ["UPI", "Cards", "Netbanking", "Wallets"] },
                { icon: <Smartphone className="h-5 w-5" />, t: "Pay via UPI & Notify", b: "No gateway? Show a QR code with the exact amount. Customers send the UPI reference and you approve it with one tap." },
                { icon: <BadgeIndianRupee className="h-5 w-5" />, t: "Cash on Delivery, your way", b: "Add a COD fee and set minimum or maximum order values for COD to cut down on returns." },
                { icon: <RotateCcw className="h-5 w-5" />, t: "Refunds from the order page", b: "Full or partial refunds go back through your gateway, or are recorded for COD and UPI orders." },
              ].map((c, i) => (
                <div key={c.t} className={`rounded-2xl bg-white p-6 ${i === 0 ? "border-2 border-[#5B5BD6]" : "border border-stone-200"}`}>
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 text-[#111]">{c.icon}</span>
                    <div>
                      <h3 className="font-bold text-[#111]">{c.t}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">{c.b}</p>
                      {c.tags && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {c.tags.map((t) => (
                            <span key={t} className="rounded border border-stone-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{t}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-24 space-y-10">
          <div data-reveal="blur" className="rounded-[32px] border-2 border-dashed border-stone-400 px-6 py-12 text-center">
            <h2 className="text-4xl font-bold tracking-[-0.04em] text-[#111] sm:text-6xl">All this, from ₹499</h2>
            <p className="mt-4 text-base text-slate-600">Try free for 14 days, then pick the plan that fits your store.</p>
          </div>
          <div data-reveal-group="zoom" className="grid gap-5 lg:grid-cols-3">
            {PLANS.map((p) => (
              <div
                key={p.name}
                className={`flex flex-col overflow-hidden rounded-[28px] bg-white ${p.featured ? "border-2 border-[#5B5BD6] shadow-xl" : "border border-dashed border-stone-300"}`}
              >
                <div className="flex-1 p-7">
                  <p className="text-sm font-medium text-[#111]">{p.name}</p>
                  <p className="text-xs text-slate-500">{p.note}</p>
                  <p className="mt-4 text-5xl font-bold tracking-[-0.04em] text-[#111]">
                    {p.price}
                    <span className="text-base font-medium tracking-normal text-slate-500">/month</span>
                  </p>
                  <Link
                    href="/auth?mode=signup"
                    className="mt-6 flex items-center justify-center gap-1 rounded-xl bg-[#111] py-3 text-sm font-bold text-white hover:bg-black"
                  >
                    Start 14-day free trial <ChevronRight className="h-4 w-4" />
                  </Link>
                  <ul className="mt-6 space-y-2.5 text-sm">
                    {p.yes.map((f) => (
                      <li key={f} className="flex gap-2 text-[#222]">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {f}
                      </li>
                    ))}
                    {p.no.map((f) => (
                      <li key={f} className="flex gap-2 text-slate-400">
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" /> {f}
                      </li>
                    ))}
                  </ul>
                </div>
                {p.featured && <p className="bg-[#5B5BD6] py-2.5 text-center text-xs font-bold uppercase tracking-[0.2em] text-white">Recommended</p>}
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-slate-500">
            Prices exclude GST. Razorpay and Cashfree charge their own fees on online payments, paid to them directly.
          </p>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-24 space-y-10">
          <BigHeading>Frequently Asked</BigHeading>
          <div data-reveal-group="up" className="mx-auto max-w-2xl divide-y divide-stone-300 border-y border-stone-300">
            {FAQS.map((f) => (
              <details key={f.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-[#111] [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <ChevronDown className="h-4 w-4 shrink-0 transition group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Closing CTA */}
        <section data-reveal="zoom" className="overflow-hidden rounded-[32px] bg-[radial-gradient(120%_140%_at_85%_10%,#04CE78_0%,#0E5C4A_35%,#162338_75%)] px-8 py-14 text-white sm:px-14">
          <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
            <div>
              <h2 className="max-w-lg text-4xl font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">The online store that runs your whole business.</h2>
              <p className="mt-3 text-white/80">Start free for 14 days. No card needed to look around.</p>
              <div className="mt-7">
                <PrimaryButton href="/auth?mode=signup" light>
                  Get Started
                </PrimaryButton>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                [<Truck key="t" className="h-4 w-4" />, "3 couriers"],
                [<CreditCard key="c" className="h-4 w-4" />, "COD + online + UPI"],
                [<MessageCircle key="m" className="h-4 w-4" />, "WhatsApp updates"],
                [<Receipt key="r" className="h-4 w-4" />, "GST invoices"],
              ].map(([icon, label]) => (
                <span key={String(label)} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 backdrop-blur">
                  {icon} {label}
                </span>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-[#F4F4F4]">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <ZellproLockup />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600">
              Zellpro by Boomspace helps small businesses across India go online, ship faster and get paid, all from one dashboard.
            </p>
          </div>
          <div className="text-sm">
            <p className="font-bold text-[#111]">Product</p>
            <ul className="mt-3 space-y-2 text-slate-600">
              <li><a href="#features" className="hover:text-[#111]">Features</a></li>
              <li><a href="#payments" className="hover:text-[#111]">Payments</a></li>
              <li><a href="#pricing" className="hover:text-[#111]">Pricing</a></li>
              <li><a href="#faq" className="hover:text-[#111]">FAQ</a></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="font-bold text-[#111]">Get started</p>
            <ul className="mt-3 space-y-2 text-slate-600">
              <li><Link href="/auth?mode=signup" className="hover:text-[#111]">Create your store</Link></li>
              <li><Link href="/auth" className="hover:text-[#111]">Login</Link></li>
              <li>
                <Link href="/auth?mode=signup" className="inline-flex items-center gap-1 font-semibold text-[#111]">
                  Start free trial <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <p className="border-t border-stone-200 py-5 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} Zellpro by Boomspace. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
