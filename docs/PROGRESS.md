# Estado del proyecto

**Versión:** 1.0.0 · **Fecha:** 24 de diciembre de 2026 · **Ubicación:** `C:\LifeOS`

## Resumen

LifeOS está implementada y operativa como aplicación local: frontend React/TypeScript, API Fastify con Prisma/SQLite, paquete compartido con validaciones y fórmulas, scripts de instalación/arranque/copias/demo, lanzador de Windows y documentación. La interfaz sigue la guía visual aportada (tema oscuro premium, sidebar con ilustración, KPIs con anillos, evolución semanal, tracker de hábitos y rail de tareas/calendario/alertas/notas).

## Implementado

### Núcleo
- [x] Monorepo npm workspaces: `apps/web`, `apps/api`, `packages/shared`, `scripts`, `docs`.
- [x] Prisma con SQLite (`data/lifeos.db`), dos migraciones y `ensureDefaults` (perfil, ajustes, layout, widgets, 12 categorías, 16 ejercicios).
- [x] API Fastify solo en `127.0.0.1:8787` (configurable), validación Zod en todas las entradas, errores homogéneos y CORS solo para desarrollo.
- [x] Sirve la SPA compilada (`apps/web/dist`) con fallback para rutas del cliente.
- [x] Ajustes: 4 temas por tokens CSS, moneda, locale, zona horaria, formatos, unidades, objetivos semanales, preferencias de notificaciones y onboarding.

### Módulos
- [x] **Inicio**: saludo contextual, período (7 opciones), 4 KPIs con anillos, indicadores con fórmulas documentadas y desglose, evolución diaria (4 pestañas de gráficos), tarjetas Salud/Estudios/Negocios/Hábitos, tracker semanal de hábitos, energía, actividad reciente, rail con tareas de hoy (completables), mini calendario, alertas y notas rápidas (CRUD), diálogo de personalización de widgets (visibilidad, orden, tamaño).
- [x] **Salud**: dashboard con métricas y gráficas; entrenamientos (lista, filtros, estadísticas y editor con rutinas/ejercicios/series); biblioteca de ejercicios (CRUD, con protección de ejercicios en uso); alimentación (alimentos y comidas con macros); medidas corporales con evolución; check-in de estado físico.
- [x] **Estudios**: dashboard; cursos; módulos con temario completable y detalle; tareas con estados y prioridad; exámenes con estado de preparación y recordatorios; sesiones de estudio; calificaciones con media ponderada.
- [x] **Negocios**: dashboard; proyectos con CRUD y detalle con tablero Kanban, progreso y finanzas del proyecto; finanzas con categorías, movimientos, presupuestos y gráficas; inversiones con activos, operaciones, valoraciones manuales, cartera y avisos (sin cotizaciones externas).
- [x] **Hábitos**: dashboard con estadísticas y mapa de calor; tracker semanal/mensual; CRUD de hábitos con frecuencia, objetivo, icono, color y recordatorios; rachas que respetan la planificación; registro de entradas por día.
- [x] **Calendario**: FullCalendar (mes, semana, día, agenda; en español), filtros por tipo, eventos propios CRUD con recordatorio y agregación de exámenes/tareas/proyectos.
- [x] **Notificaciones**: generación idempotente (exámenes, tareas, proyectos, eventos, hábitos, presupuestos), centro con filtros y acciones (leer, no leer, descartar, restaurar, limpiar, regenerar), campana con contador y notificaciones del navegador opcionales.
- [x] **Búsqueda global** agrupada por categorías con enlaces a cada registro.
- [x] **Configuración**: perfil, apariencia/preferencias, notificaciones y datos (export JSON, SQLite y CSV; restauración con confirmación fuerte; aviso de entorno demo).
- [x] **Onboarding** obligatorio en 4 pasos con primer registro opcional (incluye conversión lb→kg).
- [x] Página 404.

