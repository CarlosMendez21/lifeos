# Instalación y puesta en marcha

## Requisitos

| Requisito | Detalle |
| --- | --- |
| Sistema | Windows 10/11 (el `.exe` es para Windows 64 bits; el código también funciona en macOS y Linux) |
| Navegador | No hace falta para `LifeOS.exe`: usa una ventana nativa con WebView2 (incluido en Windows 11). Si el PC no tiene WebView2, se usa Edge o Chrome en modo app; cualquier navegador moderno sirve |
| Para usar `LifeOS.exe` | **Nada más**: no requiere Node ni instalación |
| Para desarrollar o reconstruir | Node.js **20 o superior** (probado con Node 24.22.1) y npm |
| Espacio en disco | ~67 MB para `LifeOS.exe`; ~500 MB con dependencias de desarrollo |
| Conexión | Solo para `npm install` y la primera compilación del `.exe`; la app funciona sin conexión |

## Uso directo: LifeOS.exe (recomendado)

1. Haz doble clic en **`C:\LifeOS\LifeOS.exe`**.
2. La primera vez tarda un par de segundos en preparar la base de datos (se crea `data\lifeos.db` junto al ejecutable) y se abre una **ventana nativa propia** con el icono de LifeOS (sin barra de direcciones ni pestañas y sin abrir Chrome; usa el motor WebView2 de Windows). Si el PC no tiene WebView2, se abre con Edge o Chrome en modo app y, si no hay ninguno, en el navegador predeterminado en `http://127.0.0.1:8787`.
3. Completa el asistente inicial. A partir de ahí, cada doble clic abre la app al instante.
4. Si haces doble clic con LifeOS ya en marcha, solo se abre otra ventana (no se lanza un segundo servidor).
5. Para **cerrar LifeOS por completo**, pulsa **Salir de LifeOS** al final de la barra lateral (detiene el servidor y muestra un aviso de cierre). Si solo cierras la ventana, el servidor se apaga solo en unos 3 minutos. Al arrancar se crea una copia automática en `backups/` como máximo una vez cada 20 horas (se conservan las 14 últimas).

