'use client'

import { useSyncExternalStore } from 'react'
import {
  getSystemParametersServerSnapshot,
  getSystemParametersSnapshot,
  subscribeToSystemParameters,
  type ParameterStoreState,
} from './store'

/** Hook reactivo: re-renderiza cuando el Administrador modifica cualquier parámetro. */
export function useSystemParameters(): ParameterStoreState {
  return useSyncExternalStore(
    subscribeToSystemParameters,
    getSystemParametersSnapshot,
    getSystemParametersServerSnapshot,
  )
}

