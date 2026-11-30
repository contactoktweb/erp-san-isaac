'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Plus, Search, ShieldCheck, X } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatNumber } from '@/lib/config'
import { calculateDianDv } from '../sales/sales-constants'
import { RecordEditModal } from '../shared/record-edit-modal'
import { RecordLifecycleActions } from '../shared/record-lifecycle-actions'

export interface ThirdPartyRecord {
  id: string
  personType: 'Jurídica (NIT)' | 'Natural (CC)'
  documentNumber: string
  verificationDigit?: string
  nameOrBusinessName: string
  tradeName?: string
  municipality: string
  taxClassification: string
  isIvaResponsible: boolean
  isWithholdingAgent: boolean
  isSelfWithholding: boolean
  isInvoiceObligated: boolean
  creditDays: number
  creditLimitCOP: number
  isExogenaComplete: boolean
  isActive: boolean
  /** Tiene facturas, pedidos u órdenes de compra vinculadas */
  hasTransactions: boolean
}

export interface ThirdPartyAuditPayload {
  action: string
  entityId: string
  details: string
}

interface Props {
  onAuditEvent: (event: ThirdPartyAuditPayload) => void
}

const INITIAL_THIRD_PARTIES: ThirdPartyRecord[] = [
  {
    id: 'tp-001',
    personType: 'Jurídica (NIT)',
    documentNumber: '860002145',
    verificationDigit: '2',
    nameOrBusinessName: 'Distribuidora Religiosa El Cirio Sagrado SAS',
    tradeName: 'El Cirio Sagrado',
    municipality: 'Bogotá D.C.',
    taxClassification: 'Ordinario (05)',
    isIvaResponsible: true,
    isWithholdingAgent: false,
    isSelfWithholding: false,
    isInvoiceObligated: true,
    creditDays: 30,
    creditLimitCOP: 15_000_000,
    isExogenaComplete: true,
    isActive: true,
    hasTransactions: true,
  },
  {
    id: 'tp-002',
    personType: 'Jurídica (NIT)',
    documentNumber: '899999068',
    verificationDigit: '1',
    nameOrBusinessName: 'Ecopetrol Refinería Barrancabermeja',
    tradeName: 'Ecopetrol SAS',
    municipality: 'Guaduas',
    taxClassification: 'Gran Contribuyente (13)',
    isIvaResponsible: true,
    isWithholdingAgent: true,
    isSelfWithholding: true,
    isInvoiceObligated: true,
    creditDays: 45,
    creditLimitCOP: 80_000_000,
    isExogenaComplete: true,
    isActive: true,
    hasTransactions: true,
  },
  {
    id: 'tp-003',
    personType: 'Natural (CC)',
    documentNumber: '79845210',
    nameOrBusinessName: 'José Antonio Salamanca Gómez',
    tradeName: 'Artesanías y Cirios Salamanca',
    municipality: 'Chía',
    taxClassification: 'Simple RST (47)',
    isIvaResponsible: false,
    isWithholdingAgent: false,
    isSelfWithholding: false,
    isInvoiceObligated: false, // Dispara Documento Soporte a no obligados
    creditDays: 0,
    creditLimitCOP: 0,
    isExogenaComplete: false,
    isActive: true,
    hasTransactions: false,
  },
]

const PERSON_TYPES = ['Jurídica (NIT)', 'Natural (CC)'] as const
const TAX_CLASSIFICATIONS = ['Ordinario (05)', 'Gran Contribuyente (13)', 'Simple RST (47)', 'No responsable de IVA'] as const

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-xs text-foreground focus-visible:ring-1 focus-visible:ring-ring'

