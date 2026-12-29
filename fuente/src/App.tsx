import { lazy, memo, Suspense, type ComponentProps, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, BellRing, Check, Copy, CreditCard, Flame, Home, ImageOff, LayoutGrid, LoaderCircle, MessageCircle, Minus, Phone, Plus, RefreshCw, Search, Settings, ShieldCheck, ShoppingCart, Smartphone, Star, Tag, Trash2, Trophy, Zap } from "@/components/iconos";
import { Button } from "@/components/ui/button";
import { activePromos, hoyEnColombia, money, phone, quantityRate, stockOptions, useStoreConfig, type Category, type Product } from "@/lib/store-config";
import { trackOrder, trackProductAdd, trackProductView, trackVisit, trackWhatsappClick, useStoreStats } from "@/lib/store-analytics";
import { CinemaBackground, CinemaExperienceProvider } from "@/components/cinema-experience";
import { DailyPromotion } from "@/components/daily-promotion";
import { PlanRecommender } from "@/components/plan-recommender";
import { AvailabilityHistory } from "@/components/availability-history";
import { RecargasTienda } from "@/components/recargas-tienda";
import { readCart, writeCart } from "@/lib/cart-storage";
import { recargasVisibles } from "@/lib/recargas";

const fallbackCover = "/media/portada-respaldo.jpg";
const storeLogo = "/media/streaming-mas-logo.webp";
const CODIGO = "#configurar=";

const AdminPanel = lazy(() => import("@/components/admin-panel").then((module) => ({ default: module.AdminPanel })));

const filters: { value: "todos" | Category; label: string }[] = [
  { value: "todos", label: "Todos" }, { value: "streaming", label: "Streaming" }, { value: "deportes", label: "Deportes" },
  { value: "anime", label: "Anime" }, { value: "productividad", label: "Productividad" }, { value: "combos", label: "Combos" },
  { value: "musica", label: "Música" }, { value: "gaming", label: "Videojuegos" }, { value: "educacion", label: "Educación" }, { value: "ia", label: "IA" },
];
const stockInfo = (product: Product) => stockOptions.find((option) => option.value === (product.stock ?? "disponible")) ?? stockOptions[0];
const benefits = [
  { title: "Compra segura", Icon: ShieldCheck },
  { title: "Entrega inmediata", Icon: Zap },
  { title: "Soporte 24/7", Icon: MessageCircle },
  { title: "Calidad garantizada", Icon: Check },
];
const shortcutBrands = ["Netflix", "Disney+", "Prime Video", "Max", "Spotify", "YouTube"];
const featuredBrands = ["Netflix", "Disney+", "Spotify", "Prime Video"];

function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 004.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0012.04 2zm0 18.15h-.01a8.2 8.2 0 01-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 01-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 012.41 5.83c0 4.54-3.7 8.23-8.23 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.47-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28z" />
    </svg>
  );
}

function ResilientCover({ src, alt, className, eager = false }: { src: string; alt: string; className: string; eager?: boolean }) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [source, setSource] = useState(src || fallbackCover);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSource(src || fallbackCover);
    setLoaded(Boolean(imageRef.current?.complete && imageRef.current.naturalWidth));
    setFailed(false);
  }, [src]);

  const recover = () => {
    if (source === fallbackCover) return setLoaded(true);
    setFailed(true);
    setSource(fallbackCover);
  };

  return <>
    {!loaded && <div className="absolute inset-0 grid place-items-center bg-card" aria-hidden="true"><LoaderCircle className="h-6 w-6 animate-spin text-secondary/70" /></div>}
    <img ref={imageRef} src={source} onLoad={() => setLoaded(true)} onError={recover} alt={alt} width={480} height={600} loading={eager ? "eager" : "lazy"} decoding="async" fetchPriority={eager ? "high" : "auto"} className={className} />
    {failed && <span className="absolute right-2 top-2 z-20 grid h-7 w-7 place-items-center rounded-full border border-border bg-panel text-muted-foreground" title="Se mostró una portada de respaldo"><ImageOff className="h-3.5 w-3.5" /></span>}
  </>;
}

function SectionHeading({ first, accent }: { first: string; accent: string }) {
  return <div className="mb-4 flex items-center gap-3 sm:mb-5"><span className="h-9 w-1.5 rounded-full bg-primary shadow-neon" /><h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{first} <span className="text-primary">{accent}</span></h2></div>;
}

const brandMatchers: [RegExp, string][] = [
  [/netflix/i, "Netflix"], [/disney/i, "Disney+"], [/prime/i, "Prime Video"], [/apple/i, "Apple TV+"],
  [/max|hbo/i, "Max"], [/youtube/i, "YouTube"], [/crunchy/i, "Crunchyroll"], [/paramount/i, "Paramount+"],
  [/directv/i, "DIRECTV"], [/win\s*sports/i, "Win Sports+"], [/claro/i, "Claro video"], [/vix/i, "ViX"],
  [/canva/i, "Canva Pro"], [/spotify/i, "Spotify"], [/capcut/i, "CapCut Pro"], [/duolingo/i, "Duolingo"],
  [/chat\s*gpt/i, "ChatGPT"], [/gemini/i, "Gemini"], [/office|microsoft/i, "Microsoft 365"], [/xbox/i, "Xbox"],
];

function productBrand(product: Product) {
  return brandMatchers.find(([pattern]) => pattern.test(product.name))?.[1] ?? product.name.split(" · ")[0] ?? product.name;
}

