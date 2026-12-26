# Estado del proyecto

**Versión:** 1.0.0 · **Fecha:** 25 de diciembre de 2026 · **Ubicación:** `C:\LifeOS`

## Dashboard en media pantalla (26 de diciembre de 2026)

- **Causa**: en ventanas de menos de 1024 px las tarjetas pequeñas ocupaban media fila (`sm:col-span-6`) mientras las medianas y grandes ocupaban la fila entera. Al mezclar tamaños quedaban tarjetas huérfanas con huecos al lado y texto apretado.
- **Arreglo**: las tarjetas pequeñas pasan a fila completa por debajo de 1024 px (`col-span-12 lg:col-span-6 xl:col-span-4`). A media pantalla todas las tarjetas del área principal van en una columna, y la rejilla usa `grid-flow-row-dense` para rellenar huecos cuando se mezclan tamaños en pantallas grandes.
- **Comprobado** en Chromium con copia demo: a 946 px de ancho todo va en una columna, sin huecos ni desbordamiento horizontal; a 1600 px el diseño es igual que antes.

## Diálogo «Personalizar dashboard» cortado con texto ampliado (26 de diciembre de 2026)

- **Causa**: el tamaño de texto de accesibilidad se aplica con `zoom` en `<html>`. El zoom no escala las unidades `vh`/`vw`, así que el límite `max-h-[92vh]` de los diálogos quedaba un 10–50 % más alto que la ventana y el pie («Guardar preferencias») se cortaba.
- **Arreglo**: `--ui-zoom` en `<html>` y clases `.dialog-fit`, `.command-fit` y `.command-list-fit` en `index.css` que dividen `vh`/`vw` por ese valor. Afecta a todos los diálogos, al buscador `Ctrl+K` y al alto mínimo de la página.
- **Comprobado** en Chromium con copia demo (1536×811, zoom 100/110/125/150 %): el diálogo de «Personalizar dashboard» cabe entero y centrado en todos los casos; captura al 110 % con cabecera y pie visibles.

## Lista de producto: acabado profesional (25 de diciembre de 2026)

Revisión de la app contra la lista de «producto terminado» y añadido lo que faltaba (sin planes Pro ni emoticonos):

- **Buscador global tipo comando**: se abre con `Ctrl+K` (o `Cmd+K`) o desde la barra superior; agrupa resultados por módulo, navega con flechas, abre con `Enter`, cierra con `Esc` y muestra enlaces rápidos cuando no hay texto.
- **Barra lateral**: contador de notificaciones sin leer en «Notificaciones» (punto en modo contraído) y bloque de perfil local abajo con nombre y acceso a Configuración.
- **Barra superior**: selector de período del dashboard integrado cuando estás en Inicio (en móvil sigue en la cabecera de Inicio), además de búsqueda, «Nuevo registro», notificaciones y perfil.
- **Tarjetas KPI**: minigráficos de tendencia (sparklines) por área y comparativas con flecha y porcentaje frente a la semana o el mes anterior; en pantallas medianas pasan a 2×2 para no cortar texto.
- **Cabeceras de tarjeta**: menú de opciones estándar («Ver módulo», «Personalizar dashboard») en las tarjetas del dashboard; `ChartCard` acepta la propiedad `menu`.
- **Densidad**: nueva opción «Cómoda / Compacta» en Configuración › Apariencia, con efecto inmediato y guardada en el dispositivo.
- **Tablas**: cabecera ordenable (`SortTH`) con indicador de dirección; aplicada en Tareas de estudio (título, vencimiento y prioridad).
- **Sistema visual**: clases tipográficas únicas (`type-page-title`, `type-card-title`, `type-kpi`, `type-label`, `type-caption`), foco visible coherente para teclado y rejilla suave sobre el fondo oscuro.
- **`LifeOS.exe` regenerado** con todos los cambios.

## Rediseño visual (25 de diciembre de 2026)

