// Servidor de la tienda. Guarda lo que publicas desde el panel, las fotos que subes y tus APIs.
// Las páginas, el catálogo inicial y las imágenes de la tienda salen directo de la carpeta "sitio".

const PRINCIPAL = "principal";
const MAX_CONFIG = 600_000;
const MAX_FOTO = 1_500_000;
const MAX_PRODUCTOS = 500;
const MAX_AVISOS = 12;
const MAX_INTENTOS = 10;
const VENTANA_MS = 15 * 60_000;
const MAX_APIS = 30;
const TIPOS = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };

const responder = (datos, estado = 200) =>
  new Response(JSON.stringify(datos), { status: estado, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const rechazar = (motivo, estado = 400) => responder({ ok: false, motivo }, estado);
const texto = (cuerpo, tipo) => new Response(cuerpo, { headers: { "content-type": `${tipo}; charset=utf-8`, "cache-control": "public, max-age=3600" } });

const hex = (bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
const huella = async (dato) => hex(await crypto.subtle.digest("SHA-256", typeof dato === "string" ? new TextEncoder().encode(dato) : dato));

function iguales(a, b) {
  if (a.length !== b.length) return false;
  let diferencia = 0;
  for (let i = 0; i < a.length; i += 1) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferencia === 0;
}

let tablasListas = false;
async function prepararTablas(env) {
  if (tablasListas) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS tienda (id TEXT PRIMARY KEY, config TEXT NOT NULL, avisos TEXT NOT NULL, actualizado TEXT NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS acceso (id TEXT PRIMARY KEY, sal TEXT NOT NULL, huella TEXT NOT NULL, creado TEXT NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS intentos (origen TEXT NOT NULL, momento INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS apis (id TEXT PRIMARY KEY, nombre TEXT NOT NULL, url TEXT NOT NULL, tipo TEXT NOT NULL, campo TEXT NOT NULL, usuario TEXT NOT NULL, secreto TEXT NOT NULL, activa INTEGER NOT NULL, creado TEXT NOT NULL, probada TEXT NOT NULL DEFAULT '', resultado TEXT NOT NULL DEFAULT '')"),
  ]);
  tablasListas = true;
}

/** Devuelve null si la clave es correcta, o la respuesta de rechazo. Frena a quien prueba claves. */
async function revisarClave(request, env, clave) {
  await prepararTablas(env);
  const ahora = Date.now();
  const origen = await huella(`origen:${request.headers.get("cf-connecting-ip") ?? "local"}`);
  const { total } = await env.DB.prepare("SELECT COUNT(*) AS total FROM intentos WHERE origen = ? AND momento > ?").bind(origen, ahora - VENTANA_MS).first();
  if (total >= MAX_INTENTOS) return rechazar("espera", 429);
  const acceso = await env.DB.prepare("SELECT sal, huella FROM acceso WHERE id = ?").bind(PRINCIPAL).first();
  if (!acceso) return rechazar("sin-clave", 409);
  if (typeof clave === "string" && clave.length <= 128 && iguales(await huella(`${acceso.sal}:${clave.trim()}`), acceso.huella)) return null;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM intentos WHERE momento <= ?").bind(ahora - VENTANA_MS),
    env.DB.prepare("INSERT INTO intentos (origen, momento) VALUES (?, ?)").bind(origen, ahora),
  ]);
  return rechazar("clave", 401);
}

async function leerJson(request, limite) {
  if (Number(request.headers.get("content-length") ?? 0) > limite) return { exceso: true };
  const cuerpo = await request.text();
  if (cuerpo.length > limite) return { exceso: true };
  try {
    const datos = JSON.parse(cuerpo);
    return datos && typeof datos === "object" && !Array.isArray(datos) ? { datos } : {};
  } catch {
    return {};
  }
}

const esTexto = (valor, maximo) => typeof valor === "string" && valor.length <= maximo;
const esImagen = (valor) => esTexto(valor, 2000) && /^(\/(?!\/)|https:\/\/)/.test(valor);
const esCelular = (valor) => typeof valor === "string" && /^\d{7,15}$/.test(valor);

/** Solo se guarda lo que la tienda sabe mostrar. */
function configValida(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) return false;
  if (!esCelular(config.nequi) || !esCelular(config.whatsapp)) return false;
  if (!Array.isArray(config.products) || config.products.length > MAX_PRODUCTOS || !Array.isArray(config.promos)) return false;
  const vistos = new Set();
  return config.products.every((producto) => {
    if (!producto || typeof producto !== "object" || !esTexto(producto.id, 120) || !producto.id || vistos.has(producto.id)) return false;
    vistos.add(producto.id);
    return esTexto(producto.name, 200) && esTexto(producto.short, 200) && esTexto(producto.detail, 1500)
      && Number.isFinite(producto.price) && producto.price >= 0 && (producto.period === "mes" || producto.period === "año")
      && esImagen(producto.image) && Array.isArray(producto.categories);
  });
}

async function verTienda(url, env) {
  const desde = url.searchParams.get("desde");
  try {
    if (desde) {
      const ultima = await env.DB.prepare("SELECT actualizado FROM tienda WHERE id = ?").bind(PRINCIPAL).first();
      if (ultima && ultima.actualizado === desde) return responder({ publicada: true, sinCambios: true, actualizado: desde });
    }
    const fila = await env.DB.prepare("SELECT config, avisos, actualizado FROM tienda WHERE id = ?").bind(PRINCIPAL).first();
    if (!fila) return responder({ publicada: false });
    return responder({ publicada: true, actualizado: fila.actualizado, avisos: JSON.parse(fila.avisos), config: JSON.parse(fila.config) });
  } catch (error) {
    if (/no such table/i.test(String(error?.message))) return responder({ publicada: false });
    throw error;
  }
}

/** Crea la clave de administración. El código del enlace solo sirve mientras no exista una. */
async function crearClave(request, env) {
  const { datos } = await leerJson(request, 2000);
  if (!datos || typeof datos.codigo !== "string" || typeof datos.clave !== "string") return rechazar("formato");
  const esperado = String(env.CODIGO_INICIAL ?? "");
  if (esperado.length !== 64 || !iguales(await huella(datos.codigo), esperado)) return rechazar("codigo", 403);
  const clave = datos.clave.trim();
  if (clave.length < 8 || clave.length > 128) return rechazar("clave-corta");
  await prepararTablas(env);
  const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
  const resultado = await env.DB.prepare("INSERT INTO acceso (id, sal, huella, creado) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING")
    .bind(PRINCIPAL, sal, await huella(`${sal}:${clave}`), new Date().toISOString()).run();
  return resultado.meta.changes === 1 ? responder({ ok: true }) : rechazar("ya-configurada", 409);
}

async function entrar(request, env) {
  const { datos } = await leerJson(request, 2000);
  if (!datos) return rechazar("formato");
  return (await revisarClave(request, env, datos.clave)) ?? responder({ ok: true });
}

async function publicar(request, env) {
  const { datos, exceso } = await leerJson(request, MAX_CONFIG);
  if (exceso) return rechazar("grande", 413);
  if (!datos) return rechazar("formato");
  const rechazo = await revisarClave(request, env, datos.clave);
  if (rechazo) return rechazo;
  if (!configValida(datos.config)) return rechazar("formato");

  const anterior = await env.DB.prepare("SELECT config, avisos FROM tienda WHERE id = ?").bind(PRINCIPAL).first();
  const antes = new Map((anterior ? JSON.parse(anterior.config).products : []).map((producto) => [producto.id, producto]));
  const actualizado = new Date().toISOString();
  const nuevos = datos.config.products
    .filter((producto) => producto.visible !== false && producto.stock === "disponible" && antes.get(producto.id)?.stock === "agotado")
    .map((producto) => ({ id: crypto.randomUUID(), title: `¡${producto.name} está disponible!`, body: "Ya puedes agregarlo a tu pedido.", created_at: actualizado }));
  const avisos = [...nuevos, ...(anterior ? JSON.parse(anterior.avisos) : [])].slice(0, MAX_AVISOS);
  await env.DB.prepare("INSERT INTO tienda (id, config, avisos, actualizado) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET config = excluded.config, avisos = excluded.avisos, actualizado = excluded.actualizado")
    .bind(PRINCIPAL, JSON.stringify(datos.config), JSON.stringify(avisos), actualizado).run();
  return responder({ ok: true, actualizado, avisos, nuevos: nuevos.length });
}

async function guardarFoto(request, env) {
  const extension = TIPOS[(request.headers.get("content-type") ?? "").split(";")[0].trim()];
  if (!extension) return rechazar("formato", 415);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_FOTO) return rechazar("grande", 413);
  let clave = "";
  try { clave = decodeURIComponent(request.headers.get("x-clave") ?? ""); } catch { /* queda vacía y se rechaza */ }
  const rechazo = await revisarClave(request, env, clave);
  if (rechazo) return rechazo;
  const foto = await request.arrayBuffer();
  if (!foto.byteLength) return rechazar("formato");
  if (foto.byteLength > MAX_FOTO) return rechazar("grande", 413);
  const nombre = `${(await huella(foto)).slice(0, 32)}.${extension}`;
  await env.IMAGENES.put(nombre, foto);
  return responder({ ok: true, url: `/api/imagen/${nombre}` });
}

