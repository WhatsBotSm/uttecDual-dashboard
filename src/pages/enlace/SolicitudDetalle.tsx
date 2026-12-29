import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Modal } from '../../components/Modal'
import { Table } from '../../components/Table'
import { Alerta, BotonIcono, Campo, Cargando, Titulo, fechaCorta, inputCls, useCarga } from '../../components/ui'
import { api, mensajeError } from '../../lib/api'
import { ajustarCuatrimestre, etiquetaPrograma, SelectCuatrimestre } from '../../components/PerfilAcademico'
import type { PerfilAlumno, ProgramaOpt } from '../../lib/types'

const ESTATUS = ['PENDIENTE', 'EN_PROCESO', 'ACEPTADA', 'RECHAZADA', 'CANCELADA']

interface NivelEscala { id_cat_escala: number; version: string; codigo: string; nombre: string; valor: number; orden: number }
interface EvaluacionIngreso {
  tipo: string
  nombre: string
  estatus: 'PENDIENTE' | 'EVALUADO'
  calificacion: { codigo: string; nombre: string; valor: number; version: string } | null
  observaciones: string | null
  fecha_registro: string | null
}
interface Dictamen { estatus: 'APTO' | 'NO_APTO' | 'PENDIENTE'; motivo: string; minimo: { codigo: string; nombre: string; valor: number } | null }
interface Evaluaciones {
  escala: NivelEscala[]
  evaluaciones: EvaluacionIngreso[]
  resumen: { total: number; evaluadas: number; pendientes: number; promedio: number | null }
  dictamen: Dictamen
}
interface CambioPrograma {
  id_bitacora_cambio_programa: number; fecha: string; razon: string
  carrera_anterior: string; version_anterior: string | null; carrera_nueva: string; version_nueva: string | null
  cuatrimestre_anterior: number | null; cuatrimestre_nuevo: number
}
interface SolicitudHist { id_solicitud: number; empresa: string; nombre_proyecto: string | null; estatus: string; fecha_solicitud: string }
interface Detalle extends Evaluaciones {
  solicitud: {
    id_solicitud: number; id_alumno: number; estatus: string; notas: string | null; fecha_solicitud: string; fecha_actualizacion: string | null
    respuesta?: string | null; fecha_respuesta?: string | null
    empresa: string; empresa_direccion: string | null; empresa_telefono: string | null; empresa_horarios: string | null; empresa_apoyos: string | null
    nombre_proyecto: string | null; iniciativa_descripcion: string | null
  }
  alumno: PerfilAlumno & { persona: { nombre_completo: string; correo: string; telefono: string | null; id_externo: string | null } | null }
  historial: SolicitudHist[]
  cambios_programa: CambioPrograma[]
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{etiqueta}</dt>
      <dd className="mt-0.5 break-words text-sm text-slate-900">{children || '—'}</dd>
    </div>
  )
}

// Sexta evaluación: la entrevista con la unidad económica. No usa la escala ni entra al promedio: su resultado es
// el de la solicitud, que responde el Mentor de UE o registra el Enlace cuando el alumno se lo notifica.
const ENTREVISTA_UE = 'ENTREVISTA_UE'
const resultadoEntrevista = (s: Detalle['solicitud']): 'ACEPTADO' | 'NO ACEPTADO' | null =>
  s.estatus === 'ACEPTADA' ? 'ACEPTADO' : s.estatus === 'RECHAZADA' || (s.estatus === 'CANCELADA' && s.fecha_respuesta) ? 'NO ACEPTADO' : null

const textoNivel = (n: { codigo: string; nombre: string; valor: number }) => `${n.codigo} — ${n.nombre} (${n.valor})`

