import { useCallback, useEffect, useRef, useState } from "react";
import catalogo from "@/datos/catalogo.json";
import { leerTienda, type Aviso } from "@/lib/api";
import { readBackup, writeBackup } from "@/lib/config-backup";
import { portadaPara } from "@/lib/platform-covers";
import { normalizarRecargas, recargasIniciales, type Recargas } from "@/lib/recargas";

export type Category = "streaming" | "deportes" | "anime" | "productividad" | "combos" | "musica" | "gaming" | "educacion" | "ia";
export type Tone = "red" | "blue" | "cyan" | "orange" | "magenta";
export type DescriptionTone = "claro" | "suave" | "verde" | "amarillo" | "rojo";
export type Stock = "disponible" | "ultimas" | "agotado";

export const stockOptions: { value: Stock; label: string; dot: string; text: string }[] = [
  { value: "disponible", label: "Disponible", dot: "bg-confirm", text: "text-confirm" },
  { value: "ultimas", label: "Últimas unidades", dot: "bg-trust", text: "text-trust" },
  { value: "agotado", label: "Agotado", dot: "bg-primary", text: "text-primary" },
];

export type Loyalty = { enabled: boolean; afterOrders: number; percent: number };

export type Product = {
  id: string;
  name: string;
  short: string;
  detail: string;
  price: number;
  period: "mes" | "año";
  image: string;
  tone: Tone;
  descriptionTone?: DescriptionTone;
  categories: Category[];
  badge?: string;
  visible?: boolean;
  stock?: Stock;
  includes?: string[];
};

export type Promo = {
  id: string;
  name: string;
  percent: number;
  productIds: string[];
  start: string;
  end: string;
  active: boolean;
};

export type StoreConfig = {
  catalogVersion?: number;
  whatsapp: string;
  whatsappVisible: boolean;
  nequi: string;
  products: Product[];
  promos: Promo[];
  loyalty: Loyalty;
  recargas: Recargas;
};

export const categories: { value: Category; label: string }[] = [
  { value: "streaming", label: "Streaming" },
  { value: "deportes", label: "Deportes" },
  { value: "anime", label: "Anime" },
  { value: "productividad", label: "Productividad" },
  { value: "combos", label: "Combos" },
  { value: "musica", label: "Música" },
  { value: "gaming", label: "Videojuegos" },
  { value: "educacion", label: "Educación" },
  { value: "ia", label: "IA" },
];

export const tones: Tone[] = ["red", "blue", "cyan", "orange", "magenta"];
export const descriptionTones: { value: DescriptionTone; label: string; text: string; dot: string }[] = [
  { value: "claro", label: "Claro", text: "text-foreground", dot: "bg-foreground" },
  { value: "suave", label: "Suave", text: "text-muted-foreground", dot: "bg-muted-foreground" },
  { value: "verde", label: "Verde", text: "text-secondary", dot: "bg-secondary" },
  { value: "amarillo", label: "Amarillo", text: "text-trust", dot: "bg-trust" },
  { value: "rojo", label: "Rojo", text: "text-primary", dot: "bg-primary" },
];

/** Catálogo con el que abre la tienda. Los cambios que publicas desde el panel lo reemplazan. */
export const defaultConfig = { ...catalogo, recargas: recargasIniciales } as unknown as StoreConfig;

const STORAGE_KEY = "sms-store-config-v1";
const DIRTY_KEY = "sms-store-config-dirty-v1";
const CLOUD_UPDATED_KEY = "sms-store-cloud-updated-v1";
const AVISOS_KEY = "sms-store-avisos-v1";
const REFRESCO_MS = 5 * 60_000;

export function normalizeConfig(value: Partial<StoreConfig> | undefined): StoreConfig {
  const incoming = Array.isArray(value?.products) ? value.products : defaultConfig.products;
  const incluidos = new Set(defaultConfig.products.map((product) => product.id));
  const usedIds = new Set<string>();
  const products = incoming.map((product, index) => {
    const baseId = product.id || `producto-${index + 1}`;
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);
    const image = incluidos.has(id) && product.image ? product.image : portadaPara(product.name ?? "", product.image ?? "");
    return id === product.id && image === product.image ? product : { ...product, id, image };
  });
  return {
    ...defaultConfig,
    ...value,
    products,
    promos: Array.isArray(value?.promos) ? value.promos : defaultConfig.promos,
    loyalty: { ...defaultConfig.loyalty, ...value?.loyalty },
    recargas: normalizarRecargas(value?.recargas),
  };
}

function leerGuardado(clave: string) {
  try {
    return localStorage.getItem(clave) ?? "";
  } catch {
    return "";
  }
}

function leerAvisos(): Aviso[] {
  try {
    const avisos = JSON.parse(leerGuardado(AVISOS_KEY) || "[]") as unknown;
    return Array.isArray(avisos) ? (avisos as Aviso[]) : [];
  } catch {
    return [];
  }
}

