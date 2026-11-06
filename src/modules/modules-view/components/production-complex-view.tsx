'use client'

import { useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  DollarSign,
  Factory,
  Layers,
  Percent,
  Play,
  PlusCircle,
  Sliders,
  Sparkles,
  Warehouse,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { ProductionOrder } from '@/database/schemas'
import { formatCurrency, formatDate, formatNumber } from '@/lib/config'
import {
  createProductionOrderAction,
  updateProductionOrderStatusAction,
} from '@/modules/production/actions/production-actions'

interface Props {
  orders: ProductionOrder[]
}

type TabType = 'orders' | 'formulas' | 'costSheet'

export function ProductionComplexView({ orders: initialOrders }: Props) {
  const [activeTab, setActiveTab] = useState<TabType>('orders')
  const [orders, setOrders] = useState<ProductionOrder[]>(initialOrders)
  const [showNewOrderForm, setShowNewOrderForm] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Estado del simulador dinámico de precios (Panel C)
  const [targetMarginDetal, setTargetMarginDetal] = useState<number>(60)
  const [targetMarginMayoreo, setTargetMarginMayoreo] = useState<number>(35)
  const [targetMarginDistribuidor, setTargetMarginDistribuidor] = useState<number>(20)

  // Costos estándar parametrizados de la Ficha Técnica Maestra (Velón Votivo 3 Días)
  const rawMaterialsSubtotal = 2840 // COP
  const modSubtotal = 650 // COP
  const cifSubtotal = 460 // COP
  const totalUnitCost = rawMaterialsSubtotal + modSubtotal + cifSubtotal // 3.950 COP

  const minAcceptableMargin = 15 // Margen mínimo rentable

  const calculateSuggestedPrice = (margin: number) => {
    if (margin >= 100) return totalUnitCost
    return Math.round(totalUnitCost / (1 - margin / 100))
  }

  // Fichas Maestras Versionadas (Numeral 4 de requerimientos)
  const masterFormulas = [
    {
      code: 'FORM-V3D-REF',
      version: 'v1.0 Oficial',
      name: 'Velón Votivo Blanco 3 Días San Isaac',
      category: 'Velones Votivos',
      batchStandardUnits: 2400,
      rawMaterialSubtotal: 2840,
      modPerUnit: 650,
      cifPerUnit: 460,
      unitCostTotal: 3950,
      ingredients: [
        { material: 'Parafina Semi-refinada 58/60 Ecopetrol', sku: 'MP-PAR-001', qty: '0.145 kg', waste: '3.0%', cost: 1421 },
        { material: 'Estearina Vegetal Triple Prensado', sku: 'MP-EST-001', qty: '0.018 kg', waste: '2.0%', cost: 184 },
        { material: 'Pabilo Trenzado Algodón #18', sku: 'INS-PAB-018', qty: '0.12 m', waste: '1.0%', cost: 26 },
        { material: 'Caja Cartón Microcorrugado x 24', sku: 'INS-EMP-CAJA', qty: '0.042 ud', waste: '0.5%', cost: 50 },
      ],
    },
    {
      code: 'FORM-CIR-PAS-60',
      version: 'v1.2 Litúrgica',
      name: 'Cirio Pascual Consagrado 12x60 cm Decorado',
      category: 'Cirios Pascuales',
      batchStandardUnits: 150,
      rawMaterialSubtotal: 68000,
      modPerUnit: 2800,
      cifPerUnit: 1900,
      unitCostTotal: 72700,
      ingredients: [
        { material: 'Parafina Totalmente Refinada 60/62', sku: 'MP-PAR-002', qty: '4.200 kg', waste: '4.0%', cost: 52080 },
        { material: 'Cera de Soya Bajo Punto Fusión', sku: 'MP-SOY-001', qty: '0.600 kg', waste: '2.0%', cost: 9900 },
        { material: 'Estearina Vegetal Triple Prensado', sku: 'MP-EST-001', qty: '0.800 kg', waste: '2.5%', cost: 8160 },
        { material: 'Pabilo Trenzado Calibre 24', sku: 'MP-PAB-001', qty: '0.80 m', waste: '1.5%', cost: 144 },
      ],
    },
    {
      code: 'FORM-VLT-TRAD',
      version: 'v1.0 Producción Continua',
      name: 'Vela Litúrgica Tradicional Blanca Paquete x 12',
      category: 'Velas en Paquete',
      batchStandardUnits: 4000,
      rawMaterialSubtotal: 390,
      modPerUnit: 280,
      cifPerUnit: 180,
      unitCostTotal: 850,
      ingredients: [
        { material: 'Parafina Semi-refinada 58/60', sku: 'MP-PAR-001', qty: '0.038 kg', waste: '3.5%', cost: 372 },
        { material: 'Estearina Vegetal', sku: 'MP-EST-001', qty: '0.005 kg', waste: '2.0%', cost: 51 },
        { material: 'Pabilo Trenzado #18', sku: 'INS-PAB-018', qty: '0.08 m', waste: '1.0%', cost: 18 },
      ],
    },
    {
      code: 'FORM-V7P-MULT',
      version: 'v1.1 Colores Especiales',
      name: 'Velón 7 Potencias Multicolor 15 cm',
      category: 'Velones Esotéricos / Devocionales',
      batchStandardUnits: 1000,
      rawMaterialSubtotal: 3600,
      modPerUnit: 950,
      cifPerUnit: 650,
      unitCostTotal: 5200,
      ingredients: [
        { material: 'Parafina Semi-refinada 58/60', sku: 'MP-PAR-001', qty: '0.210 kg', waste: '3.0%', cost: 2058 },
        { material: 'Estearina Vegetal', sku: 'MP-EST-001', qty: '0.040 kg', waste: '2.0%', cost: 408 },
        { material: 'Colorante Rojo Óxido', sku: 'INS-COL-001', qty: '0.003 kg', waste: '0.5%', cost: 255 },
        { material: 'Pabilo Trenzado #18', sku: 'INS-PAB-018', qty: '0.15 m', waste: '1.0%', cost: 33 },
      ],
    },
  ]

  const handleCreateOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    setFeedback(null)

    const formElement = e.currentTarget
    const formData = new FormData(formElement)
    const productName = (formData.get('productName') as string)?.trim()
    const formulaCode = (formData.get('formulaCode') as string)?.trim().toUpperCase()
    const plannedQuantity = Number(formData.get('plannedQuantity') || 0)
    const targetBatch = (formData.get('targetBatch') as string)?.trim().toUpperCase()
    const estimatedCostCOP = Number(formData.get('estimatedCostCOP') || 0)

    const result = await createProductionOrderAction(formData)

    setIsSubmitting(false)
    if (result.success) {
      const createdOrderNumber =
        (result.data as { orderNumber?: string } | undefined)?.orderNumber ??
        `OP-2026-${Math.floor(100 + Math.random() * 900)}`

      const newOrder: ProductionOrder = {
        id: `ord-${Date.now()}`,
        orderNumber: createdOrderNumber,
        productName,
        formulaCode,
        plannedQuantity,
        producedQuantity: 0,
        wasteKg: 0,
        targetBatch,
        startDate: new Date().toISOString(),
        status: 'Programada',
        estimatedCostCOP,
        accountingStatus: 'Programada',
      }

      setOrders((prev) => [newOrder, ...prev])
      setFeedback({ type: 'success', text: result.message })
      setShowNewOrderForm(false)
      formElement.reset()
    } else {
      setFeedback({ type: 'error', text: result.message })
    }
  }

  const handleAdvanceStatus = async (
    orderNumber: string,
    targetStatus: 'En proceso' | 'Terminada' | 'Suspendida'
  ) => {
    setFeedback(null)
    const result = await updateProductionOrderStatusAction(orderNumber, targetStatus)

    if (result.success) {
      setFeedback({ type: 'success', text: result.message })
      setOrders((prev) =>
        prev.map((o) =>
          o.orderNumber === orderNumber
            ? {
                ...o,
                status: targetStatus,
                accountingStatus:
                  targetStatus === 'Terminada'
                    ? 'Terminada en Bodega (PUC 1430)'
                    : targetStatus === 'En proceso'
                    ? 'En proceso (PUC 1410)'
                    : o.accountingStatus,
              }
            : o
        )
      )
    } else {
      setFeedback({ type: 'error', text: result.message })
    }
  }

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6 bg-background">
      {/* Botones de Navegación del Módulo de Producción Fase 3 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'orders' ? 'default' : 'outline'}
            onClick={() => setActiveTab('orders')}
            className="text-xs gap-1.5"
          >
            <Factory className="size-3.5" />
            Órdenes de Fabricación y Variaciones ({orders.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'formulas' ? 'default' : 'outline'}
            onClick={() => setActiveTab('formulas')}
            className="text-xs gap-1.5"
          >
            <Layers className="size-3.5" />
            Fichas Técnicas y Recetas Versionadas ({masterFormulas.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'costSheet' ? 'default' : 'outline'}
            onClick={() => setActiveTab('costSheet')}
            className="text-xs gap-1.5"
          >
            <Calculator className="size-3.5" />
            Hoja de Costos Paramétrica y Simulador de Precios
          </Button>
        </div>

        {activeTab === 'orders' && (
          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={() => setShowNewOrderForm(!showNewOrderForm)}
            className="text-xs gap-1.5"
          >
            <PlusCircle className="size-3.5" />
            {showNewOrderForm ? 'Ocultar Formulario' : 'Programar Nueva Orden'}
          </Button>
        )}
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

      {/* PESTAÑA 1: ÓRDENES DE PRODUCCIÓN, COSTO ESTIMADO VS REAL Y ESTADO CONTABLE */}
      {activeTab === 'orders' && (
        <div className="flex flex-col gap-4">
          {/* Formulario Desplegable para Programar Nueva Orden */}
          {showNewOrderForm && (
            <form
              onSubmit={handleCreateOrder}
              className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex flex-col gap-3 text-xs"
            >
              <div className="border-b pb-2">
                <h4 className="font-bold text-foreground text-sm flex items-center gap-1.5">
                  <Factory className="size-4 text-primary" /> Programar Nueva Orden de Fabricación
                </h4>
                <p className="text-muted-foreground text-[0.6875rem]">
                  Asigna la fórmula técnica, meta de unidades y lote destino. El costo estimado se calcula automáticamente.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="font-semibold text-foreground block mb-1">Producto a Fabricar *</label>
                  <input
                    type="text"
                    name="productName"
                    required
                    placeholder="Ej: Velón Votivo Blanco 3 Días"
                    className="w-full rounded-md border bg-background px-3 py-1.5 text-xs focus:ring-1 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="font-semibold text-foreground block mb-1">Código de Fórmula *</label>
                  <select
                    name="formulaCode"
                    required
                    className="w-full rounded-md border bg-background px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-ring"
                  >
                    <option value="FORM-V3D-REF">FORM-V3D-REF (Velón 3 Días)</option>
                    <option value="FORM-CIR-PAS-60">FORM-CIR-PAS-60 (Cirio Pascual 60cm)</option>
                    <option value="FORM-VLT-TRAD">FORM-VLT-TRAD (Vela Litúrgica)</option>
                    <option value="FORM-V7P-MULT">FORM-V7P-MULT (Velón 7 Potencias)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-foreground block mb-1">Cantidad Programada (Uds) *</label>
                  <input
                    type="number"
                    name="plannedQuantity"
                    required
                    min="1"
                    placeholder="Ej: 2400"
                    className="w-full rounded-md border bg-background px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="font-semibold text-foreground block mb-1">Lote Destino *</label>
                  <input
                    type="text"
                    name="targetBatch"
                    required
                    placeholder="Ej: LOT-PT-2026-140"
                    className="w-full rounded-md border bg-background px-3 py-1.5 text-xs font-mono uppercase focus:ring-1 focus:ring-ring"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold text-foreground block mb-1">Costo Estimado COP *</label>
                  <input
                    type="number"
                    name="estimatedCostCOP"
                    required
                    min="1000"
                    placeholder="Ej: 9480000"
                    className="w-full rounded-md border bg-background px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-ring"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowNewOrderForm(false)}
                  className="text-xs"
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting} size="sm" className="text-xs gap-1.5">
                  <PlusCircle className="size-3.5" />
                  {isSubmitting ? 'Guardando...' : 'Confirmar Orden'}
                </Button>
              </div>
            </form>
          )}

          <div className="rounded-lg border border-sky-500/20 bg-sky-50/50 p-3 text-xs text-sky-950 dark:bg-sky-950/20 dark:text-sky-200">
            <strong>Comparativo Costo Estimado vs. Real y Estado Contable (Numerales 6, 7 y 40):</strong> Control de merma con semáforo de eficiencia (🟢 En estándar, 🟡 Variación 1-5%, 🔴 Sobrecosto &gt;5%). Estado contable dispara el traslado automático a <em>Producto en Proceso (PUC 1410)</em> y posterior habilitación del Lote terminado en <em>Bodega de Despachos (PUC 1430)</em>.
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-muted/50 text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2.5">No. Orden / Ficha</th>
                  <th scope="col" className="px-3 py-2.5">Producto a Fabricar</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Prog. vs Real (uds)</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Merma (kg)</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Costo Estimado ($)</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Costo Real ($)</th>
                  <th scope="col" className="px-3 py-2.5 text-center">Variación / Eficiencia</th>
                  <th scope="col" className="px-3 py-2.5">Lote / Fecha</th>
                  <th scope="col" className="px-3 py-2.5">Estado Operativo y Contable</th>
                  <th scope="col" className="px-3 py-2.5 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {orders.map((o) => {
                  const realCost = o.realCostCOP ?? o.estimatedCostCOP
                  const costDiff = realCost - o.estimatedCostCOP
                  const variationPercent = Number(((costDiff / o.estimatedCostCOP) * 100).toFixed(1))

                  const isOvercost = variationPercent > 5
                  const isModerate = variationPercent > 1 && variationPercent <= 5

                  return (
                    <tr key={o.id} className="hover:bg-muted/30">
                      <td className="px-3 py-2.5 font-mono">
                        <div className="font-bold text-foreground">{o.orderNumber}</div>
                        <div className="text-[0.625rem] text-muted-foreground">{o.formulaCode}</div>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-foreground">{o.productName}</td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        <span className="font-bold text-foreground">{formatNumber(o.producedQuantity)}</span>
                        <span className="text-muted-foreground"> / {formatNumber(o.plannedQuantity)}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">
                        {o.wasteKg > 0 ? `${o.wasteKg} kg` : '-'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">
                        {formatCurrency(o.estimatedCostCOP)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-foreground">
                        {o.realCostCOP ? formatCurrency(o.realCostCOP) : <span className="text-muted-foreground italic font-normal">En cálculo</span>}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {o.realCostCOP ? (
                          isOvercost ? (
                            <span className="inline-flex items-center gap-1 rounded bg-rose-500/10 px-2 py-0.5 text-[0.6875rem] font-bold text-rose-600 dark:text-rose-400">
                              🔴 +{variationPercent}% Sobrecosto
                            </span>
                          ) : isModerate ? (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-[0.6875rem] font-bold text-amber-600 dark:text-amber-400">
                              🟡 +{variationPercent}% Variación
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-emerald-600 dark:text-emerald-400">
                              🟢 {variationPercent <= 0 ? 'En estándar' : `+${variationPercent}%`}
                            </span>
                          )
                        ) : (
                          <span className="text-[0.6875rem] text-muted-foreground">Pendiente</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono text-[0.6875rem] font-semibold text-foreground">{o.targetBatch}</div>
                        <div className="text-[0.625rem] text-muted-foreground">{formatDate(o.startDate)}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge
                          variant={
                            o.status === 'Terminada'
                              ? 'default'
                              : o.status === 'En proceso'
                              ? 'warning'
                              : 'outline'
                          }
                          className="text-[0.6875rem]"
                        >
                          {o.accountingStatus || o.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {o.status === 'Programada' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleAdvanceStatus(o.orderNumber, 'En proceso')}
                            className="h-6 text-[0.6875rem] gap-1 text-amber-600 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                          >
                            <Play className="size-2.5" /> Iniciar (1410)
                          </Button>
                        )}
                        {o.status === 'En proceso' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="default"
                            onClick={() => handleAdvanceStatus(o.orderNumber, 'Terminada')}
                            className="h-6 text-[0.6875rem] gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <Warehouse className="size-2.5" /> Terminar (1430)
                          </Button>
                        )}
                        {o.status === 'Terminada' && (
                          <span className="inline-flex items-center gap-1 text-[0.6875rem] text-emerald-600 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="size-3" /> En Bodega
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PESTAÑA 2: FICHAS TÉCNICAS Y RECETAS VERSIONADAS */}
      {activeTab === 'formulas' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-primary dark:text-primary-foreground">
            <strong>Fórmulas y Recetas Versionadas con Trazabilidad Inmutable:</strong> Cada orden conserva la versión de fórmula con la que fue fabricada. El costo de insumos incluye porcentaje de merma térmica, imputación de Mano de Obra Directa (MOD) y Costos Indirectos de Fabricación (CIF).
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {masterFormulas.map((f) => (
              <div key={f.code} className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs">
                <div className="flex items-center justify-between border-b pb-2.5">
                  <div>
                    <h4 className="font-bold text-foreground text-sm">{f.name}</h4>
                    <span className="font-mono text-[0.6875rem] text-muted-foreground">{f.code}</span>
                  </div>
                  <Badge variant="outline" className="text-xs font-mono">
                    {f.version}
                  </Badge>
                </div>

                {/* Desglose de Insumos */}
                <div className="flex flex-col gap-1.5 text-xs">
                  <div className="font-semibold text-foreground text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
                    Dosificación por Unidad Terminada:
                  </div>
                  <div className="divide-y divide-border/60">
                    {f.ingredients.map((ing, i) => (
                      <div key={i} className="py-1 flex items-center justify-between">
                        <div>
                          <span className="text-foreground">{ing.material}</span>
                          <span className="text-[0.625rem] text-muted-foreground ml-1.5 font-mono">
                            ({ing.qty} · Merma {ing.waste})
                          </span>
                        </div>
                        <span className="font-mono text-muted-foreground">{formatCurrency(ing.cost)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Subtotales MOD, CIF y Costo Total */}
                <div className="rounded-lg border bg-muted/20 p-2.5 flex flex-col gap-1 text-xs">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>Subtotal Materias Primas e Insumos:</span>
                    <span className="font-mono font-semibold text-foreground">{formatCurrency(f.rawMaterialSubtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>Mano de Obra Directa (MOD):</span>
                    <span className="font-mono font-semibold text-foreground">{formatCurrency(f.modPerUnit)}</span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>Costos Indirectos de Fab. (CIF / Gas):</span>
                    <span className="font-mono font-semibold text-foreground">{formatCurrency(f.cifPerUnit)}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-border/80 font-bold text-primary text-sm">
                    <span>Costo Unitario Total:</span>
                    <span className="font-mono">{formatCurrency(f.unitCostTotal)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PESTAÑA 3: HOJA DE COSTOS PARAMÉTRICA Y SIMULADOR DE PRECIOS */}
      {activeTab === 'costSheet' && (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* PANEL A: MATERIA PRIMA E INSUMOS CON MERMA */}
            <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-xs">
              <div className="border-b pb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Panel A — Insumos con % de Merma
                </h4>
                <p className="text-[0.6875rem] text-muted-foreground">
                  Ficha Técnica Maestra: Velón Votivo Blanco 3 Días (Lote estándar 2.400 uds)
                </p>
              </div>

              <div className="flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between border-b pb-1.5">
                  <div>
                    <div className="font-semibold text-foreground">Parafina Semi-refinada 58/60</div>
                    <div className="text-[0.625rem] text-muted-foreground">145g c/u + 3.0% merma térmica = 149.35g</div>
                  </div>
                  <span className="font-mono font-semibold">{formatCurrency(1464)}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-1.5">
                  <div>
                    <div className="font-semibold text-foreground">Estearina Vegetal Triple Prensado</div>
                    <div className="text-[0.625rem] text-muted-foreground">18g c/u + 2.0% merma = 18.36g</div>
                  </div>
                  <span className="font-mono font-semibold">{formatCurrency(187)}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-1.5">
                  <div>
                    <div className="font-semibold text-foreground">Pabilo Algodón con Alma #18</div>
                    <div className="text-[0.625rem] text-muted-foreground">12 cm + 1.0% desperdicio</div>
                  </div>
                  <span className="font-mono font-semibold">{formatCurrency(26)}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-1.5">
                  <div>
                    <div className="font-semibold text-foreground">Caja Microcorrugado Impresa</div>
                    <div className="text-[0.625rem] text-muted-foreground">Caja x 24 unidades ($1.200 / 24)</div>
                  </div>
                  <span className="font-mono font-semibold">{formatCurrency(50)}</span>
                </div>
                <div className="flex items-center justify-between pt-1 font-bold text-foreground">
                  <span>Subtotal Insumos Directos:</span>
                  <span className="font-mono text-primary">{formatCurrency(rawMaterialsSubtotal)}</span>
                </div>
              </div>
            </div>

            {/* PANEL B: MOD, CIF Y COSTO UNITARIO TOTAL */}
            <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-xs">
              <div className="border-b pb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Panel B — MOD + CIF + Costo Total
                </h4>
                <p className="text-[0.6875rem] text-muted-foreground">
                  Integración contable de producción y energéticos de planta
                </p>
              </div>

              <div className="flex flex-col gap-2 text-xs">
                <div className="py-1 flex items-center justify-between border-b">
                  <div>
                    <div className="font-semibold text-foreground">Mano de Obra Directa (MOD)</div>
                    <div className="text-[0.625rem] text-muted-foreground">Operarios de pailas y troquelado</div>
                  </div>
                  <span className="font-mono font-semibold">{formatCurrency(modSubtotal)}</span>
                </div>
                <div className="py-1 flex items-center justify-between border-b">
                  <div>
                    <div className="font-semibold text-foreground">Gas Industrial Calderas y Pailas</div>
                    <div className="text-[0.625rem] text-muted-foreground">Prorrateo térmico por lote</div>
                  </div>
                  <span className="font-mono font-semibold">{formatCurrency(210)}</span>
                </div>
                <div className="py-1 flex items-center justify-between border-b">
                  <div>
                    <div className="font-semibold text-foreground">Energía Eléctrica y Maquinaria</div>
                    <div className="text-[0.625rem] text-muted-foreground">Consumo extractores y luz</div>
                  </div>
                  <span className="font-mono font-semibold">{formatCurrency(120)}</span>
                </div>
                <div className="py-1 flex items-center justify-between border-b">
                  <div>
                    <div className="font-semibold text-foreground">Depreciación Moldes y Arriendo Planta</div>
                    <div className="text-[0.625rem] text-muted-foreground">Cuota fija imputada</div>
                  </div>
                  <span className="font-mono font-semibold">{formatCurrency(130)}</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t font-bold text-sm text-foreground">
                  <span>Costo Unitario Total:</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">{formatCurrency(totalUnitCost)}</span>
                </div>
              </div>
            </div>

            {/* PANEL C: SIMULADOR DINÁMICO DE PRECIOS POR CANAL */}
            <div className="flex flex-col gap-2 rounded-lg border border-primary/20 bg-primary/5 p-4 shadow-xs">
              <div className="flex items-center justify-between border-b pb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1">
                  <Sparkles className="size-3.5" /> Panel C — Simulador de Precios
                </h4>
                <Badge variant="outline" className="text-[0.625rem]">Margen s/ Venta</Badge>
              </div>

              <div className="flex flex-col gap-3 text-xs mt-1">
                {/* Canal 1: Detal (60%) */}
                <div className="rounded border bg-background p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground">1. Venta Detal / Mostrador</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(calculateSuggestedPrice(targetMarginDetal))}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-[0.6875rem] text-muted-foreground">Margen:</span>
                    <input
                      type="range"
                      min="20"
                      max="80"
                      value={targetMarginDetal}
                      onChange={(e) => setTargetMarginDetal(Number(e.target.value))}
                      className="h-1.5 flex-1 cursor-pointer accent-primary"
                    />
                    <span className="font-mono font-bold text-xs">{targetMarginDetal}%</span>
                  </div>
                </div>

                {/* Canal 2: Mayoreo (35%) */}
                <div className="rounded border bg-background p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground">2. Venta Mayoreo / Parroquias</span>
                    <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                      {formatCurrency(calculateSuggestedPrice(targetMarginMayoreo))}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-[0.6875rem] text-muted-foreground">Margen:</span>
                    <input
                      type="range"
                      min="15"
                      max="60"
                      value={targetMarginMayoreo}
                      onChange={(e) => setTargetMarginMayoreo(Number(e.target.value))}
                      className="h-1.5 flex-1 cursor-pointer accent-sky-500"
                    />
                    <span className="font-mono font-bold text-xs">{targetMarginMayoreo}%</span>
                  </div>
                </div>

                {/* Canal 3: Gran Distribuidor (20%) */}
                <div className="rounded border bg-background p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground">3. Distribuidor / Gran Volumen</span>
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {formatCurrency(calculateSuggestedPrice(targetMarginDistribuidor))}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-[0.6875rem] text-muted-foreground">Margen:</span>
                    <input
                      type="range"
                      min="10"
                      max="40"
                      value={targetMarginDistribuidor}
                      onChange={(e) => setTargetMarginDistribuidor(Number(e.target.value))}
                      className="h-1.5 flex-1 cursor-pointer accent-indigo-500"
                    />
                    <span className="font-mono font-bold text-xs">{targetMarginDistribuidor}%</span>
                  </div>
                  {targetMarginDistribuidor < minAcceptableMargin && (
                    <div className="mt-1.5 flex items-center gap-1 text-[0.625rem] font-bold text-rose-600 dark:text-rose-400">
                      <AlertCircle className="size-3" />
                      🔴 Alerta: Margen inferior al mínimo rentable ({minAcceptableMargin}%)
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
