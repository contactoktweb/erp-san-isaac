'use client'

import { useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  Boxes,
  CheckCircle2,
  DollarSign,
  Download,
  Filter,
  History,
  Layers,
  PackagePlus,
  PlusCircle,
  Scale,
  Search,
  Sparkles,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { InventoryItem } from '@/database/schemas'
import { formatCurrency, formatDate, formatNumber } from '@/lib/config'
import {
  createInventoryMovementAction,
  createProductAction,
} from '@/modules/inventory/actions/inventory-actions'

interface Props {
  items: InventoryItem[]
}

type TabType = 'existencias' | 'kardex' | 'movimiento' | 'catalogo'

export function InventoryComplexView({ items: initialItems }: Props) {
  const [items, setItems] = useState<InventoryItem[]>(initialItems)
  const [activeTab, setActiveTab] = useState<TabType>('existencias')
  const [selectedValuationMethod, setSelectedValuationMethod] = useState<'PEPS' | 'Promedio Ponderado'>('PEPS')
  const [selectedMovementConcept, setSelectedMovementConcept] = useState<string>('Ajustes')
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')

  // Estado de feedback para acciones
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Resumen global
  const totalBaseUnits = items.reduce((acc, it) => acc + it.currentStock, 0)
  const totalInventoryValue = items.reduce((acc, it) => acc + it.currentStock * it.unitCostCOP, 0)
  const wipCount = items.filter((it) => it.category === 'Producto en proceso').length
  const criticalStockCount = items.filter((it) => it.currentStock <= it.minimumStock).length

  // Filtrado de items
  const filteredItems = items.filter((it) => {
    const matchesSearch =
      it.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      it.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      it.batchNumber.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = categoryFilter === 'ALL' || it.category === categoryFilter
    return matchesSearch && matchesCategory
  })

  // Generador de registros de demostración para el Kardex según método
  const kardexRows = [
    {
      date: '2026-03-01T08:00:00.000Z',
      doc: 'FAC-PROV-9012',
      concept: 'Compra de materia prima (Lote Antiguo)',
      sku: 'MP-PAR-001',
      name: 'Parafina Semi-refinada 58/60',
      batch: 'LOT-MP-2026-042',
      inQty: 3000,
      outQty: 0,
      unitCost: 9600,
      balanceQty: 3000,
      totalCost: 28800000,
      pucAccount: '140501 - Inventario MP',
    },
    {
      date: '2026-03-02T09:15:00.000Z',
      doc: 'FAC-PROV-9045',
      concept: 'Compra de materia prima (Lote Nuevo)',
      sku: 'MP-PAR-001',
      name: 'Parafina Semi-refinada 58/60',
      batch: 'LOT-MP-2026-048',
      inQty: 2000,
      outQty: 0,
      unitCost: 10100,
      balanceQty: 5000,
      totalCost: 49000000,
      pucAccount: '140501 - Inventario MP',
    },
    {
      date: '2026-03-03T10:30:00.000Z',
      doc: 'OP-2026-081',
      concept: `Consumo producción paila 01 (${selectedValuationMethod})`,
      sku: 'MP-PAR-001',
      name: 'Parafina Semi-refinada 58/60',
      batch: selectedValuationMethod === 'PEPS' ? 'LOT-MP-2026-042' : 'POOL-PONDERADO',
      inQty: 0,
      outQty: 500,
      unitCost: selectedValuationMethod === 'PEPS' ? 9600 : 9800,
      balanceQty: 4500,
      totalCost: selectedValuationMethod === 'PEPS' ? 44200000 : 44100000,
      pucAccount: '141001 - Productos en Proceso',
    },
    {
      date: '2026-03-04T14:00:00.000Z',
      doc: 'OP-2026-081',
      concept: 'Ingreso producto terminado a bodega',
      sku: 'PT-VEL-3D',
      name: 'Velón Votivo Blanco 3 Días',
      batch: 'LOT-PT-2026-104',
      inQty: 1820,
      outQty: 0,
      unitCost: 4150,
      balanceQty: 1820,
      totalCost: 7553000,
      pucAccount: '143005 - Producto Terminado',
    },
    {
      date: '2026-03-05T09:15:00.000Z',
      doc: 'REM-2026-034',
      concept: 'Despacho pedido cliente (PEPS)',
      sku: 'PT-VEL-3D',
      name: 'Velón Votivo Blanco 3 Días',
      batch: 'LOT-PT-2026-104',
      inQty: 0,
      outQty: 120,
      unitCost: 4150,
      balanceQty: 1700,
      totalCost: 7055000,
      pucAccount: '612095 - Costo de Ventas',
    },
    {
      date: '2026-03-06T16:00:00.000Z',
      doc: 'AJU-INV-004',
      concept: 'Ajuste merma fundición',
      sku: 'MP-PAR-001',
      name: 'Parafina Semi-refinada 58/60',
      batch: 'LOT-MP-2026-042',
      inQty: 0,
      outQty: 15,
      unitCost: 9800,
      balanceQty: 4485,
      totalCost: 43953000,
      pucAccount: '710501 - Costos de Producción',
    },
  ]

  const handleCreateMovement = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    setFeedback(null)

    const formElement = e.currentTarget
    const formData = new FormData(formElement)
    const type = formData.get('type') as string
    const productId = formData.get('productId') as string
    const quantity = Number(formData.get('quantity') || 0)

    const result = await createInventoryMovementAction(formData)

    setIsSubmitting(false)
    if (result.success) {
      setItems((prev) =>
        prev.map((it) => {
          if (it.id !== productId) return it
          const delta = type === 'SALIDA' ? -quantity : type === 'ENTRADA' ? quantity : 0
          return {
            ...it,
            currentStock: Math.max(0, it.currentStock + delta),
          }
        })
      )
      setFeedback({ type: 'success', text: result.message })
      formElement.reset()
    } else {
      setFeedback({ type: 'error', text: result.message })
    }
  }

  const handleCreateProduct = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    setFeedback(null)

    const formElement = e.currentTarget
    const formData = new FormData(formElement)
    const sku = (formData.get('sku') as string)?.trim().toUpperCase()
    const name = (formData.get('name') as string)?.trim()
    const rawCat = formData.get('category') as string
    const baseUnit = (formData.get('baseUnit') as string)?.trim() || 'unidad'
    const minimumStock = Number(formData.get('minimumStock') || 0)
    const commercialPresentation = (formData.get('commercialPresentation') as string)?.trim() || 'Unidad'
    const baseUnitEquivalent = Number(formData.get('baseUnitEquivalent') || 1)
    const pucAccount = (formData.get('pucAccount') as string)?.trim() || '143005 - Producto Terminado'

    const result = await createProductAction(formData)

    setIsSubmitting(false)
    if (result.success) {
      const catMap: Record<string, InventoryItem['category']> = {
        PRODUCTO_TERMINADO: 'Producto terminado',
        PRODUCTO_EN_PROCESO: 'Producto en proceso',
        MATERIA_PRIMA: 'Materia prima',
        INSUMO: 'Insumo',
      }
      const newProduct: InventoryItem = {
        id: `inv-${Date.now()}`,
        sku,
        name,
        category: catMap[rawCat] || 'Producto terminado',
        baseUnit,
        commercialPresentation,
        baseUnitEquivalent,
        batchNumber: `LOT-INI-${new Date().getFullYear()}`,
        productionDate: new Date().toISOString(),
        currentStock: 0,
        minimumStock,
        warehouseLocation: 'Bodega Principal Planta Guaduas',
        unitCostCOP: 0,
        pucAccount,
      }
      setItems((prev) => [newProduct, ...prev])
      setFeedback({ type: 'success', text: result.message })
      formElement.reset()
    } else {
      setFeedback({ type: 'error', text: result.message })
    }
  }

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6 bg-background">
      {/* Selector de Pestañas Principales Fase 3 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'existencias' ? 'default' : 'outline'}
            onClick={() => setActiveTab('existencias')}
            className="text-xs gap-1.5"
          >
            <Boxes className="size-3.5" />
            Existencias por Lote ({items.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'kardex' ? 'default' : 'outline'}
            onClick={() => setActiveTab('kardex')}
            className="text-xs gap-1.5"
          >
            <History className="size-3.5" />
            Kardex y Valoración PEPS
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'movimiento' ? 'default' : 'outline'}
            onClick={() => setActiveTab('movimiento')}
            className="text-xs gap-1.5"
          >
            <ArrowRightLeft className="size-3.5" />
            Registrar Movimiento / Ajuste
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'catalogo' ? 'default' : 'outline'}
            onClick={() => setActiveTab('catalogo')}
            className="text-xs gap-1.5"
          >
            <PackagePlus className="size-3.5" />
            Catálogo y Presentaciones
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs font-mono">
            Valoración Total: {formatCurrency(totalInventoryValue)}
          </Badge>
        </div>
      </div>

      {/* Banner de Feedback */}
      {feedback && (
        <div
          className={`rounded-lg border p-3.5 text-xs flex items-center justify-between ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/20 dark:text-emerald-200'
              : 'border-rose-500/30 bg-rose-50 text-rose-900 dark:bg-rose-950/20 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="size-4 text-rose-600 dark:text-rose-400" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline hover:opacity-80"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* PESTAÑA 1: EXISTENCIAS POR LOTE */}
      {activeTab === 'existencias' && (
        <div className="flex flex-col gap-6">
          {/* Barra de Métricas y Controles */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border bg-muted/20 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {/* Control 1: Método Activo */}
            <div className="flex flex-col gap-1.5 rounded-lg border bg-background p-3">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Scale className="size-3.5 text-muted-foreground" />
                Método de Valoración Activo:
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedValuationMethod('PEPS')}
                  className={`flex-1 rounded px-2 py-1 text-xs font-semibold transition-colors ${
                    selectedValuationMethod === 'PEPS'
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  PEPS (FIFO)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedValuationMethod('Promedio Ponderado')}
                  className={`flex-1 rounded px-2 py-1 text-xs font-semibold transition-colors ${
                    selectedValuationMethod === 'Promedio Ponderado'
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  Prom. Ponderado
                </button>
              </div>
              <span className="text-[0.625rem] text-muted-foreground">Unificado con Kardex y REP-INV-02</span>
            </div>

            {/* Control 2: Concepto Contable */}
            <div className="flex flex-col gap-1.5 rounded-lg border bg-background p-3">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <ArrowRightLeft className="size-3.5 text-muted-foreground" />
                Concepto Contable y Tributario:
              </label>
              <select
                value={selectedMovementConcept}
                onChange={(e) => setSelectedMovementConcept(e.target.value)}
                className="w-full rounded border bg-background px-2 py-1 text-xs font-medium text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value="Ajustes">1. Ajustes de inventario</option>
                <option value="Devoluciones">2. Devoluciones en compras/ventas</option>
                <option value="Pérdidas">3. Pérdidas operativas</option>
                <option value="Desperdicios">4. Desperdicios de fundición/merma</option>
                <option value="Bajas">5. Bajas de inventario</option>
                <option value="Traslados">6. Traslados entre bodegas</option>
                <option value="Costo de ventas">7. Costo de ventas (Cuenta 6120)</option>
              </select>
              <span className="text-[0.625rem] text-muted-foreground">Afecta automáticamente cuentas PUC</span>
            </div>

            {/* Métrica 3: Productos en Proceso */}
            <div className="flex items-center gap-3 rounded-lg border bg-background p-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Layers className="size-4" />
              </div>
              <div>
                <div className="text-[0.6875rem] font-medium text-muted-foreground">En Proceso (PUC 1410)</div>
                <div className="text-base font-bold text-foreground">{wipCount} lotes / pailas</div>
              </div>
            </div>

            {/* Métrica 4: Semáforo de Stock Mínimo */}
            <div className="flex items-center gap-3 rounded-lg border bg-background p-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <AlertCircle className="size-4" />
              </div>
              <div>
                <div className="text-[0.6875rem] font-medium text-muted-foreground">Stock Crítico / Reabastecer</div>
                <div className="text-base font-bold text-rose-600 dark:text-rose-400">{criticalStockCount} referencias</div>
              </div>
            </div>
          </div>

          {/* Filtros de Búsqueda y Categoría */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Buscar por nombre, SKU o número de lote..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border bg-background pl-9 pr-3 py-1.5 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="size-3.5 text-muted-foreground" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-md border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value="ALL">Todas las Categorías</option>
                <option value="Materia prima">Materia prima</option>
                <option value="Insumo">Insumo</option>
                <option value="Producto en proceso">Producto en proceso (1410)</option>
                <option value="Producto terminado">Producto terminado (1430)</option>
              </select>
            </div>
          </div>

          {/* Tabla Principal con Vista Dual y Semáforo */}
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-muted/50 text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2.5">SKU / Artículo</th>
                  <th scope="col" className="px-3 py-2.5">Categoría / Cuenta PUC</th>
                  <th scope="col" className="px-3 py-2.5">Presentación Comercial</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Existencia (Unidad Base)</th>
                  <th scope="col" className="px-3 py-2.5">Equivalencia Dual Comercial</th>
                  <th scope="col" className="px-3 py-2.5 text-center">Semáforo Stock</th>
                  <th scope="col" className="px-3 py-2.5">Lote / F. Prod</th>
                  <th scope="col" className="px-3 py-2.5">Ubicación Bodega</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Costo Unitario ($)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredItems.map((it) => {
                  const commercialPacks = Math.floor(it.currentStock / it.baseUnitEquivalent)
                  const remainingLoose = it.currentStock % it.baseUnitEquivalent

                  const isCritical = it.currentStock <= it.minimumStock
                  const isWarning = !isCritical && it.currentStock <= it.minimumStock * 1.25

                  return (
                    <tr key={it.id} className="hover:bg-muted/30">
                      <td className="px-3 py-2.5 font-semibold text-foreground">
                        <div>{it.name}</div>
                        <div className="font-mono text-[0.6875rem] text-muted-foreground">{it.sku}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge
                          variant={
                            it.category === 'Producto en proceso'
                              ? 'warning'
                              : it.category === 'Producto terminado'
                              ? 'info'
                              : 'outline'
                          }
                          className="text-[0.6875rem]"
                        >
                          {it.category}
                        </Badge>
                        {it.pucAccount && (
                          <div className="font-mono text-[0.625rem] text-muted-foreground mt-0.5">{it.pucAccount}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {it.commercialPresentation}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-foreground">
                        {formatNumber(it.currentStock)} {it.baseUnit}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground font-mono">
                        <span className="font-semibold text-foreground">
                          {commercialPacks} empaque(s)
                        </span>
                        {remainingLoose > 0 && (
                          <span className="text-[0.6875rem] text-amber-700 dark:text-amber-300 ml-1">
                            + {remainingLoose} {it.baseUnit} sueltas
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {isCritical ? (
                          <span className="inline-flex items-center gap-1 rounded bg-rose-500/10 px-2 py-0.5 text-[0.6875rem] font-bold text-rose-600 dark:text-rose-400">
                            <span className="size-2 rounded-full bg-rose-500 animate-pulse" />
                            🔴 Crítico (Mín: {it.minimumStock})
                          </span>
                        ) : isWarning ? (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-[0.6875rem] font-bold text-amber-600 dark:text-amber-400">
                            <span className="size-2 rounded-full bg-amber-500" />
                            🟡 Próximo a Mínimo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-emerald-600 dark:text-emerald-400">
                            <span className="size-2 rounded-full bg-emerald-500" />
                            🟢 Óptimo
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono text-[0.6875rem] font-semibold text-foreground">{it.batchNumber}</div>
                        <div className="text-[0.625rem] text-muted-foreground">{formatDate(it.productionDate)}</div>
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">{it.warehouseLocation}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-foreground">
                        {formatCurrency(it.unitCostCOP)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PESTAÑA 2: KARDEX VALORIZADO PEPS / PROMEDIO PONDERADO */}
      {activeTab === 'kardex' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-500/20 bg-sky-50/50 p-3 text-xs text-sky-950 dark:bg-sky-950/20 dark:text-sky-200">
            <div className="max-w-3xl">
              <strong>Kardex Valorizado Multimétodo (Numerales 4 y 5):</strong> Registro cronológico continuo de movimientos de almacén. El método activo seleccionado actualmente es{' '}
              <strong className="underline">{selectedValuationMethod}</strong>. Las salidas se imputan automáticamente a la cuenta PUC correspondiente y descuentan lotes en orden cronológico estricto.
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border bg-background p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setSelectedValuationMethod('PEPS')}
                className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                  selectedValuationMethod === 'PEPS'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-muted'
                }`}
              >
                PEPS (FIFO)
              </button>
              <button
                type="button"
                onClick={() => setSelectedValuationMethod('Promedio Ponderado')}
                className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                  selectedValuationMethod === 'Promedio Ponderado'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-muted'
                }`}
              >
                Promedio Ponderado
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-muted/50 text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2.5">Fecha</th>
                  <th scope="col" className="px-3 py-2.5">Documento Ref.</th>
                  <th scope="col" className="px-3 py-2.5">Concepto Contable</th>
                  <th scope="col" className="px-3 py-2.5">Artículo / SKU</th>
                  <th scope="col" className="px-3 py-2.5">Lote Afectado</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Entradas</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Salidas</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Saldo (Uds)</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Costo Unitario ($)</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Saldo Valorizado ($)</th>
                  <th scope="col" className="px-3 py-2.5">Cuenta PUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {kardexRows.map((r, i) => (
                  <tr key={i} className="hover:bg-muted/30">
                    <td className="px-3 py-2 text-muted-foreground">{formatDate(r.date)}</td>
                    <td className="px-3 py-2 font-mono font-semibold text-foreground">{r.doc}</td>
                    <td className="px-3 py-2 text-foreground">{r.concept}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-foreground">{r.name}</div>
                      <div className="font-mono text-[0.625rem] text-muted-foreground">{r.sku}</div>
                    </td>
                    <td className="px-3 py-2 font-mono text-[0.6875rem] text-foreground">{r.batch}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {r.inQty > 0 ? `+${formatNumber(r.inQty)}` : '-'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                      {r.outQty > 0 ? `-${formatNumber(r.outQty)}` : '-'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-foreground">
                      {formatNumber(r.balanceQty)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                      {formatCurrency(r.unitCost)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-foreground">
                      {formatCurrency(r.totalCost)}
                    </td>
                    <td className="px-3 py-2 font-mono text-[0.625rem] text-muted-foreground">{r.pucAccount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PESTAÑA 3: FORMULARIO DE REGISTRO DE MOVIMIENTOS */}
      {activeTab === 'movimiento' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateMovement}
            className="lg:col-span-2 flex flex-col gap-4 rounded-xl border bg-card p-5"
          >
            <div className="border-b pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <ArrowRightLeft className="size-4 text-primary" />
                Registrar Movimiento de Inventario con Concepto PUC
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Las salidas aplican automáticamente el motor PEPS (FIFO) descontando existencias de los lotes más antiguos.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-semibold text-foreground block mb-1">Tipo de Movimiento *</label>
                <select
                  name="type"
                  required
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs text-foreground focus:ring-1 focus:ring-ring"
                >
                  <option value="ENTRADA">ENTRADA (Compra / Saldo inicial)</option>
                  <option value="SALIDA">SALIDA (Consumo producción / Venta PEPS)</option>
                  <option value="TRASLADO">TRASLADO (Entre bodegas Guaduas)</option>
                  <option value="AJUSTE">AJUSTE (Conteo físico / Merma)</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-foreground block mb-1">Concepto Contable y Tributario *</label>
                <select
                  name="concept"
                  required
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs text-foreground focus:ring-1 focus:ring-ring"
                >
                  <option value="COMPRA">1. Compra de materia prima / insumos</option>
                  <option value="CONSUMO_PRODUCCION">2. Consumo en producción (Traspaso a 1410)</option>
                  <option value="INGRESO_PRODUCCION">3. Ingreso producto terminado (Traspaso a 1430)</option>
                  <option value="AJUSTE">4. Ajuste por conteo físico en planta</option>
                  <option value="DESPERDICIO">5. Desperdicio térmico / Merma de paila</option>
                  <option value="DEVOLUCION">6. Devolución en compras / ventas</option>
                  <option value="PERDIDA">7. Pérdida operativa</option>
                  <option value="BAJA">8. Baja de inventario averiado</option>
                  <option value="TRASLADO">9. Traslado entre bodegas</option>
                  <option value="COSTO_VENTAS">10. Costo de ventas (Cuenta 6120)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="font-semibold text-foreground block mb-1">Producto / Referencia *</label>
                <select
                  name="productId"
                  required
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs text-foreground focus:ring-1 focus:ring-ring"
                >
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.sku} - {it.name} ({it.category}) | Stock actual: {it.currentStock} {it.baseUnit}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-foreground block mb-1">Cantidad a Mover (Unidad Base) *</label>
                <input
                  type="number"
                  name="quantity"
                  required
                  min="0.01"
                  step="any"
                  placeholder="Ej: 250"
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs text-foreground focus:ring-1 focus:ring-ring"
                />
              </div>

              <div>
                <label className="font-semibold text-foreground block mb-1">Costo Unitario COP *</label>
                <input
                  type="number"
                  name="unitCostCOP"
                  required
                  min="0"
                  placeholder="Ej: 9800"
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs text-foreground focus:ring-1 focus:ring-ring"
                />
              </div>

              <div>
                <label className="font-semibold text-foreground block mb-1">Código de Lote (Opcional en Salidas PEPS)</label>
                <input
                  type="text"
                  name="lotCode"
                  placeholder="Ej: LOT-MP-2026-042 (Auto en PEPS)"
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs text-foreground focus:ring-1 focus:ring-ring"
                />
              </div>

              <div>
                <label className="font-semibold text-foreground block mb-1">Cuenta Débito PUC (Opcional)</label>
                <input
                  type="text"
                  name="debitPucAccount"
                  placeholder="Ej: 140501 ó 710501"
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs text-foreground focus:ring-1 focus:ring-ring"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-semibold text-foreground block mb-1">Observaciones / Justificación</label>
                <textarea
                  name="notes"
                  rows={2}
                  placeholder="Detalles del movimiento, número de factura o acta de arqueo..."
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs text-foreground focus:ring-1 focus:ring-ring"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t">
              <Button type="submit" disabled={isSubmitting} size="sm" className="text-xs gap-1.5">
                <ArrowRightLeft className="size-3.5" />
                {isSubmitting ? 'Procesando...' : 'Guardar y Afectar Inventario'}
              </Button>
            </div>
          </form>

          {/* Tarjeta Informativa de Bodegas Guaduas */}
          <div className="flex flex-col gap-4 rounded-xl border bg-muted/20 p-5 text-xs">
            <h4 className="font-bold text-foreground flex items-center gap-2">
              <Boxes className="size-4 text-primary" />
              Bodegas de Planta Principal Guaduas
            </h4>
            <div className="flex flex-col gap-2.5">
              <div className="rounded-lg border bg-background p-3">
                <div className="font-semibold text-foreground">Bodega 1 - Materias Primas</div>
                <div className="text-muted-foreground mt-0.5">Parafinas Ecopetrol, ceras de soya y estearinas (PUC 1405).</div>
              </div>
              <div className="rounded-lg border bg-background p-3">
                <div className="font-semibold text-foreground">Bodega 2 - Insumos Menores y Químicos</div>
                <div className="text-muted-foreground mt-0.5">Pabilos trenzados, colorantes, aromas y empaque (PUC 1405).</div>
              </div>
              <div className="rounded-lg border bg-background p-3">
                <div className="font-semibold text-foreground">Área de Pailas y Fundición</div>
                <div className="text-muted-foreground mt-0.5">Mezclas en fundición térmica (PUC 1410 - En proceso).</div>
              </div>
              <div className="rounded-lg border bg-background p-3">
                <div className="font-semibold text-foreground">Bodega 3 - Despachos y PT</div>
                <div className="text-muted-foreground mt-0.5">Velones y cirios listos para alistamiento de pedidos (PUC 1430).</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 4: CATÁLOGO MAESTRO Y PRESENTACIONES */}
      {activeTab === 'catalogo' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateProduct}
            className="flex flex-col gap-4 rounded-xl border bg-card p-5"
          >
            <div className="border-b pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <PlusCircle className="size-4 text-primary" />
                Catalogar Nueva Referencia
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Define la unidad base (kg, unidad, metro) y la presentación comercial para sincronización de pedidos.
              </p>
            </div>

            <div className="flex flex-col gap-3 text-xs">
              <div>
                <label className="font-semibold text-foreground block mb-1">Código SKU *</label>
                <input
                  type="text"
                  name="sku"
                  required
                  placeholder="Ej: PT-VEL-9D"
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs font-mono uppercase focus:ring-1 focus:ring-ring"
                />
              </div>

              <div>
                <label className="font-semibold text-foreground block mb-1">Nombre del Producto / Materia Prima *</label>
                <input
                  type="text"
                  name="name"
                  required
                  placeholder="Ej: Velón Votivo 9 Días San Isaac"
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs focus:ring-1 focus:ring-ring"
                />
              </div>

              <div>
                <label className="font-semibold text-foreground block mb-1">Categoría Operativa *</label>
                <select
                  name="category"
                  required
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs focus:ring-1 focus:ring-ring"
                >
                  <option value="PRODUCTO_TERMINADO">Producto terminado (Velas/Cirios)</option>
                  <option value="PRODUCTO_EN_PROCESO">Producto en proceso (Pailas)</option>
                  <option value="MATERIA_PRIMA">Materia prima (Parafinas/Ceras)</option>
                  <option value="INSUMO">Insumo (Pabilos/Aromas/Cajas)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-foreground block mb-1">Unidad Base *</label>
                  <input
                    type="text"
                    name="baseUnit"
                    required
                    placeholder="kg, unidad, metro"
                    className="w-full rounded-md border bg-background px-3 py-2 text-xs focus:ring-1 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="font-semibold text-foreground block mb-1">Stock Mínimo *</label>
                  <input
                    type="number"
                    name="minimumStock"
                    required
                    min="0"
                    placeholder="Ej: 300"
                    className="w-full rounded-md border bg-background px-3 py-2 text-xs focus:ring-1 focus:ring-ring"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-foreground block mb-1">Presentación Comercial</label>
                <input
                  type="text"
                  name="commercialPresentation"
                  placeholder="Ej: Caja x 24 unidades"
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs focus:ring-1 focus:ring-ring"
                />
              </div>

              <div>
                <label className="font-semibold text-foreground block mb-1">Equivalencia a Unidad Base</label>
                <input
                  type="number"
                  name="baseUnitEquivalent"
                  min="1"
                  defaultValue="24"
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs focus:ring-1 focus:ring-ring"
                />
                <span className="text-[0.625rem] text-muted-foreground mt-0.5 block">
                  Ej: 1 caja equivale a 24 unidades base.
                </span>
              </div>

              <div>
                <label className="font-semibold text-foreground block mb-1">Cuenta PUC Asociada</label>
                <input
                  type="text"
                  name="pucAccount"
                  placeholder="Ej: 143005 - Producto Terminado"
                  className="w-full rounded-md border bg-background px-3 py-2 text-xs font-mono focus:ring-1 focus:ring-ring"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isWebVisible"
                  name="isWebVisible"
                  className="size-4 rounded border-border accent-primary"
                />
                <label htmlFor="isWebVisible" className="font-medium text-foreground cursor-pointer">
                  Visible en Tienda Web (Venta directa al detal)
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t">
              <Button type="submit" disabled={isSubmitting} size="sm" className="text-xs gap-1.5">
                <PackagePlus className="size-3.5" />
                {isSubmitting ? 'Guardando...' : 'Crear Producto'}
              </Button>
            </div>
          </form>

          {/* Tabla de Catálogo Existente */}
          <div className="lg:col-span-2 overflow-x-auto rounded-xl border bg-card">
            <div className="p-4 border-b flex items-center justify-between">
              <div>
                <h4 className="font-bold text-foreground text-sm">Catálogo Maestro Unificado</h4>
                <p className="text-xs text-muted-foreground">Conversión automática entre unidades base y embalajes comerciales.</p>
              </div>
              <Badge variant="outline" className="text-xs">{items.length} productos</Badge>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-muted/50 text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2.5">SKU / Producto</th>
                  <th scope="col" className="px-3 py-2.5">Categoría</th>
                  <th scope="col" className="px-3 py-2.5">Unidad Base</th>
                  <th scope="col" className="px-3 py-2.5">Presentación Comercial</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Factor Conv.</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Stock Mínimo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {items.map((it) => (
                  <tr key={it.id} className="hover:bg-muted/30">
                    <td className="px-3 py-2">
                      <div className="font-semibold text-foreground">{it.name}</div>
                      <div className="font-mono text-[0.625rem] text-muted-foreground">{it.sku}</div>
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant="outline" className="text-[0.625rem]">{it.category}</Badge>
                    </td>
                    <td className="px-3 py-2 font-mono font-medium text-foreground">{it.baseUnit}</td>
                    <td className="px-3 py-2 text-muted-foreground">{it.commercialPresentation}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-foreground">
                      1 pqt = {it.baseUnitEquivalent} {it.baseUnit}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                      {it.minimumStock} {it.baseUnit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
