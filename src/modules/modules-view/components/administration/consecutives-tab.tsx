'use client'

import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, Plus, ShieldAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDate, formatNumber } from '@/lib/config'
import {
  DIAN_RESOLUTIONS,
  getResolutionStatus,
  RESOLUTION_ALERT_LABELS,
  RESOLUTION_ALERT_RULE,
  type DianResolution,
  type ResolutionAlertLevel,
  type ResolutionStatus,
} from '@/lib/dian-resolutions'
import { useSystemParameters } from '@/lib/system-parameters/use-system-parameters'
import { RecordEditModal } from '../shared/record-edit-modal'
import { RecordLifecycleActions } from '../shared/record-lifecycle-actions'

const ALERT_BADGE_VARIANT: Record<
  ResolutionAlertLevel,
  'danger' | 'warning' | 'success'
> = {
  expired: 'danger',
  critical: 'danger',
  preventive: 'warning',
  ok: 'success',
}

const PROGRESS_BAR_CLASS: Record<ResolutionAlertLevel, string> = {
  expired: 'bg-rose-600',
  critical: 'bg-rose-500',
  preventive: 'bg-amber-500',
  ok: 'bg-emerald-500',
}

function getAlertReason(status: ResolutionStatus): string {
  if (status.remainingDays <= 0) {
    return `Resolución vencida (${Math.abs(status.remainingDays)} d)`
  }
  if (status.remainingFolios === 0) {
    return 'Sin folios disponibles'
  }
  if (status.alertLevel === 'critical') {
    if (status.remainingDays <= RESOLUTION_ALERT_RULE.criticalDays) {
      return `≤ ${RESOLUTION_ALERT_RULE.criticalDays} días para vencer`
    }
    return `< ${RESOLUTION_ALERT_RULE.criticalFolioPercent}% folios libres`
  }
  if (status.alertLevel === 'preventive') {
    if (status.remainingDays <= RESOLUTION_ALERT_RULE.preventiveDays) {
      return `≤ ${RESOLUTION_ALERT_RULE.preventiveDays} días para vencer`
    }
    return `< ${RESOLUTION_ALERT_RULE.preventiveFolios} folios libres`
  }
  return `${formatNumber(status.remainingFolios)} folios disponibles`
}

function AlertStatusIcon({ level }: { level: ResolutionAlertLevel }) {
  switch (level) {
    case 'expired':
      return <ShieldAlert className="size-3.5" aria-hidden="true" />
    case 'critical':
      return <AlertTriangle className="size-3.5" aria-hidden="true" />
    case 'preventive':
      return <Clock className="size-3.5" aria-hidden="true" />
    case 'ok':
      return <CheckCircle2 className="size-3.5" aria-hidden="true" />
  }
}

