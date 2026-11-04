import { prisma } from '@/lib/prisma'
import type {
  AccountEntry,
  DianDocument,
  InventoryItem,
  MockUser,
  AuditLogEntry,
  RoleEntry,
  PayrollWorker,
  ProductionOrder,
  PurchaseOrder,
  ReportDefinition,
  SalesOrder,
  ShareholderRecord,
} from '../../schemas'
import type {
  IAccountingRepository,
  IAdministrationRepository,
  ICorporateRepository,
  IDianRepository,
  IInventoryRepository,
  IPayrollRepository,
  IProductionRepository,
  IPurchasingRepository,
  IReportsRepository,
  ISalesRepository,
} from '../types'


export class PrismaAdministrationRepository implements IAdministrationRepository {
  async getUsers(): Promise<MockUser[]> {
    try {
      const records = await prisma.user.findMany({
        include: { role: true },
        orderBy: { createdAt: 'desc' },
      })
      return records.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role.name,
        assignedBranch: u.assignedBranch || 'Planta Principal Guaduas',
        costCenter: u.costCenter || 'CC-100 Producción',
        isActive: u.isActive,
        createdAt: u.createdAt.toISOString(),
      }))
    } catch (error) {
      console.error('[PrismaAdministrationRepository] Error al consultar usuarios:', error)
      return []
    }
  }

  async getAuditLogs(): Promise<AuditLogEntry[]> {
    try {
      const records = await prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
      })
      return records.map((log) => ({
        id: log.id,
        action: log.action,
        entity: log.entity,
        entityId: log.entityId,
        details: log.details,
        ipAddress: log.ipAddress,
        userId: log.userId,
        userName: log.userName,
        createdAt: log.createdAt.toISOString(),
      }))
    } catch (error) {
      console.error('[PrismaAdministrationRepository] Error al consultar auditoría:', error)
      return []
    }
  }

  async getRoles(): Promise<RoleEntry[]> {
    try {
      const records = await prisma.role.findMany({
        include: {
          permissions: {
            include: { permission: true },
          },
        },
        orderBy: { name: 'asc' },
      })
      return records.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        permissions: r.permissions.map((rp) => ({
          id: rp.permission.id,
          code: rp.permission.code,
          name: rp.permission.name,
          module: rp.permission.module,
          description: rp.permission.description,
        })),
      }))
    } catch (error) {
      console.error('[PrismaAdministrationRepository] Error al consultar roles:', error)
      return []
    }
  }
}
/**
 * Los repositorios marcados como no implementados lanzan un error explícito.
 * Los módulos correspondientes están ocultos en la UI y protegidos en el middleware
 * para usuarios sin el rol requerido, por lo que esta función nunca debería alcanzarse
 * en un flujo normal de uso.
 */
function throwNotImplemented(): never {
  throw new Error('Fuente de datos no implementada todavía')
}

export class PrismaInventoryRepository implements IInventoryRepository {
  async getItems(): Promise<InventoryItem[]> {
    try {
      const lots = await prisma.inventoryLot.findMany({
        include: {
          product: {
            include: { presentations: true },
          },
          warehouse: true,
        },
        orderBy: { productionDate: 'desc' },
      })

      if (lots.length === 0) {
        // Fallback a mock si aún no se ha ejecutado el seed de Prisma
        const { MockInventoryRepository } = await import('../mock')
        return new MockInventoryRepository().getItems()
      }

      return lots.map((lot) => {
        let categoryDisplay: InventoryItem['category'] = 'Materia prima'
        if (lot.product.category === 'PRODUCTO_TERMINADO') categoryDisplay = 'Producto terminado'
        else if (lot.product.category === 'PRODUCTO_EN_PROCESO') categoryDisplay = 'Producto en proceso'
        else if (lot.product.category === 'INSUMO') categoryDisplay = 'Insumo'

        const defaultPres = lot.product.presentations[0]
        const presName = defaultPres?.name || `Unidad x 1 ${lot.product.baseUnit}`
        const presEquiv = defaultPres ? Number(defaultPres.unitsPerPresentation) : 1

        return {
          id: lot.id,
          sku: lot.product.sku,
          name: lot.product.name,
          category: categoryDisplay,
          baseUnit: lot.product.baseUnit,
          commercialPresentation: presName,
          baseUnitEquivalent: presEquiv,
          batchNumber: lot.lotCode,
          productionDate: lot.productionDate.toISOString(),
          currentStock: Number(lot.availableQuantity),
          minimumStock: Number(lot.product.minimumStock),
          warehouseLocation: lot.warehouse.name,
          unitCostCOP: Number(lot.unitCostCOP),
          pucAccount: lot.product.pucAccount || undefined,
        }
      })
    } catch (error) {
      console.warn('[PrismaInventoryRepository] Fallback a datos mock:', error)
      const { MockInventoryRepository } = await import('../mock')
      return new MockInventoryRepository().getItems()
    }
  }
}

