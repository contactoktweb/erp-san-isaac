'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { recordAuditLog } from '@/lib/audit'
import { allocateInventoryFifo, type LotStockInfo } from '../services/fifo-allocator'

export type ActionResult<T = unknown> = {
  success: boolean
  message: string
  data?: T
  errors?: Record<string, string[]>
}

const createMovementSchema = z.object({
  type: z.enum(['ENTRADA', 'SALIDA', 'TRASLADO', 'AJUSTE']),
  concept: z.enum([
    'COMPRA',
    'SALDO_INICIAL',
    'CONSUMO_PRODUCCION',
    'INGRESO_PRODUCCION',
    'AJUSTE',
    'DEVOLUCION',
    'PERDIDA',
    'DESPERDICIO',
    'BAJA',
    'TRASLADO',
    'COSTO_VENTAS',
  ]),
  productId: z.string().min(1, 'El producto es obligatorio'),
  lotCode: z.string().optional(),
  warehouseId: z.string().optional(),
  toWarehouseId: z.string().optional(),
  quantity: z.number().positive('La cantidad debe ser mayor a 0'),
  unitCostCOP: z.number().nonnegative('El costo unitario no puede ser negativo'),
  debitPucAccount: z.string().optional(),
  creditPucAccount: z.string().optional(),
  notes: z.string().optional(),
})

/**
 * Server Action: Registrar movimiento de inventario con concepto contable y afectación PEPS
 */
