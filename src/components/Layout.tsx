import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { Rol } from '../lib/types'

interface NavItem {
  to: string
  label: string
  modulo: string
  end?: boolean
}

// TODO(contrato): el backend llama 'estadia' al módulo de la estancia (usuario.modulos). Renombrar a 'estancia'
// cuando backend lo cambie; mientras, no tocar este valor.
const MODULO_ESTANCIA = 'estadia'

// Los módulos visibles salen de cat_user.cat_modulos (backend); aquí solo se asocia cada módulo a su ruta.
const navPorRol: Record<Rol, NavItem[]> = {
  ALUMNO: [
    { to: '/alumno', label: 'Panel principal', modulo: 'dashboard', end: true },
    { to: '/alumno/catalogo', label: 'Unidades y solicitudes', modulo: 'catalogo' },
    { to: '/alumno/estancia', label: 'Mi estancia', modulo: MODULO_ESTANCIA },
    { to: '/alumno/formatos', label: 'Mis formatos', modulo: 'formatos' },
    { to: '/perfil', label: 'Mi perfil', modulo: 'perfil' },
  ],
  MENTOR_UE: [
    { to: '/mentor-ue', label: 'Alumnos asignados', modulo: 'alumnos', end: true },
    // Sin módulo propio en cat_user para no actualizar las cuentas ya creadas; lo ve todo Mentor de UE
    { to: '/mentor-ue/solicitudes', label: 'Solicitudes de alumnos', modulo: 'alumnos' },
    { to: '/mentor-ue/empresa', label: 'Mi unidad económica', modulo: 'alumnos' },
    { to: '/perfil', label: 'Mi perfil', modulo: 'perfil' },
  ],
  MENTOR_ACADEMICO: [
    { to: '/mentor-academico', label: 'Alumnos supervisados', modulo: 'alumnos', end: true },
    { to: '/perfil', label: 'Mi perfil', modulo: 'perfil' },
  ],
  ENLACE_DUAL: [
    { to: '/enlace', label: 'Panel principal', modulo: 'dashboard', end: true },
    { to: '/enlace/revision', label: 'Revisión de formatos', modulo: 'revision' },
    { to: '/enlace/solicitudes', label: 'Solicitudes de interés', modulo: 'solicitudes' },
    { to: '/enlace/asignaciones', label: 'Asignaciones', modulo: 'asignaciones' },
    { to: '/enlace/empresas', label: 'Unidades económicas', modulo: 'empresas' },
    { to: '/enlace/programas', label: 'Programas y asignaturas', modulo: 'programas' },
    { to: '/enlace/competencias', label: 'Competencias', modulo: 'competencias' },
    { to: '/enlace/planeacion', label: 'Planeación', modulo: 'planeacion' },
    { to: '/enlace/personas', label: 'Personas y cuentas', modulo: 'personas' },
    { to: '/perfil', label: 'Mi perfil', modulo: 'perfil' },
  ],
}

const rolLabel: Record<Rol, string> = {
  ALUMNO: 'Alumno',
  MENTOR_UE: 'Mentor de Unidad Económica',
  MENTOR_ACADEMICO: 'Mentor Académico',
  ENLACE_DUAL: 'Enlace de Educación Dual',
}

export function Layout({ children }: { children: ReactNode }) {
  const { usuario, salir } = useAuth()
  const navigate = useNavigate()
  // Debajo de lg el menú es un panel que se abre con el botón de la barra superior
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    if (!menu) return
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [menu])
  if (!usuario) return <>{children}</>
  const items = navPorRol[usuario.rol].filter((i) => usuario.modulos.includes(i.modulo))

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <button type="button" aria-label="Abrir menú" aria-expanded={menu} onClick={() => setMenu(true)} className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-6 w-6" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <p className="text-sm font-semibold text-brand-700">UTTEC-DUAL</p>
      </header>
      {menu && <div className="no-print fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setMenu(false)} />}
      <aside className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 max-w-[85vw] shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white transition-transform lg:visible lg:static lg:translate-x-0 ${menu ? 'translate-x-0' : 'invisible -translate-x-full'}`}>
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-5">
          <div>
            <p className="text-sm font-semibold text-brand-700">UTTEC-DUAL</p>
            <p className="text-xs text-slate-500">Gestión de Educación Dual</p>
          </div>
          <button type="button" aria-label="Cerrar menú" onClick={() => setMenu(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 lg:hidden">✕</button>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMenu(false)}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-100 px-5 py-4">
          <p className="text-sm font-medium text-slate-800">{usuario.nombre}</p>
          <p className="text-xs text-slate-500">{rolLabel[usuario.rol]}</p>
          <button
            type="button"
            onClick={() => {
              salir()
              navigate('/login')
            }}
            className="mt-3 text-xs font-medium text-brand-600 hover:text-brand-800"
          >
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto bg-slate-50 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">{children}</main>
    </div>
  )
}