let sharedRevealObserver: IntersectionObserver | null = null;
const revealCallbacks = new WeakMap<Element, () => void>();

function getRevealObserver() {
  if (!sharedRevealObserver) {
    sharedRevealObserver = new IntersectionObserver((records) => {
      records.forEach((record) => {
        if (!record.isIntersecting) return;
        revealCallbacks.get(record.target)?.();
        sharedRevealObserver?.unobserve(record.target);
      });
    }, { threshold: 0.1, rootMargin: "100px 0px" });
  }
  return sharedRevealObserver;
}

function useReveal(onSeen?: () => void) {
  const ref = useRef<HTMLElement | null>(null);
  const [seen, setSeen] = useState(false);
  const callbackRef = useRef(onSeen);
  callbackRef.current = onSeen;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let completed = false;
    const reveal = () => {
      if (completed) return;
      completed = true;
      setSeen(true);
      callbackRef.current?.();
    };
    revealCallbacks.set(node, reveal);
    const observer = getRevealObserver();
    observer.observe(node);
    return () => {
      observer.unobserve(node);
      revealCallbacks.delete(node);
    };
  }, []);

  return { ref, seen };
}

const ProductCard = memo(function ProductCard({ product, onAdd, promoLabel, promoRate, planCount }: { product: Product; onAdd: (id: string) => void; promoLabel: string | undefined; promoRate: number; planCount: number }) {
  const { ref, seen } = useReveal(() => trackProductView(product.id));
  const stock = stockInfo(product);
  const soldOut = stock?.value === "agotado";
  const brand = productBrand(product);

  return <article
    ref={ref as React.Ref<HTMLElement>}
    className="product-premium group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-panel-border bg-card shadow-velocity transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1.5 hover:border-primary/80 hover:shadow-neon motion-reduce:transition-none motion-reduce:hover:translate-y-0"
  >
    <div className="relative aspect-[4/5] w-full overflow-hidden bg-background">
      {seen && product.image && <img src={product.image} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-2xl" />}
      <ResilientCover src={product.image} alt={`Portada de ${product.name}`} className={`absolute inset-0 h-full w-full object-contain object-center p-1 transition-transform duration-500 group-hover:scale-[1.035] motion-reduce:transition-none ${soldOut ? "grayscale" : ""}`} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-card to-transparent" />
      <span className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-1.5rem)] truncate rounded-lg border border-primary/40 bg-background/85 px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.12em] text-foreground shadow-card backdrop-blur-md sm:text-[10px]">{brand}</span>
      {product.badge && <span className="absolute left-2 top-2 z-10 rounded-full bg-trust px-2.5 py-1 text-[9px] font-black uppercase text-secondary-foreground shadow-card">{product.badge}</span>}
      {promoRate > 0 && !soldOut && <span className="absolute right-2 top-2 z-10 rounded-full bg-primary px-2.5 py-1 text-[10px] font-black uppercase text-primary-foreground shadow-button">-{Math.round(promoRate * 100)}%</span>}
    </div>
    <div className="relative flex flex-1 flex-col p-3 text-left sm:p-5">
      {stock && <p className={`mb-2 flex items-center gap-1.5 text-[10px] font-bold sm:text-[11px] ${stock.text}`}><span className={`h-2 w-2 shrink-0 rounded-full ${stock.dot}`} />{stock.label}</p>}
      <h3 className="min-h-14 break-words font-display text-[13px] font-bold leading-snug text-cinema-title sm:min-h-16 sm:text-base">{product.name}</h3>
      <p className="mt-2 text-[10px] font-medium text-muted-foreground sm:text-xs">{planCount} {planCount === 1 ? "plan disponible" : "planes disponibles"}</p>
      <div className="mb-4 mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-1 pt-4 leading-none">
        {promoRate > 0
          ? <><strong className="font-display text-[1.65rem] font-extrabold tracking-tight text-cinema-price sm:text-3xl">${money(Math.round(product.price * (1 - promoRate)))}</strong><span className="text-xs text-muted-foreground line-through sm:text-sm">${money(product.price)}</span></>
          : <strong className="font-display text-[1.65rem] font-extrabold tracking-tight text-cinema-price sm:text-3xl">{product.price > 0 ? `$${money(product.price)}` : "Por confirmar"}</strong>}
        <span className="mt-1 block w-full text-[9px] text-muted-foreground sm:text-[10px]">COP · {product.name.includes(" · ") ? product.name.split(" · ")[1] : `por ${product.period}`}{promoLabel ? ` · ${promoLabel}` : ""}</span>
      </div>
      {soldOut
        ? <p className="grid h-11 w-full place-items-center rounded-xl border border-primary/60 text-xs font-bold text-primary sm:text-sm">Agotado por ahora</p>
        : <Button onClick={() => onAdd(product.id)} variant="premium" className="h-11 w-full gap-1.5 rounded-xl px-2 text-[10px] font-extrabold uppercase tracking-wide transition active:scale-[.97] sm:text-xs" aria-label={`Agregar ${product.name} al carrito`}><ShoppingCart className="h-4 w-4 shrink-0" /> Comprar ahora</Button>}
    </div>
  </article>;
});

type AdminAccessProps = Omit<ComponentProps<typeof AdminPanel>, "initialOpen" | "codigo"> & { triggerClassName: string };

