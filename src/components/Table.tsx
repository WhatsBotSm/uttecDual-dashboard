import type { ReactNode } from 'react'

export interface Column<T> {
  header: string
  render: (row: T) => ReactNode
  className?: string
}

interface TableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  emptyMessage?: string
  // Si se da, toda la fila es clicable (los controles dentro de la fila deben detener la propagación)
  onRowClick?: (row: T) => void
  // En pantallas chicas (< md) muestra cada fila como una tarjeta (etiqueta: valor) en lugar de la tabla
  apilar?: boolean
}

export function Table<T>({ columns, rows, rowKey, emptyMessage = 'Sin registros.', onRowClick, apilar = false }: TableProps<T>) {
  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-500">{emptyMessage}</p>
  }

  const conEtiqueta = columns.filter((c) => c.header)
  const sinEtiqueta = columns.filter((c) => !c.header)

  return (
    <>
    {apilar && (
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className={`rounded-md border border-slate-200 p-3 text-sm ${onRowClick ? 'cursor-pointer hover:bg-slate-50' : ''}`} onClick={onRowClick ? () => onRowClick(row) : undefined}>
            <dl className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5">
              {conEtiqueta.map((col) => (
                <div key={col.header} className="contents">
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{col.header}</dt>
                  <dd className="break-words text-slate-900">{col.render(row)}</dd>
                </div>
              ))}
            </dl>
            {sinEtiqueta.length > 0 && (
              <div className="mt-2 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-2">
                {sinEtiqueta.map((col, i) => <span key={i}>{col.render(row)}</span>)}
              </div>
            )}
          </li>
        ))}
      </ul>
    )}
    <div className={`overflow-x-auto ${apilar ? 'hidden md:block' : ''}`}>
      <table className="w-full min-w-max text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            {columns.map((col) => (
              <th key={col.header} className={`py-2 pr-4 font-medium ${col.className ?? ''}`}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={rowKey(row)} className={`hover:bg-slate-50 ${onRowClick ? 'cursor-pointer' : ''}`} onClick={onRowClick ? () => onRowClick(row) : undefined}>
              {columns.map((col) => (
                <td key={col.header} className={`py-3 pr-4 align-top ${col.className ?? ''}`}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  )
}
