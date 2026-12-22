import { useState, type FormEvent } from 'react'
import { Button } from './Button'
import { Card } from './Card'
import { Alerta, Campo, Cargando, inputCls, useCarga } from './ui'
import { api, mensajeError } from '../lib/api'
import type { ProgramaOpt } from '../lib/types'

export const etiquetaPrograma = (p: ProgramaOpt) => `${p.nombre_carrera}${p.version ? ` (versión ${p.version})` : ''}`

// La cuenta del alumno vive en personal y su perfil académico en academy. Si al registrarse no se pudo crear
// el perfil (o la cuenta la dio de alta alguien más sin perfil), aquí se completa.
export function CompletarPerfilAlumno({ onListo }: { onListo: () => void }) {
  const progs = useCarga(() => api.get<ProgramaOpt[]>('/auth/programas'))
  const [idPrograma, setIdPrograma] = useState('')
  const [cuatri, setCuatri] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      await api.post('/alumno/perfil', { id_programa: Number(idPrograma), cuatrimestre_actual: Number(cuatri) })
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
        <p className="text-sm text-slate-600">Antes de continuar indica tu carrera y el cuatrimestre que cursas. Tu matrícula se toma de tu cuenta.</p>
        {progs.cargando ? <Cargando /> : (
          <Campo label="Carrera (programa educativo)">
            <select className={inputCls} required value={idPrograma} onChange={(e) => setIdPrograma(e.target.value)}>
              <option value="">Selecciona…</option>
              {progs.datos?.map((p) => <option key={p.id} value={p.id}>{etiquetaPrograma(p)}</option>)}
            </select>
          </Campo>
        )}
        <Campo label="Cuatrimestre actual"><input className={inputCls} type="number" min={1} max={11} required value={cuatri} onChange={(e) => setCuatri(e.target.value)} /></Campo>
        {(error || progs.error) && <Alerta>{error ?? progs.error}</Alerta>}
        <Button type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar'}</Button>
      </form>
    </Card>
  )
}
