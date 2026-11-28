'use client'

import { useState } from 'react'
import { Building2, MonitorSmartphone, Plus, Warehouse as WarehouseIcon, X } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RecordEditModal } from '../shared/record-edit-modal'
import { RecordLifecycleActions } from '../shared/record-lifecycle-actions'

export type CatalogEntityKind = 'Sede' | 'Bodega' | 'Centro de Costos' | 'Caja POS'

export interface OrgCatalogRecord {
  id: string
  kind: CatalogEntityKind
  code: string
  name: string
  branch: string
  pucOrDetail: string
  isActive: boolean
  hasTransactions: boolean
}

const INITIAL_ORG_CATALOG: OrgCatalogRecord[] = [
  {
    id: 'org-sede-1',
    kind: 'Sede',
    code: 'SED-01',
    name: 'Planta Principal Guaduas',
    branch: 'CR 5 # 6-107 Brr La Machuca, Guaduas',
    pucOrDetail: 'CIIU 3290 · Fabricación de velas y cirios',
    isActive: true,
    hasTransactions: true,
  },
  {
    id: 'org-bod-mp',
    kind: 'Bodega',
    code: 'BOD-MP-01',
    name: 'Bodega Materias Primas (Parafina / Estearina)',
    branch: 'Planta Principal Guaduas',
    pucOrDetail: 'PUC 140501 · Control PEPS',
    isActive: true,
    hasTransactions: true,
  },
  {
    id: 'org-bod-pt',
    kind: 'Bodega',
    code: 'BOD-PT-01',
    name: 'Bodega Producto Terminado y Despachos',
    branch: 'Planta Principal Guaduas',
    pucOrDetail: 'PUC 143005 · Despacho nacional',
    isActive: true,
    hasTransactions: true,
  },
  {
    id: 'org-cc-100',
    kind: 'Centro de Costos',
    code: 'CC-100',
    name: 'Producción - Planta (MOD)',
    branch: 'Planta Principal Guaduas',
    pucOrDetail: 'PUC 720501 / 720568',
    isActive: true,
    hasTransactions: true,
  },
  {
    id: 'org-cc-300',
    kind: 'Centro de Costos',
    code: 'CC-300',
    name: 'Logística y Mantenimiento (CIF)',
    branch: 'Planta Principal Guaduas',
    pucOrDetail: 'PUC 730501 / 730568',
    isActive: true,
    hasTransactions: true,
  },
  {
    id: 'org-pos-01',
    kind: 'Caja POS',
    code: 'POS-01',
    name: 'Caja Mostrador Principal Guaduas',
    branch: 'Planta Principal Guaduas',
    pucOrDetail: 'Prefijo POS · Res. 187640003310',
    isActive: true,
    hasTransactions: true,
  },
]

const KIND_OPTIONS: readonly CatalogEntityKind[] = ['Sede', 'Bodega', 'Centro de Costos', 'Caja POS']
const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-xs text-foreground focus-visible:ring-1 focus-visible:ring-ring'

interface Props {
  onAuditEvent: (event: { action: string; entityId: string; details: string }) => void
}

/**
 * Maestro de Sedes, Bodegas, Centros de Costo y Cajas POS (Directriz 2).
 * Incluye Crear, Modificar, Desactivar/Activar y Eliminar condicional.
 */
