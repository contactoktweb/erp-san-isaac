import { SYSTEM_PARAMETER_SEED } from './catalog'
import type {
  ParameterChangeEntry,
  ParameterUpdateInput,
  ParameterValue,
  ParameterVersion,
  SystemParameterDefinition,
} from './types'

/**
 * Almacén en memoria de Parámetros Generales (modo vista Fase 3).
 *
 * - Lectura síncrona desde cálculos (`getNumericParameter`) y reactiva desde React
 *   (`useSystemParameters`).
 * - Los cambios aplican inmediatamente en todos los módulos abiertos y se reinician
 *   al recargar la página (no se usa localStorage para evitar desajustes de hidratación).
 *
 * INTEGRACIÓN PENDIENTE: reemplazar `updateSystemParameter` por un server action que
 * inserte en `SystemParameterVersion` y precargar el estado inicial desde la BD.
 */

export interface ParameterStoreState {
  parameters: SystemParameterDefinition[]
  history: ParameterChangeEntry[]
}

function cloneSeed(): SystemParameterDefinition[] {
  return SYSTEM_PARAMETER_SEED.map((param) => ({
    ...param,
    versions: param.versions.map((version) => ({ ...version })),
  }))
}

const INITIAL_STATE: ParameterStoreState = { parameters: cloneSeed(), history: [] }

let state: ParameterStoreState = INITIAL_STATE
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function findDefinition(key: string): SystemParameterDefinition {
  const definition = state.parameters.find((param) => param.key === key)
  if (!definition) {
    throw new Error(`[SystemParameters] Parámetro no registrado en el catálogo: "${key}"`)
  }
  return definition
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Devuelve la versión vigente en la fecha indicada (la última con effectiveFrom ≤ fecha). */
export function resolveParameterVersion(
  definition: SystemParameterDefinition,
  at: Date = new Date(),
): ParameterVersion {
  const atIso = toIsoDate(at)
  const sorted = [...definition.versions].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
  const applicable = sorted.filter((version) => version.effectiveFrom <= atIso)
  return applicable[applicable.length - 1] ?? sorted[0]
}

/** Próxima versión programada (vigencia futura), si existe. */
export function getScheduledVersion(
  definition: SystemParameterDefinition,
  at: Date = new Date(),
): ParameterVersion | null {
  const atIso = toIsoDate(at)
  const future = definition.versions
    .filter((version) => version.effectiveFrom > atIso)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
  return future[0] ?? null
}

export function getParameterDefinition(key: string): SystemParameterDefinition {
  return findDefinition(key)
}

export function getParameterValue(key: string, at: Date = new Date()): ParameterValue {
  return resolveParameterVersion(findDefinition(key), at).value
}

export function getNumericParameter(key: string, at: Date = new Date()): number {
  const value = getParameterValue(key, at)
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) {
    throw new Error(`[SystemParameters] El parámetro "${key}" no es numérico.`)
  }
  return numeric
}

/** Para parámetros con unidad `percent`: 19 → 0.19 */
export function getRateParameter(key: string, at: Date = new Date()): number {
  return getNumericParameter(key, at) / 100
}

export function getTextParameter(key: string, at: Date = new Date()): string {
  return String(getParameterValue(key, at))
}

/**
 * Registra una nueva versión del parámetro. Si ya existe una versión con la misma
 * fecha de vigencia, la reemplaza (corrección de digitación).
 */
export function updateSystemParameter(key: string, input: ParameterUpdateInput): ParameterChangeEntry {
  const definition = findDefinition(key)
  const previousValue = resolveParameterVersion(definition).value

  const nextVersions = definition.versions.filter((v) => v.effectiveFrom !== input.effectiveFrom)
  nextVersions.push({ value: input.value, effectiveFrom: input.effectiveFrom, note: input.reason })
  nextVersions.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))

  const entry: ParameterChangeEntry = {
    id: `param-chg-${Date.now()}`,
    key,
    label: definition.label,
    previousValue,
    newValue: input.value,
    effectiveFrom: input.effectiveFrom,
    reason: input.reason,
    changedBy: input.changedBy ?? 'Administrador San Isaac',
    changedAt: new Date().toISOString(),
  }

  state = {
    parameters: state.parameters.map((param) =>
      param.key === key
        ? {
            ...param,
            versions: nextVersions,
            pucDebit: input.pucDebit ?? param.pucDebit,
            pucCredit: input.pucCredit ?? param.pucCredit,
          }
        : param,
    ),
    history: [entry, ...state.history],
  }
  emit()
  return entry
}

/** Elimina una versión programada a futuro (no permite borrar versiones ya vigentes). */
export function removeScheduledVersion(key: string, effectiveFrom: string): boolean {
  const definition = findDefinition(key)
  if (effectiveFrom <= toIsoDate(new Date())) return false
  if (definition.versions.length <= 1) return false

  state = {
    ...state,
    parameters: state.parameters.map((param) =>
      param.key === key
        ? { ...param, versions: param.versions.filter((v) => v.effectiveFrom !== effectiveFrom) }
        : param,
    ),
  }
  emit()
  return true
}

/** Restablece la semilla oficial (usado por la utilidad de reinicio UAT en modo vista). */
export function resetSystemParameters() {
  state = { parameters: cloneSeed(), history: [] }
  emit()
}

/** Suscripción usada por el hook reactivo (ver ./use-system-parameters.ts). */
export function subscribeToSystemParameters(listener: () => void) {
  return subscribe(listener)
}

export function getSystemParametersSnapshot(): ParameterStoreState {
  return state
}

export function getSystemParametersServerSnapshot(): ParameterStoreState {
  return INITIAL_STATE
}
