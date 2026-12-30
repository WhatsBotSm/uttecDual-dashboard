import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { mensajeError } from '../lib/api'

export const inputCls = 'w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500'

export function Campo({ label, children, ayuda, error, obligatorio, htmlFor }: { label: string; children: ReactNode; ayuda?: string; error?: string; obligatorio?: boolean; htmlFor?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-slate-700">{label}{obligatorio && <span className="text-red-600"> *</span>}</label>
      {children}
      {error && <p id={htmlFor && `${htmlFor}-error`} className="mt-1 text-xs font-medium text-red-600">{error}</p>}
      {ayuda && !error && <p className="mt-1 text-xs text-slate-500">{ayuda}</p>}
    </div>
  )
}

export function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{etiqueta}</dt>
      <dd className="mt-0.5 break-words text-sm text-slate-900">{children || '—'}</dd>
    </div>
  )
}

// Ícono «?» que muestra una explicación al pasar el mouse o al enfocarlo con el teclado (o tocarlo en el celular).
export function Ayuda({ texto }: { texto: string }) {
  return (
    <span className="group relative inline-flex align-middle">
      <button type="button" aria-label={texto} className="flex h-4 w-4 items-center justify-center rounded-full border border-slate-400 text-[10px] font-semibold leading-none text-slate-500 hover:border-brand-600 hover:text-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-300">?</button>
      <span role="tooltip" className="pointer-events-none invisible absolute bottom-full left-1/2 z-20 mb-2 w-64 -translate-x-1/2 rounded-md bg-slate-800 px-3 py-2 text-xs font-normal leading-snug text-white opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
        {texto}
      </span>
    </span>
  )
}

export function Alerta({ tipo = 'error', children }: { tipo?: 'error' | 'ok' | 'info' | 'aviso'; children: ReactNode }) {
  const cls = {
    error: 'border-red-200 bg-red-50 text-red-700',
    ok: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    info: 'border-blue-200 bg-blue-50 text-blue-700',
    aviso: 'border-amber-200 bg-amber-50 text-amber-800',
  }[tipo]
  return <div className={`rounded-md border px-3 py-2 text-sm ${cls}`}>{children}</div>
}

export function Titulo({ children, sub, acciones }: { children: ReactNode; sub?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold text-slate-900 sm:text-xl">{children}</h1>
        {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
      </div>
      {acciones}
    </div>
  )
}

// Carga datos de la API con estado de carga/error y recarga manual.
export function useCarga<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [datos, setDatos] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cargar = useCallback(() => {
    setCargando(true)
    return fn()
      .then((d) => {
        setDatos(d)
        setError(null)
      })
      .catch((e) => setError(mensajeError(e)))
      .finally(() => setCargando(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => {
    cargar()
  }, [cargar])
  return { datos, error, cargando, recargar: cargar, setDatos }
}

export function Cargando() {
  return <p className="text-sm text-slate-500">Cargando…</p>
}

export const fechaCorta = (f?: string | null) => (f ? new Date(f).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

// Botón de solo icono (lápiz = modificar, X roja = quitar). El texto va en title y aria-label.
const ICONOS = {
  lapiz: <path strokeLinecap="round" strokeLinejoin="round" d="M16.86 3.49a2.1 2.1 0 1 1 2.97 2.97L7.5 18.79 3 20l1.21-4.5L16.86 3.49Z" />,
  x: <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />,
}
export function BotonIcono({ icono, etiqueta, onClick, disabled }: { icono: keyof typeof ICONOS; etiqueta: string; onClick: () => void; disabled?: boolean }) {
  const color = icono === 'x' ? 'text-red-600 hover:bg-red-50' : 'text-brand-600 hover:bg-brand-50'
  return (
    <button type="button" title={etiqueta} aria-label={etiqueta} disabled={disabled} onClick={onClick}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${color} disabled:cursor-not-allowed disabled:opacity-40`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4" aria-hidden="true">{ICONOS[icono]}</svg>
    </button>
  )
}
