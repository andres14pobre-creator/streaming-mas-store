import { useState } from "react";
import { Copy, Smartphone, Unplug } from "@/components/iconos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { leerValores, operadoresPosibles, recargasVisibles, type Recargas } from "@/lib/recargas";
import { money } from "@/lib/store-config";

/** Arma un resumen para copiar cuando el pedido llega por fuera de la tienda. */
function SolicitudManual() {
  const [service, setService] = useState("");
  const [recipient, setRecipient] = useState("");
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState("");
  const summary = ["📱 SOLICITUD DE RECARGA", "Streaming y Más Store", `Servicio: ${service.trim()}`, `Número o ID: ${recipient.trim()}`, ...(note.trim() ? [`Detalle: ${note.trim()}`] : []), "Estado: pendiente de cotizar y confirmar"].join("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setFeedback("Solicitud copiada ✓");
    } catch {
      setFeedback("No se pudo copiar. Selecciona el resumen para copiarlo.");
    }
  }

  return <form className="mt-3 grid gap-3" onSubmit={(event) => { event.preventDefault(); void copy(); }} onChange={() => setFeedback("")}>
    <div className="grid gap-1.5"><Label htmlFor="recharge-service">Servicio u operador</Label><Input id="recharge-service" value={service} onChange={(event) => setService(event.target.value)} maxLength={120} required /></div>
    <div className="grid gap-1.5"><Label htmlFor="recharge-recipient">Número de celular o ID de cuenta</Label><Input id="recharge-recipient" value={recipient} onChange={(event) => setRecipient(event.target.value)} maxLength={120} autoComplete="off" required /></div>
    <div className="grid gap-1.5"><Label htmlFor="recharge-note">Detalle solicitado (opcional)</Label><Input id="recharge-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} /></div>
    {service.trim() && recipient.trim() && <pre aria-label="Resumen de recarga" className="whitespace-pre-wrap break-words rounded-md border border-border bg-panel p-3 font-sans text-sm">{summary}</pre>}
    <Button type="submit" variant="outline" disabled={!service.trim() || !recipient.trim()}><Copy className="h-4 w-4" />Copiar solicitud</Button>
    {feedback && <p role="status" className="text-sm text-secondary">{feedback}</p>}
  </form>;
}

export function RechargesPanel({ recargas, onChange }: { recargas: Recargas; onChange: (recargas: Recargas) => void }) {
  const [valores, setValores] = useState(() => recargas.valores.map(money).join(", "));
  const cambiar = (datos: Partial<Recargas>) => onChange({ ...recargas, ...datos });
  const visibles = recargasVisibles(recargas);

  return <section aria-label="Administración de recargas" className="grid min-w-0 gap-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-lg font-bold"><Smartphone className="h-5 w-5 text-secondary" />Recargas</h3>
      <span className={`text-xs font-bold ${visibles ? "text-confirm" : "text-muted-foreground"}`}>{visibles ? "Encendidas" : "Apagadas"}</span>
    </div>

    <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
      <div>
        <p className="text-sm font-bold">Ofrecer recargas en la tienda</p>
        <p className="text-xs text-muted-foreground">Tu cliente elige operador, número y valor, paga por Nequi y te escribe por WhatsApp. Tú haces la recarga en tu app.</p>
      </div>
      <Switch checked={recargas.activa} onCheckedChange={(activa) => cambiar({ activa })} aria-label="Ofrecer recargas en la tienda" />
    </div>

    <div role="group" aria-labelledby="recargas-operadores" className="grid gap-1.5">
      <p id="recargas-operadores" className="text-xs font-medium text-muted-foreground">Operadores que ofreces</p>
      <div className="flex flex-wrap gap-1.5">{operadoresPosibles.map((nombre) => {
        const activo = recargas.operadores.includes(nombre);
        return <Button key={nombre} size="sm" variant={activo ? "default" : "outline"} aria-pressed={activo} onClick={() => cambiar({ operadores: operadoresPosibles.filter((item) => (item === nombre ? !activo : recargas.operadores.includes(item))) })}>{nombre}</Button>;
      })}</div>
    </div>

    <div className="grid gap-1.5">
      <Label htmlFor="recargas-valores" className="text-xs text-muted-foreground">Valores en pesos, separados por comas</Label>
      <Input id="recargas-valores" value={valores} onChange={(event) => { setValores(event.target.value); cambiar({ valores: leerValores(event.target.value) }); }} onBlur={() => setValores(recargas.valores.map(money).join(", "))} maxLength={120} autoComplete="off" />
      <p className="text-xs text-muted-foreground">Hasta 8 valores, entre $1.000 y $500.000.</p>
    </div>

    <div className="grid gap-1.5">
      <Label htmlFor="recargas-extra" className="text-xs text-muted-foreground">Cobro extra por recarga</Label>
      <Input id="recargas-extra" inputMode="numeric" value={recargas.extra ? money(recargas.extra) : ""} onChange={(event) => cambiar({ extra: Math.min(50_000, Number(event.target.value.replace(/\D/g, ""))) })} placeholder="0" autoComplete="off" />
      <p className="text-xs text-muted-foreground">Tu ganancia por el servicio. Déjalo vacío si solo cobras el valor de la recarga.</p>
    </div>

    {recargas.activa && !visibles && <p role="alert" className="text-sm text-primary">Elige al menos un operador y un valor para que tus clientes las vean.</p>}

    <p className="flex items-start gap-2 border-t border-border pt-4 text-xs text-muted-foreground"><Unplug className="mt-0.5 h-4 w-4 shrink-0" />Recarga automática: necesita un proveedor que haga recargas por API. Todavía no hay ninguno conectado.</p>

    <details className="border-t border-border pt-4">
      <summary className="cursor-pointer text-sm font-bold">Armar una solicitud a mano</summary>
      <SolicitudManual />
    </details>
  </section>;
}
