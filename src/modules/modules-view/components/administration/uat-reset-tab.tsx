'use client'

import { useState } from 'react'
import { CheckCircle2, DatabaseZap, ShieldAlert, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  UAT_RESET_CLEARED_ENTITIES,
  UAT_RESET_CONFIRMATION_PHRASE,
  UAT_RESET_PRESERVED_ENTITIES,
} from '@/lib/uat-reset'
import { resetUatDataAction } from '@/modules/admin/actions/uat-reset-actions'

interface Props {
  onAuditEvent: (event: { action: string; entityId: string; details: string }) => void
}

/**
 * Utilidad de Reinicio Transaccional a Producción Limpia (Directriz 4).
 * Modo vista: si el entorno no habilita ALLOW_UAT_RESET se muestra la simulación del flujo.
 */
export function UatResetTab({ onAuditEvent }: Props) {
  const [phrase, setPhrase] = useState('')
  const [isRunning, setIsRunning] = useState(false)
  const [lastResult, setLastResult] = useState<{ simulated: boolean; message: string } | null>(null)

  const canConfirm = phrase.trim() === UAT_RESET_CONFIRMATION_PHRASE && !isRunning

  async function handleReset() {
    setIsRunning(true)
    try {
      const result = await resetUatDataAction(phrase)
      if (result.success) {
        setLastResult({ simulated: false, message: result.message })
        toast.success(result.message)
        onAuditEvent({ action: 'UAT_RESET_EXECUTED', entityId: 'system', details: result.message })
      } else if (result.code === 'DISABLED' || result.code === 'FORBIDDEN') {
        const message = `Simulación completada (modo vista): ${result.message} La activación real queda pendiente de integración.`
        setLastResult({ simulated: true, message })
        toast.info('Simulación del reinicio UAT completada (modo vista).')
        onAuditEvent({ action: 'UAT_RESET_SIMULATED', entityId: 'system', details: message })
      } else {
        setLastResult({ simulated: false, message: result.message })
        toast.error(result.message)
      }
    } catch {
      toast.error('No se pudo contactar el servicio de reinicio.')
    } finally {
      setIsRunning(false)
      setPhrase('')
    }
  }

  return (
    <section aria-label="Reinicio transaccional a producción limpia" className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
          <DatabaseZap className="size-4 text-primary" aria-hidden="true" />
          Reinicio Transaccional a Producción Limpia (UAT)
        </h2>
        <p className="text-xs text-muted-foreground">
          Vacía al final de las Pruebas de Aceptación todos los documentos y terceros ficticios, conservando intacta la
          parametrización oficial de Velas, Velones y Cirios San Isaac SAS.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="rounded-xl border border-rose-500/20 bg-rose-50/40 p-4 dark:bg-rose-950/20">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-rose-800 dark:text-rose-300">
            <Trash2 className="size-4" aria-hidden="true" /> Se vaciará
          </h3>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-xs text-foreground">
            {UAT_RESET_CLEARED_ENTITIES.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
        <article className="rounded-xl border border-emerald-500/20 bg-emerald-50/40 p-4 dark:bg-emerald-950/20">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="size-4" aria-hidden="true" /> Se conserva intacto
          </h3>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-xs text-foreground">
            {UAT_RESET_PRESERVED_ENTITIES.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-50/40 p-4 text-xs dark:bg-amber-950/20">
        <p className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Acción irreversible. Solo disponible para el rol Administrador, en entornos con la variable
            <code className="mx-1 rounded bg-muted px-1 font-mono">ALLOW_UAT_RESET</code>
            activa; se ejecuta en una única transacción atómica y queda registrada en la Bitácora.
          </span>
        </p>
        <label htmlFor="uat-reset-phrase" className="font-semibold text-foreground">
          Escriba <span className="font-mono">{UAT_RESET_CONFIRMATION_PHRASE}</span> para habilitar el botón
        </label>
        <Input id="uat-reset-phrase" value={phrase} onChange={(e) => setPhrase(e.target.value)} className="max-w-md font-mono text-xs" autoComplete="off" />
        <div>
          <Button type="button" variant="destructive" size="sm" disabled={!canConfirm} onClick={handleReset} className="font-semibold">
            {isRunning ? 'Ejecutando…' : 'Ejecutar reinicio a producción limpia'}
          </Button>
        </div>
        {lastResult && (
          <p role="status" className={`rounded-md border p-2 ${lastResult.simulated ? 'border-sky-500/30 bg-sky-500/10 text-sky-900 dark:text-sky-200' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'}`}>
            {lastResult.message}
          </p>
        )}
      </div>
    </section>
  )
}

