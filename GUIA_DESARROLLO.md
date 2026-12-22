# Guía para levantar UTTEC-DUAL en tu equipo

UTTEC-DUAL son cuatro proyectos que corren juntos:

| Repo | Qué hace | Puerto |
|---|---|---|
| [api-svc-personal](https://github.com/WhatsBotSm/api-svc-personal) | Cuentas, inicio de sesión (emite el JWT), personas y mentores | 4001 |
| [api-svc-academy](https://github.com/WhatsBotSm/api-svc-academy) | Programas, empresas, solicitudes, asignaciones y formatos | 4002 |
| [api-svc-docs](https://github.com/WhatsBotSm/api-svc-docs) | Genera los formatos oficiales (FOR-GSE-SAC-01 K, L, M, Ñ y O) en Excel y PDF | 4003 |
| [uttecDual-dashboard](https://github.com/WhatsBotSm/uttecDual-dashboard) | La interfaz web (React + Vite) | 5173 |

La base de datos es la del **servidor del equipo** (la misma que abres en DBeaver): no hay que crear nada en tu
equipo ni correr scripts de base de datos.

## 1. Lo que necesitas instalado

- **Git**.
- **Node.js 22.12 o más nuevo** (`node -v` para revisarlo). Descárgalo de nodejs.org si no lo tienes.
- **LibreOffice**, para que docs convierta los formatos a PDF. Descárgalo de libreoffice.org; es gratis (la página de
  donación es opcional y la descarga empieza sola). Después ábrelo una vez y ciérralo.
  Sin LibreOffice todo funciona, pero el PDF y la vista previa responden «No se pudo generar el PDF» (el Excel sí sale).
- **OpenSSL**, para generar llaves. En macOS ya viene; en Windows viene con **Git Bash** (usa esa terminal para el
  paso 3).

Pídele a Kevyn, **por un medio privado** (no en el repo, issues ni grupos):

- Host, puerto, base, usuario y contraseña de la base de datos del servidor.
- La contraseña de las cuentas de demostración (si ya se cargaron en el servidor).

## 2. Clonar los cuatro repos en la misma carpeta

Los comandos de esta guía son para la terminal de macOS/Linux o, en Windows, **Git Bash**.

```bash
mkdir UTTEC-DUAL && cd UTTEC-DUAL
git clone https://github.com/WhatsBotSm/api-svc-personal.git
git clone https://github.com/WhatsBotSm/api-svc-academy.git
git clone https://github.com/WhatsBotSm/api-svc-docs.git
git clone https://github.com/WhatsBotSm/uttecDual-dashboard.git
```

Cámbiate en cada uno a la rama con lo más reciente (hoy `dev-kevyn`; cuando se una, `develop`):

```bash
for r in api-svc-personal api-svc-academy api-svc-docs uttecDual-dashboard; do git -C $r checkout dev-kevyn; done
```

Y en cada uno instala dependencias:

```bash
for r in api-svc-personal api-svc-academy api-svc-docs uttecDual-dashboard; do (cd $r && npm install); done
```

## 3. Llaves y token interno (una sola vez)

personal firma los inicios de sesión con una llave privada; academy y docs los verifican con la pública. Cada quien
genera las suyas: **nunca se suben al repo** (`keys/` y `.env` están en `.gitignore`).

```bash
cd api-svc-personal
mkdir -p keys
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out keys/jwt-private.pem
openssl rsa -in keys/jwt-private.pem -pubout -out keys/jwt-public.pem
openssl rand -hex 32        # copia el resultado: es tu INTERNAL_TOKEN (paso 4)
cd ..
```

## 4. Archivos `.env`

En cada API copia el ejemplo y llénalo: `cp .env.example .env`. Solo cambia lo que dice esta tabla; lo demás se queda
como viene.

**api-svc-personal/.env**

| Variable | Valor |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Los del servidor (te los pasa Kevyn) |
| `INTERNAL_TOKEN` | El que generaste en el paso 3 |
| `JWT_PRIVATE_KEY_PATH` / `JWT_PUBLIC_KEY_PATH` | Se quedan como vienen (`keys/jwt-private.pem`, `keys/jwt-public.pem`) |
| `USE_DEMO_UNIVERSIDAD` | `true` (directorio de prueba en lugar del servicio real de la universidad) |

**api-svc-academy/.env**

| Variable | Valor |
|---|---|
| `DB_*` | Los mismos del servidor |
| `INTERNAL_TOKEN` | **El mismo** que pusiste en personal |
| `JWT_PUBLIC_KEY_PATH` | `../api-svc-personal/keys/jwt-public.pem` |

**api-svc-docs/.env** (docs no usa base de datos)

| Variable | Valor |
|---|---|
| `JWT_PUBLIC_KEY_PATH` | `../api-svc-personal/keys/jwt-public.pem` |
| `SOFFICE_PATH` | macOS y Linux: déjala comentada. **Windows:** `C:\Program Files\LibreOffice\program\soffice.exe` |

**uttecDual-dashboard**: no necesita `.env`; en desarrollo Vite reparte las llamadas a los puertos 4001, 4002 y 4003.

## 5. Levantar todo

Una terminal por proyecto, en este orden:

```bash
cd api-svc-personal && npm run devmode
```

```bash
cd api-svc-academy && npm run devmode
```

```bash
cd api-svc-docs && npm run devmode
```

```bash
cd uttecDual-dashboard && npm run dev
```

Cada API escribe `Servicio listo en el puerto: …` al arrancar. Abre **http://localhost:5173**.

> Si en academy ves peticiones con **304** en la consola, es normal: el navegador reutiliza una respuesta que no cambió.

## 6. Probar

**Cuentas de demostración** (ya están en la base del servidor; la contraseña te la da Kevyn):

| Correo | Rol |
|---|---|
| alumno1.demo@uttec.test | Alumno con asignación y sus formatos |
| mentor.ue1.demo@uttec.test | Mentor de la Unidad Económica de esa asignación |
| mentor.academico.demo@uttec.test | Mentor académico |
| alumno2.demo@uttec.test, alumno3.demo@uttec.test, mentor.ue2.demo@uttec.test | Sin asignación |

**Formatos oficiales**

1. Entra con **alumno1**, ve a *Mis formatos* y abre uno (K, L, M, Ñ u O).
2. Debajo del formulario está la **vista previa**: es el PDF del formato oficial de la universidad. Se actualiza
   un momento después de que dejas de escribir, **sin guardar nada** (cada hoja dice «VISTA PREVIA, SIN GUARDAR»).
3. *Descargar PDF* y *Descargar Excel* bajan el formato con lo **guardado**. *Vista de impresión* lo abre en grande
   para imprimir con los botones del visor.
4. Para ver los formatos llenos: con alumno1 captura y envía el K y un reporte Ñ; con **mentor.ue1** evalúa el Ñ y
   el O; vuelve a descargar después de cada paso.

**Pruebas automáticas de docs** (no necesitan base de datos ni las otras APIs):

```bash
cd api-svc-docs && npm run probar:documentos && npm run probar:http
```

`probar:documentos` deja los archivos de ejemplo en `api-svc-docs/salida/`.

## 7. Si algo falla

| Síntoma | Causa probable |
|---|---|
| Una API no arranca: `Faltan variables de entorno: …` | Falta esa variable en su `.env` |
| `ENOENT … jwt-public.pem` | La ruta de la llave está mal o no hiciste el paso 3 |
| Entras pero todo da **401** | academy o docs apuntan a otra llave pública distinta a la de tu personal |
| Errores de personal desde academy (503) | personal no está levantado o el `INTERNAL_TOKEN` no es igual en los dos |
| *No se pudo generar el PDF* | LibreOffice no está instalado o `SOFFICE_PATH` apunta a otro lugar (en Windows ponlo siempre) |
| No conecta a la base | Revisa host, puerto y que tu red llegue al servidor (lo mismo que usa DBeaver) |
| `EADDRINUSE` | Ese puerto ya lo usa otro programa; ciérralo o cambia `PORT` en el `.env` |

## Reglas del equipo

- Trabaja en tu rama y abre el PR hacia `develop`; nunca directo a `main`.
- No subas `.env`, llaves ni contraseñas. Si alguna se publica por error, avisa para cambiarla.