function AdminAccess(props: AdminAccessProps) {
  const [codigo] = useState(() => (window.location.hash.startsWith(CODIGO) ? window.location.hash.slice(CODIGO.length) : ""));
  const [requested, setRequested] = useState(Boolean(codigo));
  if (!requested) return <Button size="icon" variant="outline" onClick={() => setRequested(true)} className={props.triggerClassName} aria-label="Abrir configuración de la tienda"><Settings className="h-5 w-5" /></Button>;
  return <Suspense fallback={<Button size="icon" variant="outline" disabled className={props.triggerClassName} aria-label="Cargando configuración"><LoaderCircle className="h-5 w-5 animate-spin" /></Button>}>
    <AdminPanel {...props} initialOpen codigo={codigo} />
  </Suspense>;
}

export function App() {
  const { config, avisos, save, reset, markPublished, cloudReady, refresh, syncing, syncError, saveError } = useStoreConfig();
  const { stats } = useStoreStats();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartLoaded, setCartLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [filter, setFilter] = useState<"todos" | Category>("todos");
  const [status, setStatus] = useState<"Pendiente de pago" | "Confirmación enviada">("Pendiente de pago");
  const [copied, setCopied] = useState(false);
  const [copiedNequi, setCopiedNequi] = useState(false);
  const [showFloatingWhatsApp, setShowFloatingWhatsApp] = useState(true);

  useEffect(() => { trackVisit(); }, []);
  useEffect(() => {
    setCart(readCart());
    setCartLoaded(true);
  }, []);
  useEffect(() => {
    if (cartLoaded) writeCart(cart);
  }, [cart, cartLoaded]);

  const catalogue = useMemo(() => config.products.filter((product) => product.visible !== false), [config.products]);
  const planCounts = useMemo(() => config.products.reduce<Record<string, number>>((counts, product) => {
    if (product.visible === false) return counts;
    const brand = productBrand(product);
    counts[brand] = (counts[brand] ?? 0) + 1;
    return counts;
  }, {}), [config.products]);
  const { shownProducts, shownCombos } = useMemo(() => {
    const term = deferredQuery.trim().toLowerCase();
    const visible = (list: Product[]) => list.filter((product) => (filter === "todos" || product.categories.includes(filter)) && `${product.name} ${product.detail} ${product.short} ${product.categories.join(" ")}`.toLowerCase().includes(term));
    return {
      shownProducts: visible(catalogue.filter((product) => !product.categories.includes("combos"))),
      shownCombos: visible(catalogue.filter((product) => product.categories.includes("combos"))),
    };
  }, [catalogue, deferredQuery, filter]);
  const hasCombos = shownCombos.length > 0;
  const conRecargas = recargasVisibles(config.recargas);

  useEffect(() => {
    const blocked = new Set<Element>();
    const observer = new IntersectionObserver((records) => {
      records.forEach((record) => {
        if (record.isIntersecting) blocked.add(record.target);
        else blocked.delete(record.target);
      });
      setShowFloatingWhatsApp(blocked.size === 0);
    }, { threshold: 0.06 });
    document.querySelectorAll("#pedido, #contacto, #combos, #recargas").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [hasCombos, conRecargas]);

  const firstOfBrand = (brand: string) => catalogue.find((product) => product.stock !== "agotado" && product.price > 0 && !product.categories.includes("combos") && productBrand(product) === brand);
  const shortcutProducts = shortcutBrands.flatMap((label) => {
    const product = firstOfBrand(label);
    return product ? [{ label, product }] : [];
  });
  const featuredProducts = featuredBrands.flatMap((brand) => firstOfBrand(brand) ?? []);
  const availableFilters = filters.filter((item) => item.value === "todos" || catalogue.some((product) => product.categories.includes(item.value as Category)));
  const promoDay = hoyEnColombia();
  const running = useMemo(() => activePromos(config.promos), [config.promos, promoDay]);
  const promotionById = useMemo(() => Object.fromEntries(config.products.map((product) => {
    const matching = running.filter((promo) => promo.productIds.length === 0 || promo.productIds.includes(product.id));
    const rate = matching.reduce((best, promo) => Math.max(best, Math.min(promo.percent, 90) / 100), 0);
    const label = [...matching].sort((a, b) => b.percent - a.percent)[0]?.name;
    return [product.id, { rate, label }] as const;
  })), [config.products, running]);

  const entries = useMemo(() => config.products.flatMap((product) => {
    const quantity = cart[product.id] ?? 0;
    if (quantity <= 0) return [];
    const rate = Math.max(quantityRate(quantity), promotionById[product.id]?.rate ?? 0);
    const subtotal = product.price * quantity;
    return [{ ...product, quantity, rate, subtotal, final: Math.round(subtotal * (1 - rate)) }];
  }), [cart, config.products, promotionById]);

  const count = entries.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = entries.reduce((sum, item) => sum + item.subtotal, 0);
  const itemsTotal = entries.reduce((sum, item) => sum + item.final, 0);

  const loyaltyReady = config.loyalty?.enabled !== false && stats.orders.length >= (config.loyalty?.afterOrders ?? 2) && (config.loyalty?.percent ?? 0) > 0;
  const loyaltyRate = loyaltyReady ? Math.min(config.loyalty?.percent ?? 0, 50) / 100 : 0;
  const loyaltyDiscount = Math.round(itemsTotal * loyaltyRate);
  const total = itemsTotal - loyaltyDiscount;
  const savings = subtotal - total;

  const suggestion = useMemo(() => {
    const cartIds = entries.filter((item) => !item.categories.includes("combos")).map((item) => item.id);
    if (cartIds.length < 2) return null;
    const options = config.products
      .filter((product) => product.visible !== false && (product.stock ?? "disponible") !== "agotado" && (product.includes?.length ?? 0) >= 2 && product.includes?.every((id) => cartIds.includes(id)))
      .map((combo) => {
        const base = combo.includes?.reduce((sum, id) => sum + (config.products.find((product) => product.id === id)?.price ?? 0), 0) ?? 0;
        return { combo, save: base - combo.price };
      })
      .filter((option) => option.save > 0)
      .sort((a, b) => b.save - a.save);
    return options[0] ?? null;
  }, [entries, config.products]);

  const setQuantity = useCallback((id: string, quantity: number) => {
    setStatus("Pendiente de pago");
    setCart((current) => {
      if (quantity <= 0) {
        const next = { ...current };
        delete next[id];
        return next;
      }
      return { ...current, [id]: Math.min(99, quantity) };
    });
  }, []);
  const add = useCallback((id: string) => {
    setStatus("Pendiente de pago");
    trackProductAdd(id);
    setCart((current) => ({ ...current, [id]: Math.min(99, (current[id] ?? 0) + 1) }));
  }, []);
  const applySuggestion = () => {
    if (!suggestion) return;
    setStatus("Pendiente de pago");
    trackProductAdd(suggestion.combo.id);
    setCart((current) => {
      const next = { ...current };
      suggestion.combo.includes?.forEach((id) => { delete next[id]; });
      next[suggestion.combo.id] = (current[suggestion.combo.id] ?? 0) + 1;
      return next;
    });
  };

  const headline = entries.map((item) => item.name).join(" + ");
  const message = [
    entries.length ? `Hola, quiero comprar ${headline}.` : "Hola, quiero hacer un pedido en Streaming & Más Store.",
    "",
    ...entries.map((item) => `• ${item.quantity} ${item.period}${item.quantity === 1 ? "" : item.period === "mes" ? "es" : "s"} de ${item.name} — $${money(item.final)} COP${item.rate ? ` (${Math.round(item.rate * 100)}% de descuento)` : ""}`),
    "",
    loyaltyDiscount ? `Beneficio cliente frecuente: -$${money(loyaltyDiscount)} COP` : "",
    savings ? `Ahorro: $${money(savings)} COP` : "",
    `Total: $${money(total)} COP`,
    "Estado: Pendiente de pago",
    `Realizaré el pago por Nequi al ${phone(config.nequi)} y enviaré el comprobante por este medio.`,
  ].filter(Boolean).join("\n");

  const whatsappUrl = `https://wa.me/57${config.whatsapp}?text=${encodeURIComponent(message)}`;
  const helpUrl = `https://wa.me/57${config.whatsapp}?text=${encodeURIComponent("Hola, tengo una consulta sobre los perfiles y combos de Streaming & Más Store.")}`;
  const infoUrl = `https://wa.me/57${config.whatsapp}?text=${encodeURIComponent("Hola, quiero información sobre las plataformas")}`;

  const copyNequi = async () => {
    const digits = config.nequi.replace(/\D/g, "");
    let ok = false;
    try {
      await navigator.clipboard.writeText(digits);
      ok = true;
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = digits;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand("copy");
        document.body.removeChild(area);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedNequi(true);
      window.setTimeout(() => setCopiedNequi(false), 2200);
    }
  };
  const noResults = shownProducts.length === 0 && shownCombos.length === 0;
  const openPlatform = (label: string) => {
    setFilter("todos");
    setQuery(label);
    window.setTimeout(() => document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };

  const openRecommended = (id: string) => {
    const product = catalogue.find((item) => item.id === id);
    if (!product) return;
    setFilter("todos");
    setQuery(product.name);
    window.setTimeout(() => document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };

  const confirmOrder = () => {
    if (!count) return;
    setStatus("Confirmación enviada");
    trackWhatsappClick();
    trackOrder(total, count);
  };
  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      /* portapapeles no disponible */
    }
  };

  return <CinemaExperienceProvider><main className="relative isolate min-h-screen overflow-hidden pb-28 text-foreground sm:pb-0">
    <CinemaBackground />
    <header className="relative border-b border-panel-border">
      <div className="relative z-30 border-b border-panel-border bg-background/95 px-4 py-3 shadow-velocity sm:px-6">
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:justify-between xl:px-8">
          <a href="#" aria-label="Streaming y Más Store, volver al inicio" className="flex min-w-0 items-center gap-2.5">
            <span className="h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-secondary/70 bg-card shadow-cyan sm:h-14 sm:w-14"><img src={storeLogo} alt="Streaming y Más Store" width={256} height={256} decoding="async" className="h-full w-full object-cover" /></span>
            <span className="min-w-0"><span className="block truncate font-display text-sm font-extrabold uppercase tracking-tight text-cinema-title sm:text-lg">Streaming <span className="text-primary">Y Más Store</span></span><span className="hidden text-[10px] text-muted-foreground sm:block">Tu mundo digital en un solo lugar</span></span>
          </a>
          <AdminAccess config={config} save={save} reset={reset} markPublished={markPublished} ready={cloudReady} triggerClassName="h-10 w-10 shrink-0 rounded-xl border-secondary/60 bg-panel text-secondary shadow-cyan hover:bg-secondary/10" />
        </div>
      </div>
      <DailyPromotion whatsappUrl={infoUrl} onWhatsApp={trackWhatsappClick} />
    </header>

    <section aria-label="Accesos por plataforma" className="relative z-20 border-b border-panel-border bg-background/95 px-3 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <p className="mb-5 text-center text-xs font-extrabold uppercase tracking-[0.2em] text-muted-foreground">Encuentra tu plataforma</p>
        <div className="flex gap-5 overflow-x-auto px-2 pb-2 pt-1 sm:justify-center sm:gap-8">
          {shortcutProducts.map(({ label, product }) => <button key={label} type="button" onClick={() => openPlatform(label)} className="group w-24 shrink-0 text-center" aria-label={`Ver todos los planes de ${label}`}>
            <span className="relative mx-auto block h-24 w-24 overflow-hidden rounded-full border-2 border-primary/65 bg-card shadow-neon transition duration-300 group-hover:-translate-y-1 group-hover:border-primary sm:h-28 sm:w-28">
              <ResilientCover src={product.image} alt={`Plataforma ${label}`} className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105" />
            </span>
            <span className="mt-3 block text-xs font-bold text-foreground transition group-hover:text-primary sm:text-sm">{label}</span>
          </button>)}
          {conRecargas && <a href="#recargas" className="group w-24 shrink-0 text-center">
            <span className="mx-auto grid h-24 w-24 place-items-center rounded-full border-2 border-secondary/65 bg-card text-secondary shadow-cyan transition duration-300 group-hover:-translate-y-1 group-hover:border-secondary sm:h-28 sm:w-28"><Smartphone className="h-10 w-10" /></span>
            <span className="mt-3 block text-xs font-bold text-foreground transition group-hover:text-secondary sm:text-sm">Recargas</span>
          </a>}
        </div>
      </div>
    </section>

    {featuredProducts.length > 0 && <section aria-label="Ofertas de hoy" className="relative z-20 border-b border-panel-border bg-background px-3 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[1440px] xl:px-4">
        <div className="mb-5 text-center"><p className="text-xs font-extrabold uppercase tracking-[0.22em] text-primary">Precios especiales</p><h2 className="mt-1 font-display text-2xl font-extrabold text-cinema-title sm:text-3xl">Ofertas de hoy</h2><p className="mt-2 text-sm text-muted-foreground">Aprovecha y agrega tu favorita al pedido.</p></div>
        <div className="horizontal-deals flex gap-4 overflow-x-auto pb-4 sm:gap-5 lg:grid lg:grid-cols-4 lg:overflow-visible">
          {featuredProducts.map((product) => <div key={product.id} className="w-[74vw] max-w-[290px] shrink-0 sm:w-[280px] lg:w-auto lg:max-w-none"><ProductCard product={product} onAdd={add} promoRate={promotionById[product.id]?.rate ?? 0} promoLabel={promotionById[product.id]?.label} planCount={planCounts[productBrand(product)] ?? 1} /></div>)}
        </div>
      </div>
    </section>}

    <section aria-label="Beneficios de compra" className="relative z-20 border-b border-panel-border bg-background/95 px-4 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-panel-border bg-border shadow-velocity lg:grid-cols-4">
        {benefits.map(({ title, Icon }) => <div key={title} className="flex min-w-0 items-center justify-center gap-3 bg-panel px-3 py-4 text-center sm:px-5 sm:py-5"><Icon className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" /><span className="min-w-0 text-[11px] font-extrabold sm:text-sm">{title}</span></div>)}
      </div>
    </section>

    {syncError && <div className="border-b border-primary/40 bg-primary/10 px-4 py-2 text-center text-xs font-semibold text-primary"><AlertTriangle className="mr-2 inline h-4 w-4" />No se pudo buscar la última publicación. Mostramos la copia segura guardada en este dispositivo.</div>}
    {saveError && <div role="alert" className="border-b border-trust bg-panel px-4 py-3 text-center text-sm text-trust">No pudimos guardar estos cambios en el dispositivo. No cierres la tienda: publica tus cambios o libera espacio antes de salir.</div>}

    <div className="mx-auto max-w-[1440px] px-3 py-8 sm:px-6 sm:py-10 xl:px-10">
      <section id="avisos" aria-label="Avisos y promociones" className="mb-6 scroll-mt-4 rounded-2xl border border-primary/45 bg-panel p-4 shadow-velocity">
        <div className="flex items-center gap-2"><BellRing className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-bold">Avisos de la tienda</h2></div>
        <div className="mt-3 grid gap-2">
          {running.length > 0
            ? running.map((promo) => <p key={promo.id} className="text-sm"><strong>{promo.name}</strong> · {promo.percent}% de descuento {promo.productIds.length ? "en productos seleccionados" : "en toda la tienda"}{promo.end ? ` · hasta el ${promo.end}` : ""}</p>)
            : <p className="text-sm text-muted-foreground">Por ahora no hay promociones activas. Vuelve pronto para ver las novedades.</p>}
        </div>
        <AvailabilityHistory avisos={avisos} />
      </section>


      {loyaltyReady && <div className="mb-6 flex items-center gap-3 rounded-md border border-trust bg-trust/10 p-4"><Trophy className="h-7 w-7 shrink-0 text-trust" /><div><p className="font-bold text-trust">Cliente frecuente</p><p className="text-sm text-muted-foreground">Ya tienes {stats.orders.length} pedidos confirmados: tu beneficio de {config.loyalty?.percent}% se aplica automáticamente al total.</p></div></div>}

      <div id="catalogo" className="mb-7 scroll-mt-4 text-center">
        <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.25em] text-primary">Catálogo premium</p>
        <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight text-cinema-title sm:text-5xl"><span className="mr-2" aria-hidden="true">🔥</span>Nuestras <span className="text-primary">plataformas</span></h2>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">Las mejores plataformas al mejor precio.</p>
      </div>

      <PlanRecommender products={catalogue} onOpen={openRecommended} onAdd={add} />

      <section aria-label="Buscar y filtrar productos" className="mb-8 rounded-2xl border border-panel-border bg-panel p-3 shadow-velocity sm:p-4">
        <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar plataforma o servicio (ej: Netflix)" className="h-11 w-full rounded-md border border-input bg-panel pl-10 pr-4 text-sm outline-none transition focus:border-secondary focus:ring-1 focus:ring-secondary" aria-label="Buscar plataforma o servicio" /></div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">{availableFilters.map((item) => <Button key={item.value} size="sm" variant={filter === item.value ? "default" : "outline"} onClick={() => setFilter(item.value)} className="shrink-0">{item.label}</Button>)}</div>
      </section>

      <div className="mb-6 grid gap-3 border border-trust/50 bg-panel p-4 sm:grid-cols-[auto_1fr] sm:items-center"><Tag className="h-8 w-8 text-trust" /><div><p className="font-bold">Ahorra comprando más tiempo</p><p className="text-sm text-muted-foreground">Recibe 5% al llevar 2 meses y 10% desde 3 meses. Los combos ya reúnen varias plataformas a mejor precio.</p></div></div>

      {shownProducts.length > 0 && <section aria-label="Perfiles individuales"><div className="grid grid-cols-2 items-stretch gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">{shownProducts.map((product) => <ProductCard key={product.id} product={product} onAdd={add} promoRate={promotionById[product.id]?.rate ?? 0} promoLabel={promotionById[product.id]?.label} planCount={planCounts[productBrand(product)] ?? 1} />)}</div></section>}
      {shownCombos.length > 0 && <section id="combos" className={shownProducts.length ? "mt-12" : ""} aria-label="Combos especiales"><SectionHeading first="Combos" accent="Especiales" /><div className="grid grid-cols-2 items-stretch gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">{shownCombos.map((product) => <ProductCard key={product.id} product={product} onAdd={add} promoRate={promotionById[product.id]?.rate ?? 0} promoLabel={promotionById[product.id]?.label} planCount={planCounts[productBrand(product)] ?? 1} />)}</div></section>}
      {noResults && <div className="grid min-h-48 place-items-center border-y border-border text-center"><div><Search className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-bold">No encontramos resultados</p><p className="text-sm text-muted-foreground">Prueba otra palabra o selecciona “Todos”.</p></div></div>}

      {conRecargas && <RecargasTienda recargas={config.recargas} nequi={config.nequi} whatsapp={config.whatsapp} whatsappVisible={config.whatsappVisible} onWhatsApp={trackWhatsappClick} />}

      <section id="pedido" className="mt-7 scroll-mt-4 grid gap-4 lg:grid-cols-[1.2fr_.95fr]">
        <div className="rounded-md border border-secondary bg-panel p-4 shadow-cyan sm:p-5"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border pb-3"><div className="flex min-w-0 items-center gap-3"><ShoppingCart className="h-8 w-8 shrink-0" /><h2 className="truncate font-display text-2xl font-bold">Tu pedido</h2></div><span className="shrink-0 rounded-full bg-primary px-3 py-1 text-xs font-bold">{count} producto{count === 1 ? "" : "s"}</span></div>
          {entries.length === 0 ? <div className="my-4 grid min-h-32 place-items-center rounded-md border border-dashed border-border text-center text-muted-foreground"><div><ShoppingCart className="mx-auto mb-2 h-9 w-9 opacity-60" /><p className="text-sm">Aún no has agregado ningún producto.</p></div></div> : <div className="divide-y divide-border py-2">{entries.map((item) => <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-bold">{item.name}</p><p className="text-xs text-secondary">${money(item.final)} COP · {item.quantity} {item.period}{item.quantity === 1 ? "" : item.period === "mes" ? "es" : "s"}</p>{item.rate > 0 && <p className="text-[11px] font-bold text-trust">Ahorras {Math.round(item.rate * 100)}% <span className="text-muted-foreground line-through">${money(item.subtotal)}</span></p>}</div><div className="flex shrink-0 items-center gap-1"><Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setQuantity(item.id, item.quantity - 1)} aria-label={`Restar ${item.name}`}><Minus /></Button><span className="w-6 text-center text-sm font-bold">{item.quantity}</span><Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setQuantity(item.id, item.quantity + 1)} aria-label={`Sumar ${item.name}`}><Plus /></Button><Button size="icon" variant="ghost" className="h-8 w-8 text-primary hover:text-primary" onClick={() => setQuantity(item.id, 0)} aria-label={`Eliminar ${item.name}`}><Trash2 /></Button></div></div>)}</div>}

          {suggestion && <div className="mb-3 grid gap-2 rounded-md border border-primary bg-primary/10 p-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div><p className="flex items-center gap-2 font-bold text-primary"><Flame className="h-4 w-4" /> Combo recomendado — ahorra ${money(suggestion.save)} COP</p><p className="text-sm text-muted-foreground">Cambia tus servicios sueltos por {suggestion.combo.name} por ${money(suggestion.combo.price)} COP.</p></div>
            <Button onClick={applySuggestion} className="bg-primary font-bold">Cambiar al combo</Button>
          </div>}

          {entries.length > 0 && <div className="flex justify-between border-t border-border pt-3 text-sm text-muted-foreground"><span>Subtotal</span><span>${money(subtotal)} COP</span></div>}
          {savings > 0 && <div className="mt-1 flex justify-between text-sm text-trust"><span>Descuentos y promociones</span><strong>-${money(savings)} COP</strong></div>}
          {loyaltyDiscount > 0 && <div className="mt-1 flex justify-between text-sm text-confirm"><span>Beneficio cliente frecuente ({config.loyalty?.percent}%)</span><strong>-${money(loyaltyDiscount)} COP</strong></div>}
          <div className="mt-3 flex items-center justify-between border-t border-border pt-4 font-bold"><span>Total a pagar</span><span className="font-display text-2xl text-secondary">${money(total)} COP</span></div>
        </div>
        <aside className="rounded-md border border-secondary bg-panel p-4 shadow-cyan sm:p-5"><div className="flex items-center gap-3"><CreditCard className="h-7 w-7" /><h2 className="font-display text-xl font-bold">Método de pago</h2></div><div className="mt-4 flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs"><span className="text-muted-foreground">Estado del pedido</span><span className={`font-bold ${status === "Confirmación enviada" ? "text-confirm" : "text-trust"}`}>{status}</span></div><div className="my-5 text-center"><p className="text-sm text-muted-foreground">Realiza tu pago por:</p><p className="mt-2 font-display text-3xl font-black"><span className="text-nequi">•</span> Nequi</p><p className="mt-2 font-display text-2xl font-black text-secondary">{phone(config.nequi)}</p><p className="mx-auto mt-3 max-w-sm text-xs text-muted-foreground">Después de realizar el pago, confirma tu pedido y envía el comprobante por WhatsApp{config.whatsappVisible ? ` al ${phone(config.whatsapp)}` : ""}.</p></div>{config.whatsappVisible ? <Button asChild disabled={!count} className="h-11 w-full bg-confirm font-bold text-confirm-foreground hover:bg-confirm/85"><a href={count ? whatsappUrl : undefined} target="_blank" rel="noreferrer" aria-disabled={!count} onClick={confirmOrder}><Check /> Confirmar pedido por WhatsApp</a></Button> : <p className="rounded-md border border-border p-3 text-center text-xs text-muted-foreground">La confirmación por WhatsApp está desactivada temporalmente.</p>}
          {count > 0 && <Button variant="outline" onClick={copyMessage} className="mt-2 h-10 w-full font-bold"><Copy /> {copied ? "Mensaje copiado" : "Copiar mensaje del pedido"}</Button>}
        </aside>
      </section>

      <section id="contacto" aria-label="Contacto y pagos" className="relative z-30 mt-10 border-y border-border bg-background px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto w-full max-w-3xl">
          <p className="text-center text-xs font-extrabold uppercase tracking-[0.25em] text-primary">Contacto y pagos</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {config.whatsappVisible && <article className="flex flex-col items-center rounded-2xl border border-confirm/45 bg-panel p-5 text-center shadow-confirm transition duration-200 hover:-translate-y-0.5 hover:border-confirm/80 active:translate-y-0 sm:p-6">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-confirm/30 bg-confirm/10 text-confirm"><WhatsAppGlyph className="h-7 w-7" /></span>
              <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted-foreground">Atención y pedidos</p>
              <p className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[1.75rem]">{phone(config.whatsapp)}</p>
              <Button asChild className="mt-5 h-12 w-full rounded-xl bg-confirm px-4 text-sm font-extrabold text-confirm-foreground shadow-confirm transition hover:-translate-y-0.5 hover:bg-confirm/85 active:translate-y-0"><a href={infoUrl} target="_blank" rel="noreferrer" onClick={trackWhatsappClick}>Escribir por WhatsApp</a></Button>
            </article>}
            <article className={`flex flex-col items-center rounded-2xl border border-primary/45 bg-panel p-5 text-center shadow-neon transition duration-200 hover:-translate-y-0.5 hover:border-primary/80 active:translate-y-0 sm:p-6 ${config.whatsappVisible ? "" : "sm:col-span-2"}`}>
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary/10 text-primary"><Phone className="h-6 w-6" /></span>
              <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted-foreground">Pagos por Nequi</p>
              <p className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[1.75rem]">{phone(config.nequi)}</p>
              <Button onClick={copyNequi} variant="outline" className={`mt-5 h-12 w-full rounded-xl border px-4 text-sm font-extrabold transition active:translate-y-0 ${copiedNequi ? "border-confirm bg-confirm text-confirm-foreground hover:bg-confirm/90 hover:text-confirm-foreground" : "border-primary/50 bg-button-gradient text-primary-foreground hover:-translate-y-0.5 hover:brightness-110"}`}>{copiedNequi ? "Número copiado ✓" : <><Copy className="h-4 w-4" /> Copiar número</>}</Button>
            </article>
          </div>
          <p className="mt-5 text-center text-xs text-muted-foreground">Respuesta rápida · Pagos seguros · Entrega inmediata</p>
        </div>
      </section>

      <section className="mt-10"><SectionHeading first="Lo que más" accent="valoran" /><div className="grid gap-3 sm:grid-cols-3">{[[Zap,"Entrega ágil","Respuesta rápida para activar tu servicio."],[ShieldCheck,"Compra acompañada","Atención durante el proceso de pago y entrega."],[MessageCircle,"Soporte directo","Ayuda por WhatsApp cuando la necesites."]].map(([Icon,title,text]) => { const FeatureIcon = Icon as typeof Zap; return <article key={String(title)} className="rounded-md border border-border bg-panel p-5"><div className="mb-3 flex gap-1 text-trust"><Star className="h-4 w-4 fill-current" /><Star className="h-4 w-4 fill-current" /><Star className="h-4 w-4 fill-current" /><Star className="h-4 w-4 fill-current" /><Star className="h-4 w-4 fill-current" /></div><FeatureIcon className="mb-3 text-secondary" /><h3 className="font-bold">{String(title)}</h3><p className="mt-1 text-sm text-muted-foreground">{String(text)}</p></article>; })}</div></section>

      <section className="mt-10"><SectionHeading first="Preguntas" accent="Frecuentes" /><div className="divide-y divide-border border-y border-border">{[
        ["¿Cuándo recibo mi perfil?","La entrega se coordina por WhatsApp después de confirmar el pago y enviar el comprobante."],
        ["¿Cuánto dura el servicio?","Cada producto indica si corresponde a un mes o a un año. Puedes aumentar la cantidad para comprar más tiempo."],
        ["¿Cómo funciona la garantía?","Si tienes un inconveniente durante el periodo contratado, escríbenos por WhatsApp para revisar tu caso."],
        ["¿Dónde recibo soporte?","Toda la atención, entrega y soporte se realiza directamente por WhatsApp."],
        ["¿Puedo instalar la tienda en mi celular?","Sí. Abre el menú del navegador y elige “Agregar a pantalla de inicio” para tenerla como una aplicación."],
        ["¿Cómo realizo el pago?",`Envía el valor total por Nequi al ${phone(config.nequi)} y luego confirma el pedido con el botón de WhatsApp.`],
      ].map(([question, answer]) => <details key={question} className="group py-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">{question}<Plus className="h-5 w-5 shrink-0 transition group-open:rotate-45" /></summary><p className="mt-3 max-w-3xl text-sm text-muted-foreground">{answer}</p></details>)}</div></section>
    </div>

    <div className="fixed bottom-24 right-3 z-50 flex items-end gap-2 sm:bottom-6 sm:right-6">{count > 0 && <Button asChild className="hidden h-12 gap-3 rounded-xl border border-secondary bg-panel px-3 text-foreground shadow-cyan hover:bg-accent sm:inline-flex sm:px-4"><a href="#pedido" aria-label={`Ver pedido: ${count} producto${count === 1 ? "" : "s"}, total $${money(total)} COP`}><span className="relative"><ShoppingCart className="h-5 w-5 text-secondary" /><span className="absolute -right-2.5 -top-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-black text-primary-foreground">{count}</span></span><span className="text-left leading-tight"><span className="block text-[10px] text-muted-foreground">Ver pedido</span><strong className="block text-sm">${money(total)} COP</strong></span></a></Button>}{config.whatsappVisible && showFloatingWhatsApp && <Button asChild size="icon" className="h-12 w-12 rounded-full bg-confirm text-confirm-foreground shadow-button hover:bg-confirm/85"><a href={helpUrl} target="_blank" rel="noreferrer" onClick={trackWhatsappClick} aria-label="Consultar por WhatsApp"><MessageCircle className="h-6 w-6" /></a></Button>}</div>
    <nav aria-label="Navegación principal" className="bottom-nav fixed inset-x-0 bottom-0 z-50 mx-auto border-t border-panel-border bg-background/95 px-2 pt-2 shadow-velocity backdrop-blur-xl sm:hidden">
      <div className={`grid gap-1 ${conRecargas ? "grid-cols-5" : "grid-cols-4"}`}>
        <a href="#inicio" className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold text-muted-foreground transition hover:bg-primary/10 hover:text-primary"><Home className="h-5 w-5" />Inicio</a>
        <a href="#catalogo" className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold text-muted-foreground transition hover:bg-primary/10 hover:text-primary"><LayoutGrid className="h-5 w-5" />Catálogo</a>
        {conRecargas && <a href="#recargas" className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold text-muted-foreground transition hover:bg-primary/10 hover:text-primary"><Smartphone className="h-5 w-5" />Recargas</a>}
        <a href="#pedido" className="relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold text-muted-foreground transition hover:bg-primary/10 hover:text-primary" aria-label={`Pedido con ${count} producto${count === 1 ? "" : "s"}`}><span className="relative"><ShoppingCart className="h-5 w-5" /><span className="absolute -right-3 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-button-gradient px-1 text-[9px] font-black text-primary-foreground">{count}</span></span>Pedido</a>
        <a href="#avisos" className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold text-muted-foreground transition hover:bg-primary/10 hover:text-primary"><BellRing className="h-5 w-5" />Avisos</a>
      </div>
    </nav>
    <footer className="border-t border-border bg-footer px-4 py-7 text-center"><p className="font-display text-sm font-bold">▦ &nbsp; Streaming & Más Store</p><p className="mt-1 text-xs text-muted-foreground">© 2026. Todos los derechos reservados.</p><Button size="icon" variant="ghost" onClick={() => { void refresh(); }} disabled={syncing} aria-label="Actualizar tienda" title="Actualizar tienda" className="mt-3 h-8 w-8 rounded-full text-muted-foreground hover:text-secondary"><RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} /></Button></footer>
  </main></CinemaExperienceProvider>;
}
