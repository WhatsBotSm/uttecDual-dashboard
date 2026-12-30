import { useState, type ReactNode } from 'react'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Modal } from '../../components/Modal'
import { Badge } from '../../components/Badge'
import { Alerta, BotonIcono, Campo, Cargando, Titulo, inputCls, useCarga } from '../../components/ui'
import { api, mensajeError } from '../../lib/api'
import { alternarApoyo, leerApoyos, textoMonto, TIPOS_APOYO, type Apoyos } from '../../lib/apoyos'

export interface Iniciativa { id_iniciativa_empresa: number; nombre_proyecto: string; descripcion: string | null; cupo_por_iniciativa: number; objetivo_proyecto: string | null; duracion: string | null; fecha_inicio: string | null; fecha_fin: string | null }
export interface Empresa { id_empresa: number; razon_social: string; direccion: string | null; telefono: string | null; cupo_total_alumno: number; cupo_actual: number; apoyos: string | null; horarios: string | null; monto: string | null; activo: boolean; iniciativas: Iniciativa[] }

const CUPO_MAXIMO = 10 // academy valida lo mismo

// Combo de selección múltiple: se despliega en su lugar para no recortarse dentro del modal
function ComboApoyos({ valor, onChange }: { valor: Apoyos; onChange: (a: Apoyos) => void }) {
  const [abierto, setAbierto] = useState(false)
  const elegidos = TIPOS_APOYO.filter(([t]) => valor.tipos.includes(t)).map(([, l]) => l)
  return (
    <div>
      <button type="button" aria-label="Tipos de apoyo" aria-expanded={abierto} onClick={() => setAbierto(!abierto)} className={`${inputCls} flex items-center justify-between gap-2 bg-white text-left`}>
        <span className={elegidos.length ? '' : 'text-slate-500'}>{elegidos.join(', ') || 'Selecciona…'}</span><span aria-hidden="true" className="text-xs text-slate-500">{abierto ? '▲' : '▼'}</span>
      </button>
      {abierto && (
        <div className="mt-1 rounded-md border border-slate-300 p-1">
          {TIPOS_APOYO.map(([t, l]) => (
            <label key={t} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-50">
              <input type="checkbox" checked={valor.tipos.includes(t)} onChange={() => onChange(alternarApoyo(valor, t))} />{l}
            </label>
          ))}
        </div>
      )}
      {valor.tipos.includes('OTRO') && <input aria-label="Especifica el otro apoyo" className={`${inputCls} mt-2`} maxLength={200} placeholder="Especifica el otro apoyo" value={valor.otro} onChange={(ev) => onChange({ ...valor, otro: ev.target.value })} />}
    </div>
  )
}

