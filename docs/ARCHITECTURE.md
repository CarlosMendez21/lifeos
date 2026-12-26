# Arquitectura y fórmulas

## Visión general

LifeOS es un monorepo de npm workspaces con tres paquetes y una carpeta de scripts:

```
C:\LifeOS
├─ apps/
│  ├─ api/                 Backend Fastify + Prisma + SQLite
│  │  ├─ prisma/           schema.prisma, migraciones y seed.ts (solo demo)
│  │  └─ src/
│  │     ├─ routes/        Rutas REST por módulo
│  │     ├─ services/      dashboard.ts (agregados), notifications.ts
│  │     ├─ lib/           crud.ts (CRUD genérico), errors.ts
│  │     ├─ app.ts         Construcción de Fastify, CORS, errores, estáticos
│  │     ├─ db.ts          Cliente Prisma, ensureDefaults
│  │     ├─ env.ts         Carga de .env, rutas, puerto, modo demo
│  │     └─ server.ts      Arranque, notificaciones periódicas, apagado
│  └─ web/                 Frontend React + Vite
│     └─ src/
│        ├─ pages/         Una vista por ruta (dashboard, salud, estudios…)
│        ├─ components/    layout (Shell), ui (primitivas), charts, shared, dashboard, habits
│        ├─ lib/           api, hooks, types, utils, app-context, forms, ui-maps
│        ├─ stores/        Zustand (estado de UI)
│        └─ index.css      Tokens de los 4 temas + estilos de FullCalendar
├─ packages/shared/        Lógica y esquemas compartidos (TS consumido como fuente)
├─ scripts/                setup, launch, backup, restore, demo, lib
├─ docs/                   Esta documentación
├─ data/                   lifeos.db, lifeos-demo.db, test.db
├─ backups/                Copias .db
└─ Iniciar-LifeOS.cmd      Lanzador Windows
```

Flujo en producción: el navegador carga la SPA compilada (`apps/web/dist`) servida por Fastify en `127.0.0.1:8787`; la SPA llama a `/api/*` en el mismo origen. No hay peticiones a Internet.

## Principios

- **Local-first y privacidad:** solo `127.0.0.1`, sin autenticación remota, sin telemetría, sin servicios externos, sin IA.
- **Una sola fuente de verdad para reglas:** validaciones Zod, fórmulas de hábitos, finanzas, dinero, fechas y analítica viven en `@lifeos/shared` y se usan en API y web.
- **Fechas:** días completos como `YYYY-MM-DD` en la zona horaria del usuario (`Europe/Madrid` por defecto); marcas de tiempo en ISO UTC. Los cálculos de calendario se hacen en UTC sobre la fecha civil para evitar problemas de horario de verano; la zona horaria solo se aplica al convertir «ahora» y construir/leer timestamps (`zonedDateTimeToISO`, `utcToZoned`).
- **Dinero:** todos los importes se guardan como **enteros en céntimos** (`amountCents`, `unitPriceCents`, `commissionsCents`, `budgetCents`, `amountCents`). El parseo y formateo se hacen con `packages/shared/src/money.ts` (`parseAmountToCents`, `formatCents`).
- **Temas:** tokens CSS (`--c-bg`, `--c-card`, `--c-primary`…) definidos en `apps/web/src/index.css` para `teal` (Océano, por defecto), `indigo`, `emerald` y `sunset`; se aplican con `data-theme` en `<html>` y se guardan en `AppSettings.theme`.

## Backend

