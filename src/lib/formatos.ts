import type { FormatoItem } from './types'

// El backend identifica el formato Ñ con la clave 'N' (contrato). Esa clave se usa tal cual en la API y en las
// comparaciones; este mapa es solo para mostrarla en la UI.
export const ETIQUETA_FORMATO: Record<FormatoItem['clave'], string> = { K: 'K', L: 'L', M: 'M', N: 'Ñ', O: 'O' }

// Orden en que el alumno los trabaja: K, L, M, los tres parciales del Ñ y al final el O
const ORDEN: FormatoItem['clave'][] = ['K', 'L', 'M', 'N', 'O']
export const enOrden = (formatos: FormatoItem[]) =>
  [...formatos].sort((a, b) => ORDEN.indexOf(a.clave) - ORDEN.indexOf(b.clave) || a.parcial - b.parcial)

export const nombreFormato = (clave: FormatoItem['clave']) => `Formato ${ETIQUETA_FORMATO[clave]}`
