import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import rawInventory from '../src/database/mocks/inventory.json'
import rawProduction from '../src/database/mocks/production.json'

// Cargar variables de entorno si el script se ejecuta directamente con tsx
try {
  if (typeof (process as unknown as { loadEnvFile?: (path?: string) => void }).loadEnvFile === 'function') {
    try { (process as unknown as { loadEnvFile: (path: string) => void }).loadEnvFile('.env.local') } catch {}
    try { (process as unknown as { loadEnvFile: (path: string) => void }).loadEnvFile('.env') } catch {}
  }
} catch {}

const prisma = new PrismaClient()

// Matriz Oficial de 4 Roles según Documento de Requerimientos Técnicos (Sección 4)
const ROLES = [
  {
    name: 'ADMIN',
    description: 'Administrador / Gerencia. Control total sobre pedidos, reprogramaciones, cancelaciones, auditoría y facturación.',
  },
  {
    name: 'VENTAS',
    description: 'Ventas / Comercial. Crear pedidos manuales, gestionar pedidos web, reprogramar con motivo obligatorio y facturar.',
  },
  {
    name: 'JEFE_PLANTA',
    description: 'Jefe de Producción / Planta. Tablero multipedido, alistamiento simultáneo, empaque e impresión de rótulos.',
  },
  {
    name: 'ALISTAMIENTO',
    description: 'Encargado de Alistamiento. Crear Cajas de Empaque, registrar unidades por lote PEPS y corregir conteos en planta.',
  },
]

// Catálogo de Permisos Granulares
const PERMISSIONS = [
  // Módulo Administración
  { code: 'admin.users.read', name: 'Consultar colaboradores', module: 'Administración', description: 'Ver directorio de usuarios internos' },
  { code: 'admin.users.manage', name: 'Gestionar colaboradores', module: 'Administración', description: 'Crear, editar, activar/desactivar usuarios' },
  { code: 'admin.roles.manage', name: 'Administrar roles RBAC', module: 'Administración', description: 'Asignar permisos y perfiles de acceso' },
  { code: 'admin.audit.read', name: 'Consultar bitácora de auditoría', module: 'Administración', description: 'Ver trazabilidad de eventos del sistema' },
  { code: 'admin.config.manage', name: 'Configuraciones e impuestos', module: 'Administración', description: 'Parámetros, consecutivos DIAN e impuestos' },
  // Módulo Ventas y Pedidos
  { code: 'orders.read', name: 'Consultar pedidos y alistamiento', module: 'Ventas', description: 'Ver pedidos comerciales y semáforos de plazo' },
  { code: 'orders.create', name: 'Crear pedidos manuales', module: 'Ventas', description: 'Registrar órdenes comerciales de clientes' },
  { code: 'orders.reprogram', name: 'Reprogramar fecha de entrega', module: 'Ventas', description: 'Cambiar fecha pactada con motivo obligatorio' },
  { code: 'orders.cancel', name: 'Cancelar pedidos', module: 'Ventas', description: 'Anular pedidos y revertir empaque a stock' },
  { code: 'orders.invoice', name: 'Facturación electrónica', module: 'Ventas', description: 'Generar factura y convertir en venta al 100%' },
  // Módulo Producción y Empaque
  { code: 'packing.read', name: 'Monitorear avance de empaque', module: 'Producción', description: 'Ver pedidos en alistamiento y cajas armadas' },
  { code: 'packing.create_box', name: 'Armar cajas de empaque', module: 'Producción', description: 'Crear caja mixta y descontar lotes PEPS' },
  { code: 'packing.correct_box', name: 'Corregir y rectificar cajas', module: 'Producción', description: 'Editar unidades empacadas y devolver saldo' },
  { code: 'packing.print_labels', name: 'Imprimir rótulos y Packing List', module: 'Producción', description: 'Generar PDF de caja X de N y lista de despacho' },
  // Módulo Inventarios
  { code: 'inventory.read', name: 'Consultar existencias', module: 'Inventarios', description: 'Ver stock de parafinas, velones y cirios' },
  { code: 'inventory.manage', name: 'Administrar catálogo y presentaciones', module: 'Inventarios', description: 'Crear productos, presentaciones comerciales y parámetros de stock mínimo' },
  { code: 'inventory.movements', name: 'Registrar movimientos y ajustes', module: 'Inventarios', description: 'Ejecutar entradas, salidas PEPS, traslados y ajustes con concepto contable' },
  { code: 'inventory.kardex', name: 'Kardex valorizado PEPS', module: 'Inventarios', description: 'Consultar movimientos y valoración contable' },
  // Módulo Producción (Fase 3)
  { code: 'production.read', name: 'Consultar órdenes de producción', module: 'Producción', description: 'Visualizar tablero de órdenes de fabricación, costos y avance operativo' },
  { code: 'production.manage', name: 'Gestionar órdenes de fabricación', module: 'Producción', description: 'Programar, iniciar y finalizar lotes de fabricación' },
  { code: 'production.formulas', name: 'Administrar recetas versionadas', module: 'Producción', description: 'Crear y actualizar fichas maestras con versionado inmutable, MOD y CIF' },
]

