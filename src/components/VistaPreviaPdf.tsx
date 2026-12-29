import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { pedirArchivo, mensajeError } from '../lib/api'
import type { Imprimible } from '../lib/types'
import { FormatoImprimible } from './FormatoImprimible'

// Vista previa con el PDF real del formato oficial (api-svc-docs llena la plantilla de Excel de la universidad y la
// convierte con LibreOffice), así se ve igual que lo que se descarga e imprime.
//  - `contenido` (opcional): lo que el alumno está capturando y aún no guarda. Se manda a POST /vista-previa un
//    momento después de que deja de escribir; no se guarda nada.
//  - Sin `contenido`: el PDF de lo guardado (GET /documento).
// Si docs no responde (p. ej. sin LibreOffice), se muestra la vista aproximada en HTML para no dejar el hueco.
const ESPERA_MS = 900

export function VistaPreviaPdf({ data, contenido, alto = '1100px' }: { data: Imprimible; contenido?: Record<string, unknown>; alto?: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actualizando, setActualizando] = useState(false)
  const primera = useRef(true)
  const id = data.formato.id_rel
  // Se vuelve a pedir cuando cambia lo capturado o lo que academy devuelve (actividades, puestos, estatus…)
  const llave = JSON.stringify({ contenido: contenido ?? null, data })

  useEffect(() => {
    const control = new AbortController()
    const reloj = setTimeout(async () => {
      setActualizando(true)
      try {
        const { blob } = contenido
          ? await pedirArchivo(`/formatos/${id}/vista-previa`, { body: { contenido }, signal: control.signal })
          : await pedirArchivo(`/formatos/${id}/documento?tipo=pdf`, { signal: control.signal })
        const nueva = URL.createObjectURL(blob)
        setUrl((anterior) => { if (anterior) URL.revokeObjectURL(anterior); return nueva })
        setError(null)
      } catch (e) {
        if (!control.signal.aborted) setError(mensajeError(e))
      } finally {
        if (!control.signal.aborted) setActualizando(false)
      }
    }, primera.current ? 0 : ESPERA_MS)
    primera.current = false
    return () => { clearTimeout(reloj); control.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [llave, id])

  useEffect(() => () => { setUrl((u) => { if (u) URL.revokeObjectURL(u); return null }) }, [])

  if (error && !url) {
    return (
      <div className="space-y-2">
        <p className="no-print text-sm text-amber-700">No se pudo generar la vista previa con el formato oficial ({error}). Se muestra una versión aproximada.</p>
        {/* La hoja conserva su proporción; en pantallas chicas se desplaza dentro de su recuadro */}
        <div className="overflow-x-auto print:overflow-visible"><div className="min-w-[640px] print:min-w-0">
          <FormatoImprimible data={contenido ? { ...data, formato: { ...data.formato, contenido } } : data} />
        </div></div>
      </div>
    )
  }
  const altura = { '--alto': alto } as CSSProperties
  return (
    <div className="space-y-1">
      {url && <a href={url} target="_blank" rel="noreferrer" className="no-print inline-block py-1 text-sm font-medium text-brand-600 hover:underline md:hidden">Abrir el PDF en pantalla completa →</a>}
      <p className="no-print min-h-5 text-xs text-slate-500">
        {actualizando ? 'Actualizando vista previa…' : error ? `No se pudo actualizar la vista previa: ${error}` : contenido ? 'Vista previa del formato oficial con lo que llevas capturado (sin guardar).' : 'Formato oficial con lo guardado.'}
      </p>
      {url
        ? <iframe title="Vista previa del formato" src={`${url}#navpanes=0&view=FitH`} className="h-[70vh] w-full rounded border border-slate-300 bg-white md:h-[var(--alto)]" style={altura} />
        : <div className="flex h-[70vh] items-center justify-center rounded border border-slate-300 bg-white text-sm text-slate-500 md:h-[var(--alto)]" style={altura}>Generando vista previa…</div>}
    </div>
  )
}
