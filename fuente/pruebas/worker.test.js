import { beforeEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import catalogo from "../src/datos/catalogo.json";

const CODIGO = "codigo-de-prueba";
const CLAVE = "clave de prueba ñ 1";
let env;
let pedir;
let turno = 0;

beforeEach(async () => {
  turno += 1; // cada prueba usa su propia copia del servidor
  const modulo = await import(`./servidor.js?${turno}`);
  env = modulo.crearEntorno(createHash("sha256").update(CODIGO).digest("hex"));
  const { default: worker } = await import(`../../worker.js?${turno}`);
  pedir = (ruta, opciones) => worker.fetch(new Request(`https://tienda.prueba${ruta}`, opciones), env);
});

const enviar = (ruta, datos, extra = {}) => pedir(ruta, { method: "POST", headers: { "content-type": "application/json", ...extra }, body: JSON.stringify(datos) });
const configurar = () => enviar("/api/clave", { codigo: CODIGO, clave: CLAVE });
const con = (cambios) => ({ ...catalogo, products: catalogo.products.map((p) => (cambios[p.id] ? { ...p, ...cambios[p.id] } : p)) });

test("sin publicar, la tienda usa el catálogo incluido", async () => {
  expect(await (await pedir("/api/tienda")).json()).toEqual({ publicada: false });
});

test("nadie puede apoderarse de una tienda nueva sin el código", async () => {
  expect((await enviar("/api/clave", { codigo: "adivinado", clave: CLAVE })).status).toBe(403);
  const r = await enviar("/api/publicar", { clave: "cualquiera", config: catalogo });
  expect(r.status).toBe(409);
  expect(await (await pedir("/api/tienda")).json()).toEqual({ publicada: false });
});

test("sin código en la configuración, no se puede crear la clave", async () => {
  env.CODIGO_INICIAL = undefined;
  expect((await configurar()).status).toBe(403);
});

test("el enlace de configuración sirve una sola vez", async () => {
  expect((await enviar("/api/clave", { codigo: CODIGO, clave: "corta" })).status).toBe(400);
  expect(await (await configurar()).json()).toEqual({ ok: true });
  expect((await enviar("/api/clave", { codigo: CODIGO, clave: "otra clave larga" })).status).toBe(409);
  expect((await enviar("/api/entrar", { clave: "otra clave larga" })).status).toBe(401);
  expect((await enviar("/api/entrar", { clave: CLAVE })).status).toBe(200);
});

test("publicar cambia la tienda para todos y avisa lo que volvió", async () => {
  await configurar();
  const primera = await (await enviar("/api/publicar", { clave: CLAVE, config: catalogo })).json();
  expect(primera.ok).toBe(true);
  expect(primera.nuevos).toBe(0);
  const segunda = await (await enviar("/api/publicar", { clave: CLAVE, config: con({ "appletv-1p": { stock: "disponible", price: 9500 } }) })).json();
  expect(segunda.nuevos).toBe(1);
  const vista = await (await pedir("/api/tienda")).json();
  expect(vista.config.products.find((p) => p.id === "appletv-1p").price).toBe(9500);
  expect(vista.avisos[0].title).toContain("Apple TV+");
  expect(await (await pedir(`/api/tienda?desde=${encodeURIComponent(vista.actualizado)}`)).json()).toEqual({ publicada: true, sinCambios: true, actualizado: vista.actualizado });
});

test("rechaza datos que romperían la tienda", async () => {
  await configurar();
  for (const config of [null, [], {}, { ...catalogo, nequi: "<b>1</b>" }, con({ "prime-1p": { price: -1 } }), con({ "prime-1p": { image: "javascript:alert(1)" } }), con({ "prime-1p": { image: "//otro.com/x.png" } }), con({ "prime-1p": { id: "prime-full" } })]) {
    expect((await enviar("/api/publicar", { clave: CLAVE, config })).status).toBe(400);
  }
  expect((await enviar("/api/publicar", { clave: CLAVE, config: { ...catalogo, relleno: "x".repeat(700_000) } })).status).toBe(413);
});

test("frena a quien prueba claves", async () => {
  await configurar();
  for (let i = 0; i < 10; i += 1) expect((await enviar("/api/entrar", { clave: `mala ${i}` }, { "cf-connecting-ip": "1.1.1.1" })).status).toBe(401);
  expect((await enviar("/api/entrar", { clave: CLAVE }, { "cf-connecting-ip": "1.1.1.1" })).status).toBe(429);
  expect((await enviar("/api/entrar", { clave: CLAVE }, { "cf-connecting-ip": "2.2.2.2" })).status).toBe(200);
});

test("las fotos piden clave y se sirven con su tipo", async () => {
  await configurar();
  const foto = new Uint8Array([1, 2, 3, 4]);
  const subir = (clave, tipo = "image/webp", cuerpo = foto) => pedir("/api/imagen", { method: "POST", headers: { "content-type": tipo, "x-clave": encodeURIComponent(clave) }, body: cuerpo });
  expect((await subir("mala")).status).toBe(401);
  expect((await subir(CLAVE, "image/svg+xml")).status).toBe(415);
  expect((await subir(CLAVE, "image/webp", new Uint8Array(1_600_000))).status).toBe(413);
  const { url } = await (await subir(CLAVE)).json();
  const vista = await pedir(url);
  expect(vista.headers.get("content-type")).toBe("image/webp");
  expect(new Uint8Array(await vista.arrayBuffer())).toEqual(foto);
  expect((await pedir("/api/imagen/..%2f..%2fworker.js")).status).toBe(404);
  expect((await pedir(`/api/imagen/${"a".repeat(32)}.webp`)).status).toBe(404);
});

test("no acepta formularios enviados desde otras páginas", async () => {
  await configurar();
  expect((await enviar("/api/entrar", { clave: CLAVE }, { origin: "https://otra.com" })).status).toBe(403);
  expect((await enviar("/api/entrar", { clave: CLAVE }, { origin: "https://tienda.prueba" })).status).toBe(200);
});

test("robots y sitemap usan el dominio donde esté la tienda", async () => {
  expect(await (await pedir("/robots.txt")).text()).toContain("https://tienda.prueba/sitemap.xml");
  expect(await (await pedir("/sitemap.xml")).text()).toContain("<loc>https://tienda.prueba/</loc>");
});
