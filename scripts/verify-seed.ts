import { PrismaClient } from '@prisma/client'

// Cargar variables de entorno si el script se ejecuta directamente con tsx
try {
  if (typeof (process as unknown as { loadEnvFile?: (path?: string) => void }).loadEnvFile === 'function') {
    try { (process as unknown as { loadEnvFile: (path: string) => void }).loadEnvFile('.env.local') } catch {}
    try { (process as unknown as { loadEnvFile: (path: string) => void }).loadEnvFile('.env') } catch {}
  }
} catch {}

const prisma = new PrismaClient()

async function main() {
  console.log('--- VERIFICACIÓN DE FASE 2: RBAC Y AUDITORÍA EN BASE DE DATOS ---')

  const totalRoles = await prisma.role.count()
  const totalPermissions = await prisma.permission.count()
  const totalUsers = await prisma.user.count()
  const totalLogs = await prisma.auditLog.count()

  console.log(`\nTotal de Roles registrados: ${totalRoles}`)
  const roles = await prisma.role.findMany({ include: { permissions: { include: { permission: true } } } })
  roles.forEach((role) => {
    console.log(`  -> Rol: "${role.name}" (${role.permissions.length} permisos asignados) | ID: ${role.id}`)
  })

  console.log(`\nTotal de Permisos Granulares registrados: ${totalPermissions}`)

  console.log(`\nTotal de Usuarios registrados: ${totalUsers}`)
  const users = await prisma.user.findMany({ include: { role: true } })
  users.forEach((user) => {
    console.log(`  -> Usuario: "${user.email}" | Nombre: "${user.name}" | Rol: "${user.role.name}" | Sede: "${user.assignedBranch}"`)
  })

  console.log(`\nTotal de Registros de Auditoría: ${totalLogs}`)
  const logs = await prisma.auditLog.findMany({ take: 5, orderBy: { createdAt: 'desc' } })
  logs.forEach((log) => {
    console.log(`  -> [${log.action}] ${log.entity} - ${log.details} (${log.userName || 'Sistema'})`)
  })

  console.log('\n--- VERIFICACIÓN DE FASE 3: INVENTARIOS Y PRODUCCIÓN ---')
  const totalWarehouses = await prisma.warehouse.count()
  const totalProducts = await prisma.product.count()
  const totalLots = await prisma.inventoryLot.count()
  const totalFormulas = await prisma.formula.count()
  const totalOrders = await prisma.productionOrder.count()

  console.log(`  -> Bodegas Guaduas: ${totalWarehouses}`)
  console.log(`  -> Productos catalogados: ${totalProducts}`)
  console.log(`  -> Lotes PEPS activos: ${totalLots}`)
  console.log(`  -> Recetas / Fórmulas: ${totalFormulas}`)
  console.log(`  -> Órdenes de Producción: ${totalOrders}`)

  console.log('\n--- RESULTADO DE LA PRUEBA FASES 2 Y 3 ---')
  if (totalRoles >= 4 && totalPermissions >= 21 && totalUsers >= 4 && totalProducts >= 15 && totalOrders >= 8) {
    console.log('✅ ÉXITO: Fases 2 y 3 sembradas íntegramente en Supabase.')
  } else {
    console.log(`⚠️ ALERTA: Revisar conteos (${totalRoles} roles, ${totalPermissions} permisos, ${totalProducts} productos, ${totalOrders} órdenes).`)
  }
}

main()
  .catch((e) => {
    console.error('Error al verificar:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