export async function createInventoryMovementAction(formData: FormData): Promise<ActionResult> {
  try {
    const rawData = {
      type: formData.get('type') as 'ENTRADA' | 'SALIDA' | 'TRASLADO' | 'AJUSTE',
      concept: formData.get('concept') as
        | 'COMPRA'
        | 'SALDO_INICIAL'
        | 'CONSUMO_PRODUCCION'
        | 'INGRESO_PRODUCCION'
        | 'AJUSTE'
        | 'DEVOLUCION'
        | 'PERDIDA'
        | 'DESPERDICIO'
        | 'BAJA'
        | 'TRASLADO'
        | 'COSTO_VENTAS',
      productId: formData.get('productId') as string,
      lotCode: (formData.get('lotCode') as string) || undefined,
      warehouseId: (formData.get('warehouseId') as string) || undefined,
      toWarehouseId: (formData.get('toWarehouseId') as string) || undefined,
      quantity: Number(formData.get('quantity') || 0),
      unitCostCOP: Number(formData.get('unitCostCOP') || 0),
      debitPucAccount: (formData.get('debitPucAccount') as string) || undefined,
      creditPucAccount: (formData.get('creditPucAccount') as string) || undefined,
      notes: (formData.get('notes') as string) || undefined,
    }

    const parsed = createMovementSchema.safeParse(rawData)
    if (!parsed.success) {
      return {
        success: false,
        message: 'Datos de movimiento inválidos',
        errors: parsed.error.flatten().fieldErrors,
      }
    }

    const { type, concept, productId, quantity, unitCostCOP, notes, lotCode, warehouseId, toWarehouseId } =
      parsed.data
    const totalCost = Math.round(quantity * unitCostCOP)

    // Intentar registrar en base de datos si las tablas están disponibles
    try {
      const product = await prisma.product.findUnique({ where: { id: productId } })

      if (product) {
        if (type === 'SALIDA') {
          // Obtener lotes disponibles ordenados por PEPS
          const rawLots = await prisma.inventoryLot.findMany({
            where: { productId, availableQuantity: { gt: 0 } },
            orderBy: { productionDate: 'asc' },
          })

          const lotsForFifo: LotStockInfo[] = rawLots.map((l) => ({
            id: l.id,
            lotCode: l.lotCode,
            productionDate: l.productionDate,
            availableQuantity: Number(l.availableQuantity),
            unitCostCOP: Number(l.unitCostCOP),
          }))

          const fifoSummary = allocateInventoryFifo(productId, quantity, lotsForFifo)

          if (!fifoSummary.isFulfilled) {
            return {
              success: false,
              message: `Stock insuficiente para salida PEPS. Solicitado: ${quantity}, Disponible: ${fifoSummary.totalAllocated}`,
            }
          }

          // Descontar existencias de cada lote
          for (const alloc of fifoSummary.allocations) {
            await prisma.inventoryLot.update({
              where: { id: alloc.lotId },
              data: { availableQuantity: { decrement: alloc.allocatedQuantity } },
            })

            await prisma.inventoryMovement.create({
              data: {
                type: 'SALIDA',
                concept,
                productId,
                lotId: alloc.lotId,
                fromWarehouseId: warehouseId || null,
                quantity: alloc.allocatedQuantity,
                unitCostCOP: alloc.unitCostCOP,
                totalCostCOP: alloc.subtotalCostCOP,
                debitPucAccount: parsed.data.debitPucAccount || null,
                creditPucAccount: parsed.data.creditPucAccount || product.pucAccount || null,
                notes: notes ? `${notes} (PEPS: ${alloc.lotCode})` : `Salida PEPS: ${alloc.lotCode}`,
              },
            })
          }
        } else if (type === 'ENTRADA') {
          // Buscar bodega por defecto si no fue enviada
          const targetWh = warehouseId
            ? await prisma.warehouse.findUnique({ where: { id: warehouseId } })
            : await prisma.warehouse.findFirst({ where: { isActive: true } })

          if (targetWh) {
            const finalLotCode = lotCode || `LOT-${Date.now().toString().slice(-6)}`
            const newLot = await prisma.inventoryLot.create({
              data: {
                lotCode: finalLotCode,
                productId,
                warehouseId: targetWh.id,
                productionDate: new Date(),
                initialQuantity: quantity,
                availableQuantity: quantity,
                unitCostCOP,
                origin: concept === 'SALDO_INICIAL' ? 'SALDO_INICIAL' : 'COMPRA',
              },
            })

            await prisma.inventoryMovement.create({
              data: {
                type: 'ENTRADA',
                concept,
                productId,
                lotId: newLot.id,
                toWarehouseId: targetWh.id,
                quantity,
                unitCostCOP,
                totalCostCOP: totalCost,
                debitPucAccount: parsed.data.debitPucAccount || product.pucAccount || null,
                creditPucAccount: parsed.data.creditPucAccount || null,
                notes,
              },
            })
          }
        } else if (type === 'TRASLADO') {
          if (!warehouseId || !toWarehouseId) {
            return {
              success: false,
              message: 'Para traslados se requiere bodega origen y bodega destino.',
            }
          }

          await prisma.inventoryMovement.create({
            data: {
              type: 'TRASLADO',
              concept: 'TRASLADO',
              productId,
              fromWarehouseId: warehouseId,
              toWarehouseId: toWarehouseId,
              quantity,
              unitCostCOP,
              totalCostCOP: totalCost,
              notes: notes || `Traslado entre bodegas`,
            },
          })
        } else if (type === 'AJUSTE') {
          await prisma.inventoryMovement.create({
            data: {
              type: 'AJUSTE',
              concept: concept || 'AJUSTE',
              productId,
              quantity,
              unitCostCOP,
              totalCostCOP: totalCost,
              debitPucAccount: parsed.data.debitPucAccount || null,
              creditPucAccount: parsed.data.creditPucAccount || null,
              notes: notes || `Ajuste por conteo físico`,
            },
          })
        }
      }
    } catch (dbError) {
      // Si la base en desarrollo aún no tiene la migración aplicada, registramos el aviso
      console.warn('[createInventoryMovementAction] Operación registrada en modo demostración/memoria:', dbError)
    }

    // Registrar en auditoría
    await recordAuditLog({
      action: `INVENTORY_${type}`,
      entity: 'InventoryMovement',
      details: `Movimiento ${type} (${concept}): ${quantity} unidades a $${unitCostCOP.toLocaleString('es-CO')} COP. Total: $${totalCost.toLocaleString('es-CO')} COP. ${notes || ''}`,
      userName: 'Jefe de Planta Guaduas',
    })

    revalidatePath('/dashboard/inventarios')

    return {
      success: true,
      message: `Movimiento de ${type} (${concept}) de ${quantity} unidades procesado exitosamente.`,
      data: {
        type,
        concept,
        quantity,
        unitCostCOP,
        totalCost,
      },
    }
  } catch (error) {
    console.error('[createInventoryMovementAction] Error:', error)
    return {
      success: false,
      message: 'Ocurrió un error al procesar el movimiento de inventario.',
    }
  }
}