- **Tema Negro por defecto**: fondo casi negro con grafito y acento turquesa; se mantienen Índigo, Esmeralda y Atardecer.
- **Fondo animado siempre en movimiento**: tres luces suaves que se desplazan, tres ondas que viajan sin parar (turquesa arriba y abajo, ámbar abajo) y 16 destellos que flotan. Es puro CSS (transformaciones) y no captura clics.
- **Tarjetas de cristal oscuro**: superficie translúcida con desenfoque, brillo interior y un destello de luz que recorre el borde superior; las barras de progreso tienen un brillo en movimiento.
- **Inicio**: saludo «Hola, Usuario.» en un panel de cristal con la fecha y las acciones, y tarjetas KPI reorganizadas para que el texto no se corte.
- **Sin emoticonos ni elementos de plan de pago**: el icono de verificado de hábitos es un icono vectorial y no se añadió ninguna tarjeta de plan Pro ni etiqueta de plan gratuito.
- **Accesibilidad**: con «reducir movimiento» activado en el sistema se desactivan las animaciones y los destellos.

Comprobaciones: `npm run typecheck` (0 errores), `npm run test` (71/71 shared y 26/26 API), `npm run build` y `npm run exe` correctos. Revisión en Chromium local (1600×1000 y 390×844): Inicio, Salud, Estudios, Negocios, Hábitos, Calendario y Configuración cargan sin errores de consola ni desbordamiento horizontal; ondas y destellos se mueven (dos capturas separadas muestran el cambio de píxeles) y no hay emoticonos en el código de la interfaz.

## Mejoras aplicadas (25 de diciembre de 2026)

- **Cierre solo al cerrar la ventana**: la interfaz avisa cada 20 s de que la ventana sigue abierta (`POST /api/presence`). Si pasan 3 minutos sin aviso (ventana cerrada), la app de escritorio apaga el servidor. «Salir de LifeOS» sigue cerrando al instante.
- **Copia de seguridad automática**: al arrancar `LifeOS.exe` se crea una copia de la base en `backups/lifeos-auto-YYYYMMDD-HHMMSS.db` si la última tiene más de 20 horas. Se conservan las 14 más recientes. No se ejecuta en modo demo.
- **Restauración más segura**: la copia se comprueba antes de tocar la base (metadatos de LifeOS, listas y registros válidos). Si falla un registro, la transacción se deshace y el error 400 indica la colección y la fila; no se pierde ningún dato.
- **Carga por rutas**: cada página se descarga bajo demanda (React.lazy) y los gráficos, el calendario y los iconos van en grupos aparte. La primera carga pasa de un único archivo de ~2,8 MB a ~325 KB (99 KB gzip) más los grupos que se usen.
- **Pantalla de error**: si la interfaz falla, se muestra un aviso con el error, «Recargar» e «Ir al inicio» en vez de una página en blanco.
- **`LifeOS.exe` regenerado** con todos los cambios y aviso claro si el ejecutable está en uso al reconstruirlo (`npm run exe`).

Comprobaciones: `npm run typecheck` (0 errores), `npm run test` (71/71 shared y 26/26 API, con pruebas nuevas de restauración inválida y copia automática), `npm run build` y `npm run exe` correctos. Prueba del `.exe` nuevo con datos temporales en el puerto 8791: salud, metadatos (`packaged:true`), `/api/presence` (`tracked:true`), web dividida y copia automática creada.

## Revisión posterior (24 de diciembre de 2026)

Correcciones aplicadas tras revisar el código:

- **Dashboard**: los ingresos y gastos del mes anterior ya no suman todos los meses antiguos; solo se compara con el mes inmediatamente anterior.
- **Estudios**: la fecha de completado de un tema usa la zona horaria configurada y solo cambia cuando el tema pasa a completado o vuelve a pendiente.
- **Calendario**: el servidor rechaza eventos con fin anterior al inicio (todo el día y con hora), en creación y en edición.
- **Exportación CSV**: la fecha de completado de tareas se escribe en la zona horaria configurada, no en UTC.
- **Notificaciones del navegador**: el primer lote se marca como visto aunque estén desactivadas; activarlas después no muestra avisos antiguos.
- **Repositorio**: `.gitignore` ampliado para excluir bases de datos, copias, secretos y archivos del sistema.

Comprobaciones: `npm run typecheck` (0 errores), `npm run test` (71/71 shared y 26/26 API) y `npm run build` correctos.

## Resumen

