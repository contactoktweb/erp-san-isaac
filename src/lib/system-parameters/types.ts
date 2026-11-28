/**
 * Tipos del catálogo de Parámetros Generales del ERP ("Cero Reglas Fijas en Código").
 * Cada parámetro se persistirá en Fase 3 en las tablas `SystemParameter` y
 * `SystemParameterVersion` (ver prisma/schema.prisma), editables por el rol Administrador.
 */

export type ParameterDomain = 'tributario' | 'nomina' | 'produccion' | 'comercial'

/**
 * Unidad de presentación del valor.
 * - `percent`: el valor se almacena tal como lo lee el usuario (19 = 19 %).
 * - `account`: el valor es un código PUC (texto).
 */
export type ParameterUnit =
  | 'COP'
  | 'percent'
  | 'hours'
  | 'hourOfDay'
  | 'days'
  | 'folios'
  | 'SMMLV'
  | 'UVT'
  | 'year'
  | 'account'

export type ParameterValue = number | string

/** Versión con fecha de vigencia: permite programar cambios normativos futuros. */
export interface ParameterVersion {
  value: ParameterValue
  /** Fecha ISO (YYYY-MM-DD) desde la cual rige el valor */
  effectiveFrom: string
  /** Soporte normativo o motivo del cambio */
  note?: string
}

export interface SystemParameterDefinition {
  /** Clave única estable, formato `dominio.nombre_parametro` */
  key: string
  domain: ParameterDomain
  /** Agrupador visual dentro del dominio */
  group: string
  label: string
  description: string
  unit: ParameterUnit
  legalReference?: string
  pucDebit?: string
  pucCredit?: string
  /** Historial ordenado ascendentemente por `effectiveFrom` */
  versions: ParameterVersion[]
  /** Restricciones de validación para el formulario de edición */
  min?: number
  max?: number
  step?: number
  /** Indica que el valor es referencial y debe ser confirmado por San Isaac SAS */
  isReferenceValue?: boolean
}

export interface ParameterChangeEntry {
  id: string
  key: string
  label: string
  previousValue: ParameterValue
  newValue: ParameterValue
  effectiveFrom: string
  reason: string
  changedBy: string
  changedAt: string
}

export interface ParameterUpdateInput {
  value: ParameterValue
  effectiveFrom: string
  reason: string
  pucDebit?: string
  pucCredit?: string
  changedBy?: string
}

export const PARAMETER_DOMAIN_LABELS: Record<ParameterDomain, string> = {
  tributario: 'Tributario Nacional y Municipal (Guaduas)',
  nomina: 'Nómina, Jornada y Seguridad Social',
  produccion: 'Producción, Costeo CIF e Inventarios',
  comercial: 'Comercial, POS, DIAN y Societario',
}

export const PARAMETER_UNIT_LABELS: Record<ParameterUnit, string> = {
  COP: 'COP',
  percent: '%',
  hours: 'horas',
  hourOfDay: 'hora (24 h)',
  days: 'días',
  folios: 'folios',
  SMMLV: 'SMMLV',
  UVT: 'UVT',
  year: 'año',
  account: 'cuenta PUC',
}

