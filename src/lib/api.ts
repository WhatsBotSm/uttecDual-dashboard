// Cliente de la API REST de UTTEC-DUAL.
// Base de la API: por defecto '/api' (en desarrollo lo reenvía el proxy de Vite; en producción, el servidor web).
// Si la API vive en otro origen, define VITE_API_BASE (ej. https://api.uttecamac.edu.mx/api).
const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api'
const TOKEN_KEY = 'uttecdual.token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// Sesión deslizante: si ya pasó la mitad de la vigencia del token, la siguiente petición lo renueva con
// POST /auth/refresh. Quien usa la app no pierde la sesión; quien la deja sin uso hasta que vence, sí
// (el 401 la cierra como siempre).
const RUTAS_SIN_RENOVAR = ['/auth/login', '/auth/registro', '/auth/refresh']
let renovando: Promise<void> | null = null

function vigencia(token: string): { iat: number; exp: number } | null {
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof p.iat === 'number' && typeof p.exp === 'number' ? p : null
  } catch {
    return null
  }
}

async function renovarSiHaceFalta(path: string) {
  const token = getToken()
  if (!token || RUTAS_SIN_RENOVAR.some((r) => path.startsWith(r))) return
  const v = vigencia(token)
  const ahora = Date.now() / 1000
  if (!v || ahora >= v.exp || ahora < v.iat + (v.exp - v.iat) / 2) return
  // Una sola renovación aunque haya varias peticiones a la vez
  renovando ??= fetch(API_BASE + '/auth/refresh', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
    .then(async (r) => {
      const d = r.ok ? ((await r.json()) as { token?: string }) : null
      if (d?.token && getToken() === token) setToken(d.token) // no revivir una sesión que se cerró mientras tanto
    })
    .catch(() => undefined) // si falla, se sigue con el token actual
    .finally(() => {
      renovando = null
    })
  await renovando
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  await renovarSiHaceFalta(path)
  const token = getToken()
  const res = await fetch(API_BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  let data: unknown = null
  try {
    data = await res.json()
  } catch {
    /* respuesta sin cuerpo */
  }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error ?? `Error ${res.status}`
    if (res.status === 401 && !path.startsWith('/auth/login')) {
      setToken(null)
      window.dispatchEvent(new Event('uttecdual:sesion-expirada'))
    }
    throw new ApiError(res.status, msg)
  }
  return data as T
}

// Pide un archivo (PDF o Excel de un formato a api-svc-docs) con la sesión del usuario. No basta un <a href>: el
// servicio exige el encabezado Authorization.
export async function pedirArchivo(path: string, opciones: { body?: unknown; signal?: AbortSignal } = {}) {
  await renovarSiHaceFalta(path)
  const token = getToken()
  const res = await fetch(API_BASE + path, {
    method: opciones.body === undefined ? 'GET' : 'POST',
    headers: { ...(opciones.body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: opciones.body === undefined ? undefined : JSON.stringify(opciones.body),
    signal: opciones.signal,
  })
  if (!res.ok) {
    let msg = `Error ${res.status}`
    try { msg = ((await res.json()) as { error?: string }).error ?? msg } catch { /* sin cuerpo JSON */ }
    if (res.status === 401) {
      setToken(null)
      window.dispatchEvent(new Event('uttecdual:sesion-expirada'))
    }
    throw new ApiError(res.status, msg)
  }
  const disp = res.headers.get('Content-Disposition') ?? ''
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disp)?.[1]
  const ascii = /filename="([^"]+)"/i.exec(disp)?.[1]
  return { blob: await res.blob(), nombre: utf8 ? decodeURIComponent(utf8) : ascii ?? null }
}

// Descarga un archivo con el nombre que manda el servicio
export async function descargar(path: string, nombrePorOmision: string) {
  const { blob, nombre } = await pedirArchivo(path)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre ?? nombrePorOmision
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const api = {
  get: <T>(p: string) => request<T>('GET', p),
  post: <T>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}),
  put: <T>(p: string, b?: unknown) => request<T>('PUT', p, b ?? {}),
  del: <T>(p: string) => request<T>('DELETE', p),
}

export const mensajeError = (e: unknown) => (e instanceof Error ? e.message : 'Ocurrió un error inesperado')
