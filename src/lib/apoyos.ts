// Tipos de apoyo de la unidad económica. La API recibe los códigos (y el texto de «Otro») y guarda un texto legible,
// p. ej. «Transporte, Económico, Otro: becas de libros», que es el que se muestra y sale en los formatos.
export const TIPOS_APOYO = [['TRANSPORTE', 'Transporte'], ['COMEDOR', 'Comedor'], ['ECONOMICO', 'Económico'], ['OTRO', 'Otro'], ['NINGUNO', 'Ninguno']] as const
export type TipoApoyo = (typeof TIPOS_APOYO)[number][0]
export interface Apoyos { tipos: TipoApoyo[]; otro: string }

export const sinApoyo = (texto: string | null | undefined) => /^ninguno$/i.test((texto ?? '').trim())

// También entiende los textos libres capturados antes: lo que no corresponde a un tipo queda en «Otro».
export function leerApoyos(texto: string | null | undefined): Apoyos {
  const t = (texto ?? '').trim()
  if (sinApoyo(t)) return { tipos: ['NINGUNO'], otro: '' }
  const [, antes, explicito] = /^(.*?)(?:Otro: (.*))?$/s.exec(t) ?? ['', t, '']
  const patrones: [TipoApoyo, RegExp][] = [['TRANSPORTE', /transporte/gi], ['COMEDOR', /comedor/gi], ['ECONOMICO', /(apoyo\s+)?econ[oó]mico/gi]]
  let resto = antes
  const tipos: TipoApoyo[] = []
  for (const [tipo, re] of patrones) {
    const sin = resto.replace(re, '')
    if (sin !== resto) tipos.push(tipo)
    resto = sin
  }
  resto = resto.replace(/^[\s,.;]*(y\s+)?|(\s+y)?[\s,.;]*$/gi, '')
  const otro = [/^y?$/i.test(resto) ? '' : resto, explicito].filter(Boolean).join(', ')
  if (otro) tipos.push('OTRO')
  return { tipos, otro }
}

// «Ninguno» excluye a los demás
export const alternarApoyo = (a: Apoyos, tipo: TipoApoyo): Apoyos => {
  const tipos = a.tipos.includes(tipo) ? a.tipos.filter((t) => t !== tipo) : tipo === 'NINGUNO' ? [tipo] : [...a.tipos.filter((t) => t !== 'NINGUNO'), tipo]
  return { tipos, otro: tipos.includes('OTRO') ? a.otro : '' }
}

export const textoMonto = (apoyos: string | null | undefined, monto: string | null | undefined) => (sinApoyo(apoyos) ? 'N/A' : monto ? `$${monto}` : '—')