export function BranchesWarehousesTab({ onAuditEvent }: Props) {
  const [records, setRecords] = useState<OrgCatalogRecord[]>(INITIAL_ORG_CATALOG)
  const [filterKind, setFilterKind] = useState<'ALL' | CatalogEntityKind>('ALL')
  const [editing, setEditing] = useState<OrgCatalogRecord | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  const [newKind, setNewKind] = useState<CatalogEntityKind>('Bodega')
  const [newCode, setNewCode] = useState('')
  const [newName, setNewName] = useState('')
  const [newBranch, setNewBranch] = useState('Planta Principal Guaduas')
  const [newDetail, setNewDetail] = useState('')

  const visible = filterKind === 'ALL' ? records : records.filter((r) => r.kind === filterKind)

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!newCode.trim() || !newName.trim()) return
    const item: OrgCatalogRecord = {
      id: `org-${Date.now()}`,
      kind: newKind,
      code: newCode.trim().toUpperCase(),
      name: newName.trim(),
      branch: newBranch.trim() || 'Planta Principal Guaduas',
      pucOrDetail: newDetail.trim() || 'Sin cuenta PUC asignada',
      isActive: true,
      hasTransactions: false,
    }
    setRecords((prev) => [item, ...prev])
    onAuditEvent({
      action: 'ORG_CATALOG_CREATED',
      entityId: item.id,
      details: `${item.kind} "${item.code} - ${item.name}" registrada.`,
    })
    toast.success(`${item.kind} ${item.code} creada correctamente.`)
    setNewCode('')
    setNewName('')
    setNewDetail('')
    setIsCreateOpen(false)
  }

  return (
    <section aria-label="Sedes, Bodegas, Centros de Costo y Cajas POS" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', ...KIND_OPTIONS] as const).map((kind) => (
            <Button
              key={kind}
              type="button"
              size="sm"
              variant={filterKind === kind ? 'default' : 'outline'}
              onClick={() => setFilterKind(kind)}
              className="h-8 text-xs"
            >
              {kind === 'ALL' ? `Todos (${records.length})` : kind}
            </Button>
          ))}
        </div>
        <Button type="button" size="sm" className="gap-1.5 text-xs font-semibold" onClick={() => setIsCreateOpen(true)}>
          <Plus className="size-3.5" aria-hidden="true" />
          Nuevo Registro Maestro
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted/60 uppercase tracking-wider text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2.5">Tipo</th>
              <th scope="col" className="px-3 py-2.5">Código</th>
              <th scope="col" className="px-3 py-2.5">Nombre / Descripción</th>
              <th scope="col" className="px-3 py-2.5">Sede / Ubicación</th>
              <th scope="col" className="px-3 py-2.5">PUC / Parámetro Asociado</th>
              <th scope="col" className="px-3 py-2.5">Estado</th>
              <th scope="col" className="px-3 py-2.5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {visible.map((rec) => (
              <tr key={rec.id} className={`hover:bg-muted/30 ${rec.isActive ? '' : 'opacity-60'}`}>
                <td className="px-3 py-2.5">
                  <Badge variant="outline" className="gap-1 text-[0.6875rem]">
                    {rec.kind === 'Sede' && <Building2 className="size-3" aria-hidden="true" />}
                    {rec.kind === 'Bodega' && <WarehouseIcon className="size-3" aria-hidden="true" />}
                    {rec.kind === 'Caja POS' && <MonitorSmartphone className="size-3" aria-hidden="true" />}
                    {rec.kind}
                  </Badge>
                </td>
                <td className="px-3 py-2.5 font-mono font-bold text-foreground">{rec.code}</td>
                <td className="px-3 py-2.5 font-semibold text-foreground">{rec.name}</td>
                <td className="px-3 py-2.5 text-muted-foreground">{rec.branch}</td>
                <td className="px-3 py-2.5 font-mono text-[0.6875rem] text-muted-foreground">{rec.pucOrDetail}</td>
                <td className="px-3 py-2.5">
                  <Badge variant={rec.isActive ? 'success' : 'muted'} className="text-[0.6875rem]">
                    {rec.isActive ? 'Activo' : 'Inactivo'}
                  </Badge>
                </td>
                <td className="px-3 py-2.5">
                  <RecordLifecycleActions
                    recordLabel={`${rec.kind} ${rec.code}`}
                    recordKind="master"
                    isActive={rec.isActive}
                    hasHistory={rec.hasTransactions}
                    historyDetail="tiene lotes, movimientos, tickets o colaboradores asociados"
                    onEdit={() => setEditing(rec)}
                    onToggleActive={() =>
                      setRecords((prev) =>
                        prev.map((item) => (item.id === rec.id ? { ...item, isActive: !item.isActive } : item)),
                      )
                    }
                    onDelete={() => setRecords((prev) => prev.filter((item) => item.id !== rec.id))}
                    onAudit={(action, details) =>
                      onAuditEvent({ action, entityId: rec.id, details: `${rec.code}: ${details}` })
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <RecordEditModal
          title={`Editar ${editing.kind} ${editing.code}`}
          initialValues={{
            code: editing.code,
            name: editing.name,
            branch: editing.branch,
            pucOrDetail: editing.pucOrDetail,
          }}
          fields={[
            { name: 'code', label: 'Código', readOnly: true },
            { name: 'name', label: 'Nombre / Descripción', required: true },
            { name: 'branch', label: 'Sede / Dirección', required: true },
            { name: 'pucOrDetail', label: 'Cuenta PUC o Prefijo Asociado', required: true },
          ]}
          onClose={() => setEditing(null)}
          onSave={(values) => {
            setRecords((prev) =>
              prev.map((item) =>
                item.id === editing.id
                  ? {
                      ...item,
                      name: values.name.trim(),
                      branch: values.branch.trim(),
                      pucOrDetail: values.pucOrDetail.trim(),
                    }
                  : item,
              ),
            )
            onAuditEvent({
              action: 'ORG_CATALOG_UPDATED',
              entityId: editing.id,
              details: `${editing.kind} ${editing.code} actualizada.`,
            })
            toast.success(`${editing.code} actualizada correctamente.`)
            setEditing(null)
          }}
        />
      )}

      {isCreateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-org-catalog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="w-full max-w-md rounded-xl border bg-card p-6 text-xs shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 id="new-org-catalog-title" className="text-base font-bold text-foreground">
                Nuevo Registro (Sede / Bodega / CC / Caja POS)
              </h3>
              <button type="button" onClick={() => setIsCreateOpen(false)} aria-label="Cerrar" className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="org-kind" className="font-semibold">Tipo *</label>
                <select id="org-kind" value={newKind} onChange={(e) => setNewKind(e.target.value as CatalogEntityKind)} className={SELECT_CLASS}>
                  {KIND_OPTIONS.map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="org-code" className="font-semibold">Código único *</label>
                <Input id="org-code" required value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="Ej. BOD-INS-02 / POS-02" className="font-mono text-xs" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="org-name" className="font-semibold">Nombre *</label>
                <Input id="org-name" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ej. Bodega Insumos y Empaques" className="text-xs" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="org-branch" className="font-semibold">Sede *</label>
                <Input id="org-branch" required value={newBranch} onChange={(e) => setNewBranch(e.target.value)} className="text-xs" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="org-detail" className="font-semibold">Cuenta PUC / Prefijo</label>
                <Input id="org-detail" value={newDetail} onChange={(e) => setNewDetail(e.target.value)} placeholder="Ej. PUC 145525 / Prefijo POS" className="font-mono text-xs" />
              </div>
              <div className="mt-1 flex justify-end gap-2 border-t pt-4">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)}>Cancelar</Button>
                <Button type="submit" size="sm" className="font-semibold">Guardar Registro</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}

