import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloudUpload, Lock, Plus, Settings, Trash2, Upload, X } from "@/components/iconos";
import { crearClave, entrar, mensajeDe, publicar, subirImagen, type Aviso } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { categories, descriptionTones, hoyEnColombia, money, stockOptions, tones, type Category, type DescriptionTone, type Product, type Promo, type Stock, type StoreConfig, type Tone } from "@/lib/store-config";
import { clearStats, revenueSince, topProducts, useStoreStats } from "@/lib/store-analytics";
import { PORTADA_NUEVA } from "@/lib/platform-covers";
import { ApisPanel } from "@/components/apis-panel";
import { RechargesPanel } from "@/components/recharges-panel";

type Tab = "productos" | "precios" | "contacto" | "promos" | "clientes" | "stats" | "recargas" | "apis";

const tabLabels: Record<Tab, string> = {
  productos: "Plataformas",
  precios: "Lista de precios",
  contacto: "Contacto",
  promos: "Promociones",
  clientes: "Clientes",
  stats: "Estadísticas",
  recargas: "Recargas",
  apis: "APIs",
};

function Bar({ label, value, max, hint, tone = "bg-secondary" }: { label: string; value: number; max: number; hint?: string; tone?: string }) {
  return (
    <div className="grid gap-1">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="truncate font-bold">{label}</span>
        <span className="shrink-0 text-muted-foreground">{hint ?? value}</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-border">
        <div className={`h-full rounded-full ${tone} transition-all duration-500`} style={{ width: `${max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0}%` }} />
      </div>
    </div>
  );
}

export function buildPriceList(config: StoreConfig) {
  const lines = ["🎬 *STREAMING Y MÁS STORE*", "Tu mundo digital en un solo lugar", ""];
  const used = new Set<string>();
  for (const cat of categories) {
    const items = config.products.filter((p) => p.visible !== false && p.stock !== "agotado" && !used.has(p.id) && p.categories[0] === cat.value);
    if (!items.length) continue;
    lines.push(`*${cat.label.toUpperCase()}*`);
    for (const p of items) { used.add(p.id); lines.push(`• ${p.name}: ${p.price > 0 ? `$${money(p.price)} COP / ${p.period}` : "Por confirmar"}`); }
    lines.push("");
  }
  const rest = config.products.filter((p) => p.visible !== false && p.stock !== "agotado" && !used.has(p.id));
  if (rest.length) { lines.push("*OTROS*"); rest.forEach((p) => lines.push(`• ${p.name}: ${p.price > 0 ? `$${money(p.price)} COP / ${p.period}` : "Por confirmar"}`)); lines.push(""); }
  lines.push(`💳 Pago por Nequi: ${config.nequi}`);
  if (config.whatsappVisible) lines.push(`📲 WhatsApp: ${config.whatsapp}`);
  return lines.join("\n");
}

function PriceListTab({ config }: { config: StoreConfig }) {
  const [text, setText] = useState(() => buildPriceList(config));
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch {
      const area = document.createElement("textarea"); area.value = text; document.body.appendChild(area); area.select(); document.execCommand("copy"); area.remove();
    }
    setCopied(true); setTimeout(() => setCopied(false), 2200);
  };
  return (
    <div className="grid gap-3">
      <p className="text-xs text-muted-foreground">Texto listo para enviar al cliente. Puedes editarlo antes de copiar. Los agotados y ocultos no aparecen.</p>
      <textarea aria-label="Lista de precios" value={text} onChange={(e) => setText(e.target.value)} className="min-h-80 w-full rounded-md border border-border bg-panel p-3 font-mono text-xs text-foreground" />
      <Button onClick={copy} className="h-11 font-bold">{copied ? "¡Lista copiada! ✓" : "Copiar lista completa"}</Button>
      <Button variant="outline" onClick={() => setText(buildPriceList(config))}>Regenerar con precios actuales</Button>
    </div>
  );
}

