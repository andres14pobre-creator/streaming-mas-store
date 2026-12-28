import { useEffect, useState } from "react";
import { LoaderCircle, Lock, Plus, RefreshCw, Settings, Trash2, Unplug } from "@/components/iconos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { borrarApi, guardarApi, listarApis, mensajeDe, probarApi, type ApiGuardada, type ApiNueva, type FormaApi } from "@/lib/api";

const formas: { valor: FormaApi; nombre: string; ayuda: string }[] = [
  { valor: "bearer", nombre: "Token (Bearer)", ayuda: "La más común. Si el manual no dice otra cosa, usa esta." },
  { valor: "cabecera", nombre: "Clave en un encabezado", ayuda: "El manual menciona un nombre como x-api-key." },
  { valor: "basico", nombre: "Usuario y contraseña", ayuda: "El proveedor te dio un usuario y una contraseña." },
  { valor: "parametro", nombre: "Clave en la dirección", ayuda: "El manual muestra algo como ?api_key=..." },
];

const resultados: Record<string, { texto: string; color: string }> = {
  bien: { texto: "Conecta bien", color: "text-confirm" },
  rechaza: { texto: "Responde, pero no aceptó la clave o el permiso", color: "text-trust" },
  direccion: { texto: "Responde, pero esa dirección no existe. Revisa el manual", color: "text-trust" },
  redirige: { texto: "La dirección lleva a otra. Copia la que dice el manual", color: "text-trust" },
  ocupado: { texto: "El servicio está ocupado o con fallas", color: "text-trust" },
  "sin-respuesta": { texto: "No respondió. Revisa la dirección", color: "text-trust" },
};

const vacia: ApiNueva = { nombre: "", url: "", tipo: "bearer", campo: "", usuario: "", secreto: "", activa: true };
const fecha = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const sitioDe = (url: string) => { try { return new URL(url).host; } catch { return url; } };
const editable = ({ id, nombre, url, tipo, campo, usuario, activa }: ApiGuardada): ApiNueva => ({ id, nombre, url, tipo, campo, usuario, activa, secreto: "" });

