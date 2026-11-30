'use client'

import { useState } from 'react'
import { Ban, Pencil, Power, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

/**
 * Ciclo de vida completo de un registro (Directriz 2 de la carta del cliente):
 * Modificar · Desactivar/Activar · Eliminar (borrado físico condicional) · Anular/Reversar.
 *
 * Regla de integridad del botón "Eliminar" (ON DELETE RESTRICT en BD):
 *  - Sin historial vinculado → se elimina físicamente previa confirmación y bitácora.
 *  - Con historial (movimientos, lotes, asientos, transmisión DIAN) → se bloquea e indica
 *    usar Desactivar (maestros) o Anular / Nota Crédito (transacciones).
 */

export interface RecordLifecycleActionsProps {
  /** Nombre legible del registro, usado en diálogos y bitácora */
  recordLabel: string
  /** Tipo de registro para guiar el mensaje de bloqueo */
  recordKind: 'master' | 'transaction'
  /** Indica si el registro tiene historial vinculado que impide el borrado físico */
  hasHistory: boolean
  /** Detalle del historial (ej. "Tiene 3 movimientos de Kardex") */
  historyDetail?: string
  isActive?: boolean
  /** Etiqueta de la acción de reverso (ej. "Anular factura", "Nota Crédito") */
  voidLabel?: string
  /** Oculta acciones que no apliquen a este registro */
  hide?: Partial<Record<'edit' | 'toggle' | 'delete' | 'void', boolean>>
  onEdit?: () => void
  onToggleActive?: () => void
  onDelete?: (reason: string) => void
  onVoid?: (reason: string) => void
  /** Registra el evento en la Bitácora de Auditoría */
  onAudit?: (action: string, details: string) => void
}

type DialogMode = 'delete' | 'void' | 'blocked' | null

export function RecordLifecycleActions({
  recordLabel,
  recordKind,
  hasHistory,
  historyDetail,
  isActive = true,
  voidLabel = 'Anular / Reversar',
  hide = {},
  onEdit,
  onToggleActive,
  onDelete,
  onVoid,
  onAudit,
}: RecordLifecycleActionsProps) {
  const [dialog, setDialog] = useState<DialogMode>(null)
  const [reason, setReason] = useState('')

  const showEdit = !hide.edit && !!onEdit
  const showToggle = !hide.toggle && !!onToggleActive && recordKind === 'master'
  const showDelete = !hide.delete && !!onDelete
  const showVoid = !hide.void && !!onVoid && (recordKind === 'transaction' || hasHistory)

  function close() {
    setDialog(null)
    setReason('')
  }

  function handleDeleteClick() {
    setDialog(hasHistory ? 'blocked' : 'delete')
  }

  function confirm() {
    if (reason.trim().length < 5) return
    if (dialog === 'delete') {
      onDelete?.(reason.trim())
      onAudit?.('RECORD_DELETED', `Eliminación física de ${recordLabel}. Motivo: ${reason.trim()}`)
      toast.success(`${recordLabel} eliminado definitivamente.`)
    } else if (dialog === 'void') {
      onVoid?.(reason.trim())
      onAudit?.('RECORD_VOIDED', `${voidLabel}: ${recordLabel}. Motivo: ${reason.trim()}`)
      toast.success(`${voidLabel}: ${recordLabel} procesado.`)
    }
    close()
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-1" role="group" aria-label={`Acciones de ${recordLabel}`}>
        {showEdit && (
          <Button type="button" size="sm" variant="outline" className="h-7 gap-1 px-2 text-[0.6875rem]" onClick={onEdit} aria-label={`Editar ${recordLabel}`}>
            <Pencil className="size-3" aria-hidden="true" />
            Editar
          </Button>
        )}
        {showToggle && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1 px-2 text-[0.6875rem]"
            onClick={() => {
              onToggleActive?.()
              onAudit?.('STATUS_TOGGLED', `${recordLabel} ${isActive ? 'desactivado' : 'activado'}.`)
              toast.success(`${recordLabel} ${isActive ? 'desactivado' : 'activado'}.`)
            }}
            aria-label={`${isActive ? 'Desactivar' : 'Activar'} ${recordLabel}`}
          >
            <Power className="size-3" aria-hidden="true" />
            {isActive ? 'Desactivar' : 'Activar'}
          </Button>
        )}
        {showVoid && (
          <Button type="button" size="sm" variant="outline" className="h-7 gap-1 px-2 text-[0.6875rem]" onClick={() => setDialog('void')} aria-label={`${voidLabel} ${recordLabel}`}>
            <Ban className="size-3" aria-hidden="true" />
            {voidLabel}
          </Button>
        )}
        {showDelete && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1 px-2 text-[0.6875rem] text-rose-600 hover:text-rose-700"
            onClick={handleDeleteClick}
            aria-label={`Eliminar ${recordLabel}`}
          >
            <Trash2 className="size-3" aria-hidden="true" />
            Eliminar
          </Button>
        )}
      </div>

      {dialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lifecycle-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="w-full max-w-md rounded-xl border bg-card p-6 text-xs shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b pb-3">
              <h3 id="lifecycle-dialog-title" className="text-base font-bold text-foreground">
                {dialog === 'blocked' ? 'Eliminación bloqueada' : dialog === 'delete' ? 'Eliminar definitivamente' : voidLabel}
              </h3>
              <button type="button" onClick={close} aria-label="Cerrar diálogo" className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>

            {dialog === 'blocked' ? (
              <div className="flex flex-col gap-3">
                <p>
                  <strong>{recordLabel}</strong> ya tiene historial vinculado
                  {historyDetail ? ` (${historyDetail})` : ''}; por integridad referencial (ON DELETE RESTRICT) no puede
                  borrarse físicamente.
                </p>
                <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2 text-amber-800 dark:text-amber-300">
                  {recordKind === 'master'
                    ? 'Use "Desactivar" para ocultarlo en selectores nuevos sin alterar los históricos.'
                    : 'Use "Anular / Nota Crédito" para reversar la operación con asiento inverso y trazabilidad.'}
                </p>
                <div className="flex justify-end">
                  <Button type="button" size="sm" onClick={close}>Entendido</Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <p>
                  {dialog === 'delete'
                    ? `Se eliminará físicamente "${recordLabel}". No tiene movimientos, lotes, asientos ni transmisión DIAN asociada. La acción quedará en la Bitácora.`
                    : `Se reversará "${recordLabel}" generando el movimiento/asiento inverso. El registro original se conserva como anulado.`}
                </p>
                <label htmlFor="lifecycle-reason" className="font-semibold">Motivo * (mín. 5 caracteres)</label>
                <Input id="lifecycle-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="text-xs" />
                <div className="flex justify-end gap-2 border-t pt-3">
                  <Button type="button" variant="outline" size="sm" onClick={close}>Cancelar</Button>
                  <Button type="button" size="sm" variant="destructive" disabled={reason.trim().length < 5} onClick={confirm}>
                    {dialog === 'delete' ? 'Eliminar' : 'Confirmar'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

