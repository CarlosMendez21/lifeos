# LifeOS — Plataforma personal de gestión y analítica

LifeOS es una aplicación **local-first** para organizar tu vida en un único dashboard profesional: salud y entrenamientos, estudios, negocios y finanzas, hábitos, calendario, tareas, notificaciones, notas rápidas y analítica con fórmulas transparentes. Todo funciona **en tu ordenador**, sin cuentas, sin nube y sin telemetría. Los datos viven en una base de datos **SQLite** propia que puedes copiar, exportar y restaurar cuando quieras.

> Estado: **v1.0.0** — funcional y verificada. Consulta [docs/PROGRESS.md](docs/PROGRESS.md) para el detalle de lo implementado, las pruebas ejecutadas y las limitaciones conocidas.

## Aplicación de escritorio: LifeOS.exe (recomendado)

Haz doble clic en **`C:\LifeOS\LifeOS.exe`**. No hace falta abrir una terminal ni tener Node instalado: el ejecutable (66,7 MB) incluye la aplicación completa (servidor, web compilada, base de datos SQLite y motor de Prisma) y lleva su propio icono.

- Se abre en una **ventana nativa propia** de Windows (WebView2), sin barra de direcciones ni pestañas y sin abrir Chrome, con el logo de LifeOS en la ventana y en la barra de tareas. Solo si el PC no tiene WebView2 se usa Edge o Chrome en modo app.
- La primera vez crea la base de datos en `C:\LifeOS\data\lifeos.db` (junto al ejecutable) y muestra el asistente inicial.
- Si haces doble clic otra vez con LifeOS ya abierto, solo se abre una ventana nueva (instancia única).
- Para cerrar la aplicación por completo: **Salir de LifeOS**, al final de la barra lateral (si solo cierras la ventana, se apaga sola en unos minutos).
- Al arrancar crea una copia automática en `backups/` (como máximo una cada 20 horas; guarda las 14 últimas).
- Datos y registro: `data\lifeos.db` y `data\lifeos.log` (misma carpeta `data\` de siempre; se puede copiar o respaldar igual).

Volver a generar el ejecutable tras cambiar el código:

```bash
npm run exe        # compila la web, empaqueta y crea C:\LifeOS\LifeOS.exe con icono
npm run brand      # regenera iconos y logos desde assets/brand/icon-source.jpg
```

## Alternativa: desde el código (Node)

1. Instala [Node.js 20 o superior](https://nodejs.org) (probado con Node 24).
2. Haz doble clic en **`Iniciar-LifeOS.cmd`** en `C:\LifeOS`.
   - La primera vez instala dependencias, prepara la base de datos y compila la app.
   - Después inicia el servidor local y abre **http://127.0.0.1:8787** en tu navegador.
   - Deja la ventana negra abierta mientras uses LifeOS; ciérrala o pulsa `Ctrl+C` para detenerlo.
3. La primera vez verás el **asistente de configuración inicial** (nombre, tema, moneda, unidades, módulos y primer registro).

También desde terminal:

```bash
npm run setup      # dependencias + .env + Prisma + migraciones (idempotente)
npm run build      # compila web y comprueba tipos de la API
npm run launch     # inicia el servidor (127.0.0.1:8787) y abre el navegador
```

## Modos de uso

| Comando | Qué hace | Dirección |
| --- | --- | --- |
| `npm run dev` | Desarrollo con recarga en caliente (API + Vite) | http://127.0.0.1:5173 |
| `npm run build && npm run start` | Uso diario: servidor Fastify sirve la web compilada | http://127.0.0.1:8787 |
| `npm run demo` | Entorno de demostración con **base de datos separada** y datos ficticios | http://127.0.0.1:8788 |

Otros scripts: `npm run typecheck`, `npm run test`, `npm run backup`, `npm run restore`, `npm run db:generate`, `npm run db:migrate`.

## Módulos

- **Inicio (dashboard)**: saludo, fecha, 4 tarjetas KPI con anillos (Salud, Estudios, Negocios, Hábitos), cumplimiento por área con fórmula documentada, evolución semanal, tarjetas de módulos, tracker de hábitos, energía diaria, actividad reciente y rail con tareas de hoy, mini calendario, alertas y notas rápidas. Diseño personalizable (widgets visibles, orden y tamaño; período de análisis).
- **Salud**: entrenamientos con rutinas, ejercicios y series (peso, repeticiones, RPE, descanso), biblioteca de ejercicios, alimentación con alimentos y macros, medidas corporales y check-in diario de energía/fatiga/motivación/descanso.
- **Estudios**: cursos, asignaturas, módulos con temario (temas completables), tareas, exámenes con estado de preparación y recordatorio, sesiones de estudio y calificaciones ponderadas.
- **Negocios**: proyectos con tablero Kanban y progreso, finanzas con ingresos/gastos en céntimos, categorías, presupuestos mensuales y cartera de inversiones con valoración manual (sin cotizaciones inventadas).
- **Hábitos**: hábitos binarios, numéricos o de duración; frecuencia diaria, días concretos o veces por semana; rachas que respetan la planificación; tracker semanal, mapa de calor y recordatorios.
- **Calendario**: vista mes/semana/agenda con eventos propios y elementos de otros módulos (exámenes, tareas, proyectos…).
- **Notificaciones**: centro local con avisos de exámenes, tareas, proyectos, eventos, hábitos y presupuestos; notificaciones del navegador opcionales.
- **Búsqueda global**: resultados agrupados por categoría en todos los módulos.
- **Configuración**: perfil, 4 temas (Negro predeterminado, Índigo, Esmeralda y Atardecer), moneda, idioma, zona horaria, formatos, unidades, objetivos semanales, notificaciones y copias de seguridad (JSON, CSV, SQLite y restauración).

## Logos e identidad

El icono de LifeOS (hoja con forma de L en degradado turquesa sobre azulejo oscuro) está integrado en: el ejecutable `LifeOS.exe` (7 tamaños, de 16 a 256 px), la ventana de la aplicación y la barra de tareas, el favicon del navegador, los iconos PWA (`manifest.webmanifest`), la barra lateral y el asistente inicial. La imagen fuente está en `assets/brand/icon-source.jpg` y los iconos generados en `apps/web/public/`.

La interfaz usa por defecto el tema **Negro**: fondo animado con ondas y destellos, luces suaves en movimiento, tarjetas de cristal oscuro con un destello que recorre el borde superior y barras de progreso con brillo. Todas las animaciones respetan la opción «reducir movimiento» del sistema.

## Tecnologías

- **Frontend** (`apps/web`): React 18 + TypeScript + Vite, Tailwind CSS, componentes estilo shadcn/ui (Radix UI), Lucide, React Router, TanStack Query, React Hook Form + Zod, Recharts, Apache ECharts, FullCalendar, Zustand.
- **Backend** (`apps/api`): Node.js + TypeScript, Fastify 5, Prisma 6 + SQLite, Zod, tsx.
- **Compartido** (`packages/shared`): esquemas Zod, fechas, dinero, hábitos, finanzas, entrenamientos y analítica con pruebas unitarias.
- **Pruebas**: Vitest (71 pruebas en shared, 26 en API).
- **Empaquetado de escritorio**: `@yao-pkg/pkg` (runtime Node 22), esbuild, resedit (icono, versión y subsistema de ventana), sharp (iconos).

## Dónde están tus datos

- Base de datos real: `C:\LifeOS\data\lifeos.db`
- Base de datos de demostración (separada): `C:\LifeOS\data\lifeos-demo.db`
- Copias de seguridad: `C:\LifeOS\backups\`
- Exportación completa desde la app: Configuración → Datos y copias de seguridad.

La API escucha **solo en 127.0.0.1** (localhost). No hay servicios externos, ni analítica, ni envío de datos. La app funciona sin conexión una vez instaladas las dependencias.

## Documentación

- [Instalación y puesta en marcha](docs/INSTALLATION.md)
- [Arquitectura y fórmulas](docs/ARCHITECTURE.md)
- [Base de datos](docs/DATABASE.md)
- [Guía de usuario](docs/USER_GUIDE.md)
- [Estado del proyecto y pruebas](docs/PROGRESS.md)
