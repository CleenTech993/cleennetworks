import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  CreditCard,
  MapPin,
  Menu,
  Package,
  Radio,
  Router,
  Search,
  Shield,
  ShoppingBag,
  Wifi,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { LandingPhone } from "@/components/landing-phone";
import { ShopOrderTrackingTimeline, ShopProductThumbnail } from "@/components/shop-order-tracking";
import { StatusDot } from "@/components/status-dot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import {
  formatShopKes,
  SHOP_CATEGORY_LABELS,
  SHOP_CATEGORY_ORDER,
  SHOP_ORDER_STATUS_LABELS,
} from "@/lib/device-shop-catalog";
import {
  getPublicDeviceShopCatalog,
  trackPublicDeviceShopOrder,
} from "@/lib/device-shop.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ISP Management Software for MikroTik | NetGrid" },
      {
        name: "description",
        content:
          "Manage a hotspot or PPPoE ISP with MikroTik provisioning, M-Pesa payments, and live router monitoring in one platform.",
      },
      { property: "og:title", content: "ISP Management Software for MikroTik | NetGrid" },
      {
        property: "og:description",
        content:
          "Manage a hotspot or PPPoE ISP with MikroTik provisioning, M-Pesa payments, and live router monitoring in one platform.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "ISP Management Software for MikroTik | NetGrid" },
      {
        name: "twitter:description",
        content:
          "Manage a hotspot or PPPoE ISP with MikroTik provisioning, M-Pesa payments, and live router monitoring in one platform.",
      },
    ],
    links: [{ rel: "canonical", href: "/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "NetGrid",
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          description:
            "Manage a hotspot or PPPoE ISP with MikroTik provisioning, M-Pesa payments, and live router monitoring.",
        }),
      },
    ],
  }),
  component: Landing,
});

const NAV_LINKS = [
  ["features", "Platform"],
  ["shop", "Shop"],
  ["track-order", "Track order"],
  ["how-it-works", "How it works"],
  ["pricing", "Pricing"],
] as const;

const routers = [
  { name: "Kakamega Market", status: "online", detail: "128 users" },
  { name: "Mumias Plaza", status: "online", detail: "64 users" },
  { name: "Lurambi Apartments", status: "degraded", detail: "High latency" },
  { name: "Butere Cyber", status: "offline", detail: "Down 14 min" },
];

const payments = [
  { amount: "KES 50", item: "1-hour pass", when: "2 min ago" },
  { amount: "KES 300", item: "Weekly pass", when: "9 min ago" },
  { amount: "KES 1,500", item: "Home fibre, monthly", when: "26 min ago" },
];

const steps = [
  {
    title: "Create your ISP workspace",
    body: "Enter your business name, contact person, phone and email. Verify your email if prompted—no super-admin approval is needed.",
  },
  {
    title: "Connect your MikroTik",
    body: "Add a router in the console and paste the generated setup command into its terminal.",
  },
  {
    title: "Configure services and go live",
    body: "Set up hotspot or PPPoE packages, your branded portal and your M-Pesa collections.",
  },
];

const features = [
  {
    icon: Router,
    title: "Router setup in one line",
    body: "A single generated command configures hotspot, PPPoE and monitoring on a MikroTik.",
  },
  {
    icon: Wifi,
    title: "Your own captive portal",
    body: "Your logo and colours, with voucher redemption and M-Pesa checkout built in.",
  },
  {
    icon: CreditCard,
    title: "M-Pesa payments",
    body: "Customers pay through your Daraja account. Packages activate as soon as payment is confirmed.",
  },
  {
    icon: Radio,
    title: "Hotspot and PPPoE",
    body: "Sell Wi-Fi by the hour or manage monthly home subscribers from the same console.",
  },
  {
    icon: BarChart3,
    title: "Live monitoring",
    body: "Router status, CPU, memory, traffic and revenue, updated as they happen.",
  },
  {
    icon: Shield,
    title: "Separate workspaces",
    body: "Every ISP gets an isolated workspace. Team members can hold multiple roles, such as technician and billing agent.",
  },
  {
    icon: CreditCard,
    title: "Clear monthly platform invoices",
    body: "Hotspot and voucher income is charged 2%; PPPoE income is charged 1%. Review the monthly breakdown and submit your M-Pesa payment code in the console.",
  },
];

