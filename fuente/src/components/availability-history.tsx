import type { Aviso } from "@/lib/api";

const fecha = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function AvailabilityHistory({ avisos }: { avisos: Aviso[] }) {
  return <div className="mt-4 border-t border-border pt-4">
    <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.14em] text-secondary">Historial de disponibilidad</p>
    {avisos.length === 0
      ? <p className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">Cuando una plataforma agotada vuelva a estar disponible, el aviso aparecerá aquí.</p>
      : <div className="grid max-h-72 gap-2 overflow-y-auto pr-1">{avisos.map((aviso) => <article key={aviso.id} className="rounded-xl border border-border bg-background p-3"><p className="text-sm font-bold">{aviso.title}</p><p className="mt-1 text-xs text-muted-foreground">{aviso.body}</p><time dateTime={aviso.created_at} className="mt-2 block text-[10px] text-muted-foreground">{fecha.format(new Date(aviso.created_at))}</time></article>)}</div>}
  </div>;
}