- **Fastify 5** con `@fastify/cors` (solo para desarrollo en 5173) y `@fastify/static` para la SPA.
- **Prisma 6 + SQLite.** `ensureDefaults()` crea al arrancar el perfil, ajustes, layout del dashboard, widgets, 12 categorías financieras y 16 ejercicios base si faltan.
- **CRUD genérico** (`lib/crud.ts`, `registerCrud`): lista con paginación y búsqueda (`?q`, `?from`, `?to`, `?sort`, `?order`), detalle, creación, actualización y borrado, con validación Zod por modelo. Devuelve `{ items, total, page, limit, totalPages }`. Se usa en ejercicios, rutinas, alimentos, medidas, check-ins, cursos, asignaturas, módulos, temas, tareas, exámenes, sesiones, calificaciones, proyectos, tareas de proyecto, categorías, movimientos, presupuestos, activos y operaciones de inversión y notas.
- **Rutas específicas:** núcleo (`/api/meta`, `/api/profile`, `/api/settings`, `/api/dashboard`, `/api/dashboard/layout`, `/api/notes`), salud (`/api/workouts`, `/api/workouts/stats`, `/api/meals`, `/api/body-measurements`, `/api/checkins`), hábitos (`/api/habits`, `/api/habits/tracker`, `/api/habits/dashboard`, `/api/habits/:id/entries`), estudios, negocios (`/api/investments/portfolio`), calendario (`/api/calendar`, `/api/calendar/events`), notificaciones, búsqueda (`/api/search?q=`) y copias (`/api/backup/*`).
- **Dashboard** (`services/dashboard.ts`): un único endpoint `GET /api/dashboard?period=day|week|month|quarter|year|30d|90d` calcula todos los agregados (KPIs, indicadores, evolución diaria, tracker de hábitos, tareas de hoy, próximos exámenes, energía, alertas, notas y actividad reciente) en el servidor para mantener la lógica en un solo lugar.
- **Notificaciones** (`services/notifications.ts`): se generan al arrancar, cada 60 s y al consultar/restaurar. Son **idempotentes** gracias a `sourceKey` único (`exam:<id>:<fecha>`, `study-task:…`, `project-task:…`, `project:…`, `habit:<id>:<día>`, `event:<id>:<inicio>`, `budget:<id>:<mes>`). Se marcan como leídas o descartadas; «limpiar» borra por ámbito (leídas, descartadas o todas).
- **Búsqueda global:** consultas `contains` sobre los campos principales de cada módulo, agrupadas por categoría con título, subtítulo y enlace.
- **Copias:** exportación JSON completa y versionada (`meta.app = "LifeOS"`, `formatVersion: 1`), CSV por entidad (UTF-8 con BOM), descarga directa de SQLite tras checkpoint, y restauración transaccional que valida colecciones conocidas, sustituye todos los datos y regenera valores por defecto y notificaciones.
- **Errores:** `HttpError` + manejador global que devuelve `{ error, details? }` con códigos 400/404/409/500. Zod devuelve 400 con detalle.

## Frontend

- **Rutas** (`App.tsx`): onboarding obligatorio si `settings.onboardingCompleted === false`; después `Shell` con sidebar, topbar (búsqueda, creación rápida, campana) y rail según página:

| Ruta | Vista |
| --- | --- |
| `/` | Dashboard (Inicio) |
| `/salud` · `/salud/entrenamientos` · `/salud/entrenamientos/nuevo` · `/salud/entrenamientos/:id` | Salud, entrenamientos y editor |
| `/salud/ejercicios` · `/salud/alimentacion` · `/salud/corporal` · `/salud/estado` | Ejercicios, alimentación, medidas, check-in |
| `/estudios` · `/estudios/cursos` · `/estudios/modulos` · `/estudios/modulos/:id` | Estudios: dashboard, cursos, módulos y temario |
| `/estudios/tareas` · `/estudios/examenes` · `/estudios/sesiones` · `/estudios/calificaciones` | Tareas, exámenes, sesiones, notas |
| `/negocios` · `/negocios/proyectos` · `/negocios/proyectos/:id` | Negocios: dashboard, proyectos y Kanban |
| `/negocios/finanzas` · `/negocios/inversiones` | Finanzas y cartera |
| `/habitos` · `/habitos/tracker` | Hábitos: resumen y tracker |
| `/calendario` · `/notificaciones` · `/configuracion` · `/buscar` | Calendario, centro de avisos, configuración, búsqueda |
| `*` | 404 con enlace a inicio |