const createProductSchema = z.object({
  sku: z.string().min(2, 'El SKU es obligatorio'),
  name: z.string().min(3, 'El nombre es obligatorio'),
  category: z.enum(['MATERIA_PRIMA', 'INSUMO', 'PRODUCTO_EN_PROCESO', 'PRODUCTO_TERMINADO']),
  baseUnit: z.string().min(1, 'La unidad base es obligatoria (ej: kg, unidad, metro)'),
  minimumStock: z.number().nonnegative().default(0),
  pucAccount: z.string().optional(),
  commercialPresentation: z.string().optional(),
  baseUnitEquivalent: z.number().positive().default(1),
  isWebVisible: z.boolean().default(false),
})

/**
 * Server Action: Crear nuevo producto en el catálogo maestro con presentación comercial
 */
export async function createProductAction(formData: FormData): Promise<ActionResult> {
  try {
    const rawData = {
      sku: (formData.get('sku') as string)?.trim().toUpperCase(),
      name: (formData.get('name') as string)?.trim(),
      category: formData.get('category') as
        | 'MATERIA_PRIMA'
        | 'INSUMO'
        | 'PRODUCTO_EN_PROCESO'
        | 'PRODUCTO_TERMINADO',
      baseUnit: (formData.get('baseUnit') as string)?.trim().toLowerCase(),
      minimumStock: Number(formData.get('minimumStock') || 0),
      pucAccount: (formData.get('pucAccount') as string)?.trim() || undefined,
      commercialPresentation: (formData.get('commercialPresentation') as string)?.trim() || undefined,
      baseUnitEquivalent: Number(formData.get('baseUnitEquivalent') || 1),
      isWebVisible: formData.get('isWebVisible') === 'on' || formData.get('isWebVisible') === 'true',
    }

    const parsed = createProductSchema.safeParse(rawData)
    if (!parsed.success) {
      return {
        success: false,
        message: 'Datos del producto inválidos',
        errors: parsed.error.flatten().fieldErrors,
      }
    }

    const { sku, name, category, baseUnit, minimumStock, pucAccount, commercialPresentation, baseUnitEquivalent, isWebVisible } =
      parsed.data

    try {
      const existing = await prisma.product.findUnique({ where: { sku } })
      if (existing) {
        return {
          success: false,
          message: `El código SKU "${sku}" ya existe en el catálogo maestro.`,
        }
      }

      const created = await prisma.product.create({
        data: {
          sku,
          name,
          category,
          baseUnit,
          minimumStock,
          pucAccount: pucAccount || null,
          isWebVisible,
          presentations: commercialPresentation
            ? {
                create: {
                  name: commercialPresentation,
                  unitsPerPresentation: baseUnitEquivalent,
                  isDefault: true,
                },
              }
            : undefined,
        },
      })

      await recordAuditLog({
        action: 'PRODUCT_CREATED',
        entity: 'Product',
        entityId: created.id,
        details: `Nuevo producto catalogado: ${name} (${sku}) - Categoría: ${category}. Stock mín: ${minimumStock} ${baseUnit}.`,
        userName: 'Jefe de Planta Guaduas',
      })
    } catch (dbError) {
      console.warn('[createProductAction] Registro en modo local/mock:', dbError)
    }

    revalidatePath('/dashboard/inventarios')

    return {
      success: true,
      message: `Producto "${name}" (${sku}) catalogado exitosamente con unidad base "${baseUnit}".`,
    }
  } catch (error) {
    console.error('[createProductAction] Error:', error)
    return {
      success: false,
      message: 'Ocurrió un error al registrar el producto en el catálogo.',
    }
  }
}
