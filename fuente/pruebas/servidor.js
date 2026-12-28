// Imita a Cloudflare para probar worker.js en este computador: D1 sobre SQLite, KV en memoria y archivos de "sitio".
import { Database } from "bun:sqlite";
import { join } from "node:path";
import worker from "../../worker.js";

const sitio = join(import.meta.dir, "../../sitio");

export function crearEntorno(codigoHuella = "") {
  const db = new Database(":memory:");
  const preparar = (sql, valores = []) => ({
    bind: (...nuevos) => preparar(sql, nuevos),
    first: async () => db.query(sql).get(...valores) ?? null,
    all: async () => ({ results: db.query(sql).all(...valores) }),
    run: async () => { const r = db.query(sql).run(...valores); return { meta: { changes: r.changes } }; },
  });
  const fotos = new Map();
  return {
    CODIGO_INICIAL: codigoHuella,
    DB: { prepare: (sql) => preparar(sql), batch: (lista) => Promise.all(lista.map((item) => item.run())) },
    IMAGENES: { put: async (nombre, datos) => { fotos.set(nombre, datos); }, get: async (nombre) => (fotos.has(nombre) ? new Response(fotos.get(nombre)).body : null) },
    ASSETS: {
      fetch: async (request) => {
        const ruta = decodeURIComponent(new URL(request.url).pathname);
        const archivo = Bun.file(join(sitio, ruta === "/" ? "index.html" : ruta));
        return new Response((await archivo.exists()) ? archivo : Bun.file(join(sitio, "index.html")));
      },
    },
  };
}

export const pedir = (env, ruta, opciones) => worker.fetch(new Request(`https://tienda.prueba${ruta}`, opciones), env);

if (import.meta.main) {
  const env = crearEntorno(process.env.CODIGO_HUELLA);
  // En las pruebas de pantalla, los servicios externos se imitan: "bien" acepta y el resto rechaza la clave.
  if (process.env.IMITAR_APIS) globalThis.fetch = async (url) => new Response("{}", { status: new URL(url).pathname.includes("bien") ? 200 : 401 });
  const servidor = Bun.serve({ port: Number(process.env.PORT ?? 4173), fetch: (request) => worker.fetch(request, env) });
  console.log(`Tienda de prueba en ${servidor.url}`);
}
