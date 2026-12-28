import { useState } from "react";
import { Search, ShoppingCart, Sparkles } from "@/components/iconos";
import { Button } from "@/components/ui/button";
import { recommendPlan } from "@/lib/plan-recommender";
import { money, type Product } from "@/lib/store-config";

const quickNeeds = [
  "Películas y series en familia",
  "Deportes en vivo",
  "Música sin anuncios",
  "Estudio y productividad",
  "Un combo para ahorrar",
];

export function PlanRecommender({ products, onOpen, onAdd }: { products: Product[]; onOpen: (id: string) => void; onAdd: (id: string) => void }) {
  const [need, setNeed] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ product: Product; reason: string } | null>(null);

  const ask = () => {
    if (need.trim().length < 3) return;
    const encontrado = recommendPlan(need, products);
    setResult(encontrado);
    setError(encontrado ? "" : "No encontré un plan para eso. Prueba con el nombre de una plataforma o con otra palabra.");
  };

  return <section aria-labelledby="plan-recommender-title" className="mb-6 rounded-2xl border border-secondary/45 bg-panel p-4 shadow-cyan sm:p-5">
    <div className="flex items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-button-gradient text-primary-foreground shadow-button"><Sparkles className="h-5 w-5" /></span>
      <div><p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-secondary">Te ayudamos a elegir</p><h3 id="plan-recommender-title" className="mt-1 font-display text-lg font-bold">¿Qué te gustaría ver o hacer?</h3><p className="mt-1 text-xs text-muted-foreground">Escríbelo y te sugerimos un plan del catálogo.</p></div>
    </div>
    <div className="mt-4 flex gap-2 overflow-x-auto pb-2">{quickNeeds.map((item) => <button key={item} type="button" onClick={() => setNeed(item)} className="shrink-0 rounded-full border border-border bg-background px-3 py-2 text-[11px] font-semibold text-muted-foreground transition hover:border-secondary hover:text-secondary">{item}</button>)}</div>
    <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={need} onChange={(event) => setNeed(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") ask(); }} maxLength={300} placeholder="Ej: quiero Disney para ver con mis hijos" aria-label="Describe lo que buscas" className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-3 text-sm outline-none transition focus:border-secondary focus:ring-1 focus:ring-secondary" /></div>
      <Button onClick={ask} disabled={need.trim().length < 3} className="h-12 rounded-xl bg-button-gradient px-5 font-bold text-primary-foreground"><Sparkles /> Recomendarme</Button>
    </div>
    {error && <p role="alert" className="mt-3 rounded-xl border border-primary/40 bg-primary/10 p-3 text-xs text-primary">{error}</p>}
    {result && <article className="mt-4 rounded-xl border border-trust/50 bg-background p-4" aria-live="polite">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-trust">Tu plan recomendado</p>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2"><h4 className="font-display text-base font-bold text-cinema-title">{result.product.name}</h4><strong className="font-display text-xl text-cinema-price">${money(result.product.price)} <span className="text-[10px] font-medium text-muted-foreground">COP</span></strong></div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground"><strong className="text-foreground">¿Por qué este plan?</strong> {result.reason}</p>
      <div className="mt-4 grid grid-cols-2 gap-2"><Button variant="outline" onClick={() => onOpen(result.product.id)} className="h-10 text-xs font-bold">Ver plan</Button><Button onClick={() => onAdd(result.product.id)} className="h-10 gap-1.5 text-xs font-bold"><ShoppingCart className="h-4 w-4" /> Agregar</Button></div>
    </article>}
  </section>;
}
