import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import catalogo from "../src/datos/catalogo.json";
import { parseCart } from "../src/lib/cart-storage";
import { recommendPlan } from "../src/lib/plan-recommender";
import { portadaPara } from "../src/lib/platform-covers";
import { celularValido, leerValores, limpiarCelular, normalizarRecargas, recargasVisibles } from "../src/lib/recargas";

const sitio = join(import.meta.dir, "../../sitio");
const plan = (texto: string) => recommendPlan(texto, catalogo.products as never[]) as { product: { id: string; name: string; price: number; categories: string[] }; reason: string } | null;

test("el catálogo está completo y todas sus fotos existen", () => {
  expect(catalogo.products.length).toBe(51);
  expect(new Set(catalogo.products.map((p) => p.id)).size).toBe(51);
  for (const p of catalogo.products) expect(existsSync(join(sitio, p.image))).toBe(true);
  expect(catalogo.products.filter((p) => /iptv|flujo|magis|tele ?latino|oleada|metegol|plex|jellyfin/i.test(p.name))).toEqual([]);
});

test("el recomendador entiende marcas, temas y presupuesto", () => {
  expect(plan("quiero Disney para ver con mis hijos")?.product.name).toContain("Disney");
  expect(plan("Música sin anuncios")?.product.categories).toContain("musica");
  expect(plan("ver fútbol")?.product.name).toMatch(/ESPN|Win|DIRECTV/);
  expect(plan("Un combo para ahorrar")?.product.categories).toContain("combos");
  expect(plan("Estudio y productividad")?.product.categories.some((c) => ["productividad", "educacion"].includes(c))).toBe(true);
  expect(plan("Películas y series en familia")?.product.name).toMatch(/Disney/);
  expect(plan("netflix de máximo 12 mil")?.product.price).toBeLessThanOrEqual(12000);
  expect(plan("netflix de 5.000")).toBeNull();
  expect(plan("asdfgh")).toBeNull();
  expect(plan("Películas y series en familia")?.product.name).not.toContain("Apple TV+ · Pantalla");
});

test("un producto nuevo toma la portada de su plataforma y respeta la foto propia", () => {
  expect(portadaPara("Nueva plataforma", "/media/portada-respaldo.jpg")).toBe("/media/portada-respaldo.jpg");
  expect(portadaPara("Spotify familiar", "/media/portada-respaldo.jpg")).toBe("/media/pro-spotify.webp");
  expect(portadaPara("Spotify familiar", "/api/imagen/abc.webp")).toBe("/api/imagen/abc.webp");
});

test("las recargas empiezan apagadas y los datos dañados no rompen la tienda", () => {
  const inicial = normalizarRecargas(undefined);
  expect(inicial.activa).toBe(false);
  expect(recargasVisibles(inicial)).toBe(false);
  expect(recargasVisibles({ ...inicial, activa: true })).toBe(true);
  expect(recargasVisibles({ ...inicial, activa: true, valores: [] })).toBe(false);
  expect(normalizarRecargas({ activa: "si", operadores: ["Claro", 3, " "], valores: [5000, "x", -1], extra: -500 } as never)).toEqual({ activa: false, operadores: ["Claro"], valores: [5000], extra: 0 });
});

test("los valores y celulares se entienden como los escribe la gente", () => {
  expect(leerValores("10.000, 5000; 20.000 5.000")).toEqual([5000, 10000, 20000]);
  expect(leerValores("500, 900000, abc")).toEqual([]);
  expect(limpiarCelular("+57 300 123 4567")).toBe("3001234567");
  expect(limpiarCelular("300-123-4567")).toBe("3001234567");
  expect(celularValido("3001234567")).toBe(true);
  for (const malo of ["6011234567", "300123456", "30012345678", ""]) expect(celularValido(limpiarCelular(malo))).toBe(false);
});

test("el carrito guardado ignora datos dañados", () => {
  expect(parseCart('{"a":2,"b":-1,"c":"x","d":500}')).toEqual({ a: 2, d: 99 });
  expect(parseCart("{roto")).toEqual({});
});
