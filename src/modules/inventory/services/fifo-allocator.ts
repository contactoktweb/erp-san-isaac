export interface LotStockInfo {
  id: string
  lotCode: string
  productionDate: string | Date
  availableQuantity: number
  unitCostCOP: number
}

export interface LotAllocationResult {
  lotId: string
  lotCode: string
  allocatedQuantity: number
  unitCostCOP: number
  subtotalCostCOP: number
  remainingLotQuantity: number
}

export interface FifoAllocationSummary {
  productId: string
  requestedQuantity: number
  totalAllocated: number
  unfulfilledQuantity: number
  isFulfilled: boolean
  weightedAverageUnitCostCOP: number
  totalCostCOP: number
  allocations: LotAllocationResult[]
}

/**
 * Motor de Asignación PEPS (FIFO - Primeras en Entrar, Primeras en Salir)
 * ERP San Isaac - Numeral 4 del Documento de Requerimientos Técnicos
 * 
 * Asigna existencias priorizando los lotes más antiguos por fecha de producción.
 * Si el inventario disponible no alcanza a cubrir la cantidad solicitada,
 * retorna el desglose parcial y marca `isFulfilled: false`.
 */
export function allocateInventoryFifo(
  productId: string,
  requestedQuantity: number,
  lots: LotStockInfo[]
): FifoAllocationSummary {
  if (requestedQuantity <= 0) {
    return {
      productId,
      requestedQuantity: 0,
      totalAllocated: 0,
      unfulfilledQuantity: 0,
      isFulfilled: true,
      weightedAverageUnitCostCOP: 0,
      totalCostCOP: 0,
      allocations: [],
    }
  }

  // Filtrar lotes disponibles con stock positivo y ordenar cronológicamente (FIFO estricto)
  const sortedLots = [...lots]
    .filter((l) => l.availableQuantity > 0)
    .sort((a, b) => new Date(a.productionDate).getTime() - new Date(b.productionDate).getTime())

  let remainingToAllocate = requestedQuantity
  let totalCostSum = 0
  let totalAllocatedSum = 0
  const allocations: LotAllocationResult[] = []

  for (const lot of sortedLots) {
    if (remainingToAllocate <= 0) break

    const takeQty = Math.min(lot.availableQuantity, remainingToAllocate)
    const subtotal = takeQty * lot.unitCostCOP
    const newRemaining = lot.availableQuantity - takeQty

    allocations.push({
      lotId: lot.id,
      lotCode: lot.lotCode,
      allocatedQuantity: takeQty,
      unitCostCOP: lot.unitCostCOP,
      subtotalCostCOP: subtotal,
      remainingLotQuantity: newRemaining,
    })

    totalCostSum += subtotal
    totalAllocatedSum += takeQty
    remainingToAllocate -= takeQty
  }

  const unfulfilledQuantity = Math.max(0, requestedQuantity - totalAllocatedSum)
  const weightedAverageUnitCostCOP =
    totalAllocatedSum > 0 ? Math.round(totalCostSum / totalAllocatedSum) : 0

  return {
    productId,
    requestedQuantity,
    totalAllocated: totalAllocatedSum,
    unfulfilledQuantity,
    isFulfilled: unfulfilledQuantity === 0,
    weightedAverageUnitCostCOP,
    totalCostCOP: totalCostSum,
    allocations,
  }
}
