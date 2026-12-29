import { useState } from 'react'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { Modal } from '../../components/Modal'
import { Table } from '../../components/Table'
import { Alerta, Campo, Cargando, Titulo, inputCls, useCarga } from '../../components/ui'
import { ajustarCuatrimestre, etiquetaPrograma, SelectCuatrimestre } from '../../components/PerfilAcademico'
import { api, mensajeError } from '../../lib/api'
import type { PerfilAlumno, ProgramaOpt, Rol } from '../../lib/types'

// Cuenta y datos personales: api-svc-personal (GET /enlace/usuarios).
interface Cuenta { id_cat_user: number; id_persona: number; rol: Rol; activo: boolean; usuario: string; nombre_completo: string; telefono: string | null; puesto: string | null; id_empresa: number | null; id_externo: string | null }
// Fila de la tabla: la cuenta más su perfil académico (api-svc-academy: GET /enlace/alumnos), si es alumno.
interface Fila extends Cuenta { perfil: PerfilAlumno | null }
const ROLES: [Rol, string][] = [['ALUMNO', 'Alumnos'], ['MENTOR_ACADEMICO', 'Mentores académicos'], ['MENTOR_UE', 'Mentores de UE'], ['ENLACE_DUAL', 'Enlaces de Educación Dual']]