Notas:
- El ejecutable no está firmado con un certificado de pago. En **este** equipo (creado localmente) Windows no suele mostrar avisos; si copias el `.exe` a otro PC, SmartScreen puede pedir confirmar «Más información → Ejecutar de todas formas».
- Configuración opcional por variables de entorno: `PORT` (por defecto 8787), `LIFEOS_DATA_DIR` (carpeta de datos; por defecto `data\` junto al `.exe`), `LIFEOS_NO_WINDOW=1` (no abre la ventana; útil para pruebas).
- Registro de la app: `data\lifeos.log` (la app de ventana no muestra consola).
- Los datos y copias siguen en `data\` y `backups\`; la exportación/restauración desde Configuración funciona igual.

## Alternativa: desde el código (Node)

1. Instala Node.js desde <https://nodejs.org> (versión LTS 20 o superior). Comprueba en una terminal:
   ```bash
   node -v
   npm -v
   ```
2. Coloca el proyecto en `C:\LifeOS` (si lo tienes en otra carpeta, funciona igual).
3. **Opción A — lanzador:** haz doble clic en `Iniciar-LifeOS.cmd`.
   - Si es la primera vez (no existe `node_modules`), ejecuta `npm run setup` automáticamente.
   - Después ejecuta `node scripts/launch.mjs`, que compila la web si no existe `apps/web/dist`, arranca el servidor local en `http://127.0.0.1:8787` y abre el navegador cuando está listo.
   - Deja la ventana abierta mientras uses la aplicación. `Ctrl+C` o cerrar la ventana del lanzador detiene el servidor.
4. **Opción B — manual:**
   ```bash
   cd C:\LifeOS
   npm run setup
   npm run build
   npm run launch
   ```

`npm run setup` es idempotente: instala dependencias si faltan, crea `apps/api/.env` a partir de `.env.example` si no existe, genera el cliente Prisma y aplica las migraciones pendientes a `data/lifeos.db`.

## Primer arranque

Al abrir la aplicación por primera vez se muestra el **asistente de configuración inicial** (obligatorio hasta completarlo):

1. Bienvenida y explicación de privacidad.
2. Perfil y preferencias: nombre, moneda, unidad de peso, inicio de semana, tema y zona horaria.
3. Módulos incluidos en LifeOS.
4. Primer registro opcional: un hábito, un proyecto, una asignatura o tu peso de hoy (se convierte a kg si eliges libras).

Al terminar, el onboarding se marca como completado y se abre el dashboard.

## Desarrollo

```bash
npm run dev
```

Levanta a la vez:
- API Fastify con recarga (`tsx watch`) en `http://127.0.0.1:8787`.
- Vite con recarga en caliente en `http://127.0.0.1:5173` (proxy `/api` → 8787).

Abre `http://127.0.0.1:5173`. En desarrollo la web no se sirve desde Fastify; usa el puerto de Vite.

## Compilación y uso diario

```bash
npm run build     # typecheck web + vite build (apps/web/dist) + typecheck API
npm run start     # Fastify sirve la web compilada y la API en 127.0.0.1:8787
npm run launch    # compila si falta dist, inicia el servidor y abre el navegador
```

`apps/api/src/app.ts` sirve `apps/web/dist` con fallback a `index.html` para las rutas del cliente (SPA).

## Reconstruir LifeOS.exe y los iconos

```bash
npm run brand     # regenera iconos web/PWA/favicon y build/brand/LifeOS.ico desde assets/brand/icon-source.jpg
npm run exe       # compila la web, empaqueta servidor + recursos, incrusta icono/versión y crea C:\LifeOS\LifeOS.exe
```

`npm run exe` necesita las dependencias instaladas (`npm install`) y, la primera vez, conexión a Internet para que `pkg` descargue el runtime base de Node 22 (queda en caché). El script:
- Genera `build/exe/lifeos-server.cjs` con esbuild (incluye Prisma Client).
- Genera `build/exe/prisma/init.sql` con `prisma migrate diff --from-empty` para crear el esquema en el primer arranque.
- Empaqueta con `@yao-pkg/pkg` (Node 22, Windows x64, comprimido GZip) la web (`web/**`), el esquema, el SQL inicial y el motor `query_engine-windows.dll.node`.
- Aplica con `resedit` el icono (`build/brand/LifeOS.ico`), los metadatos de versión y cambia el subsistema PE a ventana (sin consola).

Si el puerto 8787 está ocupado por el servidor de desarrollo, ciérralo antes de abrir `LifeOS.exe` (o ambos comparten instancia si es la misma app).

## Entorno de demostración

```bash
npm run demo
```

- Aplica migraciones a **`data/lifeos-demo.db`** (base separada; nunca toca tus datos reales).
- Ejecuta `apps/api/prisma/seed.ts`, que **borra y regenera** datos ficticios relativos a la fecha de hoy (16 entrenamientos, 31 movimientos, 3 asignaturas, 5 hábitos con ~129 registros, exámenes, proyectos, inversiones con precios ficticios, etc.).
- Arranca el servidor en el puerto **8788** con `LIFEOS_DEMO=1` y abre `http://127.0.0.1:8788`.
- La interfaz muestra una etiqueta `DEMO` y un aviso en Configuración.

El seed tiene una salvaguarda: se niega a ejecutarse si `DATABASE_URL` no contiene la palabra `demo`.

Para regenerar solo los datos demo sin arrancar el servidor:
```bash
cd apps/api
DATABASE_URL="file:../../../data/lifeos-demo.db" npx tsx prisma/seed.ts
```

## Copias de seguridad

### Desde la aplicación
Configuración → **Datos y copias de seguridad**:
- Descargar copia completa **JSON** (todas las colecciones + metadatos, restaurable desde la propia app).
- Descargar **SQLite** (archivo `.db` binario).
- Exportar **CSV** por tipo de datos (movimientos, entrenamientos, comidas, hábitos, sesiones, exámenes, tareas, medidas, check-ins, calificaciones, inversiones, resumen).
- **Restaurar** desde JSON: valida el archivo, pide confirmación escribiendo `RESTAURAR` y sustituye todos los datos en una transacción.

### Desde terminal

```bash
npm run backup                 # instantánea de data/lifeos.db → backups/lifeos-backup-AAAAMMDD-HHMMSS.db
npm run backup -- --demo       # instantánea de data/lifeos-demo.db → backups/lifeos-demo-backup-...db
npm run restore                # restaura la copia más reciente sobre data/lifeos.db
npm run restore -- "backups/lifeos-backup-20261224-192012.db"
npm run restore -- backups/<archivo-demo>.db --demo
```

- El backup usa `VACUUM INTO` de SQLite (instantánea consistente aunque la app esté abierta) y conserva las 20 copias más recientes.
- La restauración **se niega si LifeOS está en ejecución** en el puerto correspondiente (8787 real / 8788 demo).
- Antes de sobrescribir guarda una copia del estado actual como `backups/pre-restore-<fecha>.db`.
- También puede copiarse a mano la carpeta `backups/` a otro disco o nube.

## Cambiar de puerto o de base de datos

Edita `apps/api/.env` (no se versiona):

```env
DATABASE_URL="file:../../../data/lifeos.db"
HOST="127.0.0.1"
PORT="8787"
```

`HOST` debe mantenerse en `127.0.0.1` para que la app solo sea accesible desde tu ordenador. La variable de entorno `PORT` tiene prioridad sobre `.env`; si no es un puerto válido (1–65535) se usa 8787. Para el entorno demo se usan `DEMO_PORT` (por defecto 8788).

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Al hacer doble clic en `LifeOS.exe` no aparece nada | Puertos ocupados por otro programa o error al arrancar | Revisa `data\lifeos.log`; cierra el programa que use el 8787 o define `PORT` |
| SmartScreen avisa al abrir el `.exe` en otro PC | Ejecutable sin firma de pago | «Más información → Ejecutar de todas formas» (el archivo es local y no descarga nada) |
| Cierro la ventana y el proceso tarda en cerrarse | El servidor espera hasta 3 minutos por si vuelves a abrir la ventana | Espera un momento, pulsa «Salir de LifeOS» (apaga el servidor y cierra la ventana) o usa el Administrador de tareas |
| La ventana se abre como página de Chrome | El PC no tiene WebView2 y se usó el respaldo del navegador | Instala el runtime de WebView2 (gratis, de Microsoft) o Edge; `data\lifeos.log` indica qué se usó |
| Quiero empezar de cero con el `.exe` | Datos antiguos | Cierra LifeOS, guarda/renombra `data\lifeos.db` y vuelve a abrir `LifeOS.exe` (se crea una BD nueva) |
| «No se ha encontrado Node.js» al abrir el `.cmd` | Node no está en el PATH | Instala Node 20+ y cierra y abre la ventana (o usa `LifeOS.exe`) |
| La web carga pero muestra «No se pudo iniciar LifeOS» | La API no está en marcha | Ejecuta `npm run launch` o `npm run dev`; comprueba `http://127.0.0.1:8787/api/health` |
| `EADDRINUSE` en el puerto 8787 | Otro proceso usa el puerto | Cierra la otra instancia de LifeOS o cambia `PORT` en `apps/api/.env` |
| `@prisma/client` no generado | Falta generar el cliente | `npm run setup` o `npm run db:generate` |
| Tablas inexistentes (`P2021`) | BD sin migraciones (p. ej. demo manual) | `npm run setup` (real) o `npm run demo` (demo) |
| La restauración dice que LifeOS está en ejecución | Servidor activo en ese puerto | Detén LifeOS (Ctrl+C o cierra su ventana) y reintenta |
| El navegador no muestra notificaciones del sistema | Permiso no concedido o app cerrada | Configuración → Notificaciones → «Pedir permiso»; solo funcionan con la app abierta |

## Actualización y desinstalación

- **Actualizar:** sustituye el código, ejecuta `npm install`, `npm run db:migrate` (aplica migraciones nuevas) y `npm run build`. Haz antes `npm run backup`.
- **Desinstalar:** cierra LifeOS y borra la carpeta `C:\LifeOS`. Si quieres conservar tus datos, guarda antes `data/lifeos.db` o una copia de `backups/`.
