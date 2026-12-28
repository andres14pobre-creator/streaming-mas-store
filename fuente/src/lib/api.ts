/** Conversación con worker.js. La tienda funciona aunque el servidor no responda: usa el catálogo incluido. */
export type Aviso = { id: string; title: string; body: string; created_at: string };

export type RespuestaTienda =
  | { publicada: false }
  | { publicada: true; sinCambios: true; actualizado: string }
  | { publicada: true; sinCambios?: false; actualizado: string; avisos: Aviso[]; config: unknown };

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; motivo: string };

export async function leerTienda(desde: string): Promise<RespuestaTienda> {
  const respuesta = await fetch(`/api/tienda${desde ? `?desde=${encodeURIComponent(desde)}` : ""}`, { cache: "no-store" });
  if (!respuesta.ok) throw new Error(`tienda ${respuesta.status}`);
  return (await respuesta.json()) as RespuestaTienda;
}

async function enviar<T>(ruta: string, datos: unknown): Promise<Resultado<T>> {
  const respuesta = await fetch(ruta, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(datos),
  });
  return (await respuesta.json()) as Resultado<T>;
}

export const crearClave = (codigo: string, clave: string) => enviar("/api/clave", { codigo, clave });
export const entrar = (clave: string) => enviar("/api/entrar", { clave });
export const publicar = (clave: string, config: unknown) =>
  enviar<{ actualizado: string; avisos: Aviso[]; nuevos: number }>("/api/publicar", { clave, config });

/** Las fotos que subes viajan como archivo, para que el catálogo cargue rápido. */
export async function subirImagen(clave: string, datos: string): Promise<Resultado<{ url: string }>> {
  const archivo = await (await fetch(datos)).blob();
  const respuesta = await fetch("/api/imagen", {
    method: "POST",
    headers: { "content-type": archivo.type, "x-clave": encodeURIComponent(clave) },
    body: archivo,
  });
  return (await respuesta.json()) as Resultado<{ url: string }>;
}

export const mensajes: Record<string, string> = {
  clave: "Clave incorrecta.",
  "sin-clave": "Todavía no has creado tu clave. Abre primero tu enlace de configuración.",
  "clave-corta": "Usa una clave de 8 caracteres o más.",
  codigo: "Este enlace de configuración no es válido.",
  "ya-configurada": "Este enlace ya se usó. Entra con tu clave.",
  espera: "Demasiados intentos. Espera 15 minutos y vuelve a probar.",
  grande: "La imagen o el catálogo pesa demasiado.",
  formato: "Hay un dato con un formato que no se puede guardar.",
};

export const mensajeDe = (motivo: string) => mensajes[motivo] ?? "No se pudo completar. Revisa tu conexión e inténtalo de nuevo.";