export function EnlaceSolicitudDetallePage() {
  const { id } = useParams()
  const det = useCarga(() => api.get<Detalle>(`/enlace/solicitudes/${id}`), [id])
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [editar, setEditar] = useState<{ ev: EvaluacionIngreso; codigo: string; observaciones: string } | null>(null)
  const [quitar, setQuitar] = useState<EvaluacionIngreso | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [errModal, setErrModal] = useState<string | null>(null)
  const [entrevista, setEntrevista] = useState<{ acepta: '' | 'si' | 'no'; respuesta: string } | null>(null)
  const progs = useCarga(() => api.get<ProgramaOpt[]>('/auth/programas'))
  const [cambio, setCambio] = useState<{ id_programa: string; cuatrimestre: string; razon: string } | null>(null)

  if (det.cargando && !det.datos) return <Cargando />
  if (det.error || !det.datos) return <div className="space-y-4"><Link to="/enlace/solicitudes" className="text-sm text-brand-600 hover:underline">← Solicitudes de interés</Link><Alerta>{det.error ?? 'Solicitud no encontrada'}</Alerta></div>
  const d = det.datos
  const { solicitud: s, alumno: a } = d
  const version = d.escala[0]?.version ?? a.version

  const actualizarEvaluaciones = (e: Evaluaciones) => det.setDatos({ ...d, ...e })
  const programaCambio = progs.datos?.find((p) => String(p.id) === cambio?.id_programa)
  const hayCambio = !!cambio && (cambio.id_programa !== String(a.id_cat_programa_educativo) || cambio.cuatrimestre !== String(a.cuatrimestre_actual ?? ''))

  const guardarCambio = async () => {
    if (!cambio) return
    setErrModal(null)
    setGuardando(true)
    try {
      await api.put(`/enlace/alumnos/${s.id_alumno}/programa`, { id_programa: Number(cambio.id_programa), cuatrimestre_actual: Number(cambio.cuatrimestre), razon: cambio.razon })
      setCambio(null)
      setMsg({ tipo: 'ok', texto: 'Datos del alumno actualizados; el cambio quedó registrado con su comentario.' })
      det.recargar() // la escala de calificación puede cambiar con el plan
    } catch (e) { setErrModal(mensajeError(e)) } finally { setGuardando(false) }
  }

  const cambiarEstatus = async (estatus: string) => {
    setMsg(null)
    try {
      await api.put(`/enlace/solicitudes/${s.id_solicitud}`, { estatus })
      det.setDatos({ ...d, solicitud: { ...s, estatus, respuesta: null, fecha_respuesta: null } })
      setMsg({ tipo: 'ok', texto: `Estatus de la solicitud: ${estatus.replace('_', ' ')}.` })
    } catch (e) { setMsg({ tipo: 'error', texto: mensajeError(e) }) }
  }

  const resultadoUe = resultadoEntrevista(s)
  const filas: EvaluacionIngreso[] = [...d.evaluaciones, {
    tipo: ENTREVISTA_UE, nombre: 'Entrevista con la unidad económica', estatus: resultadoUe ? 'EVALUADO' : 'PENDIENTE',
    calificacion: null, observaciones: s.respuesta ?? null, fecha_registro: resultadoUe ? s.fecha_respuesta ?? s.fecha_actualizacion : null,
  }]
  const guardarEntrevista = async () => {
    if (!entrevista) return
    setErrModal(null)
    setGuardando(true)
    try {
      const acepta = entrevista.acepta === 'si'
      const r = await api.put<{ estatus: string; respuesta: string | null; fecha_respuesta: string | null; fecha_actualizacion: string | null }>(`/enlace/solicitudes/${s.id_solicitud}/entrevista-ue`, { acepta, respuesta: entrevista.respuesta })
      det.setDatos({ ...d, solicitud: { ...s, estatus: r.estatus, respuesta: r.respuesta, fecha_respuesta: r.fecha_respuesta, fecha_actualizacion: r.fecha_actualizacion } })
      setMsg({ tipo: 'ok', texto: acepta ? `${s.empresa} aceptó al alumno.` : `${s.empresa} no aceptó al alumno; la solicitud quedó cancelada.` })
      setEntrevista(null)
    } catch (e) { setErrModal(mensajeError(e)) } finally { setGuardando(false) }
  }

  const guardar = async () => {
    if (!editar) return
    setErrModal(null)
    setGuardando(true)
    try {
      actualizarEvaluaciones(await api.put<Evaluaciones>(`/enlace/alumnos/${s.id_alumno}/evaluaciones-ingreso/${editar.ev.tipo}`, { codigo: editar.codigo, observaciones: editar.observaciones }))
      setMsg({ tipo: 'ok', texto: `Calificación registrada: ${editar.ev.nombre}.` })
      setEditar(null)
    } catch (e) { setErrModal(mensajeError(e)) } finally { setGuardando(false) }
  }

  const confirmarQuitar = async () => {
    if (!quitar) return
    setGuardando(true)
    try {
      actualizarEvaluaciones(await api.del<Evaluaciones>(`/enlace/alumnos/${s.id_alumno}/evaluaciones-ingreso/${quitar.tipo}`))
      setMsg({ tipo: 'ok', texto: `${quitar.nombre} volvió a quedar pendiente.` })
    } catch (e) { setMsg({ tipo: 'error', texto: mensajeError(e) }) } finally {
      setGuardando(false)
      setQuitar(null)
    }
  }

  return (
    <div className="space-y-6">
      <Link to="/enlace/solicitudes" className="text-sm text-brand-600 hover:underline">← Solicitudes de interés</Link>
      <Titulo
        sub={<>Solicitud a <strong>{s.empresa}</strong> del {fechaCorta(s.fecha_solicitud)}</>}
        acciones={
          <label className="flex items-center gap-2 text-sm text-slate-600">Estatus
            <select className="rounded-md border border-slate-300 px-2 py-1 text-sm" value={s.estatus} onChange={(e) => cambiarEstatus(e.target.value)}>
              {ESTATUS.map((x) => {
                // Un alumno no apto no avanza; para aceptar debe ser apto (todas registradas)
                const bloqueada = x !== s.estatus && ((x === 'EN_PROCESO' && d.dictamen.estatus === 'NO_APTO') || (x === 'ACEPTADA' && d.dictamen.estatus !== 'APTO'))
                return <option key={x} value={x} disabled={bloqueada}>{x.replace('_', ' ')}{bloqueada ? ' (no disponible)' : ''}</option>
              })}
            </select>
          </label>
        }
      >
        {a.persona?.nombre_completo ?? `Alumno ${a.matricula}`}
      </Titulo>
      {msg && <Alerta tipo={msg.tipo}>{msg.texto}</Alerta>}
      <Alerta tipo={d.dictamen.estatus === 'APTO' ? 'ok' : d.dictamen.estatus === 'NO_APTO' ? 'error' : 'aviso'}>
        <strong>{d.dictamen.estatus === 'APTO' ? 'Apto para Educación Dual' : d.dictamen.estatus === 'NO_APTO' ? 'No apto para Educación Dual — no puede continuar con el proceso' : 'Evaluaciones de ingreso en curso'}.</strong>{' '}
        {d.dictamen.motivo}
        {d.dictamen.estatus === 'APTO' && !a.asignado && !resultadoUe && ' Asignación pendiente: falta que la unidad económica lo acepte.'}
        {d.dictamen.estatus === 'PENDIENTE' && ' La unidad económica verá la solicitud cuando todas estén registradas y el alumno resulte apto.'}
      </Alerta>
      {/* Apto, aceptado por la unidad económica y sin estancia activa: ya puede asignarse */}
      {d.dictamen.estatus === 'APTO' && !a.asignado && s.estatus === 'ACEPTADA' && (
        <div className="flex flex-col gap-3 rounded-md border border-brand-200 bg-brand-50 p-4 text-sm text-slate-700 sm:flex-row sm:items-center sm:justify-between">
          <p><strong>El alumno ya puede asignarse a {s.empresa}.</strong> Acreditó sus evaluaciones de ingreso y la unidad económica lo aceptó.</p>
          <Link to={`/enlace/asignaciones?alumno=${s.id_alumno}`} className="inline-flex shrink-0 items-center justify-center rounded-md bg-brand-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-700">Asignar a unidad económica →</Link>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Datos del alumno" actions={<BotonIcono icono="lapiz" etiqueta={a.asignado ? 'No se puede modificar: el alumno tiene una estancia activa' : 'Modificar datos del alumno'} disabled={a.asignado} onClick={() => { setErrModal(null); setCambio({ id_programa: String(a.id_cat_programa_educativo), cuatrimestre: a.cuatrimestre_actual ? String(a.cuatrimestre_actual) : '', razon: '' }) }} />}>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Dato etiqueta="Nombre completo">{a.persona?.nombre_completo}</Dato>
            <Dato etiqueta="Matrícula">{a.matricula}</Dato>
            <Dato etiqueta="Correo electrónico">{a.persona?.correo && <a href={`mailto:${a.persona.correo}`} className="text-brand-600 hover:underline">{a.persona.correo}</a>}</Dato>
            <Dato etiqueta="Teléfono">{a.persona?.telefono}</Dato>
            <Dato etiqueta="Programa Educativo">{a.nombre_carrera}</Dato>
            <Dato etiqueta="Plan de estudios">{a.version}</Dato>
            <Dato etiqueta="División Académica">{a.division}</Dato>
            <Dato etiqueta="Cuatrimestre actual">{a.cuatrimestre_actual ? `${a.cuatrimestre_actual}º` : null}</Dato>
            <Dato etiqueta="Estatus del alumno">{a.estatus && <Badge>{a.estatus}</Badge>}</Dato>
            <Dato etiqueta="Estancia">{a.asignado ? <Badge tone="green">CON ASIGNACIÓN ACTIVA</Badge> : <Badge tone="slate">SIN ASIGNAR</Badge>}</Dato>
          </dl>
        </Card>
        <Card title="Unidad económica solicitada">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Dato etiqueta="Unidad económica">{s.empresa}</Dato>
            <Dato etiqueta="Iniciativa (proyecto)">{s.nombre_proyecto ?? 'Cualquier iniciativa (sin preferencia)'}</Dato>
            {s.iniciativa_descripcion && <div className="sm:col-span-2"><Dato etiqueta="Descripción de la iniciativa">{s.iniciativa_descripcion}</Dato></div>}
            <Dato etiqueta="Dirección">{s.empresa_direccion}</Dato>
            <Dato etiqueta="Teléfono">{s.empresa_telefono}</Dato>
            <Dato etiqueta="Horario">{s.empresa_horarios}</Dato>
            <Dato etiqueta="Apoyos">{s.empresa_apoyos}</Dato>
            <Dato etiqueta="Fecha de solicitud">{fechaCorta(s.fecha_solicitud)}</Dato>
            <Dato etiqueta="Última actualización">{s.fecha_actualizacion ? fechaCorta(s.fecha_actualizacion) : null}</Dato>
            {s.notas && <div className="sm:col-span-2"><Dato etiqueta="Notas del alumno">{s.notas}</Dato></div>}
          </dl>
        </Card>
      </div>

      <Card
        title="Evaluaciones de ingreso"
        subtitle={<>Escala del plan {version ?? '—'}: {d.escala.map((n) => `${n.codigo} ${n.nombre} (${n.valor})`).join(' · ') || 'sin escala registrada'}</>}
        actions={<div className="text-right text-sm">
          <p className="font-semibold text-slate-900">{filas.filter((e) => e.estatus === 'EVALUADO').length} de {filas.length} registradas</p>
          {d.resumen.promedio !== null && <p className="text-slate-500">Promedio: {d.resumen.promedio}{d.dictamen.minimo ? ` · mínimo ${d.dictamen.minimo.codigo} (${d.dictamen.minimo.valor})` : ''}</p>}
        </div>}
      >
        <p className="mb-3 text-xs text-slate-500">Registra SE (Sin Evaluación) si el alumno no presentó alguna. Una evaluación con NA lo hace no apto; con todas registradas, el promedio debe alcanzar SA (plan 2020) o R (plan 2024). La entrevista con la unidad económica no entra al promedio: registra si aceptó al alumno.</p>
        <Table rows={filas} rowKey={(e) => e.tipo} columns={[
          { header: 'Evaluación', render: (e) => <span className="font-medium text-slate-900">{e.nombre}</span> },
          { header: 'Estatus', render: (e) => <Badge>{e.estatus}</Badge> },
          { header: 'Calificación', render: (e) => (e.tipo === ENTREVISTA_UE ? (resultadoUe ? <Badge tone={resultadoUe === 'ACEPTADO' ? 'green' : 'red'}>{resultadoUe}</Badge> : '—') : e.calificacion ? <span className={e.calificacion.codigo === 'NA' ? 'font-semibold text-red-700' : ''}>{textoNivel(e.calificacion)}</span> : '—') },
          { header: 'Observaciones', className: 'whitespace-normal max-w-xs', render: (e) => e.observaciones ?? '—' },
          { header: 'Registro', render: (e) => fechaCorta(e.fecha_registro) },
          { header: '', render: (e) => (
            e.tipo === ENTREVISTA_UE ? (a.asignado ? null : resultadoUe
              ? <BotonIcono icono="lapiz" etiqueta="Modificar resultado de la entrevista" onClick={() => { setErrModal(null); setEntrevista({ acepta: resultadoUe === 'ACEPTADO' ? 'si' : 'no', respuesta: s.respuesta ?? '' }) }} />
              : d.dictamen.estatus !== 'APTO' ? <span className="text-xs text-slate-500">Disponible al pasar las demás evaluaciones</span>
              : <button type="button" className="text-brand-600 hover:underline" onClick={() => { setErrModal(null); setEntrevista({ acepta: '', respuesta: '' }) }}>Registrar resultado</button>
            ) : e.calificacion ? (
              <span className="flex gap-1">
                <BotonIcono icono="lapiz" etiqueta="Modificar calificación" disabled={!d.escala.length} onClick={() => {
                  setErrModal(null)
                  setEditar({ ev: e, codigo: d.escala.some((n) => n.codigo === e.calificacion?.codigo) ? e.calificacion!.codigo : '', observaciones: e.observaciones ?? '' })
                }} />
                <BotonIcono icono="x" etiqueta="Quitar calificación" onClick={() => setQuitar(e)} />
              </span>
            ) : (
              <button type="button" className="text-brand-600 hover:underline disabled:opacity-40" disabled={!d.escala.length} onClick={() => {
                setErrModal(null)
                setEditar({ ev: e, codigo: '', observaciones: '' })
              }}>Registrar calificación</button>
            )
          ) },
        ]} />
      </Card>

      {d.cambios_programa.length > 0 && (
        <Card title="Cambios de datos del alumno" subtitle="Programa educativo, plan y cuatrimestre, registrados por el Enlace de Educación Dual">
          <Table rows={d.cambios_programa} rowKey={(c) => String(c.id_bitacora_cambio_programa)} columns={[
            { header: 'Fecha', render: (c) => fechaCorta(c.fecha) },
            { header: 'Antes', render: (c) => `${c.carrera_anterior} (plan ${c.version_anterior ?? '—'}) · ${c.cuatrimestre_anterior ?? '—'}º` },
            { header: 'Después', render: (c) => `${c.carrera_nueva} (plan ${c.version_nueva ?? '—'}) · ${c.cuatrimestre_nuevo}º` },
            { header: 'Comentario', className: 'whitespace-normal max-w-sm', render: (c) => c.razon },
          ]} />
        </Card>
      )}

      <Card title="Otras solicitudes del alumno">
        <Table rows={d.historial} rowKey={(h) => String(h.id_solicitud)} emptyMessage="Es la única solicitud del alumno." columns={[
          { header: 'Unidad económica', render: (h) => <Link to={`/enlace/solicitudes/${h.id_solicitud}`} className="text-brand-600 hover:underline">{h.empresa}</Link> },
          { header: 'Iniciativa', render: (h) => h.nombre_proyecto ?? '—' },
          { header: 'Fecha', render: (h) => fechaCorta(h.fecha_solicitud) },
          { header: 'Estatus', render: (h) => <Badge>{h.estatus}</Badge> },
        ]} />
      </Card>

      <Modal open={!!editar} title={editar?.ev.nombre ?? ''} onClose={() => !guardando && setEditar(null)} footer={<>
        <Button variant="ghost" disabled={guardando} onClick={() => setEditar(null)}>Cancelar</Button>
        <Button disabled={guardando || !editar?.codigo} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar calificación'}</Button>
      </>}>
        {editar && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">{a.persona?.nombre_completo} · {a.nombre_carrera} (plan {version})</p>
            <Campo label="Calificación" ayuda={`Escala de desempeño del plan ${version}.`}>
              <select className={inputCls} value={editar.codigo} onChange={(e) => setEditar({ ...editar, codigo: e.target.value })}>
                <option value="">Selecciona…</option>
                {d.escala.map((n) => <option key={n.codigo} value={n.codigo}>{textoNivel(n)}</option>)}
              </select>
            </Campo>
            <Campo label="Observaciones (opcional)">
              <textarea className={inputCls} rows={3} maxLength={2000} value={editar.observaciones} onChange={(e) => setEditar({ ...editar, observaciones: e.target.value })} />
            </Campo>
            {errModal && <Alerta>{errModal}</Alerta>}
          </div>
        )}
      </Modal>

      <Modal open={!!entrevista} title="Entrevista con la unidad económica" onClose={() => !guardando && setEntrevista(null)} footer={<>
        <Button variant="ghost" disabled={guardando} onClick={() => setEntrevista(null)}>Cancelar</Button>
        <Button disabled={guardando || !entrevista?.acepta || (entrevista.acepta === 'no' && !entrevista.respuesta.trim())} onClick={guardarEntrevista}>{guardando ? 'Guardando…' : 'Guardar resultado'}</Button>
      </>}>
        {entrevista && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">{a.persona?.nombre_completo} · {s.empresa}</p>
            <Campo label="Resultado" ayuda="Regístralo cuando el alumno te notifique si fue aceptado.">
              <select className={inputCls} value={entrevista.acepta} onChange={(e) => setEntrevista({ ...entrevista, acepta: e.target.value as '' | 'si' | 'no' })}>
                <option value="">Selecciona…</option><option value="si">Aceptado</option><option value="no">No aceptado</option>
              </select>
            </Campo>
            <Campo label={entrevista.acepta === 'no' ? 'Motivo (obligatorio)' : 'Observaciones (opcional)'} ayuda="Lo verá el alumno.">
              <textarea className={inputCls} rows={3} maxLength={2000} value={entrevista.respuesta} onChange={(e) => setEntrevista({ ...entrevista, respuesta: e.target.value })} />
            </Campo>
            {errModal && <Alerta>{errModal}</Alerta>}
          </div>
        )}
      </Modal>

      <Modal open={!!cambio} title="Modificar datos del alumno" onClose={() => !guardando && setCambio(null)} footer={<>
        <Button variant="ghost" disabled={guardando} onClick={() => setCambio(null)}>Cancelar</Button>
        <Button disabled={guardando || !hayCambio || !cambio?.id_programa || !cambio?.cuatrimestre || (cambio?.razon.trim().length ?? 0) < 10} onClick={guardarCambio}>{guardando ? 'Guardando…' : 'Guardar cambios'}</Button>
      </>}>
        {cambio && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">Actual: {a.nombre_carrera} (plan {a.version ?? '—'}) · {a.cuatrimestre_actual ?? '—'}º cuatrimestre. Puedes cambiar el programa educativo, el plan o el cuatrimestre; el cambio queda registrado con tu comentario.</p>
            <Campo label="Programa Educativo">
              <select className={inputCls} value={cambio.id_programa} onChange={(e) => setCambio({ ...cambio, id_programa: e.target.value, cuatrimestre: ajustarCuatrimestre(progs.datos?.find((p) => String(p.id) === e.target.value), cambio.cuatrimestre) })}>
                <option value="">Selecciona…</option>
                {progs.datos?.map((p) => <option key={p.id} value={p.id}>{etiquetaPrograma(p)}</option>)}
              </select>
            </Campo>
            <Campo label="Cuatrimestre actual" ayuda="Plan 2020: del 6º al 8º. Plan 2024: del 3º al 8º.">
              <SelectCuatrimestre programa={programaCambio} value={cambio.cuatrimestre} onChange={(v) => setCambio({ ...cambio, cuatrimestre: v })} />
            </Campo>
            <Campo label="Comentario: ¿por qué se hace el cambio?" ayuda="Obligatorio, mínimo 10 caracteres. Queda en el historial del alumno.">
              <textarea className={inputCls} rows={3} maxLength={2000} value={cambio.razon} onChange={(e) => setCambio({ ...cambio, razon: e.target.value })} />
            </Campo>
            {programaCambio && programaCambio.version !== a.version && <Alerta tipo="aviso">Cambia el plan de {a.version ?? '—'} a {programaCambio.version ?? '—'}: las evaluaciones de ingreso ya registradas se conservan, y las siguientes se califican con la escala del plan nuevo.</Alerta>}
            {errModal && <Alerta>{errModal}</Alerta>}
          </div>
        )}
      </Modal>

      <Modal open={!!quitar} title="Quitar calificación" onClose={() => !guardando && setQuitar(null)} footer={<>
        <Button variant="ghost" disabled={guardando} onClick={() => setQuitar(null)}>No</Button>
        <Button variant="danger" disabled={guardando} onClick={confirmarQuitar}>Sí, quitarla</Button>
      </>}>
        <p className="text-sm text-slate-700">¿Quitar la calificación de <strong>{quitar?.nombre}</strong>? La evaluación volverá a quedar como pendiente.</p>
      </Modal>
    </div>
  )
}