export function ConsecutivesTab({
  onAuditEvent,
}: {
  onAuditEvent?: (event: { action: string; entityId: string; details: string }) => void
}) {
  useSystemParameters()
  const [referenceDate] = useState<Date>(() => new Date())
  const [resolutions, setResolutions] = useState<Array<DianResolution & { isActive?: boolean }>>(() =>
    DIAN_RESOLUTIONS.map((r) => ({ ...r, isActive: true })),
  )
  const [editing, setEditing] = useState<(DianResolution & { isActive?: boolean }) | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [newDocType, setNewDocType] = useState('Nota Crédito Electrónica')
  const [newPrefix, setNewPrefix] = useState('')
  const [newResolutionNum, setNewResolutionNum] = useState('')
  const [newFrom, setNewFrom] = useState('1')
  const [newTo, setNewTo] = useState('1000')
  const [newExpDate, setNewExpDate] = useState('2027-12-31')

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const rangeFrom = Math.max(1, Math.round(Number(newFrom)))
    const rangeTo = Math.max(rangeFrom, Math.round(Number(newTo)))
    if (!newPrefix.trim() || !newResolutionNum.trim()) return
    const created: DianResolution & { isActive: boolean } = {
      id: `res-${Date.now()}`,
      documentType: newDocType.trim(),
      prefix: newPrefix.trim().toUpperCase(),
      resolutionNumber: newResolutionNum.trim(),
      rangeFrom,
      rangeTo,
      currentNumber: rangeFrom - 1,
      issueDate: new Date().toISOString(),
      expirationDate: `${newExpDate}T23:59:59-05:00`,
      isActive: true,
    }
    setResolutions((prev) => [created, ...prev])
    onAuditEvent?.({
      action: 'RESOLUTION_CREATED',
      entityId: created.id,
      details: `Resolución ${created.resolutionNumber} (${created.prefix} ${rangeFrom}-${rangeTo}) registrada.`,
    })
    toast.success(`Resolución ${created.prefix} registrada (sin folios consumidos aún).`)
    setNewPrefix('')
    setNewResolutionNum('')
    setIsCreateOpen(false)
  }

  return (
    <section aria-labelledby="heading-consecutives" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-lg border border-rose-500/20 bg-rose-50/50 p-3.5 text-xs text-rose-950 sm:flex-row sm:items-center sm:justify-between dark:bg-rose-950/20 dark:text-rose-200">
        <div>
          <h3 id="heading-consecutives" className="text-sm font-bold text-foreground mb-1">
            Consecutivos y Vigencia de Resoluciones DIAN
          </h3>
          <p className="leading-relaxed">
            <strong>Regla única de alerta temprana:</strong>{' '}
            <span className="font-semibold">Crítica</span> si restan &le;{' '}
            {RESOLUTION_ALERT_RULE.criticalDays} días para vencer o &lt;{' '}
            {RESOLUTION_ALERT_RULE.criticalFolioPercent}% de folios disponibles;{' '}
            <span className="font-semibold">Preventiva</span> si restan &le;{' '}
            {RESOLUTION_ALERT_RULE.preventiveDays} días para vencer o &lt;{' '}
            {formatNumber(RESOLUTION_ALERT_RULE.preventiveFolios)} folios disponibles;{' '}
            <span className="font-semibold">Vencida / Agotada</span> si llegan a 0 días o 0 folios.
          </p>
        </div>
        <Button type="button" size="sm" className="shrink-0 gap-1.5 text-xs font-semibold" onClick={() => setIsCreateOpen(true)}>
          <Plus className="size-3.5" aria-hidden="true" />
          Nueva Resolución
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted/60 uppercase tracking-wider text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2.5">Tipo de Documento</th>
              <th scope="col" className="px-3 py-2.5">Prefijo</th>
              <th scope="col" className="px-3 py-2.5">Rango Autorizado</th>
              <th scope="col" className="px-3 py-2.5">Actual / Último</th>
              <th scope="col" className="px-3 py-2.5">% Uso Folios</th>
              <th scope="col" className="px-3 py-2.5">Resolución DIAN</th>
              <th scope="col" className="px-3 py-2.5">Vencimiento</th>
              <th scope="col" className="px-3 py-2.5 text-right">Semáforo Vigencia</th>
              <th scope="col" className="px-3 py-2.5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {resolutions.map((res) => {
              const status = getResolutionStatus(res, referenceDate)
              const usedPercentRounded = Math.min(100, Math.max(0, status.usedPercent))
              const usedPercentLabel = usedPercentRounded.toLocaleString('es-CO', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })
              const active = res.isActive !== false

              return (
                <tr key={res.id} className={`hover:bg-muted/30 transition-colors ${active ? '' : 'opacity-60'}`}>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground">
                      {res.documentType}
                      {!active && <Badge variant="muted" className="ml-2 text-[0.625rem]">Inactiva</Badge>}
                    </div>
                    <div className="text-[0.6875rem] text-muted-foreground">
                      Expedida: {formatDate(res.issueDate)}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono font-bold text-foreground">{res.prefix}</td>
                  <td className="px-3 py-2.5 font-mono text-muted-foreground whitespace-nowrap">
                    <div>
                      {formatNumber(res.rangeFrom)} al {formatNumber(res.rangeTo)}
                    </div>
                    <div className="text-[0.6875rem]">
                      {formatNumber(status.totalFolios)} folios autorizados
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                    <div className="font-bold text-foreground">{status.formattedCurrent}</div>
                    <div className="text-[0.6875rem] text-muted-foreground">
                      {formatNumber(status.remainingFolios)} folios libres
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold tabular-nums text-foreground">
                        {usedPercentLabel}%
                      </span>
                      <div
                        role="progressbar"
                        aria-label={`Uso de folios para ${res.prefix}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Number(usedPercentRounded.toFixed(1))}
                        className="h-1.5 w-16 rounded-full bg-muted overflow-hidden"
                      >
                        <div
                          className={`h-full rounded-full ${PROGRESS_BAR_CLASS[status.alertLevel]}`}
                          style={{ width: `${Math.max(usedPercentRounded, status.usedFolios > 0 ? 2 : 0)}%` }}
                        />
                      </div>
                    </div>
                    <div className="mt-0.5 font-mono text-[0.625rem] text-muted-foreground">
                      {formatNumber(status.usedFolios)} / {formatNumber(status.totalFolios)} usados
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[0.6875rem] text-foreground">
                    {res.resolutionNumber}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="font-mono font-semibold text-foreground">
                      {formatDate(res.expirationDate)}
                    </div>
                    <div className="text-[0.6875rem] text-muted-foreground">
                      {status.remainingDays > 0
                        ? `${status.remainingDays} días restantes`
                        : status.remainingDays === 0
                          ? 'Vence hoy'
                          : `Vencida (${Math.abs(status.remainingDays)} días)`}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex flex-col items-end gap-0.5">
                      <Badge
                        variant={ALERT_BADGE_VARIANT[status.alertLevel]}
                        className="text-[0.6875rem] font-semibold"
                      >
                        <AlertStatusIcon level={status.alertLevel} />
                        {RESOLUTION_ALERT_LABELS[status.alertLevel]}
                      </Badge>
                      <span className="text-[0.625rem] text-muted-foreground">
                        {getAlertReason(status)}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <RecordLifecycleActions
                      recordLabel={`Resolución ${res.prefix}`}
                      recordKind="master"
                      isActive={active}
                      hasHistory={status.usedFolios > 0}
                      historyDetail={`${formatNumber(status.usedFolios)} folios ya emitidos ante la DIAN`}
                      onEdit={() => setEditing(res)}
                      onToggleActive={() =>
                        setResolutions((prev) =>
                          prev.map((item) => (item.id === res.id ? { ...item, isActive: item.isActive === false } : item)),
                        )
                      }
                      onDelete={() => setResolutions((prev) => prev.filter((item) => item.id !== res.id))}
                      onAudit={(action, details) =>
                        onAuditEvent?.({ action, entityId: res.id, details: `${res.prefix}: ${details}` })
                      }
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <RecordEditModal
          title={`Editar resolución ${editing.prefix}`}
          initialValues={{
            prefix: editing.prefix,
            resolutionNumber: editing.resolutionNumber,
            rangeTo: String(editing.rangeTo),
            expirationDate: editing.expirationDate.slice(0, 10),
          }}
          fields={[
            { name: 'prefix', label: 'Prefijo', readOnly: true },
            { name: 'resolutionNumber', label: 'Número de Resolución DIAN', required: true },
            { name: 'rangeTo', label: 'Rango final (Hasta)', type: 'number', min: editing.rangeFrom, step: 1, required: true },
            { name: 'expirationDate', label: 'Fecha de vencimiento', type: 'date', required: true },
          ]}
          onClose={() => setEditing(null)}
          onSave={(values) => {
            setResolutions((prev) =>
              prev.map((item) =>
                item.id === editing.id
                  ? {
                      ...item,
                      resolutionNumber: values.resolutionNumber.trim(),
                      rangeTo: Math.round(Number(values.rangeTo)),
                      expirationDate: `${values.expirationDate}T23:59:59-05:00`,
                    }
                  : item,
              ),
            )
            onAuditEvent?.({
              action: 'RESOLUTION_UPDATED',
              entityId: editing.id,
              details: `Resolución ${editing.prefix} actualizada.`,
            })
            toast.success(`Resolución ${editing.prefix} actualizada.`)
            setEditing(null)
          }}
        />
      )}

      {isCreateOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="new-res-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-xl border bg-card p-6 text-xs shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 id="new-res-title" className="text-base font-bold text-foreground">Nueva Resolución DIAN</h3>
              <button type="button" onClick={() => setIsCreateOpen(false)} aria-label="Cerrar" className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="res-doc-type" className="font-semibold">Tipo de documento *</label>
                <Input id="res-doc-type" required value={newDocType} onChange={(e) => setNewDocType(e.target.value)} className="text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="res-prefix" className="font-semibold">Prefijo *</label>
                  <Input id="res-prefix" required value={newPrefix} onChange={(e) => setNewPrefix(e.target.value)} placeholder="Ej. NC / ND" className="font-mono text-xs" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="res-num" className="font-semibold">No. Resolución *</label>
                  <Input id="res-num" required value={newResolutionNum} onChange={(e) => setNewResolutionNum(e.target.value)} className="font-mono text-xs" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="res-from" className="font-semibold">Desde *</label>
                  <Input id="res-from" type="number" min={1} required value={newFrom} onChange={(e) => setNewFrom(e.target.value)} className="font-mono text-xs" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="res-to" className="font-semibold">Hasta *</label>
                  <Input id="res-to" type="number" min={1} required value={newTo} onChange={(e) => setNewTo(e.target.value)} className="font-mono text-xs" />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="res-exp" className="font-semibold">Fecha de vencimiento *</label>
                <Input id="res-exp" type="date" required value={newExpDate} onChange={(e) => setNewExpDate(e.target.value)} className="text-xs" />
              </div>
              <div className="mt-1 flex justify-end gap-2 border-t pt-4">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)}>Cancelar</Button>
                <Button type="submit" size="sm" className="font-semibold">Guardar Resolución</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
