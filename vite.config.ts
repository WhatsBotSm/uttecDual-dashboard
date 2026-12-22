import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // En desarrollo Vite reparte las llamadas /api entre los servicios (en producción lo hará el gateway).
  // api-svc-personal: sesión, perfil propio, cuentas y mentores.
  const personalTarget = env.VITE_API_PERSONAL || 'http://localhost:4001'
  // Todo lo demás: api-svc-academy (programas, perfil del alumno, empresas, asignaciones, formatos…).
  const restoTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:4002'
  // api-svc-docs: documentos PDF y Excel de los formatos
  const docsTarget = env.VITE_API_DOCS || 'http://localhost:4003'
  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: true,
      port: 5173,
      // Los prefijos específicos van ANTES que '/api'. Las claves que empiezan con ^ son expresiones regulares.
      proxy: {
        // /auth/programas es un catálogo de academy, no de personal
        '^/api/auth/(?!programas)': personalTarget,
        '^/api/enlace/(usuarios|mentores)(/|\\?|$)': personalTarget,
        '^/api/formatos/\\d+/(documento|vista-previa)': docsTarget,
        '/api': restoTarget,
      },
    },
  }
})
