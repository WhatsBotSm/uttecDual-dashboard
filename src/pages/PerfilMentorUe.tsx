import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '../components/Button'
import { Avatar } from '../components/Contacto'
import { Alerta, Campo, inputCls } from '../components/ui'
import { api, mensajeError } from '../lib/api'
import type { Usuario } from '../lib/types'
import { errorCorreo, errorGrado, errorNombre, errorNombreCompleto, errorTelefono } from '../lib/validarPersona'

// Responsable de la unidad económica: solo lo ve y modifica el Mentor de UE, en su perfil
export interface ContactoUe { grado_academico: string | null; nombre_completo: string | null; telefono: string | null; correo: string | null }
export interface ContactosUe { responsable: ContactoUe | null }

const APARTADOS = {
  mentor: { titulo: 'Mentor de la unidad económica', etiqueta: 'Tú', texto: 'Tus datos y tu cuenta para entrar al sistema.', borde: 'border-brand-200 border-l-brand-600', fondo: 'bg-brand-50', chip: 'bg-brand-100 text-brand-800' },
  responsable: { titulo: 'Responsable de la unidad económica', etiqueta: 'Contacto de la empresa', texto: 'Persona que representa a la empresa. No inicia sesión con estos datos.', borde: 'border-amber-200 border-l-amber-500', fondo: 'bg-amber-50', chip: 'bg-amber-100 text-amber-900' },
}