function Grupo({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200">
      <div className="rounded-t-lg border-b border-slate-100 bg-slate-50 px-4 py-2.5">
        <h4 className="text-sm font-semibold text-slate-900">{titulo}</h4>
        <p className="text-xs text-slate-500">{texto}</p>
      </div>
      <div className="grid items-start gap-3 p-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

type Msg = { tipo: 'ok' | 'error'; texto: string } | null

// Unidad Económica (cuenta del Mentor de UE): única que crea y modifica la información de su empresa
// y sus iniciativas (proyectos). El Enlace solo la consulta.
export function UnidadEconomicaPage() {
  const emp = useCarga(() => api.get<Empresa>('/mentor-ue/empresa'))
  const [e, setE] = useState<Partial<Empresa> | null>(null)
  const [apoyos, setApoyos] = useState<Apoyos>({ tipos: [], otro: '' })
  const [ini, setIni] = useState<Partial<Iniciativa> | null>(null)
  const [borrar, setBorrar] = useState<Iniciativa | null>(null)
  const [msg, setMsg] = useState<Msg>(null)
  const [err, setErr] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  if (emp.cargando && !emp.datos) return <Cargando />
  if (emp.error || !emp.datos) return <div className="space-y-4"><Titulo>Mi unidad económica</Titulo><Alerta>{emp.error ?? 'Unidad económica no encontrada'}</Alerta></div>
  const x = emp.datos
  const s = (k: keyof Empresa) => (ev: { target: { value: string } }) => setE({ ...e, [k]: ev.target.value })

  const cupo = Number(e?.cupo_total_alumno ?? 0)
  const errRazon = e?.razon_social?.trim() ? '' : 'Escribe la razón social.'
  const errCupo = Number.isInteger(cupo) && cupo >= 0 && cupo <= CUPO_MAXIMO ? '' : `Escribe un número de 0 a ${CUPO_MAXIMO}.`
  const faltaOtro = apoyos.tipos.includes('OTRO') && !apoyos.otro.trim()

  const ejecutar = async (accion: () => Promise<void>, ok: string) => {
    setErr(null)
    setGuardando(true)
    try { await accion(); setMsg({ tipo: 'ok', texto: ok }) } catch (z) { setErr(mensajeError(z)) } finally { setGuardando(false) }
  }
  const guardarEmpresa = () => ejecutar(async () => { emp.setDatos(await api.put<Empresa>('/mentor-ue/empresa', { ...e, apoyos: apoyos.tipos, apoyo_otro: apoyos.otro })); setE(null) }, 'Información de la unidad económica actualizada.')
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
      <Card title={x.razon_social} actions={<div className="flex items-center gap-2"><Badge tone={x.activo ? 'green' : 'red'}>{x.activo ? 'ACTIVA' : 'INACTIVA'}</Badge><BotonIcono icono="lapiz" etiqueta="Modificar información" onClick={() => { setErr(null); setApoyos(leerApoyos(x.apoyos)); setE(x) }} /></div>}>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Dirección</dt><dd>{x.direccion ?? '—'}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Teléfono</dt><dd>{x.telefono ?? '—'}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Horarios</dt><dd>{x.horarios ?? '—'}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Apoyos</dt><dd>{x.apoyos ?? '—'}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Monto del apoyo</dt><dd>{textoMonto(x.apoyos, x.monto)}</dd></div>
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

      <Modal ancho="amplio" open={!!e} title="Modificar información de la unidad económica" onClose={() => !guardando && setE(null)} footer={<>
        <Button variant="ghost" disabled={guardando} onClick={() => setE(null)}>Cancelar</Button>
        <Button disabled={guardando || !!errRazon || !!errCupo || faltaOtro} onClick={guardarEmpresa}>{guardando ? 'Guardando…' : 'Guardar cambios'}</Button>
      </>}>
        <div className="space-y-4">
          <p className="text-xs text-slate-500">Los campos con <span className="text-red-600">*</span> son obligatorios.</p>
          <Grupo titulo="Datos generales" texto="Cómo aparece tu empresa en el catálogo y en los formatos.">
            <div className="sm:col-span-2"><Campo label="Razón social" obligatorio error={errRazon}><input className={inputCls} maxLength={250} value={e?.razon_social ?? ''} onChange={s('razon_social')} /></Campo></div>
            <div className="sm:col-span-2"><Campo label="Dirección"><input className={inputCls} maxLength={300} placeholder="Calle, número, colonia y municipio" value={e?.direccion ?? ''} onChange={s('direccion')} /></Campo></div>
            <Campo label="Teléfono"><input className={inputCls} type="tel" maxLength={30} value={e?.telefono ?? ''} onChange={s('telefono')} /></Campo>
          </Grupo>
          <Grupo titulo="Estancia de los alumnos" texto="Cuántos alumnos puedes recibir y en qué horario.">
            <Campo label="Cupo total de alumnos" ayuda={`Máximo ${CUPO_MAXIMO} alumnos.`} error={errCupo}><input className={inputCls} type="number" min={0} max={CUPO_MAXIMO} value={e?.cupo_total_alumno ?? 0} onChange={s('cupo_total_alumno')} /></Campo>
            <Campo label="Horarios"><input className={inputCls} placeholder="Ej. Lunes a viernes, 9:00 a 15:00" value={e?.horarios ?? ''} onChange={s('horarios')} /></Campo>
          </Grupo>
          <Grupo titulo="Apoyos para el alumno" texto="Puedes marcar varios. Con «Ninguno» el monto queda en N/A.">
            <Campo label="Tipos de apoyo" error={faltaOtro ? 'Especifica cuál es el otro apoyo.' : ''}><ComboApoyos valor={apoyos} onChange={(a) => { setApoyos(a); if (a.tipos.includes('NINGUNO')) setE({ ...e, monto: null }) }} /></Campo>
            <Campo label="Monto del apoyo" ayuda={apoyos.tipos.includes('NINGUNO') ? undefined : 'En pesos.'}>{apoyos.tipos.includes('NINGUNO')
              ? <input className={inputCls} value="N/A" disabled />
              : <input className={inputCls} type="number" min={0} value={e?.monto ?? ''} onChange={s('monto')} />}</Campo>
          </Grupo>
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
