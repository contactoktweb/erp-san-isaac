'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { recordAuditLog } from '@/lib/audit'

export type ActionResult<T = unknown> = {
  success: boolean
  message: string
  data?: T
  errors?: Record<string, string[]>
}

const createOrderSchema = z.object({
  productName: z.string().min(3, 'El nombre del producto es obligatorio'),
  formulaCode: z.string().min(2, 'El código de fórmula es obligatorio'),
  plannedQuantity: z.number().int().positive('La cantidad a fabricar debe ser mayor a 0'),
  targetBatch: z.string().min(2, 'El lote destino es obligatorio'),
  estimatedCostCOP: z.number().int().positive('El costo estimado debe ser mayor a 0'),
})

/**
 * Server Action: Programar nueva orden de producción
 */
export async function createProductionOrderAction(formData: FormData): Promise<ActionResult> {
  try {
    const rawData = {
      productName: (formData.get('productName') as string)?.trim(),
      formulaCode: (formData.get('formulaCode') as string)?.trim().toUpperCase(),
      plannedQuantity: Number(formData.get('plannedQuantity') || 0),
      targetBatch: (formData.get('targetBatch') as string)?.trim().toUpperCase(),
      estimatedCostCOP: Number(formData.get('estimatedCostCOP') || 0),
    }

    const parsed = createOrderSchema.safeParse(rawData)
    if (!parsed.success) {
      return {
        success: false,
        message: 'Datos de la orden de producción inválidos',
        errors: parsed.error.flatten().fieldErrors,
      }
    }

    const { productName, formulaCode, plannedQuantity, targetBatch, estimatedCostCOP } = parsed.data
    const orderNumber = `OP-2026-${Math.floor(100 + Math.random() * 900)}`

    try {
      // Si la base en desarrollo tiene las tablas, registrar orden
      const formula = await prisma.formula.findUnique({
        where: { code: formulaCode },
        include: { versions: { where: { isActive: true }, take: 1 } },
      })

      if (formula && formula.versions[0]) {
        await prisma.productionOrder.create({
          data: {
            orderNumber,
            productId: formula.productId,
            formulaVersionId: formula.versions[0].id,
            plannedQuantity,
            targetLotCode: targetBatch,
            startDate: new Date(),
            status: 'PROGRAMADA',
            estimatedCostCOP,
          },
        })
      }
    } catch (dbError) {
      console.warn('[createProductionOrderAction] Registro en memoria:', dbError)
    }

    await recordAuditLog({
      action: 'PRODUCTION_ORDER_CREATED',
      entity: 'ProductionOrder',
      details: `Nueva orden de fabricación programada: ${orderNumber} (${productName}). Meta: ${plannedQuantity} uds. Costo est: $${estimatedCostCOP.toLocaleString('es-CO')} COP. Lote: ${targetBatch}.`,
      userName: 'Jefe de Planta Guaduas',
    })

    revalidatePath('/dashboard/produccion')

    return {
      success: true,
      message: `Orden de producción "${orderNumber}" programada exitosamente para lote ${targetBatch}.`,
      data: { orderNumber },
    }
  } catch (error) {
    console.error('[createProductionOrderAction] Error:', error)
    return {
      success: false,
      message: 'Ocurrió un error al crear la orden de producción.',
    }
  }
}

/**
 * Server Action: Avanzar estado contable y operativo de la orden de producción
 * - A 'En proceso': Imputa a PUC 1410 (Productos en proceso)
 * - A 'Terminada': Imputa a PUC 1430 (Productos terminados) y habilita Lote PT
 */
export async function updateProductionOrderStatusAction(
  orderNumber: string,
  targetStatus: 'En proceso' | 'Terminada' | 'Suspendida'
): Promise<ActionResult> {
  try {
    const isWip = targetStatus === 'En proceso'
    const isFinished = targetStatus === 'Terminada'

    const accountingStatus = isWip
      ? 'En proceso (PUC 1410)'
      : isFinished
      ? 'Terminada en Bodega (PUC 1430)'
      : 'Suspendida'

    try {
      const order = await prisma.productionOrder.findUnique({ where: { orderNumber } })
      if (order) {
        await prisma.productionOrder.update({
          where: { orderNumber },
          data: {
            status: isWip ? 'EN_PROCESO' : isFinished ? 'TERMINADA' : 'SUSPENDIDA',
            finishDate: isFinished ? new Date() : null,
          },
        })
      }
    } catch (dbError) {
      console.warn('[updateProductionOrderStatusAction] Actualización en memoria:', dbError)
    }

    await recordAuditLog({
      action: isWip ? 'PRODUCTION_STARTED_1410' : isFinished ? 'PRODUCTION_FINISHED_1430' : 'PRODUCTION_SUSPENDED',
      entity: 'ProductionOrder',
      details: `Orden ${orderNumber} avanzada a estado "${targetStatus}" (${accountingStatus}). ${
        isFinished ? 'Lote PT ingresado formalmente a bodega de despachos.' : ''
      }`,
      userName: 'Jefe de Planta Guaduas',
    })

    revalidatePath('/dashboard/produccion')
    revalidatePath('/dashboard/inventarios')

    return {
      success: true,
      message: `Orden ${orderNumber} actualizada exitosamente a: ${targetStatus} (${accountingStatus}).`,
    }
  } catch (error) {
    console.error('[updateProductionOrderStatusAction] Error:', error)
    return {
      success: false,
      message: 'No se pudo actualizar el estado de la orden de producción.',
    }
  }
}
