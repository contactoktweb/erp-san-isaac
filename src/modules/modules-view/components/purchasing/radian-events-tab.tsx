'use client'

import { useState } from 'react'
import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { PurchaseOrder } from '@/database/schemas'
import { formatCurrency, formatDate } from '@/lib/config'

/** Eventos RADIAN exigidos por el Art. 616-1 E.T. para soportar costos e IVA descontable en compras a crédito. */
export const RADIAN_EVENTS = [
  { code: '030', label: 'Acuse de recibo de la factura' },
  { code: '032', label: 'Recibo del bien o servicio' },
  { code: '033', label: 'Aceptación expresa' },
] as const

export type RadianEventCode = (typeof RADIAN_EVENTS)[number]['code']
type RadianRegistry = Record<string, Partial<Record<RadianEventCode, string>>>

interface Props {
  orders: PurchaseOrder[]
}

function isCreditPurchase(order: PurchaseOrder): boolean {
  return !order.paymentTerms.toLowerCase().includes('contado')
}

/**
 * Control de eventos RADIAN (030, 032, 033) en Compras.
 * Modo vista: el registro se conserva en la sesión; la transmisión del evento al
 * servicio web de la DIAN queda pendiente de integración (marcada como "en cola").
 */
export function RadianEventsTab({ orders }: Props) {
  const [registry, setRegistry] = useState<RadianRegistry>({})

  const creditOrders = orders.filter(isCreditPurchase)

  function registerEvent(orderId: string, code: RadianEventCode) {
    setRegistry((prev) => ({
      ...prev,
      [orderId]: { ...prev[orderId], [code]: new Date().toISOString() },
    }))
    toast.success(`Evento RADIAN ${code} registrado (en cola de transmisión DIAN).`)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-50/50 p-3 text-xs text-amber-950 dark:bg-amber-950/20 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <strong>Eventos RADIAN — Art. 616-1 E.T.:</strong> para llevar como costo y descontar el IVA de una compra a
          crédito, la factura debe tener los eventos <strong>030 Acuse de recibo</strong>, <strong>032 Recibo del bien o
          servicio</strong> y <strong>033 Aceptación</strong>. Sin los tres, el sistema advierte el riesgo fiscal antes de
          causar la factura. La transmisión a la DIAN se activa en la integración final.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted/50 text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2.5">Orden / Factura proveedor</th>
              <th scope="col" className="px-3 py-2.5">Proveedor</th>
              <th scope="col" className="px-3 py-2.5 text-right">Total</th>
              {RADIAN_EVENTS.map((event) => (
                <th key={event.code} scope="col" className="px-3 py-2.5">
                  {event.code} · {event.label}
                </th>
              ))}
              <th scope="col" className="px-3 py-2.5 text-center">Soporte fiscal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {creditOrders.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                  No hay compras a crédito que requieran eventos RADIAN.
                </td>
              </tr>
            )}
            {creditOrders.map((order) => {
              const events = registry[order.id] ?? {}
              const completed = RADIAN_EVENTS.every((event) => events[event.code])
              return (
                <tr key={order.id} className="hover:bg-muted/30">
                  <td className="px-3 py-2.5">
                    <div className="font-mono font-bold text-foreground">{order.orderNumber}</div>
                    <div className="font-mono text-[0.625rem] text-muted-foreground">
                      {order.supplierInvoiceNumber || 'Sin factura adjunta'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground">{order.supplierName}</div>
                    <div className="font-mono text-[0.625rem] text-muted-foreground">{order.supplierNit}</div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">{formatCurrency(order.totalAmountCOP)}</td>
                  {RADIAN_EVENTS.map((event) => {
                    const registeredAt = events[event.code]
                    return (
                      <td key={event.code} className="px-3 py-2.5">
                        {registeredAt ? (
                          <span className="inline-flex flex-col text-[0.6875rem]">
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="size-3" aria-hidden="true" /> Registrado
                            </span>
                            <span className="text-muted-foreground">{formatDate(registeredAt)} · en cola DIAN</span>
                          </span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 px-2 text-[0.6875rem]"
                            onClick={() => registerEvent(order.id, event.code)}
                            aria-label={`Registrar evento RADIAN ${event.code} de ${order.orderNumber}`}
                          >
                            <Clock className="size-3" aria-hidden="true" /> Registrar {event.code}
                          </Button>
                        )}
                      </td>
                    )
                  })}
                  <td className="px-3 py-2.5 text-center">
                    {completed ? (
                      <Badge variant="success" className="text-[0.625rem]">Costo e IVA soportados</Badge>
                    ) : (
                      <Badge variant="warning" className="text-[0.625rem]">Riesgo: eventos incompletos</Badge>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

