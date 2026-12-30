import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Avatar } from '../../components/Contacto'
import { BarraBusqueda, Paginacion } from '../../components/Listado'
import { Modal } from '../../components/Modal'
import { Table } from '../../components/Table'
import { Alerta, Campo, Cargando, Dato, Titulo, fechaCorta, inputCls, useCarga } from '../../components/ui'
import { api, mensajeError } from '../../lib/api'
import { ETIQUETA_FORMATO, nombreFormato } from '../../lib/formatos'
import { textoMonto } from '../../lib/apoyos'
import { coincide, usePaginas } from '../../lib/listado'
import { MIN_CUATRIMESTRES_DUAL, opcionesDuracionDual, siglasPrograma, ultimoCuatrimestre } from '../../lib/programas'
import type { AsignacionResumen, FormatoItem } from '../../lib/types'
import type { Empresa } from '../unidadEconomica/UnidadEconomica'

// ---------------- Dashboard ----------------
interface Dash { alumnos_sin_asignar: number; empresas_con_cupo: number; formatos_en_revision: number; solicitudes_abiertas: number; evaluaciones_total: number; evaluaciones_completadas: number }
export function EnlaceDashboardPage() {
  const { datos: d, error, cargando } = useCarga(() => api.get<Dash>('/enlace/dashboard'))
  if (cargando) return <Cargando />
  if (error || !d) return <Alerta>{error}</Alerta>
  const pct = d.evaluaciones_total ? Math.round((d.evaluaciones_completadas / d.evaluaciones_total) * 100) : 0
  const tarjetas: [string, number, string, string][] = [
    ['Alumnos sin asignar', d.alumnos_sin_asignar, '/enlace/asignaciones', 'Asignar'],
    ['Unidades económicas con cupo', d.empresas_con_cupo, '/enlace/empresas', 'Ver'],
    ['Solicitudes abiertas', d.solicitudes_abiertas, '/enlace/solicitudes', 'Gestionar'],
    ['Formatos por revisar', d.formatos_en_revision, '/enlace/revision', 'Revisar'],
  ]
  return (
    <div className="space-y-6">
      <Titulo sub="Alumnos sin asignar, unidades con cupo y avance de evaluaciones del cuatrimestre activo">Panel principal</Titulo>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tarjetas.map(([t, n, to, l]) => (
          <Card key={t} title={t}><p className="text-3xl font-semibold text-slate-900">{n}</p><Link to={to} className="text-sm text-brand-600 hover:underline">{l} →</Link></Card>
        ))}
      </div>
      <Card title="Avance de evaluaciones (reportes por parcial)">
        <p className="text-3xl font-semibold text-slate-900">{pct}%</p>
        <p className="text-sm text-slate-500">{d.evaluaciones_completadas} de {d.evaluaciones_total} evaluaciones cerradas</p>
      </Card>
    </div>
  )
}

// ---------------- Revisión de formatos ----------------
interface ItemRev extends FormatoItem { id_asignacion: number; asignacion?: AsignacionResumen }
export function EnlaceRevisionPage() {
  const [est, setEst] = useState('EN_REVISION')
  const { datos, error, cargando } = useCarga(() => api.get<ItemRev[]>(`/revision?estatus=${est}`), [est])
  return (
    <div className="space-y-6">
      <Titulo sub={`Revisa y evalúa los formatos K, L, M, ${ETIQUETA_FORMATO.N} y O trabajados por los alumnos en la App.`}>Revisión de formatos</Titulo>
      <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={est} onChange={(e) => setEst(e.target.value)}>
        <option value="EN_REVISION">En revisión</option><option value="RECHAZADO">Rechazados</option><option value="ACEPTADO">Aceptados</option><option value="BORRADOR">Borradores</option>
      </select>
      {error && <Alerta>{error}</Alerta>}
      <Card>
        {cargando ? <Cargando /> : (
          <Table rows={datos ?? []} rowKey={(f) => String(f.id_rel)} emptyMessage="No hay formatos con ese estatus." columns={[
            { header: 'Alumno', render: (f) => f.asignacion?.alumno?.nombre_completo ?? '—' },
            { header: 'Formato', render: (f) => `${nombreFormato(f.clave)}${f.parcial ? ` · P${f.parcial}` : ''}` },
            { header: 'Unidad económica', render: (f) => f.asignacion?.empresa ?? '' },
            { header: 'Enviado', render: (f) => fechaCorta(f.fecha_envio) }, { header: 'Estatus', render: (f) => <Badge>{f.estatus}</Badge> },
            { header: '', render: (f) => <Link to={`/formato/${f.id_rel}`} className="text-brand-600 hover:underline">Abrir y revisar →</Link> },
          ]} />
        )}
      </Card>
    </div>
  )
}