function Landing() {
  const navigate = useNavigate();
  const demoAppUrl = import.meta.env.VITE_DEMO_APP_URL?.trim();
  const { roles, isSuperAdmin } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [shopSearch, setShopSearch] = useState("");
  const [trackingOrderNumber, setTrackingOrderNumber] = useState("");
  const [trackingPhone, setTrackingPhone] = useState("");
  const canOrderFromConsole = roles.includes("tenant_admin") || isSuperAdmin;

  const {
    data: shopData,
    isLoading: loadingShop,
    isError: shopError,
    refetch: refetchShop,
  } = useQuery({
    queryKey: ["public-device-shop-catalog"],
    queryFn: () => getPublicDeviceShopCatalog(),
    staleTime: 60_000,
  });

  const products = useMemo(() => shopData?.products ?? [], [shopData?.products]);
  const trackOrder = useMutation({
    mutationFn: () =>
      trackPublicDeviceShopOrder({
        data: { orderNumber: trackingOrderNumber, phone: trackingPhone },
      }),
  });
  const availableCategories = useMemo(
    () =>
      SHOP_CATEGORY_ORDER.filter((category) =>
        products.some((product) => product.category === category),
      ),
    [products],
  );
  const filteredProducts = useMemo(() => {
    const query = shopSearch.trim().toLowerCase();
    return products.filter((product) => {
      if (selectedCategory !== "all" && product.category !== selectedCategory) return false;
      if (!query) return true;
      return [product.name, product.sku, product.description].some((field) =>
        field.toLowerCase().includes(query),
      );
    });
  }, [products, selectedCategory, shopSearch]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [section, setSection] = useState("");
  // Highlight the navbar link for the section being read, and scroll smoothly to it.
  useEffect(() => {
    const root = document.documentElement;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      root.style.scrollBehavior = "smooth";
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setSection(entry.target.id);
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    for (const [id] of [["top"], ...NAV_LINKS]) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => {
      observer.disconnect();
      root.style.scrollBehavior = "";
    };
  }, []);

  useEffect(() => {
    let active = true;
    const currentHost = window.location.hostname.toLowerCase();
    const canonicalHost = (import.meta.env.VITE_APP_CANONICAL_HOST ?? "").trim().toLowerCase();
    if (currentHost.endsWith(".workers.dev") || (canonicalHost && currentHost === canonicalHost))
      return;

    void fetch("/api/public/domain", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 404) return null;
        if (!response.ok) throw new Error("Custom domain is temporarily unavailable.");
        return (await response.json()) as { purpose?: string; slug?: string };
      })
      .then((mapping) => {
        if (!active || !mapping) return;
        if (mapping.purpose === "hotspot" && mapping.slug) {
          void navigate({ to: "/p/$slug", params: { slug: mapping.slug } });
        } else if (mapping.purpose === "console") {
          window.location.assign("/login");
        }
      })
      .catch((error: unknown) => {
        if (active) console.error("Custom domain routing failed", error);
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6f8fc] text-[#101828]">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0a1430]/95 text-white backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 sm:px-8 lg:px-12">
          <a href="#top" aria-label="NetGrid home" className="rounded-md">
            <Brand className="text-white" />
          </a>
          <nav className="hidden items-center gap-1 text-sm font-medium lg:flex" aria-label="Main">
            {NAV_LINKS.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                aria-current={section === id ? "true" : undefined}
                className="rounded-full px-3.5 py-1.5 text-white/70 transition-colors hover:text-white aria-[current]:bg-white/10 aria-[current]:text-white"
              >
                {label}
              </a>
            ))}
          </nav>
          <nav className="flex items-center gap-1.5" aria-label="Account">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="text-white/85 hover:bg-white/10 hover:text-white"
            >
              <Link preload="intent" to="/login">
                Sign in
              </Link>
            </Button>
            <Button
              asChild
              size="sm"
              className="rounded-full bg-white px-4 text-[#0a1430] hover:bg-[#dbe6ff]"
            >
              <Link preload="intent" to="/signup" search={{ demo: false }}>
                Get started
              </Link>
            </Button>
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/10 hover:text-white lg:hidden"
                  aria-label="Open menu"
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-64">
                <SheetTitle>Menu</SheetTitle>
                <nav className="mt-4 flex flex-col" aria-label="Sections">
                  {NAV_LINKS.map(([id, label]) => (
                    <a
                      key={id}
                      href={`#${id}`}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-md px-2 py-3 text-base font-medium hover:bg-muted"
                    >
                      {label}
                    </a>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
          </nav>
        </div>
      </header>

      <main>
        <section id="top" className="relative overflow-hidden bg-[#0a1430] text-white">
          <div className="bg-grid pointer-events-none absolute inset-0" />
          <div className="pointer-events-none absolute -right-40 -top-40 h-[40rem] w-[40rem] rounded-full bg-[#2563eb] opacity-30 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 py-16 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:px-12 lg:py-24">
            <div>
              <h1 className="max-w-2xl font-display text-5xl font-semibold leading-[1.02] tracking-[-0.045em] sm:text-6xl lg:text-[4.5rem]">
                They pay with <span className="whitespace-nowrap">M-Pesa.</span> They’re online.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-white/75 sm:text-lg sm:leading-8">
                NetGrid runs your MikroTik hotspot and PPPoE business: routers, plans, payments and
                customers in one place.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button
                  asChild
                  size="lg"
                  className="h-12 rounded-full bg-[#3b82f6] px-6 text-base text-white hover:bg-[#2563eb]"
                >
                  <Link preload="intent" to="/signup" search={{ demo: false }}>
                    Create your workspace <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                {demoAppUrl && (
                  <Button
                    asChild
                    size="lg"
                    variant="outline"
                    className="h-12 rounded-full border-white/30 bg-transparent px-5 text-white hover:bg-white/10 hover:text-white"
                  >
                    <a href={demoAppUrl} target="_blank" rel="noopener noreferrer">
                      Open the live demo
                    </a>
                  </Button>
                )}
              </div>
              {demoAppUrl && (
                <p className="mt-3 text-sm text-white/65">
                  Read-only demo: username <strong className="text-white">admin</strong>, password{" "}
                  <strong className="text-white">123456</strong>
                </p>
              )}
              <ul className="mt-10 grid max-w-xl gap-3 text-sm text-white/80 sm:grid-cols-2">
                {[
                  "One command sets up a MikroTik",
                  "Your logo on the Wi-Fi portal",
                  "Money goes to your M-Pesa account",
                  "See which routers are down",
                ].map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-[#34d399]" /> {point}
                  </li>
                ))}
              </ul>
            </div>
            <LandingPhone />
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 pt-16 sm:px-8" aria-label="Operator console">
          <h2 className="text-center font-display text-3xl font-semibold tracking-tight text-[#0f1e3d] sm:text-4xl">
            And you watch it happen.
          </h2>
          <div className="relative mx-auto mt-8 w-full max-w-[42rem] pb-16">
            <div className="relative rounded-[1.7rem] border border-white/10 bg-[#0c1733] p-3 shadow-[0_32px_90px_-32px_rgba(15,30,70,0.5)] sm:p-4">
              <div className="rounded-[1.2rem] border border-white/10 bg-[#111f42] p-4 text-white sm:p-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#1f356b] text-[#a9c7ff]">
                      <Activity className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Network overview</p>
                      <p className="mt-0.5 text-xs text-white/50">ISP workspace · Live status</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#3b6fd6]/40 bg-[#173061] px-3 py-1.5 text-xs font-medium text-[#c3d8ff]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" /> Monitoring
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.045] p-3.5">
                    <p className="text-xs text-white/50">Routers online</p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight">
                      2<span className="ml-1 text-sm font-normal text-white/40">/ 4</span>
                    </p>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-1/2 rounded-full bg-[#60a5fa]" />
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.045] p-3.5">
                    <p className="text-xs text-white/50">Active sessions</p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight">192</p>
                    <p className="mt-2 text-[11px] text-[#93c5fd]">Across all sites</p>
                  </div>
                  <div className="col-span-2 rounded-xl border border-white/[0.07] bg-white/[0.045] p-3.5 sm:col-span-1">
                    <p className="text-xs text-white/50">Payments today</p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight">
                      KES 1,850
                    </p>
                    <p className="mt-2 text-[11px] text-white/40">M-Pesa collections</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-[1.1fr_0.9fr]">
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.035] p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Router health</p>
                        <p className="mt-1 text-xs text-white/45">Status across your sites</p>
                      </div>
                      <Router className="h-4 w-4 text-[#93c5fd]" />
                    </div>
                    <ul className="mt-3 space-y-1.5">
                      {routers.slice(0, 3).map((router) => (
                        <li
                          key={router.name}
                          className="flex items-center gap-2.5 rounded-lg bg-white/[0.04] px-2.5 py-2"
                        >
                          <StatusDot status={router.status} />
                          <span className="min-w-0 flex-1 truncate text-xs text-white/80">
                            {router.name}
                          </span>
                          <span className="text-[10px] text-white/40">{router.detail}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.035] p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Recent activity</p>
                        <p className="mt-1 text-xs text-white/45">Payments received</p>
                      </div>
                      <CreditCard className="h-4 w-4 text-[#93c5fd]" />
                    </div>
                    <ul className="mt-3 space-y-2.5">
                      {payments.slice(0, 3).map((payment) => (
                        <li key={payment.item} className="flex items-center gap-2">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#1f356b] text-[#a9c7ff]">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[11px] text-white/75">
                              {payment.item}
                            </span>
                            <span className="block text-[10px] text-white/40">{payment.when}</span>
                          </span>
                          <span className="text-[11px] font-medium tabular-nums text-white/85">
                            {payment.amount}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <p className="mt-3 text-right text-[10px] text-white/30">
                  Illustrative sample dashboard
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-16 border-y border-[#e3e8f2] bg-white/75">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
            <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-[#2563eb]">
                  ONE WORKSPACE
                </p>
                <h2 className="mt-3 max-w-xl font-display text-3xl font-semibold tracking-tight text-[#0f1e3d] sm:text-4xl">
                  Less tab-switching.
                  <br className="hidden sm:block" /> More network clarity.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-[#5b6780] sm:text-base">
                The tools to run day-to-day ISP operations, from router setup to customer payments,
                connected in one place.
              </p>
            </div>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, body }, index) => (
                <article
                  key={title}
                  className={`group rounded-2xl border border-[#e3e8f2] bg-[#fbfcfe] p-6 transition-all hover:-translate-y-1 hover:border-[#bfd0f7] hover:shadow-[0_18px_40px_-28px_rgba(29,78,216,0.35)] ${index === 0 ? "lg:col-span-2 lg:flex lg:items-start lg:gap-6" : ""}`}
                >
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#e8efff] text-[#1d4ed8] transition-colors group-hover:bg-[#dbe6ff]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className={index === 0 ? "mt-4 lg:mt-0" : "mt-5"}>
                    <h3 className="font-display text-lg font-semibold tracking-tight text-[#12213f]">
                      {title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-[#5b6780]">{body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="shop" className="scroll-mt-16 border-b border-[#e3e8f2] bg-[#f6f8fc]">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-[#2563eb]">
                  EQUIPMENT SHOP
                </p>
                <h2 className="mt-3 max-w-xl font-display text-3xl font-semibold tracking-tight text-[#0f1e3d] sm:text-4xl">
                  Hardware ready for your network.
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-[#5b6780] sm:text-base">
                  Browse routers, ONTs, access points and fiber essentials supplied by NetGrid. Shop
                  with guest checkout, pay with M-Pesa, track deliveries, or request a custom
                  quotation for a larger rollout.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button asChild className="rounded-full bg-[#1d4ed8] px-5 hover:bg-[#1e40af]">
                  <Link preload="intent" to="/marketplace">
                    <ShoppingBag className="mr-2 h-4 w-4" />
                    Browse marketplace
                  </Link>
                </Button>
                {canOrderFromConsole && (
                  <Button asChild variant="outline" className="rounded-full border-[#cdd8ee] px-5">
                    <Link to="/tenant/shop">Order from console</Link>
                  </Button>
                )}
              </div>
            </div>

            {products.length > 0 && (
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div
                  className="flex flex-wrap items-center gap-2"
                  role="tablist"
                  aria-label="Equipment categories"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      selectedCategory === "all"
                        ? "bg-[#1d4ed8] text-white"
                        : "border border-[#d8e0ee] bg-white text-[#46526b] hover:border-[#b3c6f0] hover:text-[#0f1e3d]"
                    }`}
                  >
                    All ({products.length})
                  </button>
                  {availableCategories.map((category) => {
                    const count = products.filter((item) => item.category === category).length;
                    const active = selectedCategory === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => setSelectedCategory(category)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? "bg-[#1d4ed8] text-white"
                            : "border border-[#d8e0ee] bg-white text-[#46526b] hover:border-[#b3c6f0] hover:text-[#0f1e3d]"
                        }`}
                      >
                        {SHOP_CATEGORY_LABELS[category] ?? category} ({count})
                      </button>
                    );
                  })}
                </div>
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7690]" />
                  <Input
                    value={shopSearch}
                    onChange={(event) => setShopSearch(event.target.value)}
                    placeholder="Search routers, ONTs, SKU…"
                    aria-label="Search equipment"
                    className="h-9 rounded-full border-[#d8e0ee] bg-white pl-9 text-sm text-[#0f1e3d] placeholder:text-[#6b7690]"
                  />
                </div>
              </div>
            )}

            {shopError ? (
              <div className="mt-8 rounded-2xl border border-[#e3e8f2] bg-white p-6 text-center">
                <p className="text-sm font-semibold text-[#12213f]">
                  The equipment catalogue could not be loaded right now.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-3 rounded-full border-[#cdd8ee]"
                  onClick={() => void refetchShop()}
                >
                  Try again
                </Button>
              </div>
            ) : loadingShop ? (
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className="h-60 animate-pulse rounded-2xl border border-[#e3e8f2] bg-white/80"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-dashed border-[#cbd6ea] bg-white/70 p-10 text-center">
                <Package className="mx-auto h-8 w-8 text-[#2563eb]" />
                <h3 className="mt-3 font-display text-lg font-semibold text-[#12213f]">
                  Catalogue is being stocked
                </h3>
                <p className="mt-1 text-sm text-[#5b6780]">
                  Check back soon for available routers, ONTs and network hardware.
                </p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-dashed border-[#cbd6ea] bg-white/70 p-10 text-center">
                <p className="font-display text-base font-semibold text-[#12213f]">
                  No equipment matched your filter.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-3 rounded-full border-[#cdd8ee]"
                  onClick={() => {
                    setSelectedCategory("all");
                    setShopSearch("");
                  }}
                >
                  Clear filters
                </Button>
              </div>
            ) : (
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredProducts.map((product) => {
                  const inStock = product.available_stock > 0;
                  return (
                    <article
                      key={product.id}
                      className="group flex min-h-60 flex-col rounded-2xl border border-[#e3e8f2] bg-[#fbfcfe] p-5 transition-all hover:-translate-y-1 hover:border-[#bfd0f7] hover:shadow-[0_18px_40px_-28px_rgba(29,78,216,0.35)]"
                    >
                      <div className="relative">
                        <ShopProductThumbnail
                          name={product.name}
                          category={product.category}
                          imageUrl={product.image_url}
                          className="h-44 w-full"
                        />
                        <Badge
                          variant="outline"
                          className="absolute right-2.5 top-2.5 border-[#d8e0ee] bg-white/95 text-[#33415c]"
                        >
                          {SHOP_CATEGORY_LABELS[product.category] ?? "Equipment"}
                        </Badge>
                      </div>
                      <div className="mt-4 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#66718a]">
                          {product.sku}
                        </p>
                        <h3 className="mt-1 font-display text-lg font-semibold tracking-tight text-[#12213f]">
                          {product.name}
                        </h3>
                        {product.description && (
                          <p className="mt-2 line-clamp-3 text-sm leading-6 text-[#5b6780]">
                            {product.description}
                          </p>
                        )}
                      </div>
                      <div className="mt-5 flex items-end justify-between gap-3 border-t border-[#e7ebf3] pt-4">
                        <div>
                          <p className="font-display text-lg font-semibold text-[#0f1e3d]">
                            {formatShopKes(product.price_kes)}
                          </p>
                          <p
                            className={`mt-0.5 text-xs font-medium ${
                              inStock ? "text-[#1d4ed8]" : "text-[#8b5e54]"
                            }`}
                          >
                            {inStock ? `${product.available_stock} in stock` : "Out of stock"}
                          </p>
                        </div>
                        {!inStock ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled
                            className="rounded-full border-[#d8e0ee]"
                          >
                            Out of stock
                          </Button>
                        ) : canOrderFromConsole ? (
                          <Button
                            asChild
                            size="sm"
                            className="rounded-full bg-[#1d4ed8] px-4 hover:bg-[#1e40af]"
                          >
                            <Link to="/tenant/shop" search={{ product: product.id }}>
                              Order in console
                              <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        ) : (
                          <Button
                            asChild
                            size="sm"
                            className="rounded-full bg-[#1d4ed8] px-4 hover:bg-[#1e40af]"
                          >
                            <Link preload="intent" to="/marketplace">
                              Shop now
                              <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section id="track-order" className="scroll-mt-16 border-b border-[#e3e8f2] bg-white/75">
          <div className="mx-auto grid max-w-7xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:px-12">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-[#2563eb]">
                ORDER TRACKING
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#0f1e3d]">
                Know where your equipment is.
              </h2>
              <p className="mt-3 text-sm leading-6 text-[#5b6780]">
                Enter the order number and M-Pesa phone used at checkout to view payment, courier
                details, and the latest delivery updates.
              </p>
            </div>
            <div className="rounded-2xl border border-[#e3e8f2] bg-[#fbfcfe] p-5 sm:p-6">
              <form
                className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                onSubmit={(event) => {
                  event.preventDefault();
                  trackOrder.mutate();
                }}
              >
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium text-[#12213f]">Order number</span>
                  <Input
                    required
                    maxLength={40}
                    value={trackingOrderNumber}
                    onChange={(event) => setTrackingOrderNumber(event.target.value)}
                    placeholder="DS-YYMMDD-XXXXXXXX"
                    className="border-[#d8e0ee] bg-white text-[#0f1e3d]"
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium text-[#12213f]">Checkout phone</span>
                  <Input
                    required
                    type="tel"
                    maxLength={30}
                    value={trackingPhone}
                    onChange={(event) => setTrackingPhone(event.target.value)}
                    placeholder="07XX XXX XXX"
                    className="border-[#d8e0ee] bg-white text-[#0f1e3d]"
                  />
                </label>
                <Button
                  type="submit"
                  disabled={trackOrder.isPending}
                  className="bg-[#1d4ed8] hover:bg-[#1e40af]"
                >
                  {trackOrder.isPending ? "Looking up…" : "Track order"}
                </Button>
              </form>

              {trackOrder.error && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  {trackOrder.error.message}
                </p>
              )}
              {trackOrder.data && (
                <article className="mt-5 space-y-4 rounded-xl border border-[#e3e8f2] bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-[#5b6780]">Order</p>
                      <h3 className="mt-1 font-semibold text-[#0f1e3d]">
                        {trackOrder.data.order_number}
                      </h3>
                    </div>
                    <Badge variant="secondary">
                      {SHOP_ORDER_STATUS_LABELS[trackOrder.data.status] ?? trackOrder.data.status}
                    </Badge>
                  </div>
                  <ShopOrderTrackingTimeline
                    status={trackOrder.data.status}
                    courierName={trackOrder.data.courier_name}
                    trackingReference={trackOrder.data.tracking_reference}
                    estimatedDeliveryAt={trackOrder.data.estimated_delivery_at}
                    events={trackOrder.data.events}
                  />
                  <div className="flex items-start gap-2 text-sm text-[#4b5870]">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1d4ed8]" />
                    <span>
                      {[
                        trackOrder.data.delivery_address,
                        trackOrder.data.shipping_town,
                        trackOrder.data.shipping_county,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </div>
                  <div className="space-y-2 border-t pt-3">
                    {trackOrder.data.items.map((item) => (
                      <div key={item.id} className="flex justify-between gap-3 text-sm">
                        <span className="text-[#5b6780]">
                          {item.quantity} × {item.product_name}
                        </span>
                        <span className="font-medium text-[#12213f]">
                          {formatShopKes(item.line_total_kes)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t pt-2 text-sm font-semibold text-[#0f1e3d]">
                      <span>Total</span>
                      <span>{formatShopKes(trackOrder.data.total_kes)}</span>
                    </div>
                  </div>
                </article>
              )}
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="scroll-mt-16 mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:px-12 lg:py-24"
        >
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#2563eb]">
              GET UP AND RUNNING
            </p>
            <h2 className="mt-3 max-w-md font-display text-3xl font-semibold tracking-tight text-[#0f1e3d] sm:text-4xl">
              Your next step is a simple one.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-[#5b6780] sm:text-base">
              Create your workspace and configure your services when you’re ready. No approval queue
              to hold up setup.
            </p>
            <Button asChild className="mt-7 rounded-full bg-[#1d4ed8] px-5 hover:bg-[#1e40af]">
              <Link preload="intent" to="/signup" search={{ demo: false }}>
                Start setting up <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <ol className="grid gap-3">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="flex gap-5 rounded-2xl border border-[#e3e8f2] bg-white/75 p-5 sm:p-6"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8efff] font-display text-sm font-semibold text-[#1d4ed8]">
                  0{index + 1}
                </span>
                <div>
                  <h3 className="font-display text-lg font-semibold tracking-tight text-[#12213f]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-6 text-[#5b6780]">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section
          id="pricing"
          className="scroll-mt-16 mx-auto max-w-7xl px-5 pb-20 sm:px-8 lg:px-12 lg:pb-24"
        >
          <div className="relative overflow-hidden rounded-[1.75rem] bg-[#12213f] px-6 py-8 text-white sm:px-10 sm:py-10 lg:px-12">
            <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full border border-white/[0.08]" />
            <div className="pointer-events-none absolute -right-5 -top-14 h-52 w-52 rounded-full border border-white/[0.08]" />
            <div className="relative grid gap-8 lg:grid-cols-[1fr_0.85fr] lg:items-center">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-[#a9c7ff]">
                  CLEAR MONTHLY COMMISSION
                </p>
                <h2 className="mt-3 max-w-xl font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  Know what you owe.
                  <br />
                  See how it’s calculated.
                </h2>
                <p className="mt-4 max-w-xl text-sm leading-6 text-white/65 sm:text-base">
                  Your monthly invoice separates hotspot and PPPoE income. Review the breakdown, pay
                  the platform PayBill, and follow your payment status in the console.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
                  <p className="text-sm text-white/65">Hotspot / voucher</p>
                  <p className="mt-2 font-display text-3xl font-semibold">2%</p>
                  <p className="mt-1 text-xs text-white/45">of successful income</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
                  <p className="text-sm text-white/65">PPPoE</p>
                  <p className="mt-2 font-display text-3xl font-semibold">1%</p>
                  <p className="mt-1 text-xs text-white/45">of successful income</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-8 lg:px-12">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#dbe4f6] bg-[#edf2ff] p-6 sm:flex-row sm:items-center sm:p-9">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-[#2563eb]">
                READY WHEN YOU ARE
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#0f1e3d] sm:text-3xl">
                Bring your network into focus.
              </h2>
            </div>
            <Button
              asChild
              size="lg"
              className="shrink-0 rounded-full bg-[#1d4ed8] px-6 hover:bg-[#1e40af]"
            >
              <Link preload="intent" to="/signup" search={{ demo: false }}>
                Create ISP account <ArrowUpRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e3e8f2] bg-white/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8 lg:px-12">
          <Brand className="text-[#12213f]" />
          <p className="text-sm text-[#6b7690]">
            © {new Date().getFullYear()} NetGrid. Built for better-connected communities.
          </p>
          <Link
            preload="intent"
            to="/privacy"
            className="text-sm font-medium text-[#33507f] hover:underline"
          >
            Privacy Policy
          </Link>
          <Link
            preload="intent"
            to="/login"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#33507f] hover:text-[#1e3a8a]"
          >
            Sign in <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