// Mapeo de Permisos por Rol
const ROLE_PERMISSIONS_MAP: Record<string, string[]> = {
  ADMIN: PERMISSIONS.map((p) => p.code), // Acceso total
  VENTAS: [
    'orders.read',
    'orders.create',
    'orders.reprogram',
    'orders.invoice',
    'inventory.read',
    'production.read',
    'packing.read',
  ],
  JEFE_PLANTA: [
    'orders.read',
    'packing.read',
    'packing.create_box',
    'packing.correct_box',
    'packing.print_labels',
    'inventory.read',
    'inventory.manage',
    'inventory.movements',
    'inventory.kardex',
    'production.read',
    'production.manage',
    'production.formulas',
  ],
  ALISTAMIENTO: [
    'orders.read',
    'packing.read',
    'packing.create_box',
    'packing.correct_box',
    'packing.print_labels',
  ],
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() || 'admin@vvcsanisaac.com'
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'SanIsaac2026*'

  console.log('Iniciando seed de la base de datos (Fase 2: RBAC y Auditoría)...')

  // 1. Upsert de los 4 Roles Oficiales
  const savedRoles: Record<string, string> = {}
  for (const r of ROLES) {
    const roleRecord = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: { name: r.name, description: r.description },
    })
    savedRoles[r.name] = roleRecord.id
    console.log(`Rol asegurado: ${roleRecord.name} (ID: ${roleRecord.id})`)
  }

  // 2. Upsert de Permisos Granulares
  const savedPermissions: Record<string, string> = {}
  for (const p of PERMISSIONS) {
    const permRecord = await prisma.permission.upsert({
      where: { code: p.code },
      update: { name: p.name, module: p.module, description: p.description },
      create: { code: p.code, name: p.name, module: p.module, description: p.description },
    })
    savedPermissions[p.code] = permRecord.id
  }
  console.log(`Permisos granulares catalogados: ${PERMISSIONS.length}`)

  // 3. Vincular Permisos a cada Rol
  for (const [roleName, permCodes] of Object.entries(ROLE_PERMISSIONS_MAP)) {
    const roleId = savedRoles[roleName]
    if (!roleId) continue

    for (const code of permCodes) {
      const permissionId = savedPermissions[code]
      if (!permissionId) continue

      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId,
            permissionId,
          },
        },
        update: {},
        create: {
          roleId,
          permissionId,
        },
      })
    }
  }
  console.log('Matriz de permisos asignada a roles exitosamente.')

  // 4. Hash con bcryptjs para contraseñas seguras
  const saltRounds = 10
  const adminHash = await bcrypt.hash(adminPassword, saltRounds)
  const defaultCollabHash = await bcrypt.hash('SanIsaac2026*', saltRounds)

  // 5. Upsert del Usuario Administrador Principal
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      passwordHash: adminHash,
      isActive: true,
      roleId: savedRoles.ADMIN,
      assignedBranch: 'Sede Administrativa Bogotá',
      costCenter: 'CC-200 Administración',
    },
    create: {
      name: 'Administrador San Isaac',
      email: adminEmail,
      passwordHash: adminHash,
      isActive: true,
      roleId: savedRoles.ADMIN,
      assignedBranch: 'Sede Administrativa Bogotá',
      costCenter: 'CC-200 Administración',
    },
  })
  console.log(`Usuario administrador asegurado: ${adminUser.email} (ID: ${adminUser.id})`)

  // 6. Colaboradores de Fábrica y Planta para los 4 Roles
  const PLANT_USERS = [
    {
      name: 'Carlos Alberto Méndez',
      email: 'carlos.mendez@vvcsanisaac.com',
      role: 'JEFE_PLANTA',
      assignedBranch: 'Planta Principal Guaduas',
      costCenter: 'CC-100 Producción',
    },
    {
      name: 'Sonia Esperanza Pardo',
      email: 'sonia.pardo@vvcsanisaac.com',
      role: 'VENTAS',
      assignedBranch: 'Sede Administrativa Bogotá',
      costCenter: 'CC-400 Ventas',
    },
    {
      name: 'Jorge Eliécer Duarte',
      email: 'jorge.duarte@vvcsanisaac.com',
      role: 'ALISTAMIENTO',
      assignedBranch: 'Bodega Central Guaduas',
      costCenter: 'CC-300 Logística',
    },
  ]

  for (const pu of PLANT_USERS) {
    const roleId = savedRoles[pu.role]
    if (!roleId) continue

    await prisma.user.upsert({
      where: { email: pu.email },
      update: {
        name: pu.name,
        roleId,
        assignedBranch: pu.assignedBranch,
        costCenter: pu.costCenter,
        isActive: true,
      },
      create: {
        name: pu.name,
        email: pu.email,
        passwordHash: defaultCollabHash,
        roleId,
        assignedBranch: pu.assignedBranch,
        costCenter: pu.costCenter,
        isActive: true,
      },
    })
  }
  console.log(`Colaboradores de planta y ventas asegurados (${PLANT_USERS.length} usuarios).`)

  // 7. Sembrado Fase 3: Bodegas, Catálogo Maestro, Lotes PEPS, Recetas y Órdenes de Producción
  console.log('Iniciando seed Fase 3 (Inventarios PEPS y Producción)...')

  const WAREHOUSES = [
    {
      code: 'BOD-MP-01',
      name: 'Bodega 1 - Materias Primas',
      type: 'MATERIAS_PRIMAS' as const,
      branch: 'Planta Principal Guaduas',
      pucAccount: '140501 - Inventario Materias Primas',
    },
    {
      code: 'BOD-INS-02',
      name: 'Bodega 2 - Insumos Menores y Químicos',
      type: 'INSUMOS' as const,
      branch: 'Planta Principal Guaduas',
      pucAccount: '140501 - Inventario Insumos',
    },
    {
      code: 'BOD-PP-1410',
      name: 'Área de Pailas y Fundición (Planta)',
      type: 'PRODUCTO_EN_PROCESO' as const,
      branch: 'Planta Principal Guaduas',
      pucAccount: '141001 - Productos en proceso',
    },
    {
      code: 'BOD-PT-1430',
      name: 'Bodega 3 - Despachos',
      type: 'PRODUCTO_TERMINADO' as const,
      branch: 'Planta Principal Guaduas',
      pucAccount: '143005 - Inventario Producto Terminado',
    },
  ]

  const savedWarehouses: Record<string, string> = {}
  for (const wh of WAREHOUSES) {
    const whRecord = await prisma.warehouse.upsert({
      where: { code: wh.code },
      update: { name: wh.name, type: wh.type, branch: wh.branch, pucAccount: wh.pucAccount },
      create: wh,
    })
    savedWarehouses[wh.code] = whRecord.id
  }
  console.log(`Bodegas operativas aseguradas: ${WAREHOUSES.length}`)

  // Mapear y sembrar los 15 productos, presentaciones y lotes desde inventory.json
  const savedProductsBySku: Record<string, string> = {}
  for (const item of rawInventory) {
    const catMap: Record<string, 'MATERIA_PRIMA' | 'INSUMO' | 'PRODUCTO_EN_PROCESO' | 'PRODUCTO_TERMINADO'> = {
      'Materia prima': 'MATERIA_PRIMA',
      Insumo: 'INSUMO',
      'Producto en proceso': 'PRODUCTO_EN_PROCESO',
      'Producto terminado': 'PRODUCTO_TERMINADO',
    }
    const category = catMap[item.category] || 'PRODUCTO_TERMINADO'

    const product = await prisma.product.upsert({
      where: { sku: item.sku },
      update: {
        name: item.name,
        category,
        baseUnit: item.baseUnit,
        minimumStock: item.minimumStock,
        pucAccount: item.pucAccount,
        isWebVisible: category === 'PRODUCTO_TERMINADO',
      },
      create: {
        sku: item.sku,
        name: item.name,
        category,
        baseUnit: item.baseUnit,
        minimumStock: item.minimumStock,
        pucAccount: item.pucAccount,
        isWebVisible: category === 'PRODUCTO_TERMINADO',
      },
    })
    savedProductsBySku[item.sku] = product.id

    await prisma.productPresentation.upsert({
      where: {
        productId_name: {
          productId: product.id,
          name: item.commercialPresentation,
        },
      },
      update: { unitsPerPresentation: item.baseUnitEquivalent, isDefault: true },
      create: {
        productId: product.id,
        name: item.commercialPresentation,
        unitsPerPresentation: item.baseUnitEquivalent,
        isDefault: true,
      },
    })

    const whCode =
      category === 'MATERIA_PRIMA'
        ? 'BOD-MP-01'
        : category === 'INSUMO'
        ? 'BOD-INS-02'
        : category === 'PRODUCTO_EN_PROCESO'
        ? 'BOD-PP-1410'
        : 'BOD-PT-1430'

    await prisma.inventoryLot.upsert({
      where: { lotCode: item.batchNumber },
      update: {
        availableQuantity: item.currentStock,
        unitCostCOP: item.unitCostCOP,
      },
      create: {
        lotCode: item.batchNumber,
        productId: product.id,
        warehouseId: savedWarehouses[whCode],
        productionDate: new Date(item.productionDate),
        initialQuantity: item.currentStock,
        availableQuantity: item.currentStock,
        unitCostCOP: item.unitCostCOP,
        origin: category === 'PRODUCTO_TERMINADO' ? 'PRODUCCION' : 'COMPRA',
      },
    })
  }
  console.log(`Catálogo de productos y lotes PEPS asegurados: ${rawInventory.length} referencias.`)

  // Sembrar Recetas Versionadas y las 8 Órdenes de Producción desde production.json
  for (const ord of rawProduction) {
    let productId = Object.entries(savedProductsBySku).find(([sku]) =>
      ord.productName.toLowerCase().includes(sku.split('-')[1]?.toLowerCase() || '')
    )?.[1]

    if (!productId) {
      // Crear producto terminado si no estaba en los 15 lotes iniciales
      const fallbackSku = `PT-${ord.formulaCode.replace('FORM-', '')}`
      const prod = await prisma.product.upsert({
        where: { sku: fallbackSku },
        update: { name: ord.productName },
        create: {
          sku: fallbackSku,
          name: ord.productName,
          category: 'PRODUCTO_TERMINADO',
          baseUnit: 'unidad',
          minimumStock: 100,
          pucAccount: '143005 - Inventario Producto Terminado',
          isWebVisible: true,
        },
      })
      productId = prod.id
      savedProductsBySku[fallbackSku] = prod.id
    }

    const formula = await prisma.formula.upsert({
      where: { code: ord.formulaCode },
      update: { name: `Ficha Técnica - ${ord.productName}` },
      create: {
        code: ord.formulaCode,
        name: `Ficha Técnica - ${ord.productName}`,
        productId,
      },
    })

    const formulaVersion = await prisma.formulaVersion.upsert({
      where: {
        formulaId_version: {
          formulaId: formula.id,
          version: 1,
        },
      },
      update: {
        modCostPerUnit: ord.modCostCOP || 650,
        cifCostPerUnit: ord.cifCostCOP || 460,
        isActive: true,
      },
      create: {
        formulaId: formula.id,
        version: 1,
        isActive: true,
        modCostPerUnit: ord.modCostCOP || 650,
        cifCostPerUnit: ord.cifCostCOP || 460,
        notes: 'Versión oficial aprobada en Planta Principal Guaduas',
      },
    })

    if (Array.isArray(ord.formula)) {
      for (const ing of ord.formula) {
        const ingRecord = ing as {
          sku: string
          quantityKg?: number
          quantityMt?: number
          quantityUd?: number
          wastePercent?: number
        }
        const ingProductId = savedProductsBySku[ingRecord.sku]
        if (!ingProductId) continue
        const qty = ingRecord.quantityKg || ingRecord.quantityMt || ingRecord.quantityUd || 0.1
        await prisma.formulaIngredient.upsert({
          where: {
            formulaVersionId_productId: {
              formulaVersionId: formulaVersion.id,
              productId: ingProductId,
            },
          },
          update: {
            quantityPerUnit: qty,
            wastePercent: ingRecord.wastePercent || 0,
          },
          create: {
            formulaVersionId: formulaVersion.id,
            productId: ingProductId,
            quantityPerUnit: qty,
            wastePercent: ingRecord.wastePercent || 0,
          },
        })
      }
    }

    const statusMap: Record<string, 'PROGRAMADA' | 'EN_PROCESO' | 'TERMINADA' | 'SUSPENDIDA'> = {
      Programada: 'PROGRAMADA',
      'En proceso': 'EN_PROCESO',
      Terminada: 'TERMINADA',
      Suspendida: 'SUSPENDIDA',
    }
    const dbStatus = statusMap[ord.status] || 'PROGRAMADA'

    await prisma.productionOrder.upsert({
      where: { orderNumber: ord.orderNumber },
      update: {
        status: dbStatus,
        producedQuantity: ord.producedQuantity,
        wasteKg: ord.wasteKg,
        estimatedCostCOP: ord.estimatedCostCOP,
        realCostCOP: ord.realCostCOP ?? null,
      },
      create: {
        orderNumber: ord.orderNumber,
        formulaVersionId: formulaVersion.id,
        productId,
        plannedQuantity: ord.plannedQuantity,
        producedQuantity: ord.producedQuantity,
        wasteKg: ord.wasteKg,
        targetLotCode: ord.targetBatch,
        status: dbStatus,
        startDate: new Date(ord.startDate),
        finishDate: dbStatus === 'TERMINADA' ? new Date() : null,
        estimatedCostCOP: ord.estimatedCostCOP,
        realCostCOP: ord.realCostCOP ?? null,
        createdById: adminUser.id,
      },
    })
  }
  console.log(`Fórmulas versionadas y órdenes de producción aseguradas: ${rawProduction.length} órdenes.`)

  // 8. Registro de Auditoría Inicial
  await prisma.auditLog.create({
    data: {
      action: 'SYSTEM_INITIALIZATION',
      entity: 'System',
      entityId: 'init-phase-3',
      details: 'Sembrado completo Fase 2 y Fase 3: RBAC, bodegas Guaduas, catálogo de 15 productos, lotes PEPS, recetas v1 y 8 órdenes de producción.',
      userName: adminUser.name,
      userId: adminUser.id,
      ipAddress: '127.0.0.1 (Local)',
    },
  })
  console.log('Registro de auditoría inicial creado con éxito.')
  console.log('Seed Fases 2 y 3 completado exitosamente.')
}

main()
  .catch(async (error) => {
    console.error('Error durante la ejecución del seed:', error)
    await prisma.$disconnect()
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
