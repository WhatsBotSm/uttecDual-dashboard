import type { ReactNode } from 'react'
import type { usePaginas } from '../lib/listado'
import { inputCls } from './ui'

type Paginas = Omit<ReturnType<typeof usePaginas>, 'visibles'>

// Buscador, filtros (children) y cuántos resultados se están viendo
export function BarraBusqueda({ valor, onChange, placeholder, p, children }: { valor: string; onChange: (v: string) => void; placeholder: string; p: Paginas; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input type="search" aria-label={placeholder} placeholder={placeholder} className={`${inputCls} min-w-0 sm:flex-1`} value={valor} onChange={(e) => onChange(e.target.value)} />
        {children}
      </div>
      <p className="mt-2 text-xs text-slate-500" role="status">{p.total === 0 ? 'Sin resultados' : `Mostrando ${p.desde} a ${p.hasta} de ${p.total}`}</p>
    </div>
  )
}

export function Paginacion({ p }: { p: Paginas }) {
  if (p.paginas <= 1) return null
  const ir = (n: number) => { p.setPagina(n); window.scrollTo({ top: 0 }) }
  const cls = 'rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'
  return (
    <nav aria-label="Páginas" className="flex items-center justify-center gap-3">
      <button type="button" className={cls} disabled={p.pagina === 1} onClick={() => ir(p.pagina - 1)}>← Anterior</button>
      <span className="text-sm text-slate-600">Página {p.pagina} de {p.paginas}</span>
      <button type="button" className={cls} disabled={p.pagina === p.paginas} onClick={() => ir(p.pagina + 1)}>Siguiente →</button>
    </nav>
  )
}