- **Datos:** TanStack Query mediante `useApi(url, { refetchInterval })` y `useApiMutation(fn, { invalidate, successMessage, onSuccess })`; invalidaciones por prefijo (`INVALIDATE.*`). El contexto `AppProvider` expone ajustes, perfil, metadatos, moneda, locale, zona horaria, `today`, `weekStartsOn`, `demo` y utilidades de formato.
- **Formularios:** React Hook Form + `zodResolver` con esquemas compartidos; primitivas propias accesibles (Button, Card, Field, Input, Select, Textarea, Switch, ColorPicker, Dialog, ConfirmDialog, Table, Popover).
- **Gráficos:** Recharts (líneas, áreas, barras, donut, dispersión) y Apache ECharts en tarjetas `ChartCard` con estado vacío honesto cuando no hay datos; FullCalendar para el calendario.
- **Estado de UI:** Zustand para estado efímero (sidebar, diálogos); los datos de servidor nunca se duplican en stores.
- **Confirmaciones:** todas las acciones destructivas piden confirmación en un diálogo (y la restauración exige escribir `RESTAURAR`).

## Aplicación de escritorio (LifeOS.exe) y logos

El ejecutable se construye con `scripts/build-exe.mjs` (`npm run exe`):

1. **Web**: `npm run build -w @lifeos/web` genera `apps/web/dist` (logos, `favicon.ico`, iconos PWA y `manifest.webmanifest`).
2. **Servidor**: esbuild empaqueta `apps/api/src/server.ts` en un único CJS (`build/exe/lifeos-server.cjs`) resolviendo `@prisma/client` al cliente generado en `node_modules/.prisma/client`.
3. **Recursos**: se copian al paquete la web (`web/**`), `prisma/init.sql` (generado con `prisma migrate diff --from-empty --to-schema-datamodel`), `schema.prisma` y el motor `query_engine-windows.dll.node`.
4. **pkg** (`@yao-pkg/pkg`, objetivo `node22-win-x64`, compresión GZip) incrusta el bundle y los recursos en un snapshot de solo lectura y añade el runtime de Node.
5. **resedit** incrusta `build/brand/LifeOS.ico`, los metadatos de versión (ProductName LifeOS, 1.0.0.0) y se cambia el subsistema PE a `IMAGE_SUBSYSTEM_WINDOWS_GUI` (sin ventana de consola).

Comportamiento en tiempo de ejecución (`apps/api/src/env.ts`, `desktop.ts`, `schema.ts`, `server.ts`):

