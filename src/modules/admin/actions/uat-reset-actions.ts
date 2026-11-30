'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { recordAuditLog } from '@/lib/audit'
import { UAT_RESET_CONFIRMATION_PHRASE } from '@/lib/uat-reset'

/**
 * Reinicio Transaccional a Producción Limpia (Directriz 4 de la carta del cliente).
 *
 * Vacía documentos y movimientos generados durante las Pruebas UAT conservando
 * intacta la parametrización oficial: usuarios y roles RBAC, bodegas, catálogo de
 * artículos y recetas, Parámetros Generales, Matriz Tributaria, Resoluciones DIAN
 * y estructura societaria.
 *
 * Controles de seguridad (todos obligatorios):
 *  1. Sesión con rol ADMIN.
 *  2. Variable de entorno ALLOW_UAT_RESET="true" (deshabilitada por defecto; se activa
 *     únicamente en el entorno de pruebas, ver .env.local).
 *  3. Frase de confirmación exacta escrita por el administrador.
 *  4. Ejecución en una única transacción atómica (rollback si algo falla).
 *  5. Registro en Bitácora de Auditoría.
 */

export type UatResetResult = {
  success: boolean
  /** DISABLED: variable de entorno apagada · FORBIDDEN: rol insuficiente · INVALID_PHRASE · ERROR */
  code?: 'DISABLED' | 'FORBIDDEN' | 'INVALID_PHRASE' | 'ERROR'
  message: string
  deleted?: Record<string, number>
}

export async function resetUatDataAction(confirmationPhrase: string): Promise<UatResetResult> {
  const session = await getServerSession(authOptions)
  if (session?.user?.role?.toUpperCase() !== 'ADMIN') {
    return { success: false, code: 'FORBIDDEN', message: 'Solo el rol Administrador puede ejecutar el reinicio UAT.' }
  }

  if (process.env.ALLOW_UAT_RESET !== 'true') {
    return {
      success: false,
      code: 'DISABLED',
      message: 'El reinicio UAT está deshabilitado en este entorno (ALLOW_UAT_RESET).',
    }
  }

  if (confirmationPhrase.trim() !== UAT_RESET_CONFIRMATION_PHRASE) {
    return { success: false, code: 'INVALID_PHRASE', message: 'La frase de confirmación no coincide.' }
  }

  try {
    const { prisma } = await import('@/lib/prisma')

    // Orden inverso de dependencias FK (ON DELETE RESTRICT): hijos primero.
    const deleted = await prisma.$transaction(async (tx) => {
      const consumptions = await tx.productionConsumption.deleteMany()
      const orders = await tx.productionOrder.deleteMany()
      const movements = await tx.inventoryMovement.deleteMany()
      const lots = await tx.inventoryLot.deleteMany()
      return {
        ProductionConsumption: consumptions.count,
        ProductionOrder: orders.count,
        InventoryMovement: movements.count,
        InventoryLot: lots.count,
      }
    })

    await recordAuditLog({
      action: 'UAT_RESET_EXECUTED',
      entity: 'System',
      details: `Reinicio transaccional a producción limpia: ${JSON.stringify(deleted)}`,
      userName: session.user.name ?? 'Administrador',
    })

    revalidatePath('/dashboard', 'layout')
    return { success: true, message: 'Reinicio transaccional completado. Parametrización oficial conservada.', deleted }
  } catch (error) {
    console.error('[resetUatDataAction] Error:', error)
    return { success: false, code: 'ERROR', message: 'No se pudo completar el reinicio; la transacción fue revertida.' }
  }
}
