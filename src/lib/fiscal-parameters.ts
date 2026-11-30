/**
 * Parámetros Generales Fiscales y Laborales.
 *
 * Fachada de compatibilidad sobre el catálogo de Parámetros Generales
 * (`@/lib/system-parameters`). Los valores NO están escritos aquí: cada propiedad
 * se resuelve en tiempo de ejecución desde el parámetro vigente, de modo que un
 * cambio realizado por el Administrador se refleja en todos los módulos.
 */
import { getNumericParameter } from '@/lib/system-parameters'

export interface FiscalParameters {
  /** Año gravable vigente */
  readonly fiscalYear: number
  /** Valor de la Unidad de Valor Tributario (UVT) vigente en COP */
  readonly uvtCOP: number
  /** Salario Mínimo Mensual Legal Vigente en COP */
  readonly smmlvCOP: number
  /** Auxilio de transporte mensual en COP (valor referencial pendiente de confirmación) */
  readonly transportAllowanceCOP: number
}

export const FISCAL_PARAMETERS: FiscalParameters = {
  get fiscalYear() {
    return getNumericParameter('tributario.anio_gravable')
  },
  get uvtCOP() {
    return getNumericParameter('tributario.uvt')
  },
  get smmlvCOP() {
    return getNumericParameter('nomina.smmlv')
  },
  get transportAllowanceCOP() {
    return getNumericParameter('nomina.auxilio_transporte')
  },
}

/**
 * Convierte una base expresada en UVT a pesos aplicando el redondeo DIAN.
 * Fórmula del cliente: Base Mínima ($) = REDONDEAR(Base_UVT × Valor_UVT, -3)
 * Ej.: 10 UVT × 52.374 = 523.740 → 524.000 · 2 UVT = 104.748 → 105.000
 */
export function uvtToPesos(baseUvt: number, uvtCOP: number = FISCAL_PARAMETERS.uvtCOP): number {
  if (!Number.isFinite(baseUvt) || baseUvt <= 0) return 0
  const roundingStep = getNumericParameter('tributario.redondeo_bases_dian')
  return Math.round((baseUvt * uvtCOP) / roundingStep) * roundingStep
}

/** Topes legales de Revisoría Fiscal para SAS (Ley 43 de 1990, Art. 13 par. 2) */
export const STATUTORY_AUDIT_THRESHOLDS_SMMLV = {
  get grossIncome() {
    return getNumericParameter('comercial.revisoria_ingresos_smmlv')
  },
  get grossAssets() {
    return getNumericParameter('comercial.revisoria_activos_smmlv')
  },
}

/** Calcula un tope legal en pesos multiplicando por el SMMLV vigente */
export function smmlvToPesos(multiplier: number, smmlvCOP: number = FISCAL_PARAMETERS.smmlvCOP): number {
  return multiplier * smmlvCOP
}

/** Límite de exoneración Art. 114-1 E.T. (trabajadores con menos de N SMMLV) */
export function getArt114SmmlvLimit(): number {
  return getNumericParameter('nomina.tope_art_114_1_smmlv')
}