async function verFoto(nombre, env) {
  const partes = /^[a-f0-9]{32}\.(webp|png|jpg)$/.exec(nombre);
  const foto = partes && await env.IMAGENES.get(nombre, "stream");
  if (!foto) return rechazar("no-existe", 404);
  const tipo = Object.keys(TIPOS).find((clave) => TIPOS[clave] === partes[1]);
  return new Response(foto, { headers: { "content-type": tipo, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}

// ---- APIs del dueño ----
// La clave de cada API entra una vez, se guarda en la base de datos y nunca vuelve al navegador: solo se muestra su final.

const FORMAS = ["bearer", "cabecera", "basico", "parametro"];

function direccionValida(valor) {
  if (!esTexto(valor, 500)) return false;
  try {
    const url = new URL(valor);
    const sitio = url.hostname.toLowerCase();
    return url.protocol === "https:" && !url.username && !url.password && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(sitio) && !/\.(local|internal|localhost)$/.test(sitio);
  } catch {
    return false;
  }
}

function apiValida(api) {
  if (!api || typeof api !== "object") return false;
  if (!esTexto(api.nombre, 80) || !api.nombre.trim() || !direccionValida(api.url) || !FORMAS.includes(api.tipo)) return false;
  if (!esTexto(api.usuario ?? "", 200) || !esTexto(api.campo ?? "", 60) || !esTexto(api.secreto ?? "", 4000)) return false;
  if (/[^\x20-\x7e]/.test(api.secreto ?? "") && api.tipo !== "basico") return false;
  if (api.tipo === "basico") return Boolean((api.usuario ?? "").trim());
  return api.tipo === "bearer" || /^[A-Za-z0-9_-]{1,60}$/.test(api.campo ?? "");
}

const mostrarApi = ({ secreto, activa, ...resto }) => ({ ...resto, activa: Boolean(activa), final: secreto.length >= 12 ? secreto.slice(-4) : "" });

async function listarApis(env) {
  const { results } = await env.DB.prepare("SELECT * FROM apis ORDER BY creado").all();
  return results.map(mostrarApi);
}

async function guardarApi(datos, env) {
  const api = datos.api;
  if (!apiValida(api)) return rechazar("api-datos");
  const anterior = api.id ? await env.DB.prepare("SELECT secreto, creado, url FROM apis WHERE id = ?").bind(String(api.id)).first() : null;
  if (api.id && !anterior) return rechazar("no-existe", 404);
  const nuevo = (api.secreto ?? "").trim();
  if (!anterior && !nuevo) return rechazar("api-clave");
  // Si cambia el servidor de destino hay que escribir la clave otra vez, para que no llegue a donde no debe.
  if (anterior && !nuevo && new URL(anterior.url).host !== new URL(api.url).host) return rechazar("api-destino");
  if (!anterior) {
    const { total } = await env.DB.prepare("SELECT COUNT(*) AS total FROM apis").first();
    if (total >= MAX_APIS) return rechazar("api-limite");
  }
  await env.DB.prepare("INSERT INTO apis (id, nombre, url, tipo, campo, usuario, secreto, activa, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre, url = excluded.url, tipo = excluded.tipo, campo = excluded.campo, usuario = excluded.usuario, secreto = excluded.secreto, activa = excluded.activa, probada = '', resultado = ''")
    .bind(anterior ? String(api.id) : crypto.randomUUID(), api.nombre.trim(), api.url.trim(), api.tipo, (api.campo ?? "").trim(), (api.usuario ?? "").trim(), nuevo || anterior.secreto, api.activa === false ? 0 : 1, anterior?.creado ?? new Date().toISOString()).run();
  return responder({ ok: true, apis: await listarApis(env) });
}

async function borrarApi(datos, env) {
  await env.DB.prepare("DELETE FROM apis WHERE id = ?").bind(String(datos.id ?? "")).run();
  return responder({ ok: true, apis: await listarApis(env) });
}

function prepararLlamada(api) {
  const url = new URL(api.url);
  const headers = new Headers({ accept: "application/json" });
  if (api.tipo === "bearer") headers.set("authorization", `Bearer ${api.secreto}`);
  if (api.tipo === "cabecera") headers.set(api.campo, api.secreto);
  if (api.tipo === "basico") headers.set("authorization", `Basic ${btoa(String.fromCharCode(...new TextEncoder().encode(`${api.usuario}:${api.secreto}`)))}`);
  if (api.tipo === "parametro") url.searchParams.set(api.campo, api.secreto);
  return { url, headers };
}

/** Hace una sola consulta de lectura. No compra, no paga y no cambia nada en el otro servicio. */
async function probarApi(datos, env) {
  const api = await env.DB.prepare("SELECT * FROM apis WHERE id = ?").bind(String(datos.id ?? "")).first();
  if (!api) return rechazar("no-existe", 404);
  let resultado = "sin-respuesta";
  try {
    const { url, headers } = prepararLlamada(api);
    const respuesta = await fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(10_000) });
    await respuesta.body?.cancel();
    const { status } = respuesta;
    if (status >= 200 && status < 300) resultado = "bien";
    else if (status >= 300 && status < 400) resultado = "redirige";
    else if (status === 401 || status === 403) resultado = "rechaza";
    else if (status === 429 || status >= 500) resultado = "ocupado";
    else resultado = "direccion";
  } catch (error) {
    console.error("api de prueba", error?.name);
  }
  await env.DB.prepare("UPDATE apis SET probada = ?, resultado = ? WHERE id = ?").bind(new Date().toISOString(), resultado, api.id).run();
  return responder({ ok: true, apis: await listarApis(env) });
}

async function apis(request, env, accion) {
  const { datos, exceso } = await leerJson(request, 10_000);
  if (exceso) return rechazar("grande", 413);
  if (!datos) return rechazar("formato");
  const rechazo = await revisarClave(request, env, datos.clave);
  if (rechazo) return rechazo;
  if (accion === "") return responder({ ok: true, apis: await listarApis(env) });
  if (accion === "/guardar") return guardarApi(datos, env);
  if (accion === "/probar") return probarApi(datos, env);
  if (accion === "/borrar") return borrarApi(datos, env);
  return rechazar("no-existe", 404);
}

// TEMPORAL: comprueba desde Cloudflare que el modo de prueba público del proveedor responde. Se quita al terminar.
async function diagnostico() {
  const base = "https://juegodigital.store/jd-api/v1/test";
  const headers = { "X-JD-Key": "jd_test_publica_2026", accept: "application/json", "content-type": "application/json" };
  const llamar = async (ruta, cuerpo) => {
    try {
      const respuesta = await fetch(base + ruta, { method: cuerpo ? "POST" : "GET", headers, body: cuerpo && JSON.stringify(cuerpo), redirect: "manual", signal: AbortSignal.timeout(15_000) });
      return { ruta, estado: respuesta.status, cuerpo: (await respuesta.text()).slice(0, 1600) };
    } catch (error) {
      return { ruta, error: String(error?.message) };
    }
  };
  const salida = [await llamar("/perfil"), await llamar("/productos"), await llamar("/catalogo?tipo=streaming&por_pagina=10"), await llamar("/catalogo?tipo=recarga&por_pagina=10"), await llamar("/recargas/operadores?pais=CO"), await llamar("/pedidos", { producto_id: 8888, cantidad: 1 })];
  const pedido = await llamar("/pedidos", { producto_id: 8412, cantidad: 1 });
  salida.push(pedido);
  try { salida.push(await llamar(`/pedidos/${encodeURIComponent(JSON.parse(pedido.cuerpo).pedido)}`)); } catch { /* sin pedido */ }
  return responder(salida);
}

async function api(request, env, url) {
  const ruta = url.pathname;
  if (request.method === "GET") {
    if (ruta === "/api/diagnostico") return diagnostico();
    if (ruta === "/api/tienda") return verTienda(url, env);
    if (ruta.startsWith("/api/imagen/")) return verFoto(ruta.slice("/api/imagen/".length), env);
    return rechazar("no-existe", 404);
  }
  if (request.method !== "POST") return rechazar("metodo", 405);
  const origen = request.headers.get("origin");
  if (origen && origen !== url.origin) return rechazar("origen", 403);
  if (ruta === "/api/clave") return crearClave(request, env);
  if (ruta === "/api/entrar") return entrar(request, env);
  if (ruta === "/api/publicar") return publicar(request, env);
  if (ruta === "/api/imagen") return guardarFoto(request, env);
  if (/^\/api\/apis(\/|$)/.test(ruta)) return apis(request, env, ruta.slice("/api/apis".length));
  return rechazar("no-existe", 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/")) return await api(request, env, url);
      if (url.pathname === "/robots.txt") return texto(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${url.origin}/sitemap.xml\n`, "text/plain");
      if (url.pathname === "/sitemap.xml") return texto(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${url.origin}/</loc></url></urlset>\n`, "application/xml");
      return env.ASSETS.fetch(request);
    } catch (error) {
      console.error(url.pathname, error?.message);
      return rechazar("servidor", 500);
    }
  },
};
