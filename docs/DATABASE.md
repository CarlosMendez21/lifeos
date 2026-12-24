# Base de datos

## Ubicación y motor

- Motor: **SQLite** mediante **Prisma 6** (`apps/api/prisma/schema.prisma`).
- Base real: `C:\LifeOS\data\lifeos.db` (`DATABASE_URL="file:../../../data/lifeos.db"`, relativa a `apps/api/prisma`).
- Base demo (separada): `C:\LifeOS\data\lifeos-demo.db`. Se usa con `LIFEOS_DEMO=1` / `DATABASE_URL` que contenga `demo`.
- Base de pruebas: `data/test.db` (la crean las pruebas de la API y se limpian entre sí).
- Migraciones: `apps/api/prisma/migrations/` (`20261224165532_init`, `20261224165955_settings_goals`). Se aplican con `npx prisma migrate deploy` (script `npm run setup`, `npm run demo`).

## Convenciones

| Tema | Regla |
| --- | --- |
| Identificadores | `cuid()` salvo singletons (`default` para perfil, ajustes y layout). |
| Fechas de día | `String` en formato `YYYY-MM-DD` (zona horaria del usuario, por defecto `Europe/Madrid`). |
| Marcas de tiempo | `DateTime` ISO UTC (`createdAt`, `updatedAt`, `completedAt`, `readAt`, `dismissedAt`). |
| Importes | **Enteros en céntimos** (unidad menor de la moneda): `amountCents`, `unitPriceCents`, `commissionsCents`, `budgetCents`. |
| Moneda | `String` ISO 4217 (`EUR` por defecto). |
| Enumeraciones | `String` con valores permitidos definidos en `packages/shared/src/constants.ts` y validados con Zod. |
| Eliminación | En cascada en hijos dependientes (`Cascade`); en referencias opcionales se usa `SetNull` o `Restrict` (ejercicios usados en entrenamientos). |

## Modelos

### Núcleo

- **UserProfile** (`id = "default"`): `name`, `email?`, `bio?`, `avatarColor`. No almacena datos médicos.
- **AppSettings** (`id = "default"`): `currency`, `locale`, `timezone`, `dateFormat`, `weekStartsOn` (1 lunes / 0 domingo), `weightUnit`, `measurementUnit`, `theme`, `notificationsEnabled`, `notifyExams`, `notifyTasks`, `notifyProjects`, `notifyEvents`, `notifyHabits`, `notifyBudgets`, `examLeadDays`, `taskLeadDays`, `projectLeadDays`, `eventLeadMinutes`, `weeklyWorkoutGoal` (4), `weeklyStudyGoalMin` (600), `browserNotifications`, `onboardingCompleted`.
- **DashboardLayout** (`id = "default"`): `name`, `period` (`day|week|month|quarter|year|30d|90d`).
- **WidgetConfiguration**: `layoutId` → `DashboardLayout`, `widgetKey`, `visible`, `order`, `size` (`sm|md|lg|full`), `settings?` (JSON). Único por `(layoutId, widgetKey)`. Claves en `DASHBOARD_WIDGETS`.
- **QuickNote**: `text`, `pinned`. Notas rápidas del rail.
- **Notification**: `type` (`exam|task|project|habit|event|budget`), `title`, `body`, `priority`, `dueAt?`, `link?`, `sourceKey?` (único, garantiza idempotencia), `readAt?`, `dismissedAt?`.
- **CalendarEvent**: `title`, `description?`, `startAt` (ISO), `endAt?`, `allDay`, `type` (`event|reminder|deadline|personal|workout`), `location?`, `reminderMinutes?`.

### Salud

- **Exercise**: `name` (único), `muscleGroup`, `unit` (`kg|lb|min|km|reps|s`), `notes?`, `isCustom`. 16 ejercicios base se crean al arrancar.
- **WorkoutRoutine**: `name`, `description?`, `notes?`.
- **WorkoutSession**: `date`, `startTime?`, `durationMin?`, `type` (`strength|cardio|mobility|sport|other`), `routineName?`, `rpe?`, `notes?`, `sensations?`; hijos `WorkoutExercise` → `ExerciseSet` (`setNumber`, `reps`, `weight`, `restSec?`, `rpe?`, `completed`). Peso almacenado en kg.
- **Food**: `name`, `servingLabel`, `kcal`, `protein`, `carbs`, `fat`, `isCustom` (valores por porción indicada).
- **Meal**: `date`, `type` (`breakfast|lunch|dinner|snack`), `notes?`; hijos **MealItem** (`foodId?`, `foodName`, `quantity`, `kcal`, `protein`, `carbs`, `fat` ya calculados para la cantidad).
- **BodyMeasurement** (`date` único): `weightKg?`, `waistCm?`, `chestCm?`, `armCm?`, `legCm?`, `hipCm?`, `custom?` (JSON), `notes?`. Todo en kg/cm internamente.
- **PhysicalCheckIn** (`date` único): `energy`, `fatigue`, `motivation`, `perceivedRest` (1–10), `sensations?`, `notes?`.

### Estudios