export class PrismaProductionRepository implements IProductionRepository {
  async getOrders(): Promise<ProductionOrder[]> {
    try {
      const records = await prisma.productionOrder.findMany({
        include: {
          product: true,
          formulaVersion: {
            include: {
              formula: true,
              ingredients: {
                include: { product: true },
              },
            },
          },
        },
        orderBy: { startDate: 'desc' },
      })

      if (records.length === 0) {
        // Fallback a mock si aún no se ha ejecutado el seed de Prisma
        const { MockProductionRepository } = await import('../mock')
        return new MockProductionRepository().getOrders()
      }

      return records.map((rec) => {
        let statusDisplay: ProductionOrder['status'] = 'Programada'
        if (rec.status === 'EN_PROCESO') statusDisplay = 'En proceso'
        else if (rec.status === 'TERMINADA') statusDisplay = 'Terminada'
        else if (rec.status === 'SUSPENDIDA') statusDisplay = 'Suspendida'

        let accountingDisplay: ProductionOrder['accountingStatus'] = 'Programada'
        if (rec.status === 'TERMINADA') accountingDisplay = 'Terminada en Bodega (PUC 1430)'
        else if (rec.status === 'EN_PROCESO') accountingDisplay = 'En proceso (PUC 1410)'

        const ingredients = rec.formulaVersion?.ingredients?.map((ing) => ({
          material: ing.product.name,
          sku: ing.product.sku,
          quantityKg: Number(ing.quantityPerUnit),
          wastePercent: Number(ing.wastePercent),
          unitCostCOP: 0,
        })) || []

        return {
          id: rec.id,
          orderNumber: rec.orderNumber,
          productName: rec.product.name,
          formulaCode: rec.formulaVersion?.formula?.code || 'FORM-STD',
          plannedQuantity: rec.plannedQuantity,
          producedQuantity: rec.producedQuantity,
          wasteKg: Number(rec.wasteKg),
          targetBatch: rec.targetLotCode,
          startDate: rec.startDate.toISOString(),
          status: statusDisplay,
          estimatedCostCOP: Number(rec.estimatedCostCOP),
          realCostCOP: rec.realCostCOP ? Number(rec.realCostCOP) : undefined,
          accountingStatus: accountingDisplay,
          modCostCOP: rec.formulaVersion ? Number(rec.formulaVersion.modCostPerUnit) : undefined,
          cifCostCOP: rec.formulaVersion ? Number(rec.formulaVersion.cifCostPerUnit) : undefined,
          formula: ingredients,
        }
      })
    } catch (error) {
      console.warn('[PrismaProductionRepository] Fallback a datos mock:', error)
      const { MockProductionRepository } = await import('../mock')
      return new MockProductionRepository().getOrders()
    }
  }
}

export class PrismaPurchasingRepository implements IPurchasingRepository {
  async getOrders(): Promise<PurchaseOrder[]> {
    return throwNotImplemented()
  }
}

export class PrismaSalesRepository implements ISalesRepository {
  async getOrders(): Promise<SalesOrder[]> {
    return throwNotImplemented()
  }
}

export class PrismaAccountingRepository implements IAccountingRepository {
  async getAccounts(): Promise<AccountEntry[]> {
    return throwNotImplemented()
  }
}

export class PrismaDianRepository implements IDianRepository {
  async getDocuments(): Promise<DianDocument[]> {
    return throwNotImplemented()
  }
}

export class PrismaPayrollRepository implements IPayrollRepository {
  async getWorkers(): Promise<PayrollWorker[]> {
    return throwNotImplemented()
  }
}

export class PrismaCorporateRepository implements ICorporateRepository {
  async getShareholders(): Promise<ShareholderRecord[]> {
    return throwNotImplemented()
  }
}

export class PrismaReportsRepository implements IReportsRepository {
  async getReports(): Promise<ReportDefinition[]> {
    return throwNotImplemented()
  }
}
