# Guía de usuario

## Primeros pasos

1. Haz doble clic en **`LifeOS.exe`** (recomendado): se abre una ventana propia con el logo de LifeOS. También puedes usar `Iniciar-LifeOS.cmd` o `npm run launch` y entrar en <http://127.0.0.1:8787>.
2. Completa el **asistente inicial**: nombre, moneda, unidad de peso, día de inicio de semana, tema y zona horaria. Puedes añadir un primer hábito, proyecto, asignatura o tu peso de hoy.
3. Llegarás al **dashboard**. La barra lateral izquierda agrupa los módulos; la barra superior tiene búsqueda global, botón «+» de creación rápida (nueva tarea, evento, nota, hábito, gasto o entrenamiento) y la campana de notificaciones.
4. Los datos se guardan al instante en tu SQLite local. No hay botón de «guardar todo» ni sincronización externa.

Si es la primera vez que lo pruebas y no quieres llenar tus datos reales, usa `npm run demo` (puerto 8788, base separada con datos ficticios).

**Cerrar LifeOS:** en la app de escritorio, pulsa **Salir de LifeOS** al final de la barra lateral. Detiene el servidor y muestra un aviso de que ya puedes cerrar la ventana. Si solo cierras la ventana, el servidor se apaga solo en unos 3 minutos. Al arrancar, LifeOS guarda una copia automática en `backups/` (como máximo una cada 20 horas). En la versión de navegador, `Ctrl+C` en la terminal o cerrar la ventana del lanzador.

## Inicio (dashboard)

- **Saludo y fecha**: se adaptan a tu nombre, zona horaria y día de la semana.
- **Selector de período**: Hoy, Semana, Mes, Trimestre, Año, 30 días o 90 días. Cambia los indicadores, la energía y la actividad del rail cuando aplica.
- **4 tarjetas KPI**:
  - **Salud**: entrenamientos esta semana ÷ objetivo semanal (por defecto 4). Muestra kcal de hoy y peso.
  - **Estudios**: minutos de estudio de la semana ÷ objetivo (por defecto 10 h), tareas pendientes y próximo examen.
  - **Negocios**: proyectos activos, balance del mes y % de tareas hechas en proyectos activos.
  - **Hábitos**: completados hoy, pendientes y mejor racha actual.
- **Cumplimiento por área**: anillos/barras con Salud, Energía, Estudios, Negocios y Hábitos. El «Cumplimiento medio» es la media de Salud, Estudios, Hábitos y Negocios; **no es un índice de bienestar**. Pulsa el icono de información para leer las fórmulas.
- **Evolución**: pestañas de Tiempo (minutos de estudio y entrenamiento), Hábitos, Energía y Tareas por día.
- **Tarjetas de módulo**: Salud, Estudios, Negocios y Hábitos con enlace «Ver módulo».
- **Tracker de hábitos**: tabla de la semana con los hábitos activos; pulsa una celda para marcar o abrir el tracker.
- **Energía**: tu check-in de hoy y la media del período; «Editar» lleva al check-in diario.
- **Actividad reciente**: últimos registros creados en cualquier módulo.
- **Rail derecho**: Tareas de hoy (con casilla para completar), mini calendario del mes (pulsa un día para ir al calendario), Alertas y recordatorios (enlace al centro de notificaciones) y Notas rápidas (añadir, fijar, editar y borrar).
- **Personalizar**: elige qué widgets se ven, su orden y tamaño (pequeño, mediano, grande). Se guarda en `DashboardLayout` y `WidgetConfiguration`.

## Salud

- **Entrenamientos** (`/salud/entrenamientos`): lista con filtros y estadísticas; crea uno nuevo con el botón «Nuevo entrenamiento». En el editor eliges fecha, hora, duración, tipo, rutina (opcional), RPE y sensaciones; añades ejercicios de la biblioteca y sus series (repeticiones, peso, descanso, RPE, completada). El peso se guarda en kg y se muestra en tu unidad preferida.
- **Ejercicios** (`/salud/ejercicios`): biblioteca con grupo muscular y unidad; puedes crear ejercicios personalizados. Los ejercicios en uso no se pueden borrar.
- **Alimentación** (`/salud/alimentacion`): catálogo de alimentos (valores por porción) y comidas por fecha (desayuno, comida, cena, snack) con sus ítems; los macros se calculan a partir de la cantidad.
- **Medidas corporales** (`/salud/corporal`): peso, cintura, pecho, brazo, pierna y cadera; una medición por día con gráfica de evolución.
- **Estado físico** (`/salud/estado`): check-in diario de energía, fatiga, motivación y descanso percibido (1–10) con notas. No es un historial médico.

