import { useEffect, useState, type FormEvent } from 'react'
import { Button } from './Button'
import { Card } from './Card'
import { Alerta, Campo, Cargando, inputCls, useCarga } from './ui'
import { api, mensajeError } from '../lib/api'
import type { ProgramaOpt } from '../lib/types'

export const etiquetaPrograma = (p: ProgramaOpt) => `${p.nombre_carrera}${p.version ? ` (versión ${p.version})` : ''}`

// Cuatrimestres en los que un alumno puede estar en Educación Dual según el plan de estudios:
// plan 2020 del 6º al 8º; plan 2024 (y posteriores) del 3º al 8º. Academy valida lo mismo.
export function cuatrimestresPermitidos(version: string | null | undefined): number[] {
  const desde = String(version ?? '').trim().startsWith('2020') ? 6 : 3
  return Array.from({ length: 8 - desde + 1 }, (_, i) => desde + i)
}

// Combo del cuatrimestre: sus opciones dependen del programa elegido (sin programa queda deshabilitado).
export function SelectCuatrimestre({ programa, value, onChange, required = true }: {
  programa: ProgramaOpt | undefined
  value: string
  onChange: (v: string) => void
  required?: boolean
}) {
  const opciones = programa ? cuatrimestresPermitidos(programa.version) : []
  return (
    <select className={inputCls} required={required} disabled={!programa} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{programa ? 'Selecciona…' : 'Primero elige tu programa educativo'}</option>
      {opciones.map((c) => <option key={c} value={c}>{c}º cuatrimestre</option>)}
    </select>
  )
}

// Si el cuatrimestre elegido no está permitido en el programa nuevo, se limpia.
export const ajustarCuatrimestre = (programa: ProgramaOpt | undefined, cuatri: string) =>
  programa && cuatrimestresPermitidos(programa.version).includes(Number(cuatri)) ? cuatri : ''

// Datos de carrera y cuatrimestre que se capturaron en el registro y aún no se guardan en academy
// (por ejemplo, porque academy no respondió). El panel los reintenta sin volver a preguntar.
const CLAVE_PENDIENTE = 'uttecdual.perfilPendiente'
interface PerfilPendiente { id_cat_user: number; id_programa: number; cuatrimestre_actual: number }

export function guardarPerfilPendiente(p: PerfilPendiente) {
  localStorage.setItem(CLAVE_PENDIENTE, JSON.stringify(p))
}
export function leerPerfilPendiente(idCatUser: number): PerfilPendiente | null {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE_PENDIENTE) ?? 'null') as PerfilPendiente | null
    return p && p.id_cat_user === idCatUser ? p : null
  } catch {
    return null
  }
}
export const borrarPerfilPendiente = () => localStorage.removeItem(CLAVE_PENDIENTE)

// La cuenta del alumno vive en personal y su perfil académico en academy. Solo se muestra si al registrarse
// no se pudo crear el perfil y el reintento automático también falló (o la cuenta la dio de alta alguien
// más sin perfil). Llega precargado con lo que el alumno capturó en el registro.
export function CompletarPerfilAlumno({ onListo, inicial, errorInicial }: {
  onListo: () => void
  inicial?: { id_programa: number; cuatrimestre_actual: number } | null
  errorInicial?: string | null
}) {
  const progs = useCarga(() => api.get<ProgramaOpt[]>('/auth/programas'))
  const [idPrograma, setIdPrograma] = useState(inicial ? String(inicial.id_programa) : '')
  const [cuatri, setCuatri] = useState(inicial ? String(inicial.cuatrimestre_actual) : '')
  const [error, setError] = useState<string | null>(errorInicial ?? null)
  const [enviando, setEnviando] = useState(false)
  const programa = progs.datos?.find((p) => String(p.id) === idPrograma)

  // Al cargar el catálogo, descarta un cuatrimestre precargado que el programa no permite
  useEffect(() => {
    if (programa) setCuatri((c) => ajustarCuatrimestre(programa, c))
  }, [programa])

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      await api.post('/alumno/perfil', { id_programa: Number(idPrograma), cuatrimestre_actual: Number(cuatri) })
      borrarPerfilPendiente()
      onListo()
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Card title="Completa tu perfil académico">
      <form onSubmit={enviar} className="max-w-md space-y-3">
        <p className="text-sm text-slate-600">
          {inicial
            ? 'No pudimos guardar tu programa educativo y cuatrimestre al registrarte. Revisa los datos y guárdalos de nuevo.'
            : 'Antes de continuar indica tu programa educativo y el cuatrimestre que cursas. Tu matrícula se toma de tu cuenta.'}
        </p>
        {progs.cargando ? <Cargando /> : (
          <Campo label="Programa Educativo">
            <select className={inputCls} required value={idPrograma} onChange={(e) => {
              setIdPrograma(e.target.value)
              setCuatri((c) => ajustarCuatrimestre(progs.datos?.find((p) => String(p.id) === e.target.value), c))
            }}>
              <option value="">Selecciona…</option>
              {progs.datos?.map((p) => <option key={p.id} value={p.id}>{etiquetaPrograma(p)}</option>)}
            </select>
          </Campo>
        )}
        <Campo label="Cuatrimestre actual" ayuda="Plan 2020: del 6º al 8º. Plan 2024: del 3º al 8º.">
          <SelectCuatrimestre programa={programa} value={cuatri} onChange={setCuatri} />
        </Campo>
        {(error || progs.error) && <Alerta>{error ?? progs.error}</Alerta>}
        <Button type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar'}</Button>
      </form>
    </Card>
  )
}
