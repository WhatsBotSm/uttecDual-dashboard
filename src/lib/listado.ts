import { useState } from 'react'

const normal = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// Búsqueda sin distinguir acentos ni mayúsculas; todas las palabras deben aparecer en alguno de los textos
export function coincide(busqueda: string, ...textos: (string | null | undefined)[]) {
  const donde = normal(textos.filter(Boolean).join(' '))
  return normal(busqueda).split(/\s+/).every((p) => donde.includes(p))
}

// Si al filtrar quedan menos páginas, se ajusta a la última que exista
export function usePaginas<T>(filas: T[], porPagina: number) {
  const [pedida, setPagina] = useState(1)
  const paginas = Math.max(1, Math.ceil(filas.length / porPagina))
  const pagina = Math.min(pedida, paginas)
  const desde = (pagina - 1) * porPagina
  return { visibles: filas.slice(desde, desde + porPagina), pagina, paginas, setPagina, desde: filas.length ? desde + 1 : 0, hasta: Math.min(desde + porPagina, filas.length), total: filas.length }
}
