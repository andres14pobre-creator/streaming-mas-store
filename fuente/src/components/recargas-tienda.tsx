import { useState } from "react";
import { Check, Smartphone } from "@/components/iconos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { celularValido, limpiarCelular, type Recargas } from "@/lib/recargas";
import { money, phone } from "@/lib/store-config";

type Props = { recargas: Recargas; nequi: string; whatsapp: string; whatsappVisible: boolean; onWhatsApp: () => void };

export function RecargasTienda({ recargas, nequi, whatsapp, whatsappVisible, onWhatsApp }: Props) {
  const [operador, setOperador] = useState("");
  const [celular, setCelular] = useState("");
  const [valor, setValor] = useState(0);

  const numero = limpiarCelular(celular);
  const numeroOk = celularValido(numero);
  const numeroMal = !numeroOk && (numero.length >= (numero.startsWith("57") ? 12 : 10) || /^[^35]/.test(numero));
  const valorElegido = recargas.valores.includes(valor) ? valor : 0;
  const operadorElegido = recargas.operadores.includes(operador) ? operador : "";
  const total = valorElegido ? valorElegido + recargas.extra : 0;
  const falta = !operadorElegido ? "Elige tu operador." : !numeroOk ? "Escribe el número de celular." : !valorElegido ? "Elige el valor." : "";
  const mensaje = [
    "Hola, quiero una recarga de celular.",
    "",
    `• Operador: ${operadorElegido}`,
    `• Número: ${phone(numero)}`,
    `• Valor: $${money(valorElegido)} COP`,
    ...(recargas.extra ? [`• Servicio: $${money(recargas.extra)} COP`] : []),
    "",
    `Total: $${money(total)} COP`,
    "Estado: Pendiente de pago",
    `Realizaré el pago por Nequi al ${phone(nequi)} y enviaré el comprobante por este medio.`,
  ].join("\n");

  return <section id="recargas" aria-label="Recargas de celular" className="mt-12 scroll-mt-4 rounded-2xl border border-secondary/60 bg-panel p-4 shadow-cyan sm:p-6">
    <div className="flex items-center gap-3 border-b border-border pb-4">
      <Smartphone className="h-8 w-8 shrink-0 text-secondary" />
      <div className="min-w-0"><h2 className="font-display text-2xl font-bold">Recargas de celular</h2><p className="text-sm text-muted-foreground">Pide tu recarga, paga por Nequi y la hacemos por ti.</p></div>
    </div>

    <div className="mt-5 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="grid content-start gap-5">
        <div role="group" aria-labelledby="recarga-operador">
          <p id="recarga-operador" className="mb-2 text-sm font-bold">Tu operador actual</p>
          <div className="flex flex-wrap gap-2">{recargas.operadores.map((nombre) => <Button key={nombre} variant={operadorElegido === nombre ? "default" : "outline"} aria-pressed={operadorElegido === nombre} onClick={() => setOperador(nombre)} className="h-11 min-w-20">{nombre}</Button>)}</div>
        </div>
        <div>
          <Label htmlFor="recarga-celular" className="mb-2 block text-sm font-bold">Número de celular</Label>
          <Input id="recarga-celular" type="tel" inputMode="tel" autoComplete="tel-national" value={celular} onChange={(event) => setCelular(event.target.value)} maxLength={20} placeholder="300 123 4567" aria-invalid={numeroMal} aria-describedby={numeroMal ? "recarga-error" : undefined} className="h-11 text-base sm:max-w-xs" />
          {numeroMal && <p id="recarga-error" role="alert" className="mt-2 text-sm text-primary">Revisa el número: debe tener 10 dígitos y empezar por 3.</p>}
        </div>
        <div role="group" aria-labelledby="recarga-valor">
          <p id="recarga-valor" className="mb-2 text-sm font-bold">Valor de la recarga</p>
          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">{recargas.valores.map((item) => <Button key={item} variant={valorElegido === item ? "default" : "outline"} aria-pressed={valorElegido === item} onClick={() => setValor(item)} className="h-11 sm:min-w-24">${money(item)}</Button>)}</div>
        </div>
      </div>

      <div className="grid content-start gap-3 rounded-xl border border-border bg-background p-4">
        {recargas.extra > 0 && valorElegido > 0 && <>
          <div className="flex justify-between text-sm text-muted-foreground"><span>Recarga</span><span>${money(valorElegido)} COP</span></div>
          <div className="flex justify-between text-sm text-muted-foreground"><span>Servicio</span><span>${money(recargas.extra)} COP</span></div>
        </>}
        <div className="flex items-center justify-between font-bold"><span>Total a pagar</span><span className="font-display text-2xl text-secondary">${money(total)} COP</span></div>
        {whatsappVisible
          ? <Button asChild disabled={Boolean(falta)} className="h-11 w-full bg-confirm font-bold text-confirm-foreground hover:bg-confirm/85"><a href={falta ? undefined : `https://wa.me/57${whatsapp}?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noreferrer" aria-disabled={Boolean(falta)} onClick={() => { if (!falta) onWhatsApp(); }}><Check /> Pedir recarga por WhatsApp</a></Button>
          : <p className="rounded-md border border-border p-3 text-center text-xs text-muted-foreground">Los pedidos por WhatsApp están desactivados temporalmente.</p>}
        <p role="status" className="text-xs text-muted-foreground">{falta || `Paga por Nequi al ${phone(nequi)} y envía el comprobante. Revisa bien el número y el operador: una recarga hecha no se puede devolver.`}</p>
      </div>
    </div>
  </section>;
}