## Estudios

- **Cursos** (`/estudios/cursos`): agrupan asignaturas.
- **Asignaturas** y **Módulos** (`/estudios/modulos`, `/estudios/modulos/:id`): cada módulo pertenece a una asignatura y contiene un **temario** de temas que puedes marcar como completados. El progreso es temas completados ÷ total. En el detalle añades temas, tareas, exámenes y sesiones.
- **Tareas** (`/estudios/tareas`): pendientes, en curso y completadas, con prioridad y fecha de vencimiento; las vencidas se destacan.
- **Exámenes** (`/estudios/examenes`): fecha, hora, lugar, temario, estado de preparación y nota si ya la tienes; antelación de aviso opcional.
- **Sesiones de estudio** (`/estudios/sesiones`): registra minutos, asignatura/módulo y temas. Alimentan el indicador de Estudios.
- **Calificaciones** (`/estudios/calificaciones`): nota, máximo y peso; media ponderada normalizada a base 10.

## Negocios

- **Proyectos** (`/negocios/proyectos`): estado (planificación, activo, en pausa, completado, cancelado), prioridad, fechas, presupuesto y notas. El detalle incluye un **tablero Kanban** (Idea, Por hacer, En curso, Hecho) con arrastre/acciones, progreso y finanzas asociadas.
- **Finanzas** (`/negocios/finanzas`): categorías de ingreso/gasto, movimientos con importe (en céntimos por dentro), método de pago, proyecto opcional y notas; presupuestos mensuales por categoría o proyecto con barra de consumo. Las gráficas muestran flujo mensual y gasto por categoría.
- **Inversiones** (`/negocios/inversiones`): activos con operaciones de compra, venta y dividendo, y **valoraciones manuales** de precio. LifeOS no descarga cotizaciones: si un activo no tiene valoración, se muestra a coste y se marca como no valorado. La cartera usa precio medio ponderado; los avisos (venta de más unidades, divisas distintas) aparecen en el detalle del activo.

## Hábitos

- **Hábitos** (`/habitos`): tarjetas con cumplimiento del período, racha actual y mejor racha. El botón «Nuevo hábito» abre el formulario.
- **Configuración de un hábito**: nombre, icono, color, categoría, fecha de inicio, frecuencia (diaria, días concretos o veces por semana), tipo de objetivo (Sí/No, cantidad o duración), valor objetivo y unidad, y recordatorios (hora y días).
- **Rachas**: respetan la planificación. Los hábitos diarios o de días concretos solo cuentan días programados; los de «veces por semana» cuentan semanas consecutivas que alcanzan el objetivo y la semana en curso no se rompe hasta que termina.
- **Tracker** (`/habitos/tracker`): vista semanal y mensual. Pulsa una celda para marcar/desmarcar un hábito binario o registrar el valor en hábitos numéricos/duración. El mapa de calor muestra la proporción diaria completada de los hábitos con planning fijo.

## Calendario

`/calendario` muestra vistas de mes, semana, día y agenda (FullCalendar) con tus eventos propios y los elementos relevantes de otros módulos (exámenes, tareas con fecha, proyectos, etc.). Puedes filtrar por tipo, crear eventos con recordatorio (y antelación), ver su detalle, editarlos y eliminarlos con confirmación.

## Notificaciones

- La **campana** de la barra superior muestra avisos sin leer; `/notificaciones` es el centro completo con filtros (activas, sin leer, todas).
- Los avisos se **generan localmente** al abrir la app y cada minuto mientras está abierta. Tipos: exámenes próximos, tareas por vencer o vencidas, vencimiento de proyectos, eventos con recordatorio, hábitos pendientes con recordatorio y presupuestos superados.
- Puedes marcar como leída/no leída, descartar, restaurar descartadas, limpiar (leídas, descartadas o todas) y lanzar una regeneración manual.
- En **Configuración → Notificaciones** activas o desactivas cada tipo, ajustas días/minutos de antelación y activas las **notificaciones del navegador** (pide permiso al navegador; solo se muestran con LifeOS abierto en una pestaña).