LifeOS está implementada y operativa como aplicación local: frontend React/TypeScript, API Fastify con Prisma/SQLite, paquete compartido con validaciones y fórmulas, scripts de instalación/arranque/copias/demo, lanzador de Windows y documentación. La interfaz usa el tema Negro con fondo animado de ondas y destellos, tarjetas de cristal, KPIs con anillos, evolución semanal, tracker de hábitos y rail de tareas/calendario/alertas/notas.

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

### App de escritorio y logos
- [x] **`LifeOS.exe`**: ejecutable único de Windows (67,1 MB, sin necesidad de Node) con servidor Fastify + Prisma + web compilada + runtime Node 22 (`@yao-pkg/pkg`, GZip). Se abre con doble clic en una **ventana nativa de Windows con WebView2** (icono y título LifeOS, 1480×940, sin Chrome; respaldo con Edge/Chrome `--app` si falta WebView2), instancia única, cierre limpio con «Salir de LifeOS» (apaga el servidor y cierra la ventana) o al cerrar la ventana (unos 3 minutos después), copia automática al arrancar, log en `data/lifeos.log`.
- [x] **Primer arranque autónomo**: crea `data/lifeos.db` con `init.sql` generado por Prisma, extrae el motor a `data/runtime/` y aplica valores por defecto.
- [x] **Icono y metadatos del ejecutable**: icono LifeOS en 7 tamaños (16–256 px), nombre de producto, versión 1.0.0.0 y subsistema ventana (sin consola) con `resedit`.
- [x] **Logos**: icono de marca generado y procesado con sharp (`assets/brand/icon-source.jpg` → `npm run brand`): favicon.ico, favicon-32, apple-touch, iconos 192/512/maskable, `manifest.webmanifest` y logo en barra lateral y onboarding.
- [x] **Accesibilidad y atajos**: ajustes de accesibilidad (tamaño del texto 100–150 %, alto contraste, reducir animaciones) en Configuración → Accesibilidad y con Ctrl+Shift; ventana «Atajos de teclado» (? / F1 / Ctrl+/ / barra lateral / buscador); navegación G + letra; Ctrl+B (menú), Ctrl+Shift+D (densidad); enlace «Saltar al contenido»; título de ventana y región aria-live por página; en la ventana nativa los atajos del navegador se desactivan (`AreBrowserAcceleratorKeysEnabled = false`).
- [x] **Rediseño visual y movimiento**: fondo animado con ondas, luces y destellos en movimiento continuo, tarjetas de cristal oscuro con destello en el borde, barras de progreso con brillo, saludo de Inicio en panel de cristal, transiciones de página, entrada escalonada de widgets y tarjetas KPI, diálogos/menús animados, pestañas, barras y anillos animados, gráficos con animación de entrada y respeto por «reducir movimiento» del sistema.

### Calidad, datos y herramientas
- [x] `packages/shared`: fechas, dinero en céntimos, finanzas, inversiones, hábitos, entrenamientos, analítica y esquemas Zod — **71 pruebas**.
- [x] API: **27 pruebas** (hábitos, finanzas, notificaciones, CRUD y búsqueda, salud, restauración y copia automática...).
- [x] Scripts: `setup`, `launch`, `backup`, `restore` (con negativa si la app está en marcha y copia previa `pre-restore`), `demo` (base separada, puerto 8788).
- [x] Seed demo (`apps/api/prisma/seed.ts`): datos ficticios relativos a hoy, salvaguarda para no ejecutarse sobre una BD sin «demo» en el nombre.
- [x] Lanzador `Iniciar-LifeOS.cmd` (instala si es la primera vez, arranca y abre el navegador).
- [x] Documentación: `README.md`, `docs/INSTALLATION.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/USER_GUIDE.md`, `docs/PROGRESS.md`.

## Verificación ejecutada

