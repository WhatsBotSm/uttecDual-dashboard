// Siglas con las que la universidad identifica cada programa educativo. Se deducen del nombre porque el catálogo no
// guarda una sigla; un programa que no se reconoce se muestra con su nombre completo y versión.
export function siglasPrograma(nombre: string, version?: string | null): string {
  const n = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const conVersion = (s: string) => (version ? `${s} v${version}` : s)
  if (n.includes('innovacion digital')) {
    if (n.includes('redes')) return 'ITI (Redes)'
    if (n.includes('software') || n.includes('desarrollo')) return 'ITI (Software)'
  }
  if (n.includes('redes inteligentes')) return conVersion('IRI')
  if (n.includes('gestion de software')) return conVersion('IDS')
  return version ? `${nombre} (${version})` : nombre
}

// Último cuatrimestre del plan de estudios de cada versión
const ULTIMO_CUATRIMESTRE: Record<string, number> = { 2020: 11, 2024: 10 }
export const ultimoCuatrimestre = (version: string) => ULTIMO_CUATRIMESTRE[version] ?? 11

// Permanencia en Educación Dual, en cuatrimestres: mínimo 3 para todos; máximo 5 en la versión 2020 y 7 en la
// 2024. api-svc-academy valida lo mismo.
export const MIN_CUATRIMESTRES_DUAL = 3
const MAX_CUATRIMESTRES_DUAL: Record<string, number> = { 2020: 5, 2024: 7 }
export const opcionesDuracionDual = (version: string) => {
  const max = MAX_CUATRIMESTRES_DUAL[version] ?? 5
  return Array.from({ length: max - MIN_CUATRIMESTRES_DUAL + 1 }, (_, i) => MIN_CUATRIMESTRES_DUAL + i)
}