export function useStoreConfig() {
  const [config, setConfig] = useState<StoreConfig>(defaultConfig);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [cloudReady, setCloudReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const refreshActive = useRef(false);
  const copiaLocal = useRef(false);
  const pendingSave = useRef<StoreConfig | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const saveSequence = useRef(0);

  const flushPendingSave = useCallback(async () => {
    window.clearTimeout(saveTimer.current);
    const next = pendingSave.current;
    if (!next) return;
    pendingSave.current = null;
    const sequence = ++saveSequence.current;
    let guardado = false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      guardado = true;
    } catch {
      /* una foto grande puede no caber aquí; la copia de IndexedDB sí la recibe */
    }
    try {
      await writeBackup(next);
      guardado = true;
    } catch {
      /* navegación privada */
    }
    copiaLocal.current = guardado;
    if (sequence === saveSequence.current) setSaveError(!guardado);
  }, []);

  useEffect(() => {
    const flush = () => { void flushPendingSave(); };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.clearTimeout(saveTimer.current);
      void flushPendingSave();
    };
  }, [flushPendingSave]);

  const readLocal = useCallback(async () => {
    try {
      const backup = await readBackup().catch(() => undefined) as StoreConfig | undefined;
      const raw = leerGuardado(STORAGE_KEY);
      const saved = backup ?? (raw ? JSON.parse(raw) as StoreConfig : undefined);
      if (saved) {
        copiaLocal.current = true;
        setConfig(normalizeConfig(saved));
        setAvisos(leerAvisos());
      }
    } catch {
      /* copia local no disponible */
    }
  }, []);

  const refresh = useCallback(async (force = false, silent = false) => {
    if (refreshActive.current) return false;
    refreshActive.current = true;
    if (!silent) setSyncing(true);
    setSyncError(false);
    try {
      const pendientes = leerGuardado(DIRTY_KEY) === "true";
      if (pendientes && !force) return false;
      const respuesta = await leerTienda(copiaLocal.current && !force ? leerGuardado(CLOUD_UPDATED_KEY) : "");
      if (!respuesta.publicada || respuesta.sinCambios) return false;
      const next = normalizeConfig(respuesta.config as StoreConfig);
      setConfig(next);
      setAvisos(respuesta.avisos);
      const copiado = await writeBackup(next).then(() => true, () => false);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        localStorage.setItem(AVISOS_KEY, JSON.stringify(respuesta.avisos));
        localStorage.setItem(CLOUD_UPDATED_KEY, respuesta.actualizado);
        localStorage.removeItem(DIRTY_KEY);
        copiaLocal.current = true;
      } catch {
        copiaLocal.current = copiado;
      }
      return true;
    } catch {
      setSyncError(true);
    } finally {
      refreshActive.current = false;
      if (!silent) setSyncing(false);
    }
    return false;
  }, []);

  useEffect(() => {
    void readLocal().finally(() => {
      void refresh(false, true).finally(() => setCloudReady(true));
    });
  }, [readLocal, refresh]);

  useEffect(() => {
    let ultimo = Date.now();
    const update = () => {
      if (document.hidden || Date.now() - ultimo < 20_000) return;
      ultimo = Date.now();
      void refresh(false, true);
    };
    const timer = window.setInterval(update, REFRESCO_MS);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("focus", update);
    };
  }, [refresh]);

  const save = useCallback((next: StoreConfig) => {
    const normalized = normalizeConfig(next);
    pendingSave.current = normalized;
    setConfig(normalized);
    setSaveError(false);
    try {
      localStorage.setItem(DIRTY_KEY, "true");
    } catch {
      /* sin almacenamiento: los cambios siguen en pantalla hasta publicar */
    }
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => { void flushPendingSave(); }, 300);
  }, [flushPendingSave]);

  /** Lo publicado pasa a ser la copia de este dispositivo. */
  const markPublished = useCallback((next: StoreConfig, actualizado: string, nuevos: Aviso[]) => {
    save(next);
    setAvisos(nuevos);
    try {
      localStorage.setItem(CLOUD_UPDATED_KEY, actualizado);
      localStorage.setItem(AVISOS_KEY, JSON.stringify(nuevos));
      localStorage.removeItem(DIRTY_KEY);
    } catch {
      /* sin almacenamiento */
    }
  }, [save]);

  const reset = useCallback(() => {
    if (window.confirm("¿Restaurar el catálogo original? Esto reemplazará tus plataformas y cambios en este dispositivo.")) save(defaultConfig);
  }, [save]);

  return { config, avisos, save, reset, markPublished, cloudReady, refresh, syncing, syncError, saveError };
}

export const money = (amount: number) => new Intl.NumberFormat("es-CO").format(amount);
export const phone = (value: string) => value.replace(/(\d{3})(\d{3})(\d{2})(\d{2})/, "$1 $2 $3 $4");

export const quantityRate = (quantity: number) => (quantity >= 3 ? 0.1 : quantity === 2 ? 0.05 : 0);

/** Día en Colombia, para que las promociones no cambien a las 7 p. m. */
export const hoyEnColombia = (fecha = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(fecha);

export function activePromos(promos: Promo[], today = new Date()) {
  const day = hoyEnColombia(today);
  return promos.filter((promo) => promo.active && (!promo.start || promo.start <= day) && (!promo.end || promo.end >= day));
}