| Comprobación | Resultado |
| --- | --- |
| `npm run typecheck` (shared, api, web) | Correcto (0 errores) |
| `npm run test` (shared + api) | 71/71 y 27/27 pruebas correctas |
| `npm run build` (web + API) | Correcto (Vite genera `apps/web/dist`; entrada ~326 KB / 99 KB gzip y páginas bajo demanda) |
| Rediseño en Chromium local (1600×1000 y 390×844) | Inicio, Salud, Estudios, Negocios, Hábitos, Calendario y Configuración sin errores de consola ni desbordamiento horizontal; ondas (3), destellos (16) y animaciones activos; sin emoticonos en la interfaz |
| `npm run setup` | Correcto e idempotente |
| Seed demo + `npm run demo` (migraciones, seed, arranque 8788) | Correcto |
| API real en 8787: health, meta, dashboard, `/` y ruta SPA | Correcto |
| Revisión funcional de API en demo (60 comprobaciones) | 60/60 correctas: lectura de todos los módulos, dashboard en 7 períodos, notificaciones (generar, leer, descartar, read-all), CRUD y validaciones (400), export JSON/CSV/SQLite, restauración ida y vuelta, rechazo de copias inválidas y de restauración sin confirmar |
| Pruebas de scripts de copia | `npm run backup` real y demo crean instantáneas; `restore --demo` restaura; la restauración se niega con la app en marcha |
| Interfaz en navegador (Chromium local) | Cargadas sin errores de consola: onboarding en 8787; dashboard, hábitos, calendario (FullCalendar), finanzas, estudios, búsqueda y configuración en 8788. Logo nuevo visible en onboarding; iconos y manifest enlazados en el HTML |
| `npm run exe` | Correcto: `LifeOS.exe` 66,7 MB; icono incrustado (7 tamaños), versión 1.0.0.0 verificada con PowerShell, subsistema PE 2 (GUI) |
| Prueba aislada de `LifeOS.exe` (datos temporales, puerto 8790) | **18/18** correctas: arranque en 1,1 s, creación de BD y motor, `packaged:true`, web y assets del snapshot, API CRUD/export, `/api/shutdown`, persistencia tras segundo arranque |
| Instancia única y datos reales con `LifeOS.exe` | Segunda instancia detecta la primera y sale con código 0; sobre `data/lifeos.db` real en 8787 responde con onboarding pendiente intacto |
| Rediseño visual (Chromium local, 1480×940) | Correcto: animación `page-in` (0,45 s) al cambiar de ruta, `pop-in` en menús, CSS de diálogos y `prefers-reduced-motion` presentes; sin errores de consola; `npm run build -w @lifeos/web` y `npm run exe` correctos |
| Diálogos centrados (exe con demo temporal en 8795, 1480×940) | Correcto: `¿Eliminar este entrenamiento?` y «Atajos de teclado» tienen `position: fixed` y quedan centrados en la ventana; `.card-surface` ya no impone `position: relative` a los elementos con `fixed` o `absolute` (antes el diálogo salía abajo, dentro del flujo de la página) |
| Accesibilidad y atajos (exe con demo temporal en 8795, 1480×940) | Correcto: «?» abre la ventana de atajos (17 filas) y «Cerrar» la cierra; G → S navega a /salud y cambia el título a «Salud · LifeOS» y la región aria-live; Ctrl+B contrae la barra; Ctrl+Shift+«+» sube el zoom a 1,1 y 1,25 con aviso, «0» lo restablece; Ctrl+Shift+H aplica alto contraste (fondo 0 0 0, texto 255 255 255, borde 150 170 180, fondo animado oculto); Ctrl+Shift+M reduce animaciones; Configuración → Accesibilidad por `?tab=accesibilidad` con sus 5 tarjetas, «Enorme» aplica zoom 1,5 y «Volver a los valores por defecto» limpia todo; el buscador (Ctrl+K) incluye «Ver atajos de teclado» y abre la ventana; enlace «Saltar al contenido» y `main#contenido` presentes; sin errores de consola |
| Ventana nativa con WebView2 (exe con demo temporal en 8795) | Correcto: `LifeOSWindow.exe` y sus DLL se extraen a `data/runtime/window/`, la ventana abre con el motor WebView2 del sistema (Edg/159) y carga `http://127.0.0.1:8795/` (título «LifeOS — Personal Dashboard», comprobado por CDP), sin lanzar Chrome; «Salir de LifeOS» (`/api/shutdown`) apaga el servidor y la ventana se cierra sola; log: «Ventana nativa de LifeOS abierta». Nitidez con escala de Windows del 125 %: `SetProcessDpiAwarenessContext` (PerMonitorV2) antes de crear la ventana; `window.devicePixelRatio` = 1,25 y captura de pantalla real de 1920×1080 sin estirado |
| Revisión de todas las ventanas y formularios (exe con demo temporal en 8795, 1480×940) | Correcto: alta/edición/borrado de ejercicios (biblioteca y editor de entrenamiento), alimentos y comidas, medidas corporales, check-in, cursos, asignaturas, módulos, temas, tareas, exámenes, calificaciones, sesiones de estudio, proyectos y tareas de proyecto, presupuestos, movimientos, categorías financieras, activos, operaciones y valoraciones de inversión, hábitos (con recordatorio), eventos de calendario, notificaciones, notas rápidas, personalización del dashboard, perfil, apariencia, notificaciones, exportaciones JSON/CSV/SQLite, búsqueda, tracker, onboarding y enlaces de «Nuevo registro». Incidencias corregidas y reverificadas: mensajes específicos al duplicar o borrar un ejercicio en uso, error de nombre duplicado junto al campo, selección automática del ejercicio creado, descripción accesible en ConfirmDialog, asociación etiqueta–campo y enlace «Operación de inversión» (?new=1) |
| Lista de producto (Chromium local, 1480×940 y 390×844, exe con demo en 8795) | Correcto: buscador comando (Ctrl+K, resultados agrupados, flechas y Enter), contador y perfil en sidebar, selector de período en topbar, 4 sparklines y comparativas KPI, 4 menús de tarjeta, densidad compacta/cómoda persistente, rejilla de fondo, foco visible; sin errores de consola; móvil sin desbordamiento horizontal |