## Búsqueda global

`/buscar` o el buscador de la barra superior. Escribe al menos 2 caracteres; los resultados se agrupan por categoría (ejercicios, entrenamientos, cursos, módulos, exámenes, tareas, proyectos, hábitos, alimentos, inversiones, eventos, notas y movimientos) y cada uno enlaza a su registro.

## Configuración

- **Perfil**: nombre, email y bio opcionales, color de avatar.
- **Apariencia y preferencias**: 4 temas (Negro predeterminado, Índigo, Esmeralda y Atardecer), moneda (EUR por defecto), idioma/región, formato de fecha, inicio de semana, unidad de peso y longitud, zona horaria IANA y objetivos semanales de entrenamientos y estudio.
- **Notificaciones**: interruptores por tipo, antelaciones y permiso del navegador.
- **Datos y copias de seguridad**: descargar copia JSON, SQLite o CSV por entidad; restaurar un JSON (pide escribir `RESTAURAR`); información de dónde se guardan los datos.

El fondo animado (ondas, luces y destellos) y los destellos de las tarjetas se desactivan solos si el sistema tiene activada la opción «reducir movimiento».

## Atajos de teclado y accesibilidad

**Atajos de teclado.** Pulsa **?** o **F1** en cualquier pantalla, o el botón **Atajos de teclado** de la barra lateral, para ver la lista completa. No se activan mientras escribes en un campo.

| Atajo | Acción |
| --- | --- |
| Ctrl + K | Abrir el buscador global |
| ? o F1 | Ver la lista de atajos |
| G y luego I / S / E / N / H / C / V / A | Ir a Inicio, Salud, Estudios, Negocios, Hábitos, Calendario, Notificaciones o Configuración |
| Ctrl + B | Contraer o expandir el menú lateral |
| Ctrl + Shift + D | Cambiar la densidad (cómoda o compacta) |
| Ctrl + Shift + + / − / 0 | Aumentar, reducir o restablecer el tamaño del texto |
| Ctrl + Shift + H | Activar o quitar el alto contraste |
| Ctrl + Shift + M | Reducir o restaurar las animaciones |
| Esc | Cerrar diálogos y menús |

**Accesibilidad** (Configuración → Accesibilidad):

- **Tamaño del texto**: 100 %, 110 %, 125 % o 150 %. Amplía toda la interfaz sin tocar la escala de Windows.
- **Alto contraste**: fondo negro, bordes marcados, texto más claro y sin efectos de cristal ni fondo animado.
- **Reducir animaciones**: quita animaciones, destellos y el fondo en movimiento. LifeOS ya respeta «Reducir movimiento» si lo tienes activado en Windows.
- Estas opciones se recuerdan en este dispositivo. El botón «Volver a los valores por defecto» las restablece.
- Con teclado puedes recorrer toda la interfaz con **Tab**; al pulsar Tab al entrar en una página aparece **Saltar al contenido**, que lleva directamente al contenido principal. Cada página actualiza el título de la ventana y lo anuncia a lectores de pantalla.

## Instalar como app del navegador (opcional)

Si abres LifeOS en Edge o Chrome (`http://127.0.0.1:8787`), el menú del navegador permite «Instalar esta aplicación» o «Aplicaciones → Instalar LifeOS»: se crea un acceso directo con el logo que abre LifeOS en su propia ventana, sin barra de direcciones. `LifeOS.exe` ya abre una ventana nativa propia (WebView2) con su icono, sin usar Chrome ni Edge.

## Buenas prácticas

- Haz copias periódicas (Configuración → Datos o `npm run backup`); guarda `backups/` fuera del equipo si te importan los datos.
- No expongas el puerto 8787 a la red: LifeOS está pensado para uso local y no tiene autenticación.
- Los importes se muestran según tu moneda y formato regional, pero se guardan en céntimos enteros; cambiar de moneda no convierte importes existentes.
- Los datos de la demo son ficticios y se regeneran con `npm run demo`; nunca se mezclan con tu base real.
