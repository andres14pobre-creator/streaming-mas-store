import { afterEach, beforeEach, expect, test } from "bun:test";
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

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });
const API = { nombre: "Proveedor", url: "https://api.proveedor.com/v1/me", tipo: "bearer", campo: "", usuario: "", secreto: "token-super-secreto-9876", activa: true };
const enApis = (accion, datos) => enviar(`/api/apis${accion}`, { clave: CLAVE, ...datos });

test("las recargas se publican completas y se rechazan si vienen dañadas", async () => {
  await configurar();
  const recargas = { activa: true, operadores: ["Claro", "WOM"], valores: [5000, 10000], extra: 500 };
  expect((await enviar("/api/publicar", { clave: CLAVE, config: { ...catalogo, recargas } })).status).toBe(200);
  expect((await (await pedir("/api/tienda")).json()).config.recargas).toEqual(recargas);
  for (const mala of [null, [], { ...recargas, activa: "si" }, { ...recargas, valores: ["5000"] }, { ...recargas, operadores: "Claro" }, { ...recargas, extra: -1 }]) {
    expect((await enviar("/api/publicar", { clave: CLAVE, config: { ...catalogo, recargas: mala } })).status).toBe(400);
  }
});

test("las APIs piden la clave del dueño", async () => {
  await configurar();
  for (const accion of ["", "/guardar", "/probar", "/borrar"]) expect((await enviar(`/api/apis${accion}`, { clave: "mala", api: API, id: "x" })).status).toBe(401);
  expect((await pedir("/api/apis")).status).toBe(404);
});

test("se guardan varias APIs y la clave nunca vuelve al navegador", async () => {
  await configurar();
  await enApis("/guardar", { api: API });
  await enApis("/guardar", { api: { ...API, nombre: "Otra", tipo: "cabecera", campo: "x-api-key", secreto: "corta" } });
  const crudo = await (await enApis("", {})).text();
  expect(crudo).not.toContain("super-secreto");
  expect(crudo).not.toContain('"corta"');
  const { apis } = JSON.parse(crudo);
  expect(apis.map((a) => [a.nombre, a.final, a.activa])).toEqual([["Proveedor", "9876", true], ["Otra", "", true]]);
  expect(await (await pedir("/api/tienda")).text()).not.toContain("Proveedor");
});

test("al editar se conserva la clave, salvo que cambie el servidor", async () => {
  await configurar();
  const { apis: [api] } = await (await enApis("/guardar", { api: API })).json();
  const editar = (cambios) => enApis("/guardar", { api: { ...API, id: api.id, secreto: "", ...cambios } });
  expect((await (await editar({ nombre: "Nuevo nombre", activa: false })).json()).apis[0]).toMatchObject({ nombre: "Nuevo nombre", final: "9876", activa: false });
  expect((await (await editar({ url: "https://otro-servidor.com/v1" })).json()).motivo).toBe("api-destino");
  expect((await (await editar({ url: "https://otro-servidor.com/v1", secreto: "clave-nueva-larga-1234" })).json()).apis[0].final).toBe("1234");
  expect((await editar({ id: "no-existe" })).status).toBe(404);
});

test("rechaza direcciones inseguras o internas", async () => {
  await configurar();
  for (const url of ["http://api.com/x", "https://localhost/x", "https://127.0.0.1/x", "https://10.0.0.5/x", "https://[::1]/x", "https://a.internal/x", "https://user:pass@api.com/x", "ftp://api.com", "hola"]) {
    expect((await (await enApis("/guardar", { api: { ...API, url } })).json()).motivo).toBe("api-datos");
  }
  expect((await (await enApis("/guardar", { api: { ...API, secreto: "" } })).json()).motivo).toBe("api-clave");
  expect((await (await enApis("/guardar", { api: { ...API, tipo: "cabecera", campo: "mal nombre" } })).json()).motivo).toBe("api-datos");
  expect((await (await enApis("/guardar", { api: { ...API, tipo: "basico", usuario: "" } })).json()).motivo).toBe("api-datos");
});

test("probar envía la clave como la pide cada servicio y no sigue redirecciones", async () => {
  await configurar();
  const llamadas = [];
  let respuesta = () => new Response("{}", { status: 200 });
  globalThis.fetch = async (url, opciones) => { llamadas.push({ url: String(url), auth: opciones.headers.get("authorization"), llave: opciones.headers.get("x-api-key"), redirect: opciones.redirect, metodo: opciones.method ?? "GET" }); return respuesta(); };
  const probar = async (api) => {
    const { apis } = await (await enApis("/guardar", { api: { ...API, ...api } })).json();
    const { id } = apis.at(-1);
    const final = await (await enApis("/probar", { id })).json();
    await enApis("/borrar", { id });
    return final.apis.at(-1).resultado;
  };
  expect(await probar({})).toBe("bien");
  expect(await probar({ tipo: "cabecera", campo: "x-api-key" })).toBe("bien");
  expect(await probar({ tipo: "basico", usuario: "andrés", secreto: "contraseña" })).toBe("bien");
  expect(await probar({ tipo: "parametro", campo: "api_key" })).toBe("bien");
  expect(llamadas[0].auth).toBe("Bearer token-super-secreto-9876");
  expect(llamadas[1].llave).toBe("token-super-secreto-9876");
  expect(Buffer.from(llamadas[2].auth.slice(6), "base64").toString("utf8")).toBe("andrés:contraseña");
  expect(llamadas[3].url).toBe("https://api.proveedor.com/v1/me?api_key=token-super-secreto-9876");
  expect(llamadas.every((l) => l.redirect === "manual" && l.metodo === "GET")).toBe(true);
  for (const [estado, esperado] of [[401, "rechaza"], [403, "rechaza"], [404, "direccion"], [503, "ocupado"]]) {
    respuesta = () => new Response("", { status: estado });
    expect(await probar({})).toBe(esperado);
  }
  respuesta = () => new Response(null, { status: 302, headers: { location: "https://otro.com" } });
  expect(await probar({})).toBe("redirige");
  respuesta = () => { throw new TypeError("sin red"); };
  expect(await probar({})).toBe("sin-respuesta");
});

test("borrar elimina la API y su clave", async () => {
  await configurar();
  const { apis: [api] } = await (await enApis("/guardar", { api: API })).json();
  expect((await (await enApis("/borrar", { id: api.id })).json()).apis).toEqual([]);
});

test("robots y sitemap usan el dominio donde esté la tienda", async () => {
  expect(await (await pedir("/robots.txt")).text()).toContain("https://tienda.prueba/sitemap.xml");
  expect(await (await pedir("/sitemap.xml")).text()).toContain("<loc>https://tienda.prueba/</loc>");
});
