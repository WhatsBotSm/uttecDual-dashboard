import type { ReactNode } from 'react'

interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  // Una sola forma de cerrar: si el pie ya trae Cancelar/Cerrar no se muestra la ✕. Actívala cuando los botones del pie sean otra cosa.
  conX?: boolean
  ancho?: 'normal' | 'amplio'
}

export function Modal({ open, title, onClose, children, footer, conX = !footer, ancho = 'normal' }: ModalProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4">
      {/* En el celular se ancla abajo a todo el ancho; el contenido se desplaza y el pie queda siempre visible */}
      <div role="dialog" aria-modal="true" aria-label={title} className={`flex max-h-[92dvh] w-full flex-col rounded-t-xl bg-white shadow-xl sm:max-h-[88dvh] sm:rounded-lg ${ancho === 'amplio' ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4">
          <h3 className="min-w-0 break-words text-base font-semibold text-slate-900">{title}</h3>
          {conX && <button type="button" onClick={onClose} aria-label="Cerrar" className="h-9 w-9 shrink-0 rounded text-slate-500 hover:bg-slate-100 hover:text-slate-700">✕</button>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-4 py-3 *:flex-1 sm:px-5 sm:*:flex-none">{footer}</div>}
      </div>
    </div>
  )
}
