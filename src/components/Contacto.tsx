import type { PersonaVista } from '../lib/types'

export const iniciales = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')

export function Avatar({ nombre }: { nombre?: string | null }) {
  return <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${nombre ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-500'}`}>{nombre ? iniciales(nombre) : '?'}</span>
}

const accion = 'flex min-w-0 items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:border-brand-400 hover:bg-brand-50'
const icono = (d: string) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true"><path d={d} /></svg>

// Botones para escribir o llamar a una persona
export function BotonesContacto({ persona, className = 'space-y-2' }: { persona: Pick<PersonaVista, 'correo' | 'telefono'>; className?: string }) {
  return (
    <div className={className}>
      {persona.correo && <a href={`mailto:${persona.correo}`} className={accion}>{icono('M3 6h18v12H3zM3 7l9 6 9-6')}<span className="min-w-0"><span className="block text-xs font-normal text-slate-500">Enviar correo</span><span className="block break-all">{persona.correo}</span></span></a>}
      {persona.telefono
        ? <a href={`tel:${persona.telefono.replace(/[^\d+]/g, '')}`} className={accion}>{icono('M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z')}<span><span className="block text-xs font-normal text-slate-500">Llamar</span>{persona.telefono}</span></a>
        : <p className="text-xs text-slate-500">Sin teléfono registrado.</p>}
    </div>
  )
}