- **Detección**: `IS_PACKAGED` (`process.pkg`) activa el modo escritorio; `data/` se resuelve junto a `LifeOS.exe` (`APP_DIR`), salvo `LIFEOS_DATA_DIR`. No se lee `.env`.
- **Base de datos**: si no existe `data/lifeos.db`, `ensureSchema()` ejecuta `prisma/init.sql`; después `ensureDefaults()` crea perfil, ajustes, widgets, categorías y ejercicios. `env.ts` extrae el motor de Prisma y el esquema a `data/runtime/` y fija `PRISMA_QUERY_ENGINE_LIBRARY` (el snapshot es de solo lectura). `data/runtime/` es caché regenerable.
- **Web**: la SPA y sus assets se sirven leyendo el snapshot con `fs.readFileSync` y una tabla MIME propia (con `cache-control` inmutable para `assets/` y fallback a `index.html`), porque `@fastify/static` no está pensado para rutas de snapshot.
- **Ventana**: al escuchar en 8787, `openAppWindow()` abre una **ventana nativa de Windows** con WebView2: extrae `LifeOSWindow.exe` y sus DLL (incluidos como assets `window/`) a `data/runtime/window/` y lo lanza con `--url` y `--data data/runtime/webview2`. La ventana tiene el icono de LifeOS, 1480×940, sin barra de direcciones ni pestañas, y se cierra sola cuando el servidor se apaga. `apps/window/LifeOSWindow.cs` (C#, .NET Framework del sistema + SDK de WebView2, compilado por `scripts/build-window.mjs`) crea el entorno WebView2, navega a la URL y vigila `/api/health`. Respaldo: si no hay runtime WebView2 o la ventana sale con código 3, se abre Edge/Chrome/Brave con `--app=` y, si no hay, el navegador predeterminado.
- **Instancia única**: si el puerto está ocupado y `/api/health` responde, la segunda instancia solo abre la ventana y termina.
- **Cierre y registro**: `POST /api/shutdown` (solo con `IS_PACKAGED`) termina el proceso tras responder; la interfaz muestra «LifeOS se ha cerrado». En la app de escritorio la interfaz llama a `POST /api/presence` cada 20 s; si la API lleva más de 3 minutos sin señal (ventana cerrada), se apaga sola (reloj cada 30 s en `server.ts`). Sin consola, `console.*` y los errores se escriben en `data/lifeos.log`. `GET /api/meta` expone `packaged: true` y la barra lateral muestra «Salir de LifeOS».
- **Copias automáticas**: al arrancar el `.exe` (fuera de modo demo) se ejecuta `services/autoBackup.ts`: crea `backups/lifeos-auto-AAAAMMDD-HHMMSS.db` si la última copia automática tiene más de 20 horas y conserva las 14 más recientes. La restauración valida formato y filas y deshace la transacción si algo falla.
- **Carga de la web**: `App.tsx` carga cada página con `React.lazy`; Vite separa `calendar`, `charts` e `icons` (`manualChunks`). Un `ErrorBoundary` en `main.tsx` muestra un aviso con recarga si la interfaz falla.
- **Logos**: `npm run brand` (`scripts/build-brand.mjs`) parte de `assets/brand/icon-source.jpg` y genera con sharp los PNG redondeados (favicon 16–64 + favicon.ico, apple-touch 180, iconos 192/512 y maskable 512) y `build/brand/LifeOS.ico` (16–256). La web usa `/icons/icon-192.png` en la barra lateral y el onboarding, y declara el manifest PWA (instalable desde el navegador).

## Fórmulas documentadas

Todas las fórmulas de indicadores se calculan en el servidor (`services/dashboard.ts`) y se describen en la propia interfaz («Más información»). **No existe un índice de bienestar inventado**: el «Cumplimiento medio» es una media aritmética de objetivos medibles.

### Indicadores del dashboard (período semanal salvo «Energía»)

| Indicador | Fórmula | Notas |
| --- | --- | --- |
| Salud física | `min(100, entrenamientos de la semana ÷ objetivo semanal × 100)` | Objetivo configurable (por defecto 4). Cuenta sesiones de entrenamiento con fecha en la semana actual. |
| Estudios | `min(100, minutos de estudio de la semana ÷ objetivo semanal × 100)` | Objetivo configurable (por defecto 600 min = 10 h). Suma `durationMin` de sesiones. |
| Hábitos | `completados ÷ esperados × 100` (máx. 100) | Ver reglas de hábitos abajo. |
| Negocios | `tareas hechas ÷ tareas totales de proyectos en estado activo × 100` | `null` (—) si no hay tareas en proyectos activos. |
| Energía | `media de energy de los check-ins del período × 10` | Media simple de valores 1–10 convertida a porcentaje. |
| **Cumplimiento medio** | Media aritmética de Salud, Estudios, Hábitos y Negocios | Excluye Energía y los indicadores sin datos (`null`). |

### Hábitos

- **Objetivo por frecuencia:**
  - `daily`: todos los días desde `startDate`.
  - `specific_days`: solo los días de `daysOfWeek` (0 = domingo … 6 = sábado).
  - `times_per_week`: cualquier día; el objetivo es `perWeek` veces por semana.
- **Cumplido:** binario si `value` está marcado; numérico si `value ≥ targetValue`; duración con la misma regla sobre el valor en la unidad (minutos por defecto). El servidor recalcula `completed` con `evaluateHabitValue`.
- **Racha** (`currentStreak`, `bestStreak`):
  - Diario / días concretos: días **programados** consecutivos completados, sin penalizar los días no programados. Si hoy está programado y aún no se ha completado, la racha actual se mantiene hasta ayer.
  - Veces por semana: semanas consecutivas (semanas que empiezan en `weekStartsOn`) con al menos `perWeek` registros completados; la racha actual no se rompe a mitad de semana.
- **Esperados en un período:** días programados para frecuencias diaria/días concretos; para `times_per_week`: `perWeek × (días del tramo ÷ 7)`. El agregado suma completados y esperados de cada hábito y redondea a 1 decimal en la API; la interfaz muestra los recuentos redondeados.
- **Mapa de calor:** porcentaje diario de hábitos de planning fijo (diarios y días concretos) completados; excluye `times_per_week` porque no tienen día asignado.

### Progreso de estudios

- **Módulo:** `temas completados ÷ temas totales × 100`. Si un módulo no tiene temas, se usa 100 % si está `completed` y sin dato en caso contrario.
- **Curso y asignatura:** media del progreso de sus módulos con datos.
- **Calificaciones:** cada nota se normaliza a base 10 (`score ÷ maxScore × 10`) y se calcula la **media ponderada** por `weight`: `Σ(nota_i × peso_i) ÷ Σ(peso_i)` (solo pesos > 0).
- **Tiempo de estudio:** suma de `durationMin` de las sesiones en el rango.

### Negocios y finanzas

- **Progreso de proyecto:** `tareas en done ÷ tareas totales × 100`; si no hay tareas, `null` (100 % solo si el proyecto está completado).
- **Ingresos / Gastos / Balance del mes:** suma de `amountCents` por tipo en el mes natural (`YYYY-MM`); `balance = ingresos − gastos`.
- **Tasa de ahorro:** `(ingresos − gastos) ÷ ingresos × 100`; `null` si no hay ingresos.
- **Gastos por categoría:** total por categoría ÷ total de gastos del período × 100.
- **Presupuesto mensual:** `% = gasto de la categoría (o proyecto) en el mes ÷ importe presupuestado × 100`; `restante = importe − gasto`; `superado` si `gasto > importe`. El aviso de notificación se crea cuando el gasto **supera** el importe presupuestado.

### Inversiones (sin cotizaciones inventadas)

Método de **precio medio ponderado** (`computePosition` en `packages/shared/src/finance.ts`):

- **Compra:** `cantidad += q`; `coste += q × precio + comisiones`; coste histórico total acumulado para la rentabilidad.
- **Venta:** coste medio = `coste ÷ cantidad`; resultado realizado `+= q × (precio − coste medio) − comisiones`; se reduce coste y cantidad. Aviso si se vende más cantidad de la disponible.
- **Dividendo:** ingreso `= cantidad × precio unitario − comisiones` (si `cantidad = 0`, el precio unitario se toma como importe total).
- **Valoración:** el precio es la **última valoración manual** (`InvestmentValuation`, la más reciente por fecha). `valor de mercado = cantidad × último precio`. Si no hay valoración, el valor de mercado y la plusvalía latente son `null`; en el total de cartera ese activo se muestra **a coste** y se cuenta como «sin valorar». LifeOS no descarga ni estima precios.
- **Resultado total:** `realizado + dividendos + latente`. **Rentabilidad total %** = resultado total ÷ coste histórico de todas las compras × 100.
- **Divisas:** no se convierten; se emite un aviso si una operación está en divisa distinta a la del activo.

### Sueño, energía y bienestar

No hay historial médico ni puntuaciones clínicas. El check-in diario registra energía, fatiga, motivación y descanso percibido (1–10) y se muestra su media; no se combinan en un índice propietario.

## Notificaciones locales

Candidatas generadas si el interruptor general y el del tipo están activos (ver `docs/USER_GUIDE.md`): exámenes dentro de `examLeadDays` (o `reminderMinutes` propios), tareas de estudio y de proyecto no completadas que vencen en `taskLeadDays`, proyectos no cerrados cuya fecha objetivo está a `projectLeadDays`, hábitos activos con recordatorio cuya hora ya pasó y siguen sin completarse hoy, eventos con recordatorio dentro de su ventana, y presupuestos superados en el mes actual. Las notificaciones del navegador son opcionales y solo se muestran con permiso concedido y la app abierta.

## Decisiones y limitaciones de arquitectura

- SQLite en un único archivo; sin servidor de base de datos ni concurrencia multiusuario.
- Sin autenticación: la seguridad depende de que solo escucha en `127.0.0.1` y del control de acceso al equipo. No se debe exponer a la red sin añadir autenticación.
- Sin cifrado en reposo (SQLite en claro); usa el cifrado de disco del sistema si lo necesitas.
- El paquete compartido se consume como fuente TypeScript (tsx en API, Vite en web); no hay paso de compilación propio.
- El bundle de la web es grande (Recharts, ECharts y FullCalendar en un único trozo); es aceptable para uso local.
- No hay integración con wearables, bancos, correo ni calendarios externos.
