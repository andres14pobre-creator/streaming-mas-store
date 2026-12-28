import { useState } from "react";
import { Copy, Smartphone, Unplug } from "@/components/iconos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RechargesPanel() {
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

  return <section aria-label="Administración de recargas" className="grid min-w-0 gap-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-lg font-bold"><Smartphone className="h-5 w-5 text-secondary" />Recargas</h3>
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Unplug className="h-4 w-4" />Sin conexión activa</span>
    </div>
    <p role="status" className="border-y border-border py-3 text-sm text-muted-foreground">Servicios y precios pendientes de confirmar. Las recargas automáticas no están activadas.</p>
    <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void copy(); }} onChange={() => setFeedback("")}>
      <h4 className="font-bold">Solicitud pendiente</h4>
      <div className="grid gap-1.5"><Label htmlFor="recharge-service">Servicio u operador</Label><Input id="recharge-service" value={service} onChange={(event) => setService(event.target.value)} maxLength={120} required /></div>
      <div className="grid gap-1.5"><Label htmlFor="recharge-recipient">Número de celular o ID de cuenta</Label><Input id="recharge-recipient" value={recipient} onChange={(event) => setRecipient(event.target.value)} maxLength={120} autoComplete="off" required /></div>
      <div className="grid gap-1.5"><Label htmlFor="recharge-note">Detalle solicitado (opcional)</Label><Input id="recharge-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} /></div>
      {service.trim() && recipient.trim() && <pre aria-label="Resumen de recarga" className="whitespace-pre-wrap break-words rounded-md border border-border bg-panel p-3 font-sans text-sm">{summary}</pre>}
      <Button type="submit" disabled={!service.trim() || !recipient.trim()}><Copy className="h-4 w-4" />Copiar solicitud</Button>
      {feedback && <p role="status" className="text-sm text-secondary">{feedback}</p>}
    </form>
  </section>;
}
