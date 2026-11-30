'use client'

import { useMemo, useState } from 'react'
import { CalendarClock, History, Pencil, Search, SlidersHorizontal, X } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatNumber } from '@/lib/config'
import {
  getScheduledVersion,
  PARAMETER_DOMAIN_LABELS,
  PARAMETER_UNIT_LABELS,
  resolveParameterVersion,
  updateSystemParameter,
  type ParameterDomain,
  type ParameterValue,
  type SystemParameterDefinition,
} from '@/lib/system-parameters'
import { useSystemParameters } from '@/lib/system-parameters/use-system-parameters'

export interface ParameterAuditPayload {
  action: string
  entityId: string
  details: string
}

interface Props {
  onAuditEvent: (event: ParameterAuditPayload) => void
}

const DOMAIN_ORDER: ParameterDomain[] = ['tributario', 'nomina', 'produccion', 'comercial']
const TODAY_ISO = () => new Date().toISOString().slice(0, 10)

function formatValue(param: SystemParameterDefinition, value: ParameterValue): string {
  if (param.unit === 'account' || param.unit === 'year') return String(value)
  const numeric = Number(value)
  if (param.unit === 'COP') return `$ ${formatNumber(numeric)}`
  if (param.unit === 'hourOfDay') return `${String(numeric).padStart(2, '0')}:00`
  return `${formatNumber(numeric)} ${PARAMETER_UNIT_LABELS[param.unit]}`
}