/** Terceros con validación automática del Dígito de Verificación (Módulo 11, Anexo Técnico 1.9 DIAN). */
export function ThirdPartiesTab({ onAuditEvent }: Props) {
  const [thirdParties, setThirdParties] = useState<ThirdPartyRecord[]>(INITIAL_THIRD_PARTIES)
  const [query, setQuery] = useState('')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editing, setEditing] = useState<ThirdPartyRecord | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return thirdParties
    return thirdParties.filter((tp) =>
      `${tp.documentNumber} ${tp.nameOrBusinessName} ${tp.tradeName ?? ''} ${tp.municipality}`.toLowerCase().includes(q),
    )
  }, [thirdParties, query])

  function audit(action: string, tp: Pick<ThirdPartyRecord, 'id' | 'nameOrBusinessName'>, details: string) {
    onAuditEvent({ action, entityId: tp.id, details: `${tp.nameOrBusinessName}: ${details}` })
  }

  function handleCreate(record: ThirdPartyRecord) {
    setThirdParties((prev) => [record, ...prev])
    audit('THIRD_PARTY_CREATED', record, `tercero creado con DV ${record.verificationDigit ?? 'N/A'} validado (Módulo 11).`)
    toast.success(`Tercero ${record.nameOrBusinessName} creado. DV ${record.verificationDigit ?? 'N/A'} validado.`)
    setIsCreateOpen(false)
  }

  function handleEdit(values: Record<string, string>) {
    if (!editing) return
    setThirdParties((prev) =>
      prev.map((tp) =>
        tp.id === editing.id
          ? {
              ...tp,
              nameOrBusinessName: values.nameOrBusinessName.trim(),
              tradeName: values.tradeName.trim() || undefined,
              municipality: values.municipality.trim(),
              taxClassification: values.taxClassification,
              creditDays: Math.round(Number(values.creditDays)),
              creditLimitCOP: Math.round(Number(values.creditLimitCOP)),
            }
          : tp,
      ),
    )
    audit('THIRD_PARTY_UPDATED', editing, 'datos maestros actualizados.')
    toast.success(`Tercero ${editing.nameOrBusinessName} actualizado.`)
    setEditing(null)
  }

  function toggleRutSwitch(id: string, key: 'isIvaResponsible' | 'isWithholdingAgent' | 'isSelfWithholding' | 'isInvoiceObligated') {
    setThirdParties((prev) => prev.map((tp) => (tp.id === id ? { ...tp, [key]: !tp[key] } : tp)))
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-sky-500/20 bg-sky-50/50 p-3 text-xs text-sky-950 dark:bg-sky-950/20 dark:text-sky-200">
        <strong>Reglas SI / ENTONCES parametrizadas (Numerales 3, 16 y 20):</strong> Clasificación tributaria RUT determina retenciones a practicar o aplicar en ventas/compras. El interruptor <em>Obligado a Facturar = NO</em> genera automáticamente Documento Soporte a no obligados. Al guardar un tercero el sistema valida el <strong>Dígito de Verificación (Módulo 11 DIAN)</strong>.
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por NIT/CC, nombre o municipio…"
            aria-label="Buscar terceros"
            className="h-8 pl-8 text-xs"
          />
        </div>
        <Button type="button" size="sm" className="gap-1.5 text-xs font-semibold" onClick={() => setIsCreateOpen(true)}>
          <Plus className="size-3.5" aria-hidden="true" />
          Nuevo Tercero
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted/60 uppercase tracking-wider text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2.5">Identificación / Tipo</th>
              <th scope="col" className="px-3 py-2.5">Razón Social / Nombre</th>
              <th scope="col" className="px-3 py-2.5">Municipio (ICA)</th>
              <th scope="col" className="px-3 py-2.5">Clasificación RUT</th>
              <th scope="col" className="px-3 py-2.5">Switches Tributarios (Casillas RUT)</th>
              <th scope="col" className="px-3 py-2.5">Plazo / Cupo Crédito</th>
              <th scope="col" className="px-3 py-2.5">Semáforo Exógena</th>
              <th scope="col" className="px-3 py-2.5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  No se encontraron terceros para la búsqueda actual.
                </td>
              </tr>
            )}
            {filtered.map((tp) => (
              <tr key={tp.id} className={`hover:bg-muted/30 ${tp.isActive ? '' : 'opacity-60'}`}>
                <td className="px-3 py-2.5">
                  <div className="font-mono font-semibold text-foreground">
                    {tp.documentNumber}
                    {tp.verificationDigit ? `-${tp.verificationDigit}` : ''}
                  </div>
                  <div className="text-[0.6875rem] text-muted-foreground">{tp.personType}</div>
                </td>
                <td className="px-3 py-2.5">
                  <div className="font-semibold text-foreground">
                    {tp.nameOrBusinessName}
                    {!tp.isActive && <Badge variant="muted" className="ml-2 text-[0.625rem]">Inactivo</Badge>}
                  </div>
                  {tp.tradeName && <div className="text-[0.6875rem] text-muted-foreground">{tp.tradeName}</div>}
                </td>
                <td className="px-3 py-2.5">
                  <Badge variant="outline" className="text-[0.6875rem]">{tp.municipality}</Badge>
                </td>
                <td className="px-3 py-2.5">
                  <Badge variant={tp.taxClassification.includes('Gran') ? 'warning' : 'outline'} className="text-[0.6875rem]">
                    {tp.taxClassification}
                  </Badge>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1">
                    <RutSwitch label="IVA (48)" active={tp.isIvaResponsible} tone="emerald" onToggle={() => toggleRutSwitch(tp.id, 'isIvaResponsible')} />
                    <RutSwitch label="Rete (07)" active={tp.isWithholdingAgent} tone="indigo" onToggle={() => toggleRutSwitch(tp.id, 'isWithholdingAgent')} />
                    <RutSwitch label="Autorret." active={tp.isSelfWithholding} tone="purple" onToggle={() => toggleRutSwitch(tp.id, 'isSelfWithholding')} />
                    <RutSwitch
                      label={tp.isInvoiceObligated ? 'Facturador (52)' : 'No Obligado -> Doc. Soporte'}
                      active={tp.isInvoiceObligated}
                      tone="sky"
                      onToggle={() => toggleRutSwitch(tp.id, 'isInvoiceObligated')}
                    />
                  </div>
                </td>
                <td className="px-3 py-2.5">
                  <div className="font-semibold text-foreground">{tp.creditDays} días</div>
                  <div className="font-mono text-[0.6875rem] text-muted-foreground">Cupo: ${formatNumber(tp.creditLimitCOP)} COP</div>
                </td>
                <td className="px-3 py-2.5">
                  {tp.isExogenaComplete ? (
                    <span className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" /> Ficha Exógena OK
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="size-3.5" aria-hidden="true" /> Ficha Incompleta Exógena
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <RecordLifecycleActions
                    recordLabel={tp.nameOrBusinessName}
                    recordKind="master"
                    isActive={tp.isActive}
                    hasHistory={tp.hasTransactions}
                    historyDetail="tiene facturas, pedidos u órdenes de compra asociadas"
                    onEdit={() => setEditing(tp)}
                    onToggleActive={() =>
                      setThirdParties((prev) => prev.map((item) => (item.id === tp.id ? { ...item, isActive: !item.isActive } : item)))
                    }
                    onDelete={() => setThirdParties((prev) => prev.filter((item) => item.id !== tp.id))}
                    onAudit={(action, details) => audit(action, tp, details)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isCreateOpen && <NewThirdPartyModal onClose={() => setIsCreateOpen(false)} onCreate={handleCreate} existingDocuments={thirdParties.map((tp) => tp.documentNumber)} />}
      {editing && (
        <RecordEditModal
          title={`Editar tercero ${editing.documentNumber}`}
          initialValues={{
            documentNumber: `${editing.documentNumber}${editing.verificationDigit ? `-${editing.verificationDigit}` : ''}`,
            nameOrBusinessName: editing.nameOrBusinessName,
            tradeName: editing.tradeName ?? '',
            municipality: editing.municipality,
            taxClassification: editing.taxClassification,
            creditDays: String(editing.creditDays),
            creditLimitCOP: String(editing.creditLimitCOP),
          }}
          fields={[
            { name: 'documentNumber', label: 'Identificación', readOnly: true, hint: 'La identificación y su DV no se modifican; cree un nuevo tercero si fue digitada mal sin movimientos.' },
            { name: 'nameOrBusinessName', label: 'Razón social / nombre', required: true },
            { name: 'tradeName', label: 'Nombre comercial' },
            { name: 'municipality', label: 'Municipio (ICA)', required: true },
            { name: 'taxClassification', label: 'Clasificación RUT', type: 'select', options: TAX_CLASSIFICATIONS },
            { name: 'creditDays', label: 'Plazo (días)', type: 'number', min: 0, step: 1, required: true },
            { name: 'creditLimitCOP', label: 'Cupo de crédito (COP)', type: 'number', min: 0, step: 1000, required: true },
          ]}
          onClose={() => setEditing(null)}
          onSave={handleEdit}
        />
      )}
    </div>
  )
}

const SWITCH_TONES = {
  emerald: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  indigo: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  purple: 'bg-purple-500/10 text-purple-700 dark:text-purple-300',
  sky: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
} as const

function RutSwitch({ label, active, tone, onToggle }: { label: string; active: boolean; tone: keyof typeof SWITCH_TONES; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      onClick={onToggle}
      className={`rounded px-1.5 py-0.5 text-[0.625rem] font-medium transition-colors ${active ? SWITCH_TONES[tone] : 'bg-muted text-muted-foreground line-through'}`}
    >
      {label}
    </button>
  )
}

interface NewModalProps {
  onClose: () => void
  onCreate: (record: ThirdPartyRecord) => void
  existingDocuments: string[]
}

function NewThirdPartyModal({ onClose, onCreate, existingDocuments }: NewModalProps) {
  const [personType, setPersonType] = useState<ThirdPartyRecord['personType']>('Jurídica (NIT)')
  const [documentRaw, setDocumentRaw] = useState('')
  const [dvRaw, setDvRaw] = useState('')
  const [name, setName] = useState('')
  const [municipality, setMunicipality] = useState('Guaduas')
  const [classification, setClassification] = useState<string>(TAX_CLASSIFICATIONS[0])
  const [invoiceObligated, setInvoiceObligated] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const cleanDocument = documentRaw.replace(/\D/g, '')
  const expectedDv = cleanDocument.length >= 5 ? calculateDianDv(cleanDocument) : ''
  const requiresDv = personType === 'Jurídica (NIT)'

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (cleanDocument.length < 5) return setError('Ingrese una identificación válida (mínimo 5 dígitos).')
    if (existingDocuments.includes(cleanDocument)) return setError('Ya existe un tercero con esa identificación.')
    if (requiresDv && dvRaw.trim() !== expectedDv) {
      return setError(`Dígito de verificación inválido. Según Módulo 11 DIAN el DV del NIT ${cleanDocument} es ${expectedDv}.`)
    }
    if (!name.trim()) return setError('La razón social o nombre es obligatoria.')
    onCreate({
      id: `tp-${Date.now()}`,
      personType,
      documentNumber: cleanDocument,
      verificationDigit: requiresDv ? expectedDv : undefined,
      nameOrBusinessName: name.trim(),
      municipality: municipality.trim() || 'Guaduas',
      taxClassification: classification,
      isIvaResponsible: classification !== 'No responsable de IVA' && !classification.includes('Simple'),
      isWithholdingAgent: false,
      isSelfWithholding: false,
      isInvoiceObligated: invoiceObligated,
      creditDays: 0,
      creditLimitCOP: 0,
      isExogenaComplete: false,
      isActive: true,
      hasTransactions: false,
    })
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="new-third-party-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <h3 id="new-third-party-title" className="text-base font-bold text-foreground">Nuevo Tercero</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar nuevo tercero" className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tp-type" className="font-semibold">Tipo de persona *</label>
              <select id="tp-type" value={personType} onChange={(e) => setPersonType(e.target.value as ThirdPartyRecord['personType'])} className={SELECT_CLASS}>
                {PERSON_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tp-class" className="font-semibold">Clasificación RUT *</label>
              <select id="tp-class" value={classification} onChange={(e) => setClassification(e.target.value)} className={SELECT_CLASS}>
                {TAX_CLASSIFICATIONS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tp-doc" className="font-semibold">{requiresDv ? 'NIT (sin DV)' : 'Cédula'} *</label>
              <Input id="tp-doc" value={documentRaw} onChange={(e) => setDocumentRaw(e.target.value)} className="font-mono text-xs" inputMode="numeric" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tp-dv" className="font-semibold">DV{requiresDv ? ' *' : ''}</label>
              <Input id="tp-dv" value={dvRaw} onChange={(e) => setDvRaw(e.target.value)} maxLength={1} disabled={!requiresDv} className="font-mono text-xs" inputMode="numeric" />
            </div>
          </div>
          {requiresDv && expectedDv && (
            <p className="flex items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
              DV calculado (Módulo 11 DIAN): <strong className="font-mono text-foreground">{expectedDv}</strong>
              {dvRaw && (dvRaw === expectedDv ? <span className="text-emerald-600">· coincide</span> : <span className="text-rose-600">· no coincide</span>)}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tp-name" className="font-semibold">Razón social / nombre *</label>
            <Input id="tp-name" value={name} onChange={(e) => setName(e.target.value)} className="text-xs" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tp-muni" className="font-semibold">Municipio (ICA)</label>
              <Input id="tp-muni" value={municipality} onChange={(e) => setMunicipality(e.target.value)} className="text-xs" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tp-invoice" className="font-semibold">Obligado a facturar</label>
              <select id="tp-invoice" value={invoiceObligated ? 'si' : 'no'} onChange={(e) => setInvoiceObligated(e.target.value === 'si')} className={SELECT_CLASS}>
                <option value="si">Sí (Facturador 52)</option>
                <option value="no">No → Documento Soporte</option>
              </select>
            </div>
          </div>
          {error && <p role="alert" className="rounded-md border border-rose-500/30 bg-rose-500/10 p-2 text-rose-700 dark:text-rose-300">{error}</p>}
          <div className="mt-1 flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancelar</Button>
            <Button type="submit" size="sm" className="font-semibold">Guardar Tercero</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