// ---------------- Solicitudes ----------------
interface Sol { id_solicitud: number; estatus: string; empresa: string; nombre_proyecto: string | null; matricula: string; nombre_carrera: string; fecha_solicitud: string; alumno: { nombre_completo: string } | null }
export function EnlaceSolicitudesPage() {
  const [est, setEst] = useState('')
  const { datos, error, cargando, recargar } = useCarga(() => api.get<Sol[]>(`/enlace/solicitudes${est ? `?estatus=${est}` : ''}`), [est])
  const [msg, setMsg] = useState<string | null>(null)
  const navigate = useNavigate()
  const cambiar = async (id: number, estatus: string) => {
    try { await api.put(`/enlace/solicitudes/${id}`, { estatus }); recargar() } catch (e) { setMsg(mensajeError(e)) }
  }
  return (
    <div className="space-y-6">
      <Titulo sub="Da seguimiento a las solicitudes de interés de los alumnos y cambia su estatus. Haz clic en una solicitud para ver los datos del alumno y registrar sus evaluaciones.">Solicitudes de interés</Titulo>
      <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={est} onChange={(e) => setEst(e.target.value)}>
        <option value="">Todas</option>{['PENDIENTE', 'EN_PROCESO', 'ACEPTADA', 'RECHAZADA', 'CANCELADA'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
      </select>
      {(error || msg) && <Alerta>{error ?? msg}</Alerta>}
      <Card>{cargando ? <Cargando /> : (
        <Table rows={datos ?? []} rowKey={(s) => String(s.id_solicitud)} emptyMessage="Sin solicitudes." onRowClick={(s) => navigate(`/enlace/solicitudes/${s.id_solicitud}`)} columns={[
          { header: 'Alumno', render: (s) => <Link to={`/enlace/solicitudes/${s.id_solicitud}`} className="font-medium text-brand-600 hover:underline" onClick={(e) => e.stopPropagation()}>{`${s.alumno?.nombre_completo ?? ''} (${s.matricula})`}</Link> }, { header: 'Programa Educativo', render: (s) => s.nombre_carrera },
          { header: 'Unidad económica', render: (s) => s.empresa }, { header: 'Iniciativa', render: (s) => s.nombre_proyecto ?? '—' }, { header: 'Fecha', render: (s) => fechaCorta(s.fecha_solicitud) },
          { header: 'Estatus', render: (s) => (
            <select className="rounded-md border border-slate-300 px-2 py-1 text-sm" value={s.estatus} onClick={(e) => e.stopPropagation()} onChange={(e) => cambiar(s.id_solicitud, e.target.value)}>
              {['PENDIENTE', 'EN_PROCESO', 'ACEPTADA', 'RECHAZADA', 'CANCELADA'].map((x) => <option key={x} value={x}>{x.replace('_', ' ')}</option>)}
            </select>) },
        ]} />)}</Card>
    </div>
  )
}

// ---------------- Asignaciones ----------------
type EstatusDictamen = 'APTO' | 'NO_APTO' | 'PENDIENTE'
interface SinAsignar {
  id_alumno: number; matricula: string; cuatrimestre_actual: number; id_cat_programa_educativo: number; nombre_carrera: string; version: string
  id_solicitud: number | null; estatus_solicitud: string | null; empresa_solicitada: number | null; alumno: { nombre_completo: string } | null
  // Dictamen de las evaluaciones de ingreso: solo un alumno APTO se asigna a una unidad económica
  dictamen: { estatus: EstatusDictamen; motivo: string }
}
const DICTAMEN: Record<EstatusDictamen, { texto: string; tone: 'green' | 'red' | 'amber' }> = {
  APTO: { texto: 'APTO', tone: 'green' }, NO_APTO: { texto: 'NO APTO', tone: 'red' }, PENDIENTE: { texto: 'EVALUACIONES PENDIENTES', tone: 'amber' },
}
interface EmpresaLite { id_empresa: number; razon_social: string; cupo_actual: number; activo: boolean; iniciativas: { id_iniciativa_empresa: number; nombre_proyecto: string }[] }
interface MentorLite { id_personal_dual: number; tipo: string; id_empresa: number | null; nombre_completo: string; activo?: boolean }
interface AsigLite { id_asignatura: number; clave: string; nombre: string; ubicacion: string | null; ambito_evaluacion: 'IE' | 'UE' | null }

const filtroCls = 'w-full rounded-md border border-slate-300 px-3 py-2 text-sm sm:w-auto'
const materiasDe = (materias: AsigLite[], cuatrimestre: number) => materias.filter((m) => parseInt(m.ubicacion ?? '', 10) === cuatrimestre)

// Apto en sus evaluaciones y ya aceptado por la unidad económica que solicitó
const puedeAsignarse = (a: SinAsignar) => a.dictamen.estatus === 'APTO' && a.estatus_solicitud === 'ACEPTADA'

export function EnlaceAsignacionesPage() {
  const asigs = useCarga(() => api.get<AsignacionResumen[]>('/enlace/asignaciones'))
  const sin = useCarga(() => api.get<SinAsignar[]>('/enlace/alumnos-sin-asignar'))
  const emps = useCarga(() => api.get<EmpresaLite[]>('/enlace/empresas'))
  const mentores = useCarga(() => api.get<MentorLite[]>('/enlace/mentores'))
  const [modal, setModal] = useState<SinAsignar | null>(null)
  const [materias, setMaterias] = useState<AsigLite[]>([])
  const [f, setF] = useState({ id_iniciativa_empresa: '', id_personal_dual: '', cuatrimestre: 0, duracion: MIN_CUATRIMESTRES_DUAL, dias_asistencia: 'Lunes a viernes', horario: '', ids: [] as number[] })
  const [detalleId, setDetalleId] = useState<number | null>(null)
  const [filtroPrograma, setFiltroPrograma] = useState('')
  const [filtroCuatri, setFiltroCuatri] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [params, setParams] = useSearchParams()
  const aptos = (sin.datos ?? []).filter(puedeAsignarse)
  const errorCarga = asigs.error ?? sin.error ?? emps.error ?? mentores.error

  const abrir = async (a: SinAsignar) => {
    if (!puedeAsignarse(a)) return
    setErr(null)
    const todas = await api.get<AsigLite[]>(`/enlace/asignaturas?programa=${a.id_cat_programa_educativo}`)
    // La estancia empieza en el cuatrimestre siguiente al que cursa el alumno, con todas las materias de ese cuatrimestre
    const proximo = a.cuatrimestre_actual + 1
    setMaterias(todas)
    setF({ id_iniciativa_empresa: '', id_personal_dual: '', cuatrimestre: proximo, duracion: MIN_CUATRIMESTRES_DUAL, dias_asistencia: 'Lunes a viernes', horario: '', ids: materiasDe(todas, proximo).map((m) => m.id_asignatura) })
    setModal(a)
  }
  // Desde el detalle de la solicitud (?alumno=ID): abre directo la asignación del alumno apto
  const alumnoParam = params.get('alumno')
  useEffect(() => {
    if (!alumnoParam || !sin.datos) return
    const a = sin.datos.find((x) => String(x.id_alumno) === alumnoParam)
    setParams({}, { replace: true })
    if (!a) setMsg('El alumno ya tiene una asignación activa o no está activo.')
    else if (!puedeAsignarse(a)) setMsg(`No se puede asignar a ${a.alumno?.nombre_completo ?? a.matricula}: ${a.dictamen.estatus === 'APTO' ? 'la unidad económica todavía no lo acepta.' : a.dictamen.motivo}`)
    else abrir(a).catch((e) => setMsg(mensajeError(e)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alumnoParam, sin.datos])

  const nombreEmpresa = (id: number | null) => (id ? emps.datos?.find((e) => e.id_empresa === id)?.razon_social ?? '—' : '—')
  // Solo se asigna a la unidad económica que ya lo aceptó
  const emp = modal ? emps.datos?.find((e) => e.id_empresa === modal.empresa_solicitada) : undefined
  const sinCupo = !!emp && (!emp.activo || emp.cupo_actual <= 0)
  // El Mentor de UE es el de la unidad económica; el Enlace no lo elige
  // y solo cuenta el primero con cuenta activa, igual que en api-svc-academy (activo falta si api-svc-personal no está al día)
  const mentorUe = emp && mentores.datos?.find((m) => m.tipo === 'MENTOR_UE' && m.id_empresa === emp.id_empresa && m.activo !== false)
  const academicos = mentores.datos?.filter((m) => m.tipo === 'MENTOR_ACADEMICO') ?? []
  const materiasCuatri = materiasDe(materias, f.cuatrimestre)
  const cuatrimestres = modal ? Array.from({ length: Math.max(1, ultimoCuatrimestre(modal.version) - modal.cuatrimestre_actual) }, (_, i) => modal.cuatrimestre_actual + 1 + i) : []

  const crear = async () => {
    if (!modal || !emp || !mentorUe) return
    // El Mentor de UE no se manda: lo pone el servicio con el de la unidad económica
    try {
      await api.post('/enlace/asignaciones', { id_alumno: modal.id_alumno, id_empresa: emp.id_empresa, id_iniciativa_empresa: f.id_iniciativa_empresa ? Number(f.id_iniciativa_empresa) : undefined, id_personal_dual: f.id_personal_dual ? Number(f.id_personal_dual) : undefined, cuatrimestre: f.cuatrimestre, duracion_estancia_dual: `${f.duracion} cuatrimestres`, dias_asistencia: f.dias_asistencia, horario: f.horario, ids_asignaturas: f.ids })
      setModal(null)
      setMsg(`Asignación creada: se generaron los formatos K, L, M, O y las 3 evaluaciones (reportes ${ETIQUETA_FORMATO.N}) del cuatrimestre.`)
      asigs.recargar(); sin.recargar(); emps.recargar()
    } catch (e) { setErr(mensajeError(e)) }
  }
  const mentorAc = async (a: AsignacionResumen, id: string) => { try { await api.put(`/enlace/asignaciones/${a.id_asignacion}/mentores`, { id_personal_dual: Number(id) }); asigs.recargar() } catch (e) { setMsg(mensajeError(e)) } }
  const estatus = async (a: AsignacionResumen, e: string) => {
    setErr(null)
    try { await api.put(`/enlace/asignaciones/${a.id_asignacion}/estatus`, { estatus: e }); asigs.recargar(); sin.recargar(); emps.recargar() } catch (er) { setErr(mensajeError(er)) }
  }

  // Tabla de asignaciones: filtros por programa educativo y cuatrimestre actual
  const programasTabla = [...new Set((asigs.datos ?? []).map((a) => siglasPrograma(a.programa, a.version)))].sort((x, y) => x.localeCompare(y))
  const cuatrisTabla = [...new Set((asigs.datos ?? []).map((a) => a.cuatrimestre_actual))].sort((x, y) => x - y)
  const asigsFiltradas = (asigs.datos ?? []).filter((a) => (!filtroPrograma || siglasPrograma(a.programa, a.version) === filtroPrograma) && (!filtroCuatri || String(a.cuatrimestre_actual) === filtroCuatri))
  const detalle = asigs.datos?.find((a) => a.id_asignacion === detalleId)
  const verDetalle = (a: AsignacionResumen) => { setErr(null); setDetalleId(a.id_asignacion) }

  return (
    <div className="space-y-6">
      <Titulo sub="Asigna formalmente alumno, unidad económica, mentores y materias de la estancia.">Asignaciones</Titulo>
      {errorCarga && <Alerta>{errorCarga}</Alerta>}
      {msg && <Alerta tipo="info">{msg}</Alerta>}
      {aptos.length > 0 && (
        <Alerta tipo="ok">
          <strong>{aptos.length === 1 ? '1 alumno es apto' : `${aptos.length} alumnos son aptos`} para Educación Dual y {aptos.length === 1 ? 'fue aceptado' : 'fueron aceptados'} por su unidad económica; ya {aptos.length === 1 ? 'puede' : 'pueden'} asignarse:</strong>{' '}
          {aptos.map((a, i) => <span key={a.id_alumno}>{i > 0 && ', '}<button type="button" className="font-medium underline hover:no-underline" onClick={() => abrir(a).catch((e) => setMsg(mensajeError(e)))}>{a.alumno?.nombre_completo ?? a.matricula}</button></span>)}
        </Alerta>
      )}
      <Card title="Alumnos sin asignar" subtitle="Se asigna al alumno que acreditó sus evaluaciones de ingreso (APTO) y que la unidad económica ya aceptó.">
        {sin.cargando && !sin.datos ? <Cargando /> : <Table rows={sin.datos ?? []} rowKey={(a) => String(a.id_alumno)} emptyMessage="Todos los alumnos activos están asignados." columns={[
          { header: 'Alumno', render: (a) => a.alumno?.nombre_completo ?? a.matricula },
          { header: 'Programa Educativo', render: (a) => <span title={a.nombre_carrera}>{siglasPrograma(a.nombre_carrera, a.version)}</span> },
          { header: 'Cuatrimestre actual', render: (a) => `${a.cuatrimestre_actual}º` },
          { header: 'Unidad económica', render: (a) => nombreEmpresa(a.empresa_solicitada) },
          { header: 'Estatus', render: (a) => (puedeAsignarse(a)
            ? <Button onClick={() => abrir(a).catch((e) => setMsg(mensajeError(e)))}>Asignar</Button>
            : a.dictamen.estatus === 'APTO' ? <span className="flex flex-col items-start gap-1" title="La unidad económica todavía no acepta al alumno">
                <Badge tone="amber">ASIGNACIÓN PENDIENTE</Badge>
                {a.id_solicitud
                  ? <Link to={`/enlace/solicitudes/${a.id_solicitud}`} className="text-xs text-brand-600 hover:underline">Registrar entrevista con la UE →</Link>
                  : <span className="text-xs text-slate-500">Sin solicitud de interés</span>}
              </span>
            : <span className="flex flex-col items-start gap-1" title={a.dictamen.motivo}>
                <Badge tone={DICTAMEN[a.dictamen.estatus].tone}>{DICTAMEN[a.dictamen.estatus].texto}</Badge>
                {a.id_solicitud
                  ? <Link to={`/enlace/solicitudes/${a.id_solicitud}`} className="text-xs text-brand-600 hover:underline">{a.dictamen.estatus === 'PENDIENTE' ? 'Registrar evaluaciones →' : 'Ver evaluaciones →'}</Link>
                  : <span className="text-xs text-slate-500">Sin solicitud de interés</span>}
              </span>) },
        ]} />}
      </Card>
      <Card title="Asignaciones" subtitle="Haz clic en un alumno para ver su matrícula, unidad económica y estatus." actions={<div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
        <select aria-label="Filtrar por programa educativo" className={filtroCls} value={filtroPrograma} onChange={(e) => setFiltroPrograma(e.target.value)}>
          <option value="">Todos los programas</option>{programasTabla.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select aria-label="Filtrar por cuatrimestre actual" className={filtroCls} value={filtroCuatri} onChange={(e) => setFiltroCuatri(e.target.value)}>
          <option value="">Todos los cuatrimestres</option>{cuatrisTabla.map((c) => <option key={c} value={c}>{c}º</option>)}
        </select>
      </div>}>
        {asigs.cargando && !asigs.datos ? <Cargando /> : <Table rows={asigsFiltradas} rowKey={(a) => String(a.id_asignacion)} onRowClick={verDetalle} emptyMessage={filtroPrograma || filtroCuatri ? 'No hay asignaciones con esos filtros.' : 'Aún no hay asignaciones.'} columns={[
          { header: 'Alumno', render: (a) => (
            <span className="flex flex-wrap items-center gap-2">
              <button type="button" className="text-left font-medium text-brand-600 hover:underline" onClick={(e) => { e.stopPropagation(); verDetalle(a) }}>{a.alumno?.nombre_completo ?? a.matricula}</button>
              {a.estatus !== 'ACTIVA' && <Badge>{a.estatus}</Badge>}
            </span>) },
          { header: 'Programa Educativo', render: (a) => <span title={a.programa}>{siglasPrograma(a.programa, a.version)}</span> },
          { header: 'Cuatrimestre actual', render: (a) => `${a.cuatrimestre_actual}º` },
          { header: 'Mentor UE', render: (a) => a.mentor_ue?.nombre_completo ?? <span className="text-slate-400">Sin mentor</span> },
          { header: 'Mentor Académico', render: (a) => (
            <select aria-label="Mentor Académico" className="max-w-full rounded-md border border-slate-300 px-2 py-1 text-sm" value={a.id_personal_dual ?? ''} onClick={(e) => e.stopPropagation()} onChange={(e) => mentorAc(a, e.target.value)}>
              <option value="" disabled>Sin asignar</option>{academicos.map((m) => <option key={m.id_personal_dual} value={m.id_personal_dual}>{m.nombre_completo}</option>)}
            </select>) },
        ]} />}
      </Card>

      <Modal open={!!detalle} title={detalle?.alumno?.nombre_completo ?? 'Detalle del alumno'} onClose={() => setDetalleId(null)}>
        {detalle && (
          <div className="space-y-4">
            <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
              {([
                ['Matrícula', detalle.matricula],
                ['Unidad económica', detalle.empresa],
                ['Iniciativa / proyecto', detalle.proyecto],
                ['Programa Educativo', `${detalle.programa} (${detalle.version})`],
                ['Cuatrimestre actual', `${detalle.cuatrimestre_actual}º`],
                ['Cuatrimestre de la estancia', `${detalle.cuatrimestre}º`],
                ['Duración de la estancia', detalle.duracion_estancia_dual],
                ['Días y horario', [detalle.dias_asistencia, detalle.horario].filter(Boolean).join(' · ')],
                ['Mentor UE', detalle.mentor_ue?.nombre_completo],
                ['Mentor Académico', detalle.mentor_academico?.nombre_completo],
                ['Correo', detalle.alumno?.correo],
                ['Teléfono', detalle.alumno?.telefono],
              ] as [string, string | null | undefined][]).map(([k, v]) => (
                <div key={k} className="min-w-0"><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{k}</dt><dd className="break-words text-slate-900">{v || '—'}</dd></div>
              ))}
            </dl>
            <Campo label="Estatus">
              <select className={inputCls} value={detalle.estatus} onChange={(e) => estatus(detalle, e.target.value)}>
                {['ACTIVA', 'FINALIZADA', 'CANCELADA'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </Campo>
            {err && <Alerta>{err}</Alerta>}
          </div>
        )}
      </Modal>

      <Modal open={!!modal} title={`Asignar a ${modal?.alumno?.nombre_completo ?? ''}`} onClose={() => setModal(null)} footer={<><Button variant="ghost" onClick={() => setModal(null)}>Cancelar</Button><Button disabled={!emp || sinCupo || !mentorUe || f.ids.length === 0} onClick={crear}>Crear asignación</Button></>}>
        {modal && <div className="space-y-3">
          <Campo label="Unidad económica" ayuda="Es la unidad económica que aceptó al alumno.">
            <input className={inputCls} value={emp?.razon_social ?? ''} disabled />
          </Campo>
          {sinCupo && <Alerta tipo="aviso">{emp?.razon_social} ya no tiene cupo o está inactiva; no se puede asignar al alumno.</Alerta>}
          <Campo label="Iniciativa / proyecto"><select className={inputCls} value={f.id_iniciativa_empresa} onChange={(e) => setF({ ...f, id_iniciativa_empresa: e.target.value })}><option value="">Sin iniciativa</option>{emp?.iniciativas.map((i) => <option key={i.id_iniciativa_empresa} value={i.id_iniciativa_empresa}>{i.nombre_proyecto}</option>)}</select></Campo>
          <Campo label="Mentor de la UE" ayuda="Es el mentor registrado de la unidad económica; no se puede cambiar.">
            <input className={inputCls} value={mentorUe?.nombre_completo ?? ''} placeholder="Sin mentor registrado" disabled />
          </Campo>
          {emp && mentores.datos && !mentorUe && <Alerta tipo="aviso">{emp.razon_social} no tiene un Mentor de UE con cuenta activa. Crea o activa su cuenta en <Link to="/enlace/personas" className="font-medium underline">Personas y cuentas</Link> para poder asignar al alumno.</Alerta>}
          <Campo label="Mentor Académico"><select className={inputCls} value={f.id_personal_dual} onChange={(e) => setF({ ...f, id_personal_dual: e.target.value })}><option value="">Por asignar</option>{academicos.map((m) => <option key={m.id_personal_dual} value={m.id_personal_dual}>{m.nombre_completo}</option>)}</select></Campo>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo label="Cuatrimestre a cursar" ayuda={`Actualmente cursa ${modal.cuatrimestre_actual}º.`}>
              <select className={inputCls} value={f.cuatrimestre} onChange={(e) => { const c = Number(e.target.value); setF({ ...f, cuatrimestre: c, ids: materiasDe(materias, c).map((m) => m.id_asignatura) }) }}>
                {cuatrimestres.map((c) => <option key={c} value={c}>{c}º</option>)}
              </select>
            </Campo>
            <Campo label="Duración" ayuda={`Mínimo ${MIN_CUATRIMESTRES_DUAL} y máximo ${opcionesDuracionDual(modal.version).at(-1)} cuatrimestres (versión ${modal.version}).`}>
              <select className={inputCls} value={f.duracion} onChange={(e) => setF({ ...f, duracion: Number(e.target.value) })}>
                {opcionesDuracionDual(modal.version).map((n) => <option key={n} value={n}>{n} cuatrimestres</option>)}
              </select>
            </Campo>
            <Campo label="Días de asistencia"><input className={inputCls} value={f.dias_asistencia} onChange={(e) => setF({ ...f, dias_asistencia: e.target.value })} /></Campo>
            <Campo label="Horario"><input className={inputCls} value={f.horario} onChange={(e) => setF({ ...f, horario: e.target.value })} /></Campo>
          </div>
          <Campo label={`Materias de la estancia (${f.cuatrimestre}º cuatrimestre)`}>
            {materiasCuatri.length > 0 ? (
              <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
                {materiasCuatri.map((m) => (
                  <label key={m.id_asignatura} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.ids.includes(m.id_asignatura)} onChange={() => setF({ ...f, ids: f.ids.includes(m.id_asignatura) ? f.ids.filter((x) => x !== m.id_asignatura) : [...f.ids, m.id_asignatura] })} /><span>{m.clave} — {m.nombre} <span className="text-xs text-slate-400">({m.ambito_evaluacion ?? 'sin clasificar'})</span></span></label>
                ))}
              </div>
            ) : <Alerta tipo="aviso">Este programa no tiene materias registradas en {f.cuatrimestre}º. Captura el cuatrimestre de sus asignaturas en <Link to="/enlace/programas" className="font-medium underline">Programas educativos</Link>.</Alerta>}
          </Campo>
          {err && <Alerta>{err}</Alerta>}
        </div>}
      </Modal>
    </div>
  )
}

// ---------------- Unidades económicas ----------------
// Resumida, para recorrer muchas empresas; el resto de la información se abre con «Ver detalles»
function TarjetaEmpresa({ x, alternar }: { x: Empresa; alternar: () => void }) {
  const ocupados = Math.max(0, x.cupo_total_alumno - x.cupo_actual)
  const seccion = 'mb-2 text-sm font-semibold text-slate-900'
  const [abierta, setAbierta] = useState(false)
  return (
    <article aria-label={x.razon_social} className="min-w-0 rounded-lg border border-slate-200 bg-white shadow-sm">
      <header className="flex items-start gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
        <Avatar nombre={x.razon_social} />
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-base font-semibold text-slate-900">{x.razon_social}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge tone={x.activo ? 'green' : 'red'}>{x.activo ? 'ACTIVA' : 'INACTIVA'}</Badge>
            {!x.activo && <span className="text-xs text-slate-500">Los alumnos no la ven en el catálogo.</span>}
          </div>
        </div>
        <button type="button" className={`shrink-0 rounded px-2 py-1 text-sm font-medium hover:underline ${x.activo ? 'text-red-600' : 'text-brand-600'}`} onClick={alternar}>{x.activo ? 'Desactivar' : 'Activar'}</button>
      </header>
      <div className="space-y-5 px-4 py-4 sm:px-5">
        <section>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
            <h4 className="text-sm font-semibold text-slate-900">Cupo de alumnos</h4>
            {x.cupo_total_alumno > 0
              ? <p className="text-sm text-slate-600"><strong className="text-slate-900">{x.cupo_actual}</strong> disponible{x.cupo_actual === 1 ? '' : 's'} de {x.cupo_total_alumno}</p>
              : <p className="text-sm text-slate-500">Sin definir</p>}
          </div>
          {x.cupo_total_alumno > 0 && <>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true"><div className={`h-full ${x.cupo_actual > 0 ? 'bg-brand-600' : 'bg-amber-500'}`} style={{ width: `${Math.min(100, (ocupados / x.cupo_total_alumno) * 100)}%` }} /></div>
            <p className="mt-1 text-xs text-slate-500">{x.cupo_actual > 0 ? `${ocupados} lugar${ocupados === 1 ? '' : 'es'} ocupado${ocupados === 1 ? '' : 's'}` : 'Cupo lleno'}</p>
          </>}
        </section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-600">{x.iniciativas.length === 0 ? 'Sin iniciativas' : x.iniciativas.length === 1 ? '1 iniciativa' : `${x.iniciativas.length} iniciativas`} · Apoyos: {x.apoyos ?? '—'}</p>
          <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className="text-sm font-medium text-brand-600 hover:underline">{abierta ? '▾ Ocultar detalles' : '▸ Ver detalles'}</button>
        </div>
        {abierta && <>
        <section>
          <h4 className={seccion}>Contacto y horario</h4>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Dato etiqueta="Dirección">{x.direccion}</Dato></div>
            <Dato etiqueta="Teléfono">{x.telefono && <a href={`tel:${x.telefono.replace(/[^\d+]/g, '')}`} className="text-brand-600 hover:underline">{x.telefono}</a>}</Dato>
            <Dato etiqueta="Horario">{x.horarios}</Dato>
          </dl>
        </section>
        <section>
          <h4 className={seccion}>Apoyos para el alumno</h4>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Dato etiqueta="Tipos de apoyo">{x.apoyos}</Dato>
            <Dato etiqueta="Monto">{textoMonto(x.apoyos, x.monto)}</Dato>
          </dl>
        </section>
        <section>
          <h4 className={seccion}>Iniciativas / proyectos ({x.iniciativas.length})</h4>
          {x.iniciativas.length ? (
            <ul className="space-y-2 text-sm">{x.iniciativas.map((i) => (
              <li key={i.id_iniciativa_empresa} className="flex items-start justify-between gap-3 rounded-md border border-slate-200 px-3 py-2">
                <div className="min-w-0">
                  <p className="break-words font-medium text-slate-900">{i.nombre_proyecto}</p>
                  {i.descripcion && <p className="mt-0.5 line-clamp-2 break-words text-xs text-slate-600">{i.descripcion}</p>}
                </div>
                <span className="shrink-0"><Badge tone="slate">{`Cupo ${i.cupo_por_iniciativa}`}</Badge></span>
              </li>))}</ul>
          ) : <p className="text-sm text-slate-500">La unidad económica aún no registra iniciativas.</p>}
        </section>
        </>}
      </div>
    </article>
  )
}

// El Enlace solo consulta, da de alta (razón social, para vincular al Mentor de UE) y activa o desactiva.
// La información de la empresa y sus iniciativas (proyectos) las captura la propia Unidad Económica.
const FILTROS_EMPRESA: Record<string, [string, (x: Empresa) => boolean]> = {
  todas: ['Todas', () => true],
  activas: ['Activas', (x) => x.activo],
  inactivas: ['Inactivas', (x) => !x.activo],
  con_cupo: ['Con cupo disponible', (x) => x.cupo_actual > 0],
  sin_cupo: ['Sin cupo disponible', (x) => x.cupo_actual <= 0],
}
export function EnlaceEmpresasPage() {
  const { datos, error, cargando, recargar } = useCarga(() => api.get<Empresa[]>('/enlace/empresas'))
  const [alta, setAlta] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('todas')
  const p = usePaginas((datos ?? []).filter((x) => FILTROS_EMPRESA[filtro][1](x) && coincide(busqueda, x.razon_social, x.direccion, ...x.iniciativas.map((i) => i.nombre_proyecto))), 10)
  const [err, setErr] = useState<string | null>(null)
  const crear = async () => {
    try { await api.post('/enlace/empresas', { razon_social: alta }); setAlta(null); recargar() } catch (x) { setErr(mensajeError(x)) }
  }
  const alternar = async (x: Empresa) => {
    setErr(null)
    try { await api.put(`/enlace/empresas/${x.id_empresa}/estatus`, { activo: !x.activo }); recargar() } catch (z) { setErr(mensajeError(z)) }
  }
  return (
    <div className="space-y-6">
      <Titulo sub="La información de cada unidad económica y sus iniciativas (proyectos) solo la captura y modifica la propia Unidad Económica, desde la cuenta de su Mentor de UE." acciones={<Button onClick={() => { setErr(null); setAlta('') }}>+ Nueva unidad económica</Button>}>Unidades económicas</Titulo>
      {error && <Alerta>{error}</Alerta>}
      {err && alta === null && <Alerta>{err}</Alerta>}
      {cargando && !datos ? <Cargando /> : datos?.length === 0 ? <Card><p className="text-sm text-slate-500">Aún no hay unidades económicas registradas.</p></Card> : (
        <>
          <BarraBusqueda valor={busqueda} onChange={(v) => { setBusqueda(v); p.setPagina(1) }} placeholder="Buscar por nombre, dirección o proyecto" p={p}>
            <select aria-label="Mostrar" className={`${inputCls} bg-white sm:w-56`} value={filtro} onChange={(e) => { setFiltro(e.target.value); p.setPagina(1) }}>
              {Object.entries(FILTROS_EMPRESA).map(([k, [nombre]]) => <option key={k} value={k}>{nombre}</option>)}
            </select>
          </BarraBusqueda>
          {p.total === 0 && datos && <p className="py-6 text-center text-sm text-slate-500">Ninguna unidad económica coincide con la búsqueda.</p>}
          <div className="grid items-start gap-5 xl:grid-cols-2">{p.visibles.map((x) => <TarjetaEmpresa key={x.id_empresa} x={x} alternar={() => alternar(x)} />)}</div>
          <Paginacion p={p} />
        </>
      )}
      <Modal open={alta !== null} title="Nueva unidad económica" onClose={() => setAlta(null)} footer={<><Button variant="ghost" onClick={() => setAlta(null)}>Cancelar</Button><Button disabled={!alta?.trim()} onClick={crear}>Dar de alta</Button></>}>
        <div className="space-y-3">
          <Campo label="Razón social" ayuda="Después crea la cuenta del Mentor de UE (Personas y cuentas) vinculada a esta unidad económica; desde ella se captura la dirección, el cupo, los apoyos y las iniciativas.">
            <input className={inputCls} value={alta ?? ''} onChange={(e) => setAlta(e.target.value)} />
          </Campo>
          {err && <Alerta>{err}</Alerta>}
        </div>
      </Modal>
    </div>
  )
}
