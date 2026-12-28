import { useCallback, useEffect, useState } from "react";

export type StoreOrder = { at: string; total: number; items: number };

export type StoreStats = {
  visits: number;
  visitors: number;
  whatsappClicks: number;
  productViews: Record<string, number>;
  productAdds: Record<string, number>;
  orders: StoreOrder[];
};

const STATS_KEY = "sms-store-stats-v1";
const VISITOR_KEY = "sms-store-visitor";

export const emptyStats: StoreStats = { visits: 0, visitors: 0, whatsappClicks: 0, productViews: {}, productAdds: {}, orders: [] };

export function readStats(): StoreStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return emptyStats;
    return { ...emptyStats, ...(JSON.parse(raw) as StoreStats) };
  } catch {
    return emptyStats;
  }
}

function writeStats(next: StoreStats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("sms-stats-change"));
  } catch {
    /* almacenamiento no disponible */
  }
}

function update(mutate: (stats: StoreStats) => StoreStats) {
  if (typeof window === "undefined") return;
  writeStats(mutate(readStats()));
}

export function trackVisit() {
  if (typeof window === "undefined") return;
  let isNew = false;
  try {
    if (!localStorage.getItem(VISITOR_KEY)) {
      localStorage.setItem(VISITOR_KEY, String(Date.now()));
      isNew = true;
    }
  } catch {
    /* sin almacenamiento */
  }
  update((stats) => ({ ...stats, visits: stats.visits + 1, visitors: stats.visitors + (isNew ? 1 : 0) }));
}

export function trackProductView(id: string) {
  update((stats) => ({ ...stats, productViews: { ...stats.productViews, [id]: (stats.productViews[id] ?? 0) + 1 } }));
}

export function trackProductAdd(id: string) {
  update((stats) => ({ ...stats, productAdds: { ...stats.productAdds, [id]: (stats.productAdds[id] ?? 0) + 1 } }));
}

export function trackWhatsappClick() {
  update((stats) => ({ ...stats, whatsappClicks: stats.whatsappClicks + 1 }));
}

export function trackOrder(total: number, items: number) {
  update((stats) => ({ ...stats, orders: [...stats.orders, { at: new Date().toISOString(), total, items }] }));
}

export function clearStats() {
  try {
    localStorage.removeItem(STATS_KEY);
  } catch {
    /* sin almacenamiento */
  }
  writeStats(emptyStats);
}

export function revenueSince(orders: StoreOrder[], days: number) {
  const limit = Date.now() - days * 86400000;
  const inRange = orders.filter((order) => new Date(order.at).getTime() >= limit);
  return { count: inRange.length, total: inRange.reduce((sum, order) => sum + order.total, 0) };
}

export function topProducts(stats: StoreStats, names: Record<string, string>, size = 6) {
  const ids = new Set([...Object.keys(stats.productViews), ...Object.keys(stats.productAdds)]);
  return [...ids]
    .map((id) => ({ id, name: names[id] ?? id, views: stats.productViews[id] ?? 0, adds: stats.productAdds[id] ?? 0 }))
    .sort((a, b) => b.views + b.adds * 3 - (a.views + a.adds * 3))
    .slice(0, size);
}

export function useStoreStats() {
  const [stats, setStats] = useState<StoreStats>(emptyStats);

  const refresh = useCallback(() => setStats(readStats()), []);

  useEffect(() => {
    refresh();
    const handler = () => refresh();
    window.addEventListener("sms-stats-change", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("sms-stats-change", handler);
      window.removeEventListener("storage", handler);
    };
  }, [refresh]);

  return { stats, refresh };
}

export function useOrderCount() {
  const { stats } = useStoreStats();
  return stats.orders.length;
}
