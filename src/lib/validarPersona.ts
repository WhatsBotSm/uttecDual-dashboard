// Validaciones de los datos de contacto del Mentor de UE y del responsable. personal y academy validan lo mismo.
// Cada función devuelve el mensaje de error, o '' si el valor es correcto.
const LETRAS = /^\p{L}[\p{L}\s.'’-]*$/u
const GRADO = /^\p{L}[\p{L}\s.,()/-]*$/u
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const errorGrado = (v: string) => (v.trim() && !GRADO.test(v.trim()) ? 'Usa solo letras, por ejemplo: Ing., Lic. o Mtro.' : '')

export function errorNombre(v: string, falta: string) {
  if (!v.trim()) return falta
  return LETRAS.test(v.trim()) ? '' : 'Usa solo letras, sin números ni símbolos.'
}

export const errorNombreCompleto = (v: string) =>
  errorNombre(v, 'Escribe el nombre completo.') || (v.trim().split(/\s+/).length < 2 ? 'Escribe nombre y al menos un apellido.' : '')

export const errorTelefono = (v: string) => (v && !/^\d{10}$/.test(v) ? `Debe tener 10 dígitos (llevas ${v.length}).` : '')

export function errorCorreo(v: string, obligatorio: boolean) {
  if (!v.trim()) return obligatorio ? 'Escribe el correo electrónico.' : ''
  return CORREO.test(v.trim()) ? '' : 'Escribe un correo válido, por ejemplo: nombre@empresa.com'
}
