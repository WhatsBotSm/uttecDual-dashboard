import { useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { ajustarCuatrimestre, etiquetaPrograma, SelectCuatrimestre } from '../components/PerfilAcademico'
import { Alerta, Campo, Cargando, Dato, Titulo, inputCls, useCarga } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api, ApiError, mensajeError } from '../lib/api'
import type { PerfilAlumno, ProgramaOpt } from '../lib/types'

// Contactos de la unidad económica: solo los ve y modifica el Mentor de UE, en su perfil
interface ContactoUe { grado_academico: string | null; nombre_completo: string | null; telefono: string | null; correo: string | null }
type ClaveContacto = 'mentor_academico' | 'responsable'
type ContactosUe = Record<ClaveContacto, ContactoUe | null>
type FormContactos = Record<ClaveContacto, Record<keyof ContactoUe, string>>
const CONTACTOS: [ClaveContacto, string][] = [['responsable', 'Responsable de la unidad económica'], ['mentor_academico', 'Mentor académico']]
const aFormulario = (c: ContactoUe | null | undefined) => ({ grado_academico: c?.grado_academico ?? '', nombre_completo: c?.nombre_completo ?? '', telefono: c?.telefono ?? '', correo: c?.correo ?? '' })

type Msg = { tipo: 'ok' | 'error'; texto: string } | null