// Panel con color propio para no confundir los datos de una persona con los de la otra
export function ApartadoPersona({ de, nombre, children }: { de: keyof typeof APARTADOS; nombre?: string | null; children: ReactNode }) {
  const a = APARTADOS[de]
  return (
    <section aria-label={a.titulo} className={`overflow-hidden rounded-lg border border-l-4 ${a.borde}`}>
      <div className={`flex items-center gap-3 px-4 py-3 ${a.fondo}`}>
        <Avatar nombre={nombre} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h4 className="text-sm font-semibold text-slate-900">{a.titulo}</h4>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${a.chip}`}>{a.etiqueta}</span>
          </div>
          <p className="text-xs text-slate-600">{a.texto}</p>
        </div>
      </div>
      <div className="p-4">{children}</div>
    </section>
  )
}

const CAMPOS_RESPONSABLE = ['r_grado', 'r_nombre', 'r_telefono', 'r_correo'] as const
type Clave = 'grado' | 'nombre' | 'ap' | 'am' | 'telefono' | 'correo' | (typeof CAMPOS_RESPONSABLE)[number]

interface Props { usuario: Usuario; contactos: ContactosUe | null; onGuardado: (c: ContactosUe | null) => Promise<void>; onCancelar: () => void }

export function FormularioMentorUe({ usuario, contactos, onGuardado, onCancelar }: Props) {
  const r = contactos?.responsable
  const [f, setF] = useState<Record<Clave, string>>({
    grado: usuario.grado_academico ?? '', nombre: usuario.nombre_pila ?? '', ap: usuario.apellido_paterno ?? '', am: usuario.apellido_materno ?? '',
    telefono: usuario.telefono ?? '', correo: usuario.correo,
    r_grado: r?.grado_academico ?? '', r_nombre: r?.nombre_completo ?? '', r_telefono: r?.telefono ?? '', r_correo: r?.correo ?? '',
  })
  // El error aparece al salir del campo, o en todos al intentar guardar
  const [vistos, setVistos] = useState<Partial<Record<Clave, boolean>>>({})
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const deUniversidad = usuario.datos_de_universidad
  const hayResponsable = CAMPOS_RESPONSABLE.some((c) => f[c].trim())
  // En el orden de la pantalla: al guardar se enfoca el primero con error
  const errores: Record<Clave, string> = {
    nombre: deUniversidad ? '' : errorNombre(f.nombre, 'Escribe tu nombre.'),
    ap: deUniversidad ? '' : errorNombre(f.ap, 'Escribe tu apellido paterno.'),
    am: deUniversidad ? '' : errorNombre(f.am, ''),
    grado: errorGrado(f.grado),
    telefono: errorTelefono(f.telefono),
    correo: errorCorreo(f.correo, true),
    r_nombre: hayResponsable ? errorNombreCompleto(f.r_nombre) : '',
    r_grado: errorGrado(f.r_grado),
    r_telefono: errorTelefono(f.r_telefono),
    r_correo: errorCorreo(f.r_correo, false),
  }
  const claves = (Object.keys(errores) as Clave[]).filter((c) => contactos || !c.startsWith('r_'))
  const conError = claves.filter((c) => errores[c])

  const campo = (c: Clave, label: string, max: number, extra: { ayuda?: string; obligatorio?: boolean; placeholder?: string; tipo?: 'tel' | 'email'; disabled?: boolean } = {}) => {
    const err = vistos[c] ? errores[c] : ''
    const { ayuda, obligatorio, tipo, ...resto } = extra
    return (
      <Campo label={label} htmlFor={`perfil-${c}`} obligatorio={obligatorio} ayuda={ayuda} error={err}>
        <input id={`perfil-${c}`} className={`${inputCls} ${err ? 'border-red-500!' : ''}`} type={tipo ?? 'text'} inputMode={tipo === 'tel' ? 'numeric' : undefined} maxLength={tipo === 'tel' ? undefined : max}
          aria-required={obligatorio} aria-invalid={!!err} aria-describedby={err ? `perfil-${c}-error` : undefined} value={f[c]} {...resto}
          onChange={(e) => setF({ ...f, [c]: tipo === 'tel' ? e.target.value.replace(/\D/g, '') : e.target.value })} onBlur={() => setVistos((v) => ({ ...v, [c]: true }))} />
      </Campo>
    )
  }

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (conError.length) {
      setVistos(Object.fromEntries(claves.map((c) => [c, true])))
      setError(conError.length === 1 ? 'Revisa el campo marcado en rojo.' : `Revisa los ${conError.length} campos marcados en rojo.`)
      document.getElementById(`perfil-${conError[0]}`)?.focus()
      return
    }
    setGuardando(true)
    try {
      await api.put('/auth/me', {
        correo: f.correo.trim(), telefono: f.telefono, grado_academico: f.grado,
        ...(deUniversidad ? {} : { nombre: f.nombre, apellido_paterno: f.ap, apellido_materno: f.am }),
      })
      await onGuardado(contactos && await api.put<ContactosUe>('/mentor-ue/contactos', { responsable: { grado_academico: f.r_grado, nombre_completo: f.r_nombre, telefono: f.r_telefono, correo: f.r_correo } }))
    } catch (err) {
      setError(mensajeError(err))
      setGuardando(false)
    }
  }

  const rejilla = 'grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3'
  const grado = { placeholder: 'Ej. Ing., Lic., Mtro.' }
  const telefono = { tipo: 'tel', ayuda: '10 dígitos, sin espacios.', placeholder: '5512345678' } as const
  return (
    <form onSubmit={guardar} noValidate className="space-y-5">
      <p className="text-xs text-slate-500">Los campos con <span className="text-red-600">*</span> son obligatorios.</p>
      <ApartadoPersona de="mentor" nombre={`${f.nombre} ${f.ap}`.trim()}>
        <div className={rejilla}>
          {campo('nombre', 'Nombre(s)', 100, { obligatorio: true, disabled: deUniversidad })}
          {campo('ap', 'Apellido paterno', 100, { obligatorio: true, disabled: deUniversidad })}
          {campo('am', 'Apellido materno', 100, { disabled: deUniversidad })}
          {campo('grado', 'Grado académico', 100, { ...grado, ayuda: 'Aparece junto a tu nombre en los formatos.' })}
          {campo('telefono', 'Teléfono', 10, telefono)}
          {campo('correo', 'Correo electrónico (usuario)', 150, { tipo: 'email', obligatorio: true, ayuda: 'Con este correo inicias sesión.' })}
        </div>
      </ApartadoPersona>
      {contactos && (
        <ApartadoPersona de="responsable" nombre={f.r_nombre.trim()}>
          <div className="grid items-start gap-3 sm:grid-cols-2">
            {campo('r_nombre', 'Nombre completo', 250, { obligatorio: hayResponsable, placeholder: 'Nombre y apellidos' })}
            {campo('r_grado', 'Grado académico', 100, grado)}
            {campo('r_telefono', 'Teléfono', 10, telefono)}
            {campo('r_correo', 'Correo electrónico', 150, { tipo: 'email', placeholder: 'nombre@empresa.com' })}
          </div>
          {r && !hayResponsable && <div className="mt-3"><Alerta tipo="aviso">Si guardas con todo vacío, se quitará al responsable registrado.</Alerta></div>}
        </ApartadoPersona>
      )}
      {error && <Alerta>{error}</Alerta>}
      <div className="flex flex-wrap gap-2">
        {/* Sin perder el foco al presionar: si no, el error del campo movería el botón y se perdería el clic */}
        <Button type="submit" disabled={guardando} onMouseDown={(e) => e.preventDefault()}>{guardando ? 'Guardando…' : 'Guardar cambios'}</Button>
        <Button type="button" variant="ghost" disabled={guardando} onClick={onCancelar}>Cancelar</Button>
      </div>
    </form>
  )
}