### Calidad, datos y herramientas
- [x] `packages/shared`: fechas, dinero en céntimos, finanzas, inversiones, hábitos, entrenamientos, analítica y esquemas Zod — **71 pruebas**.
- [x] API: **21 pruebas** (hábitos, finanzas, notificaciones, CRUD y búsqueda, salud...).
- [x] Scripts: `setup`, `launch`, `backup`, `restore` (con negativa si la app está en marcha y copia previa `pre-restore`), `demo` (base separada, puerto 8788).
- [x] Seed demo (`apps/api/prisma/seed.ts`): datos ficticios relativos a hoy, salvaguarda para no ejecutarse sobre una BD sin «demo» en el nombre.
- [x] Lanzador `Iniciar-LifeOS.cmd` (instala si es la primera vez, arranca y abre el navegador).
- [x] Documentación: `README.md`, `docs/INSTALLATION.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/USER_GUIDE.md`, `docs/PROGRESS.md`.

## Verificación ejecutada

| Comprobación | Resultado |
| --- | --- |
| `npm run typecheck` (shared, api, web) | Correcto (0 errores) |
| `npm run test` (shared + api) | 71/71 y 21/21 pruebas correctas |
| `npm run build` (web + API) | Correcto (Vite genera `apps/web/dist`; bundle ~2,77 MB / 824 KB gzip) |
| `npm run setup` | Correcto e idempotente |
| Seed demo + `npm run demo` (migraciones, seed, arranque 8788) | Correcto |
| API real en 8787: health, meta, dashboard, `/` y ruta SPA | Correcto |
| Revisión funcional de API en demo (60 comprobaciones) | 60/60 correctas: lectura de todos los módulos, dashboard en 7 períodos, notificaciones (generar, leer, descartar, read-all), CRUD y validaciones (400), export JSON/CSV/SQLite, restauración ida y vuelta, rechazo de copias inválidas y de restauración sin confirmar |
| Pruebas de scripts de copia | `npm run backup` real y demo crean instantáneas; `restore --demo` restaura; la restauración se niega con la app en marcha |
| Interfaz en navegador (Chromium local) | Cargadas sin errores de consola: onboarding en 8787; dashboard, hábitos, calendario (FullCalendar), finanzas, estudios, búsqueda y configuración en 8788 |

**No verificado:** no se ha hecho una prueba manual clic a clic de todos los formularios y flujos de edición en todos los tamaños de pantalla, ni prueba en otros navegadores/sistemas distintos de Windows. El lanzador `.cmd` no se ha ejecutado con doble clic (sí sus comandos equivalentes).

## Limitaciones conocidas

- Solo local: sin autenticación ni uso multiusuario; no debe exponerse a la red.
- Datos SQLite sin cifrar en reposo.
- Las notificaciones del navegador requieren permiso y solo funcionan con LifeOS abierto; no hay avisos con la app cerrada ni correo.
- Inversiones: sin cotizaciones automáticas; la valoración es manual y las divisas distintas no se convierten.
- El bundle web no está dividido en trozos (tamaño grande, aceptable en local).
- Los hábitos «veces por semana» no aparecen en el mapa de calor diario (no tienen día asignado).
- El idioma de la interfaz es español; el formato regional admite es-ES, en-US y en-GB.
- Sin integraciones con bancos, wearables ni calendarios externos; sin IA/chatbots (por requisito).

## Posibles pasos futuros

- División del bundle por rutas y modo claro/oscuro adicional.
- Autenticación local si se quisiera acceso desde otros dispositivos de la red.
- Recordatorios con la app cerrada mediante tarea programada del sistema.
- Adjuntos o exportaciones PDF de informes.

## Notas de mantenimiento

- Base real: `data/lifeos.db`; demo: `data/lifeos-demo.db`; pruebas: `data/test.db`.
- Comandos Prisma desde `apps/api`: `npx prisma generate`, `npx prisma migrate dev --name <cambio> --skip-seed`.
- Si el entorno define `PORT=0` o inválido, la API usa 8787 (el demo usa `DEMO_PORT` o 8788).