function StatsTab({ names }: { names: Record<string, string> }) {
  const { stats, refresh } = useStoreStats();
  const day = revenueSince(stats.orders, 1);
  const week = revenueSince(stats.orders, 7);
  const month = revenueSince(stats.orders, 30);
  const top = topProducts(stats, names);
  const maxTop = Math.max(1, ...top.map((item) => item.views + item.adds * 3));
  const maxRevenue = Math.max(1, day.total, week.total, month.total);

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[["Visitas", stats.visits], ["Clientes", stats.visitors], ["Clics WhatsApp", stats.whatsappClicks], ["Ventas", stats.orders.length]].map(([label, value]) => (
          <div key={String(label)} className="rounded-md border border-border bg-panel p-3 text-center">
            <p className="font-display text-2xl font-black text-secondary">{Number(value)}</p>
            <p className="text-[11px] text-muted-foreground">{String(label)}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 rounded-md border border-border bg-panel p-3">
        <p className="text-sm font-bold">Ingresos</p>
        <Bar label="Hoy" value={day.total} max={maxRevenue} hint={`$${money(day.total)} · ${day.count} ventas`} />
        <Bar label="Últimos 7 días" value={week.total} max={maxRevenue} hint={`$${money(week.total)} · ${week.count} ventas`} tone="bg-trust" />
        <Bar label="Últimos 30 días" value={month.total} max={maxRevenue} hint={`$${money(month.total)} · ${month.count} ventas`} tone="bg-confirm" />
      </div>

      <div className="grid gap-3 rounded-md border border-border bg-panel p-3">
        <p className="text-sm font-bold">Productos más consultados</p>
        {top.length === 0 && <p className="text-xs text-muted-foreground">Todavía no hay consultas registradas.</p>}
        {top.map((item) => (
          <Bar key={item.id} label={item.name} value={item.views + item.adds * 3} max={maxTop} hint={`${item.views} vistas · ${item.adds} agregados`} />
        ))}
      </div>

      <p className="text-xs text-muted-foreground">Los datos se registran en este dispositivo. Para un conteo global de todos los visitantes hace falta guardarlos en la nube.</p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={refresh}>Actualizar</Button>
        <Button variant="ghost" className="text-primary" onClick={() => { clearStats(); refresh(); }}>Borrar estadísticas</Button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function ProductEditor({ product, onChange, onRemove }: { product: Product; onChange: (next: Product) => void; onRemove: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [imageError, setImageError] = useState("");
  const update = (patch: Partial<Product>) => onChange({ ...product, ...patch });

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    setImageError("");
    if (!file.type.startsWith("image/")) return setImageError("Elige una imagen válida.");
    if (file.size > 20 * 1024 * 1024) return setImageError("La imagen supera 20 MB. Elige una más pequeña.");
    const reader = new FileReader();
    reader.onerror = () => setImageError("No pudimos leer la imagen. Tu portada anterior sigue guardada.");
    reader.onload = () => {
      const source = String(reader.result);
      const image = new Image();
      image.onload = () => {
        const longest = Math.max(image.naturalWidth, image.naturalHeight);
        const scale = Math.min(1, 960 / longest);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) return update({ image: source });
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        try { update({ image: canvas.toDataURL("image/webp", 0.78) }); }
        catch { setImageError("No pudimos preparar esta imagen. Prueba con otra foto."); }
      };
      image.onerror = () => setImageError("Esta imagen no se pudo abrir. Tu portada anterior no cambia.");
      image.src = source;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-md border border-border bg-panel p-3">
      <div className="flex items-center gap-3">
        <img src={product.image || PORTADA_NUEVA} onError={(event) => { event.currentTarget.src = PORTADA_NUEVA; }} alt="" className="h-12 w-12 shrink-0 rounded object-cover" />
        <button type="button" onClick={() => setOpen(!open)} className="min-w-0 flex-1 text-left">
          <p className="truncate text-sm font-bold">{product.name || "Sin nombre"}</p>
          <p className="text-xs text-muted-foreground">${product.price.toLocaleString("es-CO")} · por {product.period}</p>
        </button>
        <Switch checked={product.visible !== false} onCheckedChange={(value) => update({ visible: value })} aria-label="Mostrar en la tienda" />
        <Button size="icon" variant="ghost" className="h-8 w-8 text-primary" onClick={onRemove} aria-label="Eliminar producto"><Trash2 /></Button>
      </div>

      {open && (
        <div className="mt-3 grid gap-3 border-t border-border pt-3">
          <Field label="Nombre"><Input value={product.name} onChange={(event) => update({ name: event.target.value })} /></Field>
          <Field label="Texto grande de la portada"><Input value={product.short} onChange={(event) => update({ short: event.target.value })} /></Field>
          <Field label="Descripción corta"><Input value={product.detail} onChange={(event) => update({ detail: event.target.value })} /></Field>
          <Field label="Color de la descripción">
            <div className="flex flex-wrap gap-1.5">
              {descriptionTones.map((tone) => (
                <Button key={tone.value} size="sm" variant={(product.descriptionTone ?? "suave") === tone.value ? "default" : "outline"} onClick={() => update({ descriptionTone: tone.value as DescriptionTone })}>
                  <span className={`mr-1.5 h-2.5 w-2.5 rounded-full ${tone.dot}`} />{tone.label}
                </Button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Precio (COP)"><Input type="number" value={product.price} onChange={(event) => update({ price: Number(event.target.value) || 0 })} /></Field>
            <Field label="Periodo">
              <select value={product.period} onChange={(event) => update({ period: event.target.value as Product["period"] })} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
                <option value="mes">por mes</option>
                <option value="año">por año</option>
              </select>
            </Field>
          </div>
          <Field label="Etiqueta destacada (opcional)"><Input value={product.badge ?? ""} placeholder="Más vendido" onChange={(event) => update({ badge: event.target.value })} /></Field>
          <Field label="Disponibilidad">
            <div className="flex flex-wrap gap-1.5">
              {stockOptions.map((option) => (
                <Button key={option.value} size="sm" variant={(product.stock ?? "disponible") === option.value ? "default" : "outline"} onClick={() => update({ stock: option.value as Stock })}>
                  <span className={`mr-1.5 h-2 w-2 rounded-full ${option.dot}`} />{option.label}
                </Button>
              ))}
            </div>
          </Field>
          <Field label="Categorías">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((category) => {
                const on = product.categories.includes(category.value);
                return (
                  <Button key={category.value} size="sm" variant={on ? "default" : "outline"} onClick={() => update({ categories: on ? product.categories.filter((item) => item !== category.value) : [...product.categories, category.value as Category] })}>
                    {category.label}
                  </Button>
                );
              })}
            </div>
          </Field>
          <Field label="Color del título">
            <div className="flex flex-wrap gap-1.5">
              {tones.map((tone) => (
                <Button key={tone} size="sm" variant={product.tone === tone ? "default" : "outline"} onClick={() => update({ tone: tone as Tone })}>{tone}</Button>
              ))}
            </div>
          </Field>
          <Field label="Imagen optimizada para carga rápida">
            <div className="flex gap-2">
              <Input value={product.image.startsWith("data:") ? "Imagen subida" : product.image} onChange={(event) => update({ image: event.target.value })} placeholder="Pega un enlace de imagen" />
              <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload /> Subir</Button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => pickImage(event.target.files?.[0])} />
            </div>
            <p className="text-[11px] text-muted-foreground">Las imágenes subidas se reducen automáticamente para evitar publicaciones pesadas o portadas que no cargan.</p>
            {imageError && <p role="alert" className="text-xs text-primary">{imageError}</p>}
          </Field>
        </div>
      )}
    </div>
  );
}

type AdminPanelProps = {
  config: StoreConfig;
  save: (next: StoreConfig) => void;
  reset: () => void;
  markPublished: (next: StoreConfig, actualizado: string, avisos: Aviso[]) => void;
  triggerClassName?: string;
  initialOpen?: boolean;
  ready?: boolean;
  /** Viene en el enlace de configuración y solo sirve una vez, para crear la clave. */
  codigo?: string;
};

export function AdminPanel({ config, save, reset, markPublished, triggerClassName, initialOpen = false, ready = true, codigo = "" }: AdminPanelProps) {
  const [open, setOpen] = useState(initialOpen);
  const [unlocked, setUnlocked] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("productos");
  const [publishing, setPublishing] = useState(false);
  const [publishNote, setPublishNote] = useState("");
  const [checkingKey, setCheckingKey] = useState(false);
  const [creando, setCreando] = useState(Boolean(codigo));
  const [repetida, setRepetida] = useState("");
  /** La clave vive solo en memoria: al cerrar la página hay que escribirla de nuevo. */
  const clave = useRef("");

  const publishAll = async () => {
    if (!ready) return setPublishNote("Espera a que termine de cargar el catálogo completo antes de publicar.");
    setPublishing(true);
    setPublishNote("");
    try {
      const products: Product[] = [];
      for (const product of config.products) {
        if (!product.image.startsWith("data:")) { products.push(product); continue; }
        setPublishNote(`Subiendo la foto de ${product.name}...`);
        const foto = await subirImagen(clave.current, product.image);
        if (!foto.ok) return setPublishNote(`${mensajeDe(foto.motivo)} Producto: ${product.name}.`);
        products.push({ ...product, image: foto.url });
      }
      const lista = { ...config, products };
      const result = await publicar(clave.current, lista);
      if (!result.ok) return setPublishNote(mensajeDe(result.motivo));
      markPublished(lista, result.actualizado, result.avisos);
      const vueltos = result.nuevos === 0 ? "" : result.nuevos === 1 ? " Un producto volvió a estar disponible y quedó en los avisos." : ` ${result.nuevos} productos volvieron a estar disponibles y quedaron en los avisos.`;
      setPublishNote(`Publicado. Todos verán los cambios al abrir la tienda.${vueltos}`);
    } catch {
      setPublishNote("No se pudo publicar. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setPublishing(false);
    }
  };

  const submitKey = async () => {
    if (checkingKey) return;
    const escrita = keyInput.trim();
    if (creando && escrita.length < 8) return setError(mensajeDe("clave-corta"));
    if (creando && escrita !== repetida.trim()) return setError("Las dos claves no son iguales.");
    if (!escrita) return setError("Escribe tu clave.");
    setCheckingKey(true);
    try {
      const result = creando ? await crearClave(codigo, escrita) : await entrar(escrita);
      if (!result.ok) {
        if (result.motivo === "ya-configurada") { setCreando(false); setKeyInput(""); }
        return setError(mensajeDe(result.motivo));
      }
      clave.current = escrita;
      if (codigo) window.history.replaceState(null, "", window.location.pathname);
      setUnlocked(true);
      setError("");
      setKeyInput("");
      setRepetida("");
    } catch {
      setError("No pudimos verificar la clave. Revisa tu conexión.");
    } finally {
      setCheckingKey(false);
    }
  };

  const updateProduct = (index: number, next: Product) => save({ ...config, products: config.products.map((item, position) => (position === index ? next : item)) });
  const addProduct = () =>
    save({
      ...config,
      products: [
        ...config.products,
        { id: `p${Date.now()}`, name: "Nueva plataforma", short: "NUEVA", detail: "Descripción corta", price: 10000, period: "mes", image: PORTADA_NUEVA, tone: "cyan", categories: ["streaming"], visible: true },
      ],
    });
  const removeProduct = (index: number) => {
    if (window.confirm(`¿Eliminar ${config.products[index]?.name ?? "esta plataforma"}?`)) save({ ...config, products: config.products.filter((_, position) => position !== index) });
  };

  const updatePromo = (index: number, next: Promo) => save({ ...config, promos: config.promos.map((item, position) => (position === index ? next : item)) });
  const addPromo = () => {
    const today = hoyEnColombia();
    save({ ...config, promos: [...config.promos, { id: `promo${Date.now()}`, name: "Promoción especial", percent: 15, productIds: [], start: today, end: today, active: true }] });
  };
  const removePromo = (index: number) => save({ ...config, promos: config.promos.filter((_, position) => position !== index) });

  return (
    <>
      <Button size="icon" variant="outline" onClick={() => setOpen(true)} className={triggerClassName ?? "h-11 w-11 rounded-full border-secondary bg-panel text-secondary shadow-cyan"} aria-label="Abrir configuración de la tienda">
        <Settings className="h-5 w-5" />
      </Button>

      {open && createPortal(
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-6" role="dialog" aria-label="Configuración de la tienda">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-xl border border-secondary bg-background shadow-cyan sm:rounded-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-border p-4">
              <h2 className="font-display text-xl font-bold">Configuración de la tienda</h2>
              <Button size="icon" variant="ghost" onClick={() => setOpen(false)} aria-label="Cerrar"><X /></Button>
            </div>

            {!unlocked ? (
              <form className="grid gap-3 p-6" onSubmit={(event) => { event.preventDefault(); void submitKey(); }}>
                <Lock className="mx-auto h-8 w-8 text-secondary" />
                <p className="text-center text-sm text-muted-foreground">{creando ? "Crea la clave con la que vas a administrar la tienda. Usa 8 caracteres o más y guárdala en un lugar seguro." : "Escribe tu clave secreta para administrar la tienda."}</p>
                <Input type="password" value={keyInput} onChange={(event) => setKeyInput(event.target.value)} autoComplete={creando ? "new-password" : "current-password"} placeholder={creando ? "Clave nueva" : "Clave secreta"} aria-label={creando ? "Clave nueva" : "Clave secreta"} />
                {creando && <Input type="password" value={repetida} onChange={(event) => setRepetida(event.target.value)} autoComplete="new-password" placeholder="Repite la clave" aria-label="Repite la clave" />}
                {error && <p role="alert" className="text-center text-xs font-bold text-primary">{error}</p>}
                <Button type="submit" disabled={checkingKey} className="bg-primary font-bold">{checkingKey ? "Verificando..." : creando ? "Crear clave y entrar" : "Entrar"}</Button>
              </form>
            ) : (
              <>
                <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-border p-3">
                  {(["productos", "precios", "recargas", "apis", "contacto", "promos", "clientes", "stats"] as Tab[]).map((item) => (
                    <Button key={item} size="sm" className="shrink-0" variant={tab === item ? "default" : "outline"} onClick={() => setTab(item)}>
                      {tabLabels[item]}
                    </Button>
                  ))}
                </div>

                {tab !== "apis" && <div className="grid shrink-0 gap-2 border-b border-border bg-panel p-3">
                  <Button onClick={publishAll} disabled={publishing || !ready} className="h-11 w-full bg-confirm font-bold text-confirm-foreground hover:bg-confirm/85">
                    <CloudUpload /> {publishing ? "Publicando..." : ready ? "Publicar para todo el mundo" : "Cargando catálogo..."}
                  </Button>
                  <p className="text-xs text-muted-foreground">{publishNote || (ready ? "Guarda tus cambios aquí y quedan visibles para todos los que abran la tienda." : "Espera a que cargue el catálogo completo para evitar publicar una copia incompleta.")}</p>
                </div>}

                <div className="grid min-h-0 gap-3 overflow-y-auto p-4">
                  {tab === "productos" && (
                    <>
                      {config.products.map((product, index) => (
                        <ProductEditor key={product.id} product={product} onChange={(next) => updateProduct(index, next)} onRemove={() => removeProduct(index)} />
                      ))}
                      <Button onClick={addProduct} variant="outline"><Plus /> Agregar plataforma</Button>
                      <Button onClick={reset} variant="ghost" className="text-primary">Restaurar catálogo original</Button>
                    </>
                  )}

                  {tab === "precios" && <PriceListTab config={config} />}

                  {tab === "recargas" && <RechargesPanel recargas={config.recargas} onChange={(recargas) => save({ ...config, recargas })} />}
                  {tab === "apis" && <ApisPanel clave={clave.current} />}

                  {tab === "contacto" && (
                    <>
                      <Field label="Número de WhatsApp"><Input value={config.whatsapp} onChange={(event) => save({ ...config, whatsapp: event.target.value.replace(/\D/g, "") })} inputMode="numeric" /></Field>
                      <div className="flex items-center justify-between rounded-md border border-border p-3">
                        <div>
                          <p className="text-sm font-bold">Mostrar WhatsApp al público</p>
                          <p className="text-xs text-muted-foreground">Activa o desactiva el botón y el número visible.</p>
                        </div>
                        <Switch checked={config.whatsappVisible} onCheckedChange={(value) => save({ ...config, whatsappVisible: value })} aria-label="Mostrar WhatsApp" />
                      </div>
                      <Field label="Número de Nequi"><Input value={config.nequi} onChange={(event) => save({ ...config, nequi: event.target.value.replace(/\D/g, "") })} inputMode="numeric" /></Field>
                    </>
                  )}

                  {tab === "promos" && (
                    <>
                      {config.promos.length === 0 && <p className="text-sm text-muted-foreground">Aún no tienes promociones. Crea una y elige los días en que estará activa.</p>}
                      {config.promos.map((promo, index) => (
                        <div key={promo.id} className="grid gap-3 rounded-md border border-border bg-panel p-3">
                          <div className="flex items-center gap-2">
                            <Input value={promo.name} onChange={(event) => updatePromo(index, { ...promo, name: event.target.value })} />
                            <Switch checked={promo.active} onCheckedChange={(value) => updatePromo(index, { ...promo, active: value })} aria-label="Activar promoción" />
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-primary" onClick={() => removePromo(index)} aria-label="Eliminar promoción"><Trash2 /></Button>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-3">
                            <Field label="Descuento %"><Input type="number" value={promo.percent} onChange={(event) => updatePromo(index, { ...promo, percent: Number(event.target.value) || 0 })} /></Field>
                            <Field label="Desde"><Input type="date" value={promo.start} onChange={(event) => updatePromo(index, { ...promo, start: event.target.value })} /></Field>
                            <Field label="Hasta"><Input type="date" value={promo.end} onChange={(event) => updatePromo(index, { ...promo, end: event.target.value })} /></Field>
                          </div>
                          <Field label="Aplica a (sin selección aplica a todo)">
                            <div className="flex flex-wrap gap-1.5">
                              {config.products.map((product) => {
                                const on = promo.productIds.includes(product.id);
                                return (
                                  <Button key={product.id} size="sm" variant={on ? "default" : "outline"} onClick={() => updatePromo(index, { ...promo, productIds: on ? promo.productIds.filter((item) => item !== product.id) : [...promo.productIds, product.id] })}>
                                    {product.name}
                                  </Button>
                                );
                              })}
                            </div>
                          </Field>
                        </div>
                      ))}
                      <Button onClick={addPromo} variant="outline"><Plus /> Crear promoción</Button>
                    </>
                  )}

                  {tab === "clientes" && (
                    <>
                      <div className="flex items-center justify-between rounded-md border border-border p-3">
                        <div>
                          <p className="text-sm font-bold">Beneficio de cliente frecuente</p>
                          <p className="text-xs text-muted-foreground">Se aplica solo al total del pedido, de forma automática.</p>
                        </div>
                        <Switch checked={config.loyalty?.enabled !== false} onCheckedChange={(value) => save({ ...config, loyalty: { ...(config.loyalty ?? { afterOrders: 2, percent: 5 }), enabled: value } })} aria-label="Activar clientes frecuentes" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Se activa desde (pedidos)">
                          <Input type="number" min={1} value={config.loyalty?.afterOrders ?? 2} onChange={(event) => save({ ...config, loyalty: { ...(config.loyalty ?? { enabled: true, percent: 5 }), afterOrders: Math.max(1, Number(event.target.value) || 1) } })} />
                        </Field>
                        <Field label="Descuento %">
                          <Input type="number" min={0} max={50} value={config.loyalty?.percent ?? 5} onChange={(event) => save({ ...config, loyalty: { ...(config.loyalty ?? { enabled: true, afterOrders: 2 }), percent: Math.min(50, Math.max(0, Number(event.target.value) || 0)) } })} />
                        </Field>
                      </div>
                      <p className="text-xs text-muted-foreground">El beneficio se muestra al cliente y se descuenta del total y del mensaje de WhatsApp cuando alcanza la cantidad de pedidos configurada.</p>
                    </>
                  )}

                  {tab === "stats" && <StatsTab names={Object.fromEntries(config.products.map((product) => [product.id, product.name]))} />}
                </div>
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
