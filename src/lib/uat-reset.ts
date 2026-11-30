/** Frase exacta que el Administrador debe escribir para ejecutar el reinicio UAT. */
export const UAT_RESET_CONFIRMATION_PHRASE = 'REINICIAR PRODUCCION LIMPIA'

/** Tablas transaccionales que se vacían (orden inverso de dependencias FK). */
export const UAT_RESET_CLEARED_ENTITIES = [
  'Órdenes de producción y consumos de lotes',
  'Movimientos de Kardex y lotes PEPS de prueba',
  'Pedidos, cajas de empaque, facturas FEDV y tickets POS de prueba',
  'Cuentas por cobrar, recibos de caja y anticipos de prueba',
  'Órdenes de compra, recepciones, facturas causadas y documentos soporte de prueba',
  'Comprobantes de diario, partidas de conciliación y cola DIAN de prueba',
  'Novedades y liquidaciones de nómina de prueba',
  'Terceros ficticios (clientes y proveedores de prueba)',
] as const

/** Parametrización oficial que se conserva intacta. */
export const UAT_RESET_PRESERVED_ENTITIES = [
  'Usuarios, roles y permisos RBAC',
  'Plan Único de Cuentas (PUC a 6 dígitos)',
  'Parámetros Generales (UVT, SMMLV, recargos, tarifas, topes)',
  'Matriz Tributaria y Retenciones',
  'Resoluciones y consecutivos DIAN',
  'Estructura societaria (accionistas, capital, actas)',
  'Catálogo de artículos, recetas y bodegas',
] as const