export function EnlacePersonasPage() {
  const [rol, setRol] = useState<Rol>('ALUMNO')
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const cuentas = await api.get<Cuenta[]>(`/enlace/usuarios?rol=${rol}`)
    if (rol !== 'ALUMNO') return cuentas.map((c): Fila => ({ ...c, perfil: null }))
    const perfiles = new Map((await api.get<PerfilAlumno[]>('/enlace/alumnos')).map((p) => [p.id_persona, p]))
    return cuentas.map((c): Fila => ({ ...c, perfil: perfiles.get(c.id_persona) ?? null }))
  }, [rol])
  const progs = useCarga(() => api.get<ProgramaOpt[]>('/auth/programas'))
  const emps = useCarga(() => api.get<{ id_empresa: number; razon_social: string }[]>('/enlace/empresas'))
  const empresa = (id: number | null) => emps.datos?.find((e) => e.id_empresa === id)?.razon_social ?? '—'
  const [f, setF] = useState<Record<string, string> | null>(null)
  const [pw, setPw] = useState<{ id: number; v: string } | null>(null)
  const [perfilDe, setPerfilDe] = useState<{ id_persona: number; nombre: string; id_programa: string; cuatrimestre_actual: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const programaDe = (id: string | undefined) => progs.datos?.find((p) => String(p.id) === id)

  // Un alumno se da de alta en dos pasos: la cuenta en personal y el perfil académico en academy.
  const crear = async () => {
    let creada: { id_persona: number } | null = null
    try {
      creada = await api.post<{ id_cat_user: number; id_persona: number }>('/enlace/usuarios', { ...f, rol })
      if (rol === 'ALUMNO') await api.post('/enlace/alumnos', { id_persona: creada.id_persona, id_programa: Number(f?.id_programa), cuatrimestre_actual: Number(f?.cuatrimestre_actual) })
      setF(null)
    } catch (e) {
      setErr(creada ? `La cuenta se creó, pero no su perfil académico: ${mensajeError(e)}. Complétalo desde la lista.` : mensajeError(e))
    }
    recargar()
  }
  const guardarPerfil = async () => {
    if (!perfilDe) return
    try {
      await api.post('/enlace/alumnos', { id_persona: perfilDe.id_persona, id_programa: Number(perfilDe.id_programa), cuatrimestre_actual: Number(perfilDe.cuatrimestre_actual) })
      setPerfilDe(null); recargar()
    } catch (e) { setErr(mensajeError(e)) }
  }
  const alternar = async (u: Fila) => { await api.put(`/enlace/usuarios/${u.id_cat_user}`, { activo: !u.activo }); recargar() }
  const resetear = async () => {
    if (!pw) return
    try { await api.put(`/enlace/usuarios/${pw.id}`, { password: pw.v }); setPw(null) } catch (e) { setErr(mensajeError(e)) }
  }
  const apiTipo = rol === 'ALUMNO' || rol === 'MENTOR_ACADEMICO'

  return (
    <div className="space-y-6">
      <Titulo sub="Alta de alumnos, mentores y enlaces. El nombre de alumnos y mentores académicos se obtiene de los servicios de la Universidad a partir de su identificador." acciones={<Button onClick={() => { setErr(null); setF({}) }}>+ Nueva cuenta</Button>}>Personas y cuentas</Titulo>
      <div className="flex flex-wrap gap-2 text-sm">{ROLES.map(([r, l]) => <button key={r} type="button" onClick={() => setRol(r)} className={`rounded-md px-3 py-1 ${rol === r ? 'bg-brand-50 font-medium text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}>{l}</button>)}</div>
      {error && <Alerta>{error}</Alerta>}
      <Card>{cargando ? <Cargando /> : (
        <Table rows={datos ?? []} rowKey={(u) => String(u.id_cat_user)} columns={[
          { header: 'Nombre', render: (u) => u.nombre_completo }, { header: 'Usuario (correo)', render: (u) => u.usuario },
          ...(rol === 'ALUMNO' ? [
            { header: 'Matrícula', render: (u: Fila) => u.perfil?.matricula ?? u.id_externo ?? '—' },
            { header: 'Programa Educativo', render: (u: Fila) => (u.perfil ? u.perfil.nombre_carrera : <Badge tone="amber">Sin perfil académico</Badge>) },
            { header: 'Cuatri.', render: (u: Fila) => (u.perfil?.cuatrimestre_actual ? `${u.perfil.cuatrimestre_actual}º` : '—') },
            { header: 'Asignado', render: (u: Fila) => (u.perfil ? (u.perfil.asignado ? 'Sí' : 'No') : '—') },
          ] : []),
          ...(rol === 'MENTOR_UE' ? [{ header: 'Unidad económica', render: (u: Fila) => empresa(u.id_empresa) }] : []),
          ...(rol === 'MENTOR_ACADEMICO' ? [{ header: 'Clave', render: (u: Fila) => u.id_externo }] : []),
          { header: 'Estatus', render: (u) => <Badge tone={u.activo ? 'green' : 'red'}>{u.activo ? 'ACTIVA' : 'INACTIVA'}</Badge> },
          { header: '', render: (u) => <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm"><button type="button" className="text-brand-600 hover:underline" onClick={() => alternar(u)}>{u.activo ? 'Desactivar' : 'Activar'}</button><button type="button" className="text-brand-600 hover:underline" onClick={() => { setErr(null); setPw({ id: u.id_cat_user, v: '' }) }}>Restablecer contraseña</button>{rol === 'ALUMNO' && !u.perfil && <button type="button" className="text-brand-600 hover:underline" onClick={() => { setErr(null); setPerfilDe({ id_persona: u.id_persona, nombre: u.nombre_completo, id_programa: '', cuatrimestre_actual: '' }) }}>Completar perfil</button>}</span> },
        ]} />)}</Card>

      <Modal open={!!f} title={`Nueva cuenta — ${ROLES.find((r) => r[0] === rol)?.[1]}`} onClose={() => setF(null)} footer={<><Button variant="ghost" onClick={() => setF(null)}>Cancelar</Button><Button onClick={crear}>Crear cuenta</Button></>}>
        <div className="space-y-3">
          {rol === 'ALUMNO' && <Campo label="Matrícula"><input className={inputCls} value={f?.matricula ?? ''} onChange={set('matricula')} /></Campo>}
          {rol === 'MENTOR_ACADEMICO' && <Campo label="Clave de empleado (identificador en la Universidad)"><input className={inputCls} value={f?.id_externo ?? ''} onChange={set('id_externo')} /></Campo>}
          {apiTipo && <p className="text-xs text-slate-500">Si la Universidad devuelve los datos de la persona, no hace falta capturar el nombre; si no, el sistema te lo pedirá.</p>}
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo label="Nombre(s)"><input className={inputCls} value={f?.nombre ?? ''} onChange={set('nombre')} /></Campo>
            <Campo label="Apellido paterno"><input className={inputCls} value={f?.apellido_paterno ?? ''} onChange={set('apellido_paterno')} /></Campo>
            <Campo label="Apellido materno"><input className={inputCls} value={f?.apellido_materno ?? ''} onChange={set('apellido_materno')} /></Campo>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label="Correo (usuario)"><input className={inputCls} type="email" value={f?.correo ?? ''} onChange={set('correo')} /></Campo>
            <Campo label="Teléfono"><input className={inputCls} value={f?.telefono ?? ''} onChange={set('telefono')} /></Campo>
          </div>
          {rol === 'ALUMNO' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo label="Programa educativo"><select className={inputCls} value={f?.id_programa ?? ''} onChange={(e) => setF({ ...f, id_programa: e.target.value, cuatrimestre_actual: ajustarCuatrimestre(programaDe(e.target.value), f?.cuatrimestre_actual ?? '') })}><option value="">Selecciona…</option>{progs.datos?.map((p) => <option key={p.id} value={p.id}>{etiquetaPrograma(p)}</option>)}</select></Campo>
              <Campo label="Cuatrimestre actual"><SelectCuatrimestre required={false} programa={programaDe(f?.id_programa)} value={f?.cuatrimestre_actual ?? ''} onChange={(v) => setF({ ...f, cuatrimestre_actual: v })} /></Campo>
            </div>
          )}
          {rol === 'MENTOR_UE' && <Campo label="Unidad económica"><select className={inputCls} value={f?.id_empresa ?? ''} onChange={set('id_empresa')}><option value="">Selecciona…</option>{emps.datos?.map((e) => <option key={e.id_empresa} value={e.id_empresa}>{e.razon_social}</option>)}</select></Campo>}
          {rol !== 'ALUMNO' && <div className="grid gap-3 sm:grid-cols-2"><Campo label="Puesto"><input className={inputCls} value={f?.puesto ?? ''} onChange={set('puesto')} /></Campo><Campo label="Grado académico"><input className={inputCls} value={f?.grado_academico ?? ''} onChange={set('grado_academico')} /></Campo></div>}
          <Campo label="Contraseña inicial" ayuda="Mínimo 8 caracteres. La persona podrá cambiarla desde su perfil."><input className={inputCls} type="password" value={f?.password ?? ''} onChange={set('password')} autoComplete="new-password" /></Campo>
          {err && <Alerta>{err}</Alerta>}
        </div>
      </Modal>
      <Modal open={!!perfilDe} title={`Perfil académico — ${perfilDe?.nombre ?? ''}`} onClose={() => setPerfilDe(null)} footer={<><Button variant="ghost" onClick={() => setPerfilDe(null)}>Cancelar</Button><Button disabled={!perfilDe?.id_programa || !perfilDe?.cuatrimestre_actual} onClick={guardarPerfil}>Guardar</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo label="Programa educativo"><select className={inputCls} value={perfilDe?.id_programa ?? ''} onChange={(e) => perfilDe && setPerfilDe({ ...perfilDe, id_programa: e.target.value, cuatrimestre_actual: ajustarCuatrimestre(programaDe(e.target.value), perfilDe.cuatrimestre_actual) })}><option value="">Selecciona…</option>{progs.datos?.map((p) => <option key={p.id} value={p.id}>{etiquetaPrograma(p)}</option>)}</select></Campo>
          <Campo label="Cuatrimestre actual"><SelectCuatrimestre programa={programaDe(perfilDe?.id_programa)} value={perfilDe?.cuatrimestre_actual ?? ''} onChange={(v) => perfilDe && setPerfilDe({ ...perfilDe, cuatrimestre_actual: v })} /></Campo>
        </div>
        <p className="mt-2 text-xs text-slate-500">La matrícula se toma de la cuenta.</p>
        {err && <Alerta>{err}</Alerta>}
      </Modal>
      <Modal open={!!pw} title="Restablecer contraseña" onClose={() => setPw(null)} footer={<><Button variant="ghost" onClick={() => setPw(null)}>Cancelar</Button><Button disabled={(pw?.v.length ?? 0) < 8} onClick={resetear}>Guardar</Button></>}>
        <Campo label="Nueva contraseña (mínimo 8 caracteres)"><input className={inputCls} type="password" value={pw?.v ?? ''} onChange={(e) => pw && setPw({ ...pw, v: e.target.value })} autoComplete="new-password" /></Campo>
        {err && <Alerta>{err}</Alerta>}
      </Modal>
    </div>
  )
}