**No verificado:** no se ha hecho una prueba manual clic a clic de todos los formularios y flujos de edición en todos los tamaños de pantalla, ni prueba en otros navegadores/sistemas distintos de Windows. El lanzador `.cmd` no se ha ejecutado con doble clic (sí sus comandos equivalentes). La ventana nativa del `.exe` se ha comprobado por procesos, carga de la página (CDP) y cierre automático, pero no se ha revisado visualmente en el escritorio; el respaldo con Edge/Chrome en modo app no se ha probado en un PC sin WebView2; el botón «Salir de LifeOS» se ha probado por su endpoint `/api/shutdown`, no con clic en la interfaz.

## Limitaciones conocidas

- Solo local: sin autenticación ni uso multiusuario; no debe exponerse a la red.
- Datos SQLite sin cifrar en reposo.
- Las notificaciones del navegador requieren permiso y solo funcionan con LifeOS abierto; no hay avisos con la app cerrada ni correo.
- Inversiones: sin cotizaciones automáticas; la valoración es manual y las divisas distintas no se convierten.
- El grupo de gráficos (ECharts + Recharts) es grande (~1,6 MB) porque ambos se usan juntos; solo se descarga cuando una página muestra gráficos.
- Los hábitos «veces por semana» no aparecen en el mapa de calor diario (no tienen día asignado).
- El idioma de la interfaz es español; el formato regional admite es-ES, en-US y en-GB.
- Sin integraciones con bancos, wearables ni calendarios externos; sin IA/chatbots (por requisito).
- El ejecutable es solo para Windows x64 y no está firmado con certificado de pago (puede mostrar aviso SmartScreen si se copia a otro PC).
- En la app de escritorio, al cerrar la ventana el servidor tarda hasta ~3,5 minutos en apagarse solo (margen para no cortar la sesión por pausas del navegador). «Salir de LifeOS» lo apaga al instante.
- `LifeOS.exe` guarda el motor de Prisma extraído en `data/runtime/` y el registro en `data/lifeos.log`; no son datos de usuario y se pueden borrar con la app cerrada.

## Posibles pasos futuros

- Cifrado de la base y de las copias, y modo claro adicional.
- Autenticación local si se quisiera acceso desde otros dispositivos de la red.
- Recordatorios con la app cerrada mediante tarea programada del sistema.
- Adjuntos o exportaciones PDF de informes.

## Notas de mantenimiento

- Base real: `data/lifeos.db`; demo: `data/lifeos-demo.db`; pruebas: `data/test.db`.
- Comandos Prisma desde `apps/api`: `npx prisma generate`, `npx prisma migrate dev --name <cambio> --skip-seed`.
- Si el entorno define `PORT=0` o inválido, la API usa 8787 (el demo usa `DEMO_PORT` o 8788).
