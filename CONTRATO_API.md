# Contrato de API que consume el frontend

El frontend solo habla con `/api` (ver `src/lib/api.ts`). Mientras no existan las 3 APIs nuevas, ese
contrato lo cumple el backend actual (`uttec-dual-backend`). Las APIs nuevas deben respetar estas rutas
y las formas de respuesta de `src/lib/types.ts`, o bien se adapta `api.ts`/`types.ts` en el frontend.

Autenticación: `Authorization: Bearer <JWT>` (el token se guarda en `localStorage`, clave `uttecdual.token`).
Si la API responde 401 (fuera de `/auth/login`), el front cierra la sesión.
Errores: `{ "error": "mensaje" }` con el código HTTP correspondiente.

## Qué servicio atiende cada ruta (proxy de `vite.config.ts`)
- **api-svc-personal** (`VITE_API_PERSONAL`, por defecto `http://localhost:4001`): `/auth/*` excepto `/auth/programas`, `/enlace/usuarios`, `/enlace/mentores`.
- **api-svc-docs** (`VITE_API_DOCS`, por defecto `http://localhost:4003`): `GET /formatos/:id/documento?tipo=pdf|xlsx`, el PDF o el Excel oficial llenado del formato. `POST /formatos/:id/vista-previa` `{ contenido }`: el PDF con lo capturado sin guardar (vista previa del formulario).
- **api-svc-academy** (`VITE_API_PROXY_TARGET`, por defecto `http://localhost:4002`): todo lo demás, incluido `/auth/programas`.
  Las rutas que academy todavía no migra responden 404.

## Alta de alumnos (dos servicios)
La cuenta vive en personal y el perfil académico en academy:
- **Registro propio**: POST `/auth/registro` y, con el token recibido, POST `/alumno/perfil`. Si el segundo paso falla, el
  panel del alumno muestra el formulario *Completa tu perfil académico*.
- **Alta por el Enlace**: POST `/enlace/usuarios` (devuelve `id_persona`) y POST `/enlace/alumnos`. Si falla el segundo paso,
  la fila sale *Sin perfil académico* con la acción *Completar perfil*.

## Auth (`/api/auth`)
- POST `/auth/login` · POST `/auth/registro` · GET/PUT `/auth/me` (`grado_academico`: solo lo edita el Mentor de UE; a ese rol se le exige teléfono de 10 dígitos y nombre y grado sin números) · PUT `/auth/me/password` · POST `/auth/refresh` · GET `/auth/programas`
- El front renueva el token con `/auth/refresh` cuando pasó la mitad de su vigencia (ver `src/lib/api.ts`).

## Alumno (`/api/alumno`)
- GET/POST `/alumno/perfil` (perfil académico: `{ id_programa, cuatrimestre_actual }`; 404 si aún no existe)
- GET `/alumno/dashboard` · GET `/alumno/catalogo`
- GET/POST `/alumno/solicitudes` · DELETE `/alumno/solicitudes/:id`

## Enlace de Educación Dual (`/api/enlace`)
- GET `/enlace/dashboard`
- Empresas: GET/POST `/enlace/empresas` · PUT `/enlace/empresas/:id` · POST `/enlace/empresas/:id/iniciativas` · PUT/DELETE `/enlace/iniciativas/:id`
- Programas: GET/POST `/enlace/programas` · PUT `/enlace/programas/:id`
- Asignaturas: GET/POST `/enlace/asignaturas?programa=` · PUT `/enlace/asignaturas/:id`
- Competencias: GET/POST `/enlace/competencias?programa=` · PUT/DELETE `/enlace/competencias/:id`
- Planeación: GET/POST `/enlace/planeacion?asignatura=` · PUT/DELETE `/enlace/planeacion/:id`
- Usuarios: GET `/enlace/usuarios?rol=` · POST `/enlace/usuarios` · PUT `/enlace/usuarios/:id` (personal: cuenta y datos personales)
- Alumnos: GET/POST `/enlace/alumnos` (academy: perfil académico; se cruza con `/enlace/usuarios` por `id_persona`)
- GET `/enlace/mentores` (`activo`: si la cuenta del mentor está activa; solo un Mentor de UE activo recibe alumnos)
- Solicitudes: GET `/enlace/solicitudes?estatus=` · PUT `/enlace/solicitudes/:id`
- PUT `/enlace/solicitudes/:id/entrevista-ue` `{ acepta, respuesta? }`: resultado de la entrevista con la unidad económica
- GET `/enlace/alumnos-sin-asignar`
- Asignaciones: GET/POST `/enlace/asignaciones` · PUT `/enlace/asignaciones/:id/mentores` · PUT `/enlace/asignaciones/:id/estatus`

## Unidad Económica (`/api/mentor-ue`)
- PUT `/mentor-ue/empresa`: `cupo_total_alumno` de 0 a 10; `apoyos` lista de `TRANSPORTE`, `COMEDOR`, `ECONOMICO`, `OTRO` (con `apoyo_otro`) o solo `NINGUNO` (monto N/A)
- GET / PUT `/mentor-ue/contactos` `{ responsable }`: `{ grado_academico, nombre_completo, telefono, correo }` o null. Nombre con apellido, teléfono de 10 dígitos; nombre y grado sin números
- GET `/mentor-ue/solicitudes?estatus=` · PUT `/mentor-ue/solicitudes/:id` `{ acepta, respuesta? }` (respuesta obligatoria si no acepta; solo alumnos APTO y las ya respondidas)

## Compartidas (`/api`)
- PUT `/asignaciones/:id/proyecto` `{ nombre_proyecto }` (alumno, solo sin iniciativa: `proyecto_editable`)
- GET `/mis-asignaciones` · GET `/asignaciones/:id`
- Formatos: GET/PUT `/formatos/:id` · POST `/formatos/:id/enviar` · PUT `/formatos/:id/revisar` · GET `/revision?estatus=` · GET `/formatos/:id/imprimible`
- Actividades: GET/POST `/asignaciones/:id/actividades` · PUT/DELETE `/actividades/:id`
- Puestos: POST `/asignaciones/:id/puestos` · PUT/DELETE `/puestos/:id`
- Evaluación: GET `/asignaciones/:id/evaluacion/:parcial` · PUT `/actividades/:id/desempeno` · PUT `/formatos/:id/retroalimentacion` · POST `/formatos/:id/cerrar-evaluacion` (los tres exigen el reporte enviado y los parciales anteriores cerrados) · GET/PUT `/asignaciones/:id/cierre-o`

> Generado a partir de las rutas del backend actual. Si una API nueva cambia una ruta o un campo, se anota aquí.
