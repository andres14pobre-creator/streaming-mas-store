export type CartQuantities = Record<string, number>;

export const CART_STORAGE_KEY = "sms-store-cart-v1";

/** Only product IDs and positive quantities are persisted; prices always come from the published catalog. */
export function parseCart(raw: string | null): CartQuantities {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).flatMap(([id, quantity]) => {
      if (!id || typeof quantity !== "number" || !Number.isFinite(quantity)) return [];
      const normalized = Math.min(99, Math.max(0, Math.floor(quantity)));
      return normalized > 0 ? [[id, normalized]] : [];
    }));
  } catch {
    return {};
  }
}

export function readCart(storage: Pick<Storage, "getItem"> = localStorage): CartQuantities {
  try {
    return parseCart(storage.getItem(CART_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function writeCart(cart: CartQuantities, storage: Pick<Storage, "setItem"> = localStorage): void {
  try {
    storage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch {
    /* The cart remains usable even when browser storage is unavailable. */
  }
}