export function PerfilPage() {
  const { usuario, refrescar } = useAuth()
  const esAlumno = usuario?.rol === 'ALUMNO'
  // Perfil académico del alumno (academy). null si aún no lo tiene.
  const academico = useCarga(async () => {
    if (!esAlumno) return null
    return api.get<PerfilAlumno>('/alumno/perfil').catch((e) => {
      if (e instanceof ApiError && e.status === 404) return null
      throw e
    })
  }, [esAlumno])
  const esMentorUe = usuario?.rol === 'MENTOR_UE'
  const contactos = useCarga(async () => (esMentorUe ? api.get<ContactosUe>('/mentor-ue/contactos') : null), [esMentorUe])
  const [fc, setFc] = useState<FormContactos | null>(null)
  const progs = useCarga(async () => (esAlumno ? api.get<ProgramaOpt[]>('/auth/programas') : []), [esAlumno])

  const [editando, setEditando] = useState(false)
  const [f, setF] = useState({ correo: '', telefono: '', nombre: '', ap: '', am: '', grado: '', id_programa: '', cuatrimestre: '' })
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState<Msg>(null)
  const [pw, setPw] = useState({ actual: '', nueva: '' })
  const [msgPw, setMsgPw] = useState<Msg>(null)
  if (!usuario) return null

  const a = academico.datos
  const programaElegido = progs.datos?.find((p) => String(p.id) === f.id_programa)

  const empezarEdicion = () => {
    setF({
      correo: usuario.correo,
      telefono: usuario.telefono ?? '',
      nombre: usuario.nombre_pila ?? '',
      ap: usuario.apellido_paterno ?? '',
      am: usuario.apellido_materno ?? '',
      grado: usuario.grado_academico ?? '',
      id_programa: a ? String(a.id_cat_programa_educativo) : '',
      cuatrimestre: a?.cuatrimestre_actual ? String(a.cuatrimestre_actual) : '',
    })
    setFc(contactos.datos ? { mentor_academico: aFormulario(contactos.datos.mentor_academico), responsable: aFormulario(contactos.datos.responsable) } : null)
    setMsg(null)
    setEditando(true)
  }

  // Datos personales en personal; carrera y cuatrimestre en academy (solo si cambiaron).
  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    setMsg(null)
    setGuardando(true)
    try {
      await api.put('/auth/me', {
        correo: f.correo, telefono: f.telefono,
        ...(esMentorUe ? { grado_academico: f.grado } : {}),
        ...(usuario.datos_de_universidad ? {} : { nombre: f.nombre, apellido_paterno: f.ap, apellido_materno: f.am }),
      })
      if (a && (String(a.id_cat_programa_educativo) !== f.id_programa || String(a.cuatrimestre_actual ?? '') !== f.cuatrimestre)) {
        academico.setDatos(await api.put<PerfilAlumno>('/alumno/perfil', { id_programa: Number(f.id_programa), cuatrimestre_actual: Number(f.cuatrimestre) }))
      }
      if (fc) contactos.setDatos(await api.put<ContactosUe>('/mentor-ue/contactos', fc))
      await refrescar()
      setEditando(false)
      setMsg({ tipo: 'ok', texto: 'Tu información se actualizó.' })
    } catch (err) {
      setMsg({ tipo: 'error', texto: mensajeError(err) })
    } finally {
      setGuardando(false)
    }
  }

  const cambiarPw = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await api.put('/auth/me/password', pw)
      setPw({ actual: '', nueva: '' })
      setMsgPw({ tipo: 'ok', texto: 'Contraseña actualizada.' })
    } catch (err) {
      setMsgPw({ tipo: 'error', texto: mensajeError(err) })
    }
  }

  return (
    <div className="space-y-6">
      <Titulo>Mi perfil</Titulo>
      {msg && !editando && <Alerta tipo={msg.tipo}>{msg.texto}</Alerta>}

      {!editando ? (
        <Card title="Mi información" actions={<Button variant="secondary" onClick={empezarEdicion} disabled={academico.cargando || contactos.cargando}>Modificar mi información</Button>}>
          {esMentorUe && <h4 className="mb-3 text-sm font-semibold text-slate-900">Mentor de la unidad económica</h4>}
          <dl className={`grid gap-4 sm:grid-cols-2 ${esMentorUe ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
            {esMentorUe && <Dato etiqueta="Grado académico">{usuario.grado_academico}</Dato>}
            <Dato etiqueta="Nombre completo">{usuario.nombre}</Dato>
            {!esMentorUe && <Dato etiqueta={esAlumno ? 'Matrícula' : 'Identificador'}>{usuario.id_externo}</Dato>}
            <Dato etiqueta="Teléfono">{usuario.telefono}</Dato>
            <Dato etiqueta="Correo electrónico (usuario)">{usuario.correo}</Dato>
            {esAlumno && (academico.cargando ? <Cargando /> : a ? (
              <>
                <Dato etiqueta="Programa Educativo">{`${a.nombre_carrera}${a.version ? ` (plan ${a.version})` : ''}`}</Dato>
                <Dato etiqueta="Cuatrimestre actual">{a.cuatrimestre_actual ? `${a.cuatrimestre_actual}º cuatrimestre` : null}</Dato>
                {a.division && <Dato etiqueta="División Académica">{a.division}</Dato>}
              </>
            ) : (
              <div className="sm:col-span-full"><Alerta tipo="aviso">Aún no tienes perfil académico. Complétalo desde el panel principal.</Alerta></div>
            ))}
          </dl>
          {esMentorUe && contactos.datos && CONTACTOS.map(([k, titulo]) => {
            const c = contactos.datos?.[k]
            return (
              <section key={k} className="mt-5 border-t border-slate-100 pt-4">
                <h4 className="mb-3 text-sm font-semibold text-slate-900">{titulo}</h4>
                <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <Dato etiqueta="Grado académico">{c?.grado_academico}</Dato>
                  <Dato etiqueta="Nombre completo">{c?.nombre_completo}</Dato>
                  <Dato etiqueta="Teléfono">{c?.telefono}</Dato>
                  <Dato etiqueta="Correo electrónico">{c?.correo}</Dato>
                </dl>
              </section>
            )
          })}
          {contactos.error && <div className="mt-3"><Alerta>No se pudieron cargar los datos del mentor académico y del responsable: {contactos.error}</Alerta></div>}
          {academico.error && <div className="mt-3"><Alerta>{academico.error}</Alerta></div>}
        </Card>
      ) : (
        <Card title="Modificar mi información">
          <form onSubmit={guardar} className="space-y-3">
            {esMentorUe && <>
              <h4 className="text-sm font-semibold text-slate-900">Mentor de la unidad económica</h4>
              <Campo label="Grado académico" ayuda="Aparece junto a tu nombre en los formatos."><input className={inputCls} maxLength={100} placeholder="Ej. Ing., Lic., Mtro." value={f.grado} onChange={(e) => setF({ ...f, grado: e.target.value })} /></Campo>
            </>}
            {usuario.datos_de_universidad ? (
              <>
                <Campo label="Nombre completo" ayuda="Se obtiene de los servicios de la Universidad; no se edita aquí.">
                  <input className={inputCls} value={usuario.nombre} disabled />
                </Campo>
                <Campo label={esAlumno ? 'Matrícula' : 'Identificador (matrícula / clave)'}><input className={inputCls} value={usuario.id_externo ?? ''} disabled /></Campo>
              </>
            ) : (
              <>
                <Campo label="Nombre(s)"><input className={inputCls} required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Campo>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Campo label="Apellido paterno"><input className={inputCls} required value={f.ap} onChange={(e) => setF({ ...f, ap: e.target.value })} /></Campo>
                  <Campo label="Apellido materno"><input className={inputCls} value={f.am} onChange={(e) => setF({ ...f, am: e.target.value })} /></Campo>
                </div>
              </>
            )}
            <Campo label="Correo electrónico (usuario)" ayuda="Es también tu usuario para iniciar sesión.">
              <input className={inputCls} type="email" required value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} />
            </Campo>
            <Campo label="Teléfono"><input className={inputCls} value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} /></Campo>
            {a && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo label="Programa Educativo" ayuda={a.asignado ? 'No se puede cambiar mientras tengas una estancia activa.' : `Solo programas educativos de tu plan ${a.version ?? ''}. Para cambiar de plan acude con el Enlace de Educación Dual.`}>
                  <select className={inputCls} required disabled={a.asignado} value={f.id_programa} onChange={(e) => {
                    const prog = progs.datos?.find((p) => String(p.id) === e.target.value)
                    setF({ ...f, id_programa: e.target.value, cuatrimestre: ajustarCuatrimestre(prog, f.cuatrimestre) })
                  }}>
                    <option value="">Selecciona…</option>
                    {progs.datos?.filter((p) => String(p.version ?? '') === String(a.version ?? '')).map((p) => <option key={p.id} value={p.id}>{etiquetaPrograma(p)}</option>)}
                  </select>
                </Campo>
                <Campo label="Cuatrimestre actual" ayuda="Plan 2020: del 6º al 8º. Plan 2024: del 3º al 8º.">
                  <SelectCuatrimestre programa={programaElegido} value={f.cuatrimestre} onChange={(v) => setF({ ...f, cuatrimestre: v })} />
                </Campo>
              </div>
            )}
            {fc && CONTACTOS.map(([k, titulo]) => {
              const campo = (c: keyof ContactoUe) => ({ className: inputCls, value: fc[k][c], onChange: (e: { target: { value: string } }) => setFc({ ...fc, [k]: { ...fc[k], [c]: e.target.value } }) })
              return (
                <fieldset key={k} className="border-t border-slate-100 pt-4">
                  <legend className="float-left mb-3 w-full text-sm font-semibold text-slate-900">{titulo}</legend>
                  <div className="clear-both grid gap-3 sm:grid-cols-2">
                    <Campo label="Grado académico"><input {...campo('grado_academico')} maxLength={100} placeholder="Ej. Ing., Lic., Mtro." /></Campo>
                    <Campo label="Nombre completo"><input {...campo('nombre_completo')} maxLength={250} required={Object.values(fc[k]).some((v) => v.trim())} /></Campo>
                    <Campo label="Teléfono"><input {...campo('telefono')} type="tel" maxLength={30} /></Campo>
                    <Campo label="Correo electrónico"><input {...campo('correo')} type="email" maxLength={150} /></Campo>
                  </div>
                </fieldset>
              )
            })}
            {msg && <Alerta tipo={msg.tipo}>{msg.texto}</Alerta>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</Button>
              <Button type="button" variant="ghost" disabled={guardando} onClick={() => { setEditando(false); setMsg(null) }}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      <Card title="Cambiar contraseña">
        <form onSubmit={cambiarPw} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
          <Campo label="Contraseña actual"><input className={inputCls} type="password" required value={pw.actual} onChange={(e) => setPw({ ...pw, actual: e.target.value })} autoComplete="current-password" /></Campo>
          <Campo label="Nueva contraseña" ayuda="Mínimo 8 caracteres."><input className={inputCls} type="password" minLength={8} required value={pw.nueva} onChange={(e) => setPw({ ...pw, nueva: e.target.value })} autoComplete="new-password" /></Campo>
          </div>
          {msgPw && <Alerta tipo={msgPw.tipo}>{msgPw.texto}</Alerta>}
          <Button type="submit">Actualizar contraseña</Button>
        </form>
      </Card>
    </div>
  )
}
