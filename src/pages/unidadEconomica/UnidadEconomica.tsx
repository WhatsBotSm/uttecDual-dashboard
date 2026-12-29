import { useState } from 'react'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Modal } from '../../components/Modal'
import { Badge } from '../../components/Badge'
import { Alerta, BotonIcono, Campo, Cargando, Titulo, inputCls, useCarga } from '../../components/ui'
import { api, mensajeError } from '../../lib/api'

export interface Iniciativa { id_iniciativa_empresa: number; nombre_proyecto: string; descripcion: string | null; cupo_por_iniciativa: number; objetivo_proyecto: string | null; duracion: string | null; fecha_inicio: string | null; fecha_fin: string | null }
export interface Empresa { id_empresa: number; razon_social: string; direccion: string | null; telefono: string | null; cupo_total_alumno: number; cupo_actual: number; apoyos: string | null; horarios: string | null; monto: string | null; activo: boolean; iniciativas: Iniciativa[] }

type Msg = { tipo: 'ok' | 'error'; texto: string } | null

// Unidad Económica (cuenta del Mentor de UE): única que crea y modifica la información de su empresa
// y sus iniciativas (proyectos). El Enlace solo la consulta.
export function UnidadEconomicaPage() {
  const emp = useCarga(() => api.get<Empresa>('/mentor-ue/empresa'))
  const [e, setE] = useState<Partial<Empresa> | null>(null)
  const [ini, setIni] = useState<Partial<Iniciativa> | null>(null)
  const [borrar, setBorrar] = useState<Iniciativa | null>(null)
  const [msg, setMsg] = useState<Msg>(null)
  const [err, setErr] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  if (emp.cargando && !emp.datos) return <Cargando />
  if (emp.error || !emp.datos) return <div className="space-y-4"><Titulo>Mi unidad económica</Titulo><Alerta>{emp.error ?? 'Unidad económica no encontrada'}</Alerta></div>
  const x = emp.datos
  const s = (k: keyof Empresa) => (ev: { target: { value: string } }) => setE({ ...e, [k]: ev.target.value })

  const ejecutar = async (accion: () => Promise<void>, ok: string) => {
    setErr(null)
    setGuardando(true)
    try { await accion(); setMsg({ tipo: 'ok', texto: ok }) } catch (z) { setErr(mensajeError(z)) } finally { setGuardando(false) }
  }
  const guardarEmpresa = () => ejecutar(async () => { emp.setDatos(await api.put<Empresa>('/mentor-ue/empresa', e)); setE(null) }, 'Información de la unidad económica actualizada.')
  const guardarIni = () => ejecutar(async () => {
    if (ini?.id_iniciativa_empresa) await api.put(`/mentor-ue/iniciativas/${ini.id_iniciativa_empresa}`, ini)
    else await api.post('/mentor-ue/iniciativas', ini)
    setIni(null)
    emp.recargar()
  }, ini?.id_iniciativa_empresa ? 'Iniciativa actualizada.' : 'Iniciativa registrada.')
  const confirmarBorrar = async () => {
    if (!borrar) return
    setGuardando(true)
    try { await api.del(`/mentor-ue/iniciativas/${borrar.id_iniciativa_empresa}`); setMsg({ tipo: 'ok', texto: 'Iniciativa eliminada.' }); emp.recargar() } catch (z) { setMsg({ tipo: 'error', texto: mensajeError(z) }) } finally { setGuardando(false); setBorrar(null) }
  }

  return (
    <div className="space-y-6">
      <Titulo sub="Solo tu unidad económica captura y modifica esta información; el Enlace de Educación Dual la consulta.">Mi unidad económica</Titulo>
      {msg && <Alerta tipo={msg.tipo}>{msg.texto}</Alerta>}
      <Card title={x.razon_social} actions={<div className="flex items-center gap-2"><Badge tone={x.activo ? 'green' : 'red'}>{x.activo ? 'ACTIVA' : 'INACTIVA'}</Badge><BotonIcono icono="lapiz" etiqueta="Modificar información" onClick={() => { setErr(null); setE(x) }} /></div>}>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Dirección</dt><dd>{x.direccion ?? '—'}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Teléfono</dt><dd>{x.telefono ?? '—'}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Horarios</dt><dd>{x.horarios ?? '—'}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Apoyos</dt><dd>{x.apoyos ?? '—'}{x.monto ? ` · $${x.monto}` : ''}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Cupo</dt><dd><strong>{x.cupo_actual}</strong> disponible de {x.cupo_total_alumno}</dd></div>
        </dl>
        {!x.activo && <div className="mt-3"><Alerta tipo="aviso">El Enlace de Educación Dual desactivó tu unidad económica; los alumnos no la ven en el catálogo.</Alerta></div>}
      </Card>

      <Card title="Iniciativas / proyectos" actions={<Button variant="secondary" onClick={() => { setErr(null); setIni({ cupo_por_iniciativa: 1 }) }}>+ Nueva iniciativa</Button>}>
        {x.iniciativas.length ? (
          <ul className="divide-y divide-slate-100 text-sm">{x.iniciativas.map((i) => (
            <li key={i.id_iniciativa_empresa} className="flex items-start justify-between gap-3 py-2">
              <div>
                <p className="font-medium text-slate-900">{i.nombre_proyecto} <span className="font-normal text-slate-400">(cupo {i.cupo_por_iniciativa})</span></p>
                {i.descripcion && <p className="text-slate-600">{i.descripcion}</p>}
              </div>
              <span className="flex gap-1">
                <BotonIcono icono="lapiz" etiqueta="Modificar iniciativa" onClick={() => { setErr(null); setIni(i) }} />
                <BotonIcono icono="x" etiqueta="Eliminar iniciativa" onClick={() => setBorrar(i)} />
              </span>
            </li>))}</ul>
        ) : <p className="text-sm text-slate-500">Aún no registras iniciativas. Los alumnos pueden solicitar tu unidad económica sin elegir una.</p>}
      </Card>

      <Modal open={!!e} title="Modificar información de la unidad económica" onClose={() => !guardando && setE(null)} footer={<><Button variant="ghost" disabled={guardando} onClick={() => setE(null)}>Cancelar</Button><Button disabled={guardando || !e?.razon_social} onClick={guardarEmpresa}>{guardando ? 'Guardando…' : 'Guardar cambios'}</Button></>}>
        <div className="space-y-3">
          <Campo label="Razón social"><input className={inputCls} value={e?.razon_social ?? ''} onChange={s('razon_social')} /></Campo>
          <Campo label="Dirección"><input className={inputCls} value={e?.direccion ?? ''} onChange={s('direccion')} /></Campo>
          <div className="grid gap-3 sm:grid-cols-2"><Campo label="Teléfono"><input className={inputCls} value={e?.telefono ?? ''} onChange={s('telefono')} /></Campo><Campo label="Cupo total de alumnos"><input className={inputCls} type="number" min={0} value={e?.cupo_total_alumno ?? 0} onChange={s('cupo_total_alumno')} /></Campo></div>
          <div className="grid gap-3 sm:grid-cols-2"><Campo label="Horarios"><input className={inputCls} value={e?.horarios ?? ''} onChange={s('horarios')} /></Campo><Campo label="Monto del apoyo"><input className={inputCls} type="number" value={e?.monto ?? ''} onChange={s('monto')} /></Campo></div>
          <Campo label="Apoyos"><input className={inputCls} value={e?.apoyos ?? ''} onChange={s('apoyos')} /></Campo>
          {err && <Alerta>{err}</Alerta>}
        </div>
      </Modal>

      <Modal open={!!ini} title={ini?.id_iniciativa_empresa ? 'Modificar iniciativa' : 'Nueva iniciativa'} onClose={() => !guardando && setIni(null)} footer={<><Button variant="ghost" disabled={guardando} onClick={() => setIni(null)}>Cancelar</Button><Button disabled={guardando || !ini?.nombre_proyecto} onClick={guardarIni}>{guardando ? 'Guardando…' : 'Guardar'}</Button></>}>
        {ini && (
          <div className="space-y-3">
            <Campo label="Nombre del proyecto"><input className={inputCls} value={ini.nombre_proyecto ?? ''} onChange={(ev) => setIni({ ...ini, nombre_proyecto: ev.target.value })} /></Campo>
            <Campo label="Descripción"><textarea className={inputCls} rows={2} value={ini.descripcion ?? ''} onChange={(ev) => setIni({ ...ini, descripcion: ev.target.value })} /></Campo>
            <Campo label="Objetivo del proyecto"><textarea className={inputCls} rows={2} value={ini.objetivo_proyecto ?? ''} onChange={(ev) => setIni({ ...ini, objetivo_proyecto: ev.target.value })} /></Campo>
            <div className="grid gap-3 sm:grid-cols-3">
              <Campo label="Cupo"><input className={inputCls} type="number" min={1} value={ini.cupo_por_iniciativa ?? 1} onChange={(ev) => setIni({ ...ini, cupo_por_iniciativa: Number(ev.target.value) })} /></Campo>
              <Campo label="Inicio"><input className={inputCls} type="date" value={(ini.fecha_inicio ?? '').slice(0, 10)} onChange={(ev) => setIni({ ...ini, fecha_inicio: ev.target.value })} /></Campo>
              <Campo label="Fin"><input className={inputCls} type="date" value={(ini.fecha_fin ?? '').slice(0, 10)} onChange={(ev) => setIni({ ...ini, fecha_fin: ev.target.value })} /></Campo>
            </div>
            <Campo label="Duración"><input className={inputCls} value={ini.duracion ?? ''} onChange={(ev) => setIni({ ...ini, duracion: ev.target.value })} /></Campo>
            {err && <Alerta>{err}</Alerta>}
          </div>
        )}
      </Modal>

      <Modal open={!!borrar} title="Eliminar iniciativa" onClose={() => !guardando && setBorrar(null)} footer={<><Button variant="ghost" disabled={guardando} onClick={() => setBorrar(null)}>No</Button><Button variant="danger" disabled={guardando} onClick={confirmarBorrar}>Sí, eliminarla</Button></>}>
        <p className="text-sm text-slate-700">¿Eliminar la iniciativa <strong>{borrar?.nombre_proyecto}</strong>? Si ya tuvo alumnos asignados no podrá eliminarse.</p>
      </Modal>
    </div>
  )
}