export function SystemParametersTab({ onAuditEvent }: Props) {
  const { parameters, history } = useSystemParameters()
  const [query, setQuery] = useState('')
  const [domain, setDomain] = useState<ParameterDomain>('tributario')
  const [editing, setEditing] = useState<SystemParameterDefinition | null>(null)
  const [showHistory, setShowHistory] = useState(false)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return parameters.filter((param) => {
      if (q) {
        return `${param.label} ${param.description} ${param.key} ${param.group}`.toLowerCase().includes(q)
      }
      return param.domain === domain
    })
  }, [parameters, query, domain])

  const grouped = useMemo(() => {
    const map = new Map<string, SystemParameterDefinition[]>()
    visible.forEach((param) => {
      const key = query ? `${PARAMETER_DOMAIN_LABELS[param.domain]} · ${param.group}` : param.group
      map.set(key, [...(map.get(key) ?? []), param])
    })
    return Array.from(map.entries())
  }, [visible, query])

  function handleSave(param: SystemParameterDefinition, value: ParameterValue, effectiveFrom: string, reason: string, pucDebit?: string, pucCredit?: string) {
    const entry = updateSystemParameter(param.key, { value, effectiveFrom, reason, pucDebit, pucCredit })
    onAuditEvent({
      action: 'PARAMETER_UPDATED',
      entityId: param.key,
      details: `${param.label}: ${formatValue(param, entry.previousValue)} → ${formatValue(param, value)} (vigente desde ${effectiveFrom}). Motivo: ${reason}`,
    })
    toast.success(`Parámetro actualizado: ${param.label}`)
    setEditing(null)
  }

  return (
    <section aria-label="Parámetros generales del ERP" className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
          <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
          Parámetros Generales — Cero Reglas Fijas en Código
        </h2>
        <p className="text-xs text-muted-foreground">
          Toda tarifa, tope legal, divisor laboral, porcentaje, factor de costo o cuenta PUC se edita aquí y se
          aplica de inmediato en todos los módulos. Cada cambio queda versionado con fecha de vigencia y registrado en la
          Bitácora. <strong>Modo vista:</strong> los cambios se conservan mientras la sesión esté abierta; la
          persistencia en base de datos se activa en la integración final.
        </p>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar parámetro (ej. recargo, UVT, ARL)…"
            aria-label="Buscar parámetro"
            className="pl-8 text-xs"
          />
        </div>
        <Button type="button" size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => setShowHistory((v) => !v)}>
          <History className="size-3.5" aria-hidden="true" />
          Historial de cambios ({history.length})
        </Button>
      </div>

      {!query && (
        <div role="tablist" aria-label="Dominios de parámetros" className="flex flex-wrap gap-2">
          {DOMAIN_ORDER.map((item) => (
            <Button
              key={item}
              role="tab"
              aria-selected={domain === item}
              type="button"
              size="sm"
              variant={domain === item ? 'default' : 'outline'}
              onClick={() => setDomain(item)}
              className="text-xs"
            >
              {PARAMETER_DOMAIN_LABELS[item]}
            </Button>
          ))}
        </div>
      )}

      {showHistory && (
        <div className="rounded-lg border bg-card p-3 text-xs">
          <h3 className="mb-2 font-semibold text-foreground">Cambios de parámetros en esta sesión</h3>
          {history.length === 0 ? (
            <p className="text-muted-foreground">Aún no se han modificado parámetros.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {history.map((entry) => (
                <li key={entry.id} className="rounded-md border border-border/70 p-2">
                  <span className="font-semibold">{entry.label}</span>: {String(entry.previousValue)} →{' '}
                  <span className="font-semibold">{String(entry.newValue)}</span> · vigencia {entry.effectiveFrom} ·{' '}
                  <span className="text-muted-foreground">{entry.reason}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {grouped.map(([group, items]) => (
        <article key={group} className="overflow-hidden rounded-lg border bg-card">
          <h3 className="border-b bg-muted/40 px-4 py-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {group}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">Parámetro</th>
                  <th scope="col" className="px-4 py-2 font-medium text-right">Valor vigente</th>
                  <th scope="col" className="px-4 py-2 font-medium">Vigencia</th>
                  <th scope="col" className="px-4 py-2 font-medium">Cuentas PUC</th>
                  <th scope="col" className="px-4 py-2 font-medium text-right">Acción</th>
                </tr>
              </thead>
              <tbody>
                {items.map((param) => {
                  const current = resolveParameterVersion(param)
                  const scheduled = getScheduledVersion(param)
                  return (
                    <tr key={param.key} className="border-t align-top">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-foreground">{param.label}</div>
                        <div className="text-muted-foreground">{param.description}</div>
                        {param.legalReference && (
                          <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">Norma: {param.legalReference}</div>
                        )}
                        {param.isReferenceValue && (
                          <Badge variant="warning" className="mt-1 text-[0.625rem]">Valor referencial por confirmar</Badge>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-foreground">
                        {formatValue(param, current.value)}
                        {scheduled && (
                          <div className="mt-1 flex items-center justify-end gap-1 font-sans text-[0.6875rem] font-normal text-amber-600">
                            <CalendarClock className="size-3" aria-hidden="true" />
                            {formatValue(param, scheduled.value)} desde {scheduled.effectiveFrom}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">{current.effectiveFrom}</td>
                      <td className="px-4 py-2.5 font-mono text-muted-foreground">
                        {param.pucDebit ? `D ${param.pucDebit}` : ''} {param.pucCredit ? `C ${param.pucCredit}` : ''}
                        {!param.pucDebit && !param.pucCredit && '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 text-[0.6875rem]"
                          onClick={() => setEditing(param)}
                          aria-label={`Editar parámetro ${param.label}`}
                        >
                          <Pencil className="size-3" aria-hidden="true" />
                          Editar
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </article>
      ))}

      {grouped.length === 0 && (
        <p className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
          Ningún parámetro coincide con la búsqueda.
        </p>
      )}

      {editing && <ParameterEditModal param={editing} onClose={() => setEditing(null)} onSave={handleSave} />}
    </section>
  )
}

interface ModalProps {
  param: SystemParameterDefinition
  onClose: () => void
  onSave: (
    param: SystemParameterDefinition,
    value: ParameterValue,
    effectiveFrom: string,
    reason: string,
    pucDebit?: string,
    pucCredit?: string,
  ) => void
}

function ParameterEditModal({ param, onClose, onSave }: ModalProps) {
  const current = resolveParameterVersion(param)
  const [valueRaw, setValueRaw] = useState(String(current.value))
  const [effectiveFrom, setEffectiveFrom] = useState(TODAY_ISO())
  const [reason, setReason] = useState('')
  const [pucDebit, setPucDebit] = useState(param.pucDebit ?? '')
  const [pucCredit, setPucCredit] = useState(param.pucCredit ?? '')
  const [error, setError] = useState<string | null>(null)

  const isText = param.unit === 'account'

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    let value: ParameterValue = valueRaw.trim()
    if (isText) {
      if (!/^\d{4,10}$/.test(value)) return setError('La cuenta PUC debe tener entre 4 y 10 dígitos.')
    } else {
      const numeric = Number(valueRaw)
      if (!Number.isFinite(numeric)) return setError('Ingrese un valor numérico válido.')
      if (param.min !== undefined && numeric < param.min) return setError(`El valor mínimo permitido es ${param.min}.`)
      if (param.max !== undefined && numeric > param.max) return setError(`El valor máximo permitido es ${param.max}.`)
      value = numeric
    }
    if (!effectiveFrom) return setError('Indique la fecha de vigencia.')
    if (reason.trim().length < 5) return setError('Registre el soporte normativo o motivo del cambio (mín. 5 caracteres).')
    onSave(param, value, effectiveFrom, reason.trim(), pucDebit.trim() || undefined, pucCredit.trim() || undefined)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="param-edit-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <h3 id="param-edit-title" className="text-base font-bold text-foreground">
            Editar: {param.label}
          </h3>
          <button type="button" onClick={onClose} aria-label="Cerrar edición de parámetro" className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 text-xs">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="param-value" className="font-semibold">
              Nuevo valor ({PARAMETER_UNIT_LABELS[param.unit]})
            </label>
            <Input
              id="param-value"
              value={valueRaw}
              onChange={(e) => setValueRaw(e.target.value)}
              type={isText ? 'text' : 'number'}
              step={param.step ?? 'any'}
              className="font-mono text-xs"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="param-effective" className="font-semibold">
              Vigente desde
            </label>
            <Input id="param-effective" type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} className="text-xs" />
            <span className="text-[0.6875rem] text-muted-foreground">
              Una fecha futura programa el cambio sin alterar los cálculos actuales (ej. recargo dominical 100 % en jul 2027).
            </span>
          </div>
          {(param.pucDebit !== undefined || param.pucCredit !== undefined) && (
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="param-puc-d" className="font-semibold">PUC Débito</label>
                <Input id="param-puc-d" value={pucDebit} onChange={(e) => setPucDebit(e.target.value)} className="font-mono text-xs" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="param-puc-c" className="font-semibold">PUC Crédito</label>
                <Input id="param-puc-c" value={pucCredit} onChange={(e) => setPucCredit(e.target.value)} className="font-mono text-xs" />
              </div>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="param-reason" className="font-semibold">Soporte normativo / motivo *</label>
            <Input id="param-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej. Decreto 1234 de 2026" className="text-xs" />
          </div>
          {error && (
            <p role="alert" className="rounded-md border border-rose-500/30 bg-rose-500/10 p-2 text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
          <div className="mt-1 flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancelar</Button>
            <Button type="submit" size="sm" className="font-semibold">Guardar parámetro</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