export function ApisPanel({ clave }: { clave: string }) {
  const [apis, setApis] = useState<ApiGuardada[] | null>(null);
  const [form, setForm] = useState<ApiNueva | null>(null);
  const [ocupada, setOcupada] = useState("");
  const [aviso, setAviso] = useState("");

  const hacer = async (quien: string, accion: () => ReturnType<typeof listarApis>, alTerminar?: () => void) => {
    setOcupada(quien);
    setAviso("");
    try {
      const respuesta = await accion();
      if (!respuesta.ok) return setAviso(mensajeDe(respuesta.motivo));
      setApis(respuesta.apis);
      alTerminar?.();
    } catch {
      setAviso(mensajeDe(""));
    } finally {
      setOcupada("");
    }
  };

  useEffect(() => { void hacer("lista", () => listarApis(clave)); }, [clave]);

  const cambiar = (datos: Partial<ApiNueva>) => setForm((actual) => (actual ? { ...actual, ...datos } : actual));
  const forma = formas.find((item) => item.valor === form?.tipo) ?? formas[0];

  return <section aria-label="Administración de APIs" className="grid min-w-0 gap-3">
    <div>
      <h3 className="text-lg font-bold">Tus APIs</h3>
      <p className="mt-1 text-xs text-muted-foreground">Guarda aquí las conexiones con otros servicios, todas las que necesites. La clave queda en tu servidor y nadie la vuelve a ver completa, ni siquiera tú.</p>
    </div>

    {apis === null && ocupada === "lista" && <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" /> Cargando...</p>}
    {apis === null && ocupada !== "lista" && <Button variant="outline" onClick={() => void hacer("lista", () => listarApis(clave))}><RefreshCw /> Volver a intentar</Button>}
    {apis?.length === 0 && !form && <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Todavía no has agregado ninguna.</p>}

    {apis?.map((api) => {
      const resultado = resultados[api.resultado];
      return <article key={api.id} className="grid gap-3 rounded-md border border-border bg-panel p-3">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{api.nombre}</p>
            <p className="truncate text-xs text-muted-foreground">{sitioDe(api.url)}{api.final ? ` · clave terminada en ${api.final}` : " · clave guardada"}</p>
          </div>
          <Switch checked={api.activa} disabled={Boolean(ocupada)} onCheckedChange={(activa) => void hacer(api.id, () => guardarApi(clave, { ...editable(api), activa }))} aria-label={`${api.nombre} activa`} />
        </div>
        <p role="status" className={`flex items-center gap-1.5 text-xs font-semibold ${resultado?.color ?? "text-muted-foreground"}`}>
          {!api.activa ? <><Unplug className="h-4 w-4 shrink-0" /> Apagada</> : resultado ? `${resultado.texto} · ${fecha.format(new Date(api.probada))}` : "Sin probar"}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={Boolean(ocupada)} onClick={() => void hacer(api.id, () => probarApi(clave, api.id))} aria-label={`Probar ${api.nombre}`}>{ocupada === api.id ? <LoaderCircle className="animate-spin" /> : <RefreshCw />} Probar</Button>
          <Button size="sm" variant="outline" disabled={Boolean(ocupada)} onClick={() => { setAviso(""); setForm(editable(api)); }} aria-label={`Editar ${api.nombre}`}><Settings /> Editar</Button>
          <Button size="sm" variant="ghost" className="text-primary" disabled={Boolean(ocupada)} onClick={() => { if (window.confirm(`¿Eliminar ${api.nombre}? También se borra su clave.`)) void hacer(api.id, () => borrarApi(clave, api.id), () => setForm(null)); }} aria-label={`Eliminar ${api.nombre}`}><Trash2 /> Eliminar</Button>
        </div>
      </article>;
    })}

    {aviso && <p role="alert" className="text-sm text-primary">{aviso}</p>}

    {form && <form className="grid gap-3 rounded-md border border-secondary bg-panel p-3" onSubmit={(event) => { event.preventDefault(); void hacer("form", () => guardarApi(clave, form), () => setForm(null)); }}>
      <h4 className="font-bold">{form.id ? "Editar API" : "Agregar API"}</h4>
      <div className="grid gap-1.5"><Label htmlFor="api-nombre">Nombre</Label><Input id="api-nombre" value={form.nombre} onChange={(event) => cambiar({ nombre: event.target.value })} maxLength={80} placeholder="Ej: Proveedor de recargas" required /></div>
      <div className="grid gap-1.5"><Label htmlFor="api-url">Dirección de la API</Label><Input id="api-url" type="url" inputMode="url" value={form.url} onChange={(event) => cambiar({ url: event.target.value })} maxLength={500} placeholder="https://..." autoCapitalize="none" autoComplete="off" required /></div>
      <div className="grid gap-1.5">
        <Label htmlFor="api-tipo">Cómo pide la clave</Label>
        <select id="api-tipo" value={form.tipo} onChange={(event) => cambiar({ tipo: event.target.value as FormaApi })} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
          {formas.map((item) => <option key={item.valor} value={item.valor}>{item.nombre}</option>)}
        </select>
        <p className="text-xs text-muted-foreground">{forma?.ayuda}</p>
      </div>
      {form.tipo === "basico" && <div className="grid gap-1.5"><Label htmlFor="api-usuario">Usuario</Label><Input id="api-usuario" value={form.usuario} onChange={(event) => cambiar({ usuario: event.target.value })} maxLength={200} autoCapitalize="none" autoComplete="off" required /></div>}
      {(form.tipo === "cabecera" || form.tipo === "parametro") && <div className="grid gap-1.5"><Label htmlFor="api-campo">{form.tipo === "cabecera" ? "Nombre del encabezado" : "Nombre del parámetro"}</Label><Input id="api-campo" value={form.campo} onChange={(event) => cambiar({ campo: event.target.value })} maxLength={60} placeholder={form.tipo === "cabecera" ? "x-api-key" : "api_key"} autoCapitalize="none" autoComplete="off" required /></div>}
      <div className="grid gap-1.5"><Label htmlFor="api-secreto">{form.tipo === "basico" ? "Contraseña" : "Clave o token"}</Label><Input id="api-secreto" type="password" value={form.secreto} onChange={(event) => cambiar({ secreto: event.target.value })} maxLength={4000} placeholder={form.id ? "Déjala vacía para conservar la actual" : ""} autoComplete="new-password" required={!form.id} /></div>
      <p className="flex items-start gap-2 text-xs text-muted-foreground"><Lock className="mt-0.5 h-4 w-4 shrink-0 text-secondary" /> Guardar una API no compra ni cobra nada. Solo queda lista para conectarla a una función de la tienda.</p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" onClick={() => { setForm(null); setAviso(""); }}>Cancelar</Button>
        <Button type="submit" disabled={Boolean(ocupada)}>{ocupada === "form" ? <><LoaderCircle className="animate-spin" /> Guardando...</> : "Guardar"}</Button>
      </div>
    </form>}

    {apis && !form && <Button variant="outline" onClick={() => { setAviso(""); setForm(vacia); }}><Plus /> Agregar API</Button>}
  </section>;
}
