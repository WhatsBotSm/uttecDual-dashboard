import { useState } from 'react'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Modal } from '../../components/Modal'
import { Table } from '../../components/Table'
import { Alerta, Campo, Cargando, Titulo, fechaCorta, inputCls, useCarga } from '../../components/ui'
import { api, mensajeError } from '../../lib/api'
import { siglasPrograma } from '../../lib/programas'
import type { PersonaVista } from '../../lib/types'

interface SolicitudUe {
  id_solicitud: number; estatus: string; notas: string | null; nombre_proyecto: string | null; fecha_solicitud: string
  respuesta: string | null; fecha_respuesta: string | null
  matricula: string; cuatrimestre_actual: number; nombre_carrera: string; version: string; alumno: PersonaVista | null
}
const esNueva = (s: SolicitudUe) => ['PENDIENTE', 'EN_PROCESO'].includes(s.estatus)

// Unidad Económica (Mentor de UE): solicitudes de interés que los alumnos enviaron a su empresa
export function SolicitudesUePage() {
  const { datos, error, cargando, recargar } = useCarga(() => api.get<SolicitudUe[]>('/mentor-ue/solicitudes'))
  const [filtro, setFiltro] = useState<'nuevas' | 'atendidas'>('nuevas')
  const [ver, setVer] = useState<SolicitudUe | null>(null)
  const [respuesta, setRespuesta] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const nuevas = (datos ?? []).filter(esNueva)
  const filas = filtro === 'nuevas' ? nuevas : (datos ?? []).filter((s) => !esNueva(s))
  const abrir = (s: SolicitudUe) => { setErr(null); setRespuesta(''); setVer(s) }
  const responder = async (acepta: boolean) => {
    if (!ver) return
    setErr(null)
    setGuardando(true)
    try {
      await api.put(`/mentor-ue/solicitudes/${ver.id_solicitud}`, { acepta, respuesta })
      const nombre = ver.alumno?.nombre_completo ?? ver.matricula
      setMsg(acepta ? `Aceptaste a ${nombre}. El Enlace de Educación Dual hará su asignación.` : `Cancelaste la solicitud de ${nombre}. El alumno verá el motivo.`)
      setVer(null)
      recargar()
    } catch (e) { setErr(mensajeError(e)) } finally { setGuardando(false) }
  }

  return (
    <div className="space-y-6">
      <Titulo sub="Alumnos que ya pasaron sus evaluaciones de ingreso y solicitaron hacer su estancia en tu unidad económica. Acepta o cancela cada solicitud y explica por qué.">Solicitudes de alumnos</Titulo>
      {msg && <Alerta tipo="ok">{msg}</Alerta>}
      {error && <Alerta>{error}</Alerta>}
      <select aria-label="Filtrar solicitudes" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={filtro} onChange={(e) => setFiltro(e.target.value as 'nuevas' | 'atendidas')}>
        <option value="nuevas">Nuevas ({nuevas.length})</option><option value="atendidas">Atendidas</option>
      </select>
      <Card>
        {cargando && !datos ? <Cargando /> : (
          <Table apilar rows={filas} rowKey={(s) => String(s.id_solicitud)} onRowClick={abrir} emptyMessage={filtro === 'nuevas' ? 'No hay solicitudes nuevas.' : 'Aún no has atendido solicitudes.'} columns={[
            { header: 'Alumno', render: (s) => <button type="button" className="text-left font-medium text-brand-600 hover:underline" onClick={(e) => { e.stopPropagation(); abrir(s) }}>{s.alumno?.nombre_completo ?? s.matricula}</button> },
            { header: 'Programa Educativo', render: (s) => <span title={s.nombre_carrera}>{siglasPrograma(s.nombre_carrera, s.version)}</span> },
            { header: 'Cuatrimestre actual', render: (s) => `${s.cuatrimestre_actual}º` },
            { header: 'Iniciativa', render: (s) => s.nombre_proyecto ?? 'Cualquiera' },
            { header: 'Fecha', render: (s) => fechaCorta(s.fecha_solicitud) },
            { header: 'Estatus', render: (s) => <Badge>{s.estatus}</Badge> },
          ]} />
        )}
      </Card>
      <Modal open={!!ver} title={ver?.alumno?.nombre_completo ?? 'Solicitud'} onClose={() => !guardando && setVer(null)} footer={ver && esNueva(ver) ? <>
        <Button variant="danger" disabled={guardando || !respuesta.trim()} onClick={() => responder(false)}>Cancelar solicitud</Button>
        <Button disabled={guardando} onClick={() => responder(true)}>Aceptar alumno</Button>
      </> : undefined}>
        {ver && (
          <div className="space-y-4">
            <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
              {([
                ['Matrícula', ver.matricula], ['Programa Educativo', `${ver.nombre_carrera} (${ver.version})`],
                ['Cuatrimestre actual', `${ver.cuatrimestre_actual}º`], ['Iniciativa solicitada', ver.nombre_proyecto ?? 'Cualquiera'],
                ['Correo', ver.alumno?.correo], ['Teléfono', ver.alumno?.telefono],
                ['Fecha de solicitud', fechaCorta(ver.fecha_solicitud)], ['Notas del alumno', ver.notas],
              ] as [string, string | null | undefined][]).map(([k, v]) => (
                <div key={k} className="min-w-0"><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{k}</dt><dd className="break-words text-slate-900">{v || '—'}</dd></div>
              ))}
            </dl>
            {esNueva(ver) ? (
              <Campo label="¿Por qué aceptas o cancelas la solicitud?" ayuda="Obligatorio para cancelar. Lo verán el alumno y el Enlace de Educación Dual.">
                <textarea className={inputCls} rows={3} maxLength={2000} value={respuesta} onChange={(e) => setRespuesta(e.target.value)} />
              </Campo>
            ) : (
              <Alerta tipo={ver.estatus === 'ACEPTADA' ? 'ok' : 'aviso'}><strong>{ver.estatus}</strong>{ver.fecha_respuesta ? ` el ${fechaCorta(ver.fecha_respuesta)}` : ''}. {ver.respuesta ?? 'Sin explicación registrada.'}</Alerta>
            )}
            {err && <Alerta>{err}</Alerta>}
          </div>
        )}
      </Modal>
    </div>
  )
}