- **Course**: `name`, `description?`, `institution?`, `startDate?`, `endDate?`, `status` (`planned|active|completed|archived`).
- **Subject**: `courseId?`, `name`, `description?`, `color`, `status`.
- **StudyModule**: `subjectId` (cascada), `name`, `description?`, `startDate?`, `targetDate?`, `status` (`planned|active|completed|paused`), `notes?`.
- **StudyTopic**: `moduleId` (cascada), `title`, `position`, `completed`, `completedAt?`.
- **StudyTask**: `subjectId?`, `moduleId?`, `title`, `description?`, `dueDate?`, `priority` (`low|medium|high`), `status` (`pending|in_progress|done`), `completedAt?`.
- **Exam**: `subjectId` (cascada), `moduleId?`, `name`, `date`, `startTime?`, `location?`, `topics?`, `prepStatus` (`not_started|studying|review|ready`), `grade?`, `notes?`, `reminderMinutes?`.
- **StudySession**: `subjectId?`, `moduleId?`, `date`, `startTime?`, `durationMin`, `topics?`, `notes?`.
- **Grade**: `subjectId?`, `examId?`, `name`, `score`, `maxScore` (10), `weight` (1), `date`, `notes?`.

### Negocios y finanzas

- **BusinessProject**: `name`, `description?`, `category`, `status` (`planning|active|paused|completed|cancelled`), `priority`, `startDate?`, `targetDate?`, `budgetCents?`, `notes?`.
- **ProjectTask**: `projectId?` (`SetNull`), `title`, `description?`, `status` (`backlog|todo|in_progress|done`), `priority`, `dueDate?`, `position`, `completedAt?`.
- **FinancialCategory**: `name`, `kind` (`income|expense|both`), `color`. Se crean 12 por defecto.
- **FinancialTransaction**: `type` (`income|expense`), `categoryId?`, `projectId?`, `amountCents` (entero positivo), `currency`, `date`, `method?` (`card|cash|transfer|bizum|paypal|other`), `notes?`.
- **Budget**: `categoryId?` o `projectId?` (al menos uno; cascada), `month` (`YYYY-MM`), `amountCents`, `notes?`.
- **InvestmentAsset**: `name`, `symbol?`, `category` (`equity|etf|fund|crypto|bond|real_estate|other`), `currency`, `notes?`.
- **InvestmentTransaction**: `assetId` (cascada), `date`, `type` (`buy|sell|dividend`), `quantity`, `unitPriceCents`, `commissionsCents`, `currency`, `notes?`.
- **InvestmentValuation**: `assetId` (cascada), `date`, `unitPriceCents`, `notes?`. Precio introducido manualmente; es la única fuente de valoración de mercado.

### Hábitos

- **Habit**: `name`, `description?`, `category`, `icon` (clave de `HABIT_ICONS`), `color`, `startDate`, `frequency` (`daily|specific_days|times_per_week`), `daysOfWeek` (CSV de 0–6, 0 = domingo), `perWeek?`, `goalType` (`binary|numeric|duration`), `targetValue?`, `minValue?`, `maxValue?`, `unit?`, `status` (`active|paused|archived`).
- **HabitEntry**: `habitId` (cascada), `date`, `value?`, `completed`, `note?`. Único por `(habitId, date)`; índice por `date`.
- **HabitReminder**: `habitId` (cascada), `time` (`HH:MM`), `enabled`, `daysOfWeek` (CSV).

## Base de datos en LifeOS.exe

En la app empaquetada la base se crea sola en el primer arranque: `ensureSchema()` ejecuta `prisma/init.sql` (esquema final generado con `prisma migrate diff --from-empty`) si aún no existe la tabla `AppSettings`, y luego `ensureDefaults()` inserta los valores iniciales. La carpeta `data/runtime/` contiene una copia extraída del motor de Prisma y del esquema (caché regenerable) y `data/lifeos.log` el registro de la app. Si sustituyes `data/lifeos.db` por una copia más antigua que no tenga alguna columna nueva, usa la versión de LifeOS correspondiente o aplica las migraciones con `npm run setup`.

## Respaldo y restauración

- **Export JSON** (`GET /api/backup/export`): incluye todas las colecciones de datos en el orden de `EXPORT_MODELS`, con `meta: { app: "LifeOS", formatVersion: 1, exportedAt, demo }`.
- **Restauración** (`POST /api/backup/restore` con `{ confirm: true, data }`):
  1. Valida esquema, que las colecciones sean conocidas y que existan `userProfile` y `appSettings`.
  2. En una única transacción borra todas las colecciones (orden inverso a las claves foráneas) e inserta las filas de la copia conservando sus identificadores y marcas de tiempo.
  3. Ejecuta `ensureDefaults()` y regenera notificaciones.
  4. Si algo falla, la transacción se revierte y los datos actuales no cambian.
- **SQLite:** `npm run backup` / `npm run restore` (instantánea consistente con `VACUUM INTO`); desde la app se descarga el archivo `.db` tras un checkpoint. La restauración por archivo exige que la app esté detenida.
- Las copias **no** están cifradas: contienen todos tus datos en claro. Guárdalas en un lugar seguro.

## Restablecer la base de datos

- **Datos reales:** cierra LifeOS; renombra o borra `data/lifeos.db`; ejecuta `npm run setup` para aplicar migraciones y arranca de nuevo (se crean perfil, ajustes, categorías y ejercicios base; el onboarding volverá a mostrarse).
- **Demo:** ejecuta `npm run demo` (regenera `data/lifeos-demo.db` con el seed) o el comando de seed indicado en `docs/INSTALLATION.md`.
