# Migración de storage a Supabase (perfiles)

## Objetivo

Reemplazar la parte de `src/lib/storage.ts` que maneja **perfiles** (identidad para login/signup) por queries a Supabase (Postgres), usando `@supabase/supabase-js` con la *service role key*, server-side únicamente. Config mensual, categorías y gastos siguen en JSON sin cambios — esta iteración es solo la tabla `perfiles`.

## Contexto del problema

Hoy `src/lib/storage.ts` maneja perfiles con dos archivos: `data/perfiles.json` (lista de cuentas) y una carpeta por perfil (`data/perfiles/<perfilId>/`) para sus datos financieros. Las rutas de auth (`/api/auth/login`, `/api/auth/signup`) usan `buscarPerfilPorEmail`, `buscarPerfilPorId` y `crearPerfil` de `storage.ts`; el resto de la app (config, categorías, gastos) no se toca en esta iteración.

Se reutiliza:
- Los tipos `Perfil`/`PerfilesStore` en `src/lib/types.ts` (no cambian).
- El login propio (`src/lib/auth/session.ts`, `password.ts`, `sesion-actual.ts`) — no se toca.
- Las rutas `/api/auth/login` y `/api/auth/signup` — solo cambia lo que hay *detrás* de las funciones de perfiles en `storage.ts`, no cómo las consumen.
- El resto de `storage.ts` (`leerConfig`, `actualizarConfig`, `leerCategorias`, `actualizarCategorias`, `leerGastos`, `guardarGastos`, `fusionarGastos`) y `scripts/ingesta-davivienda.mjs` — **no se tocan**, siguen usando `fs` sobre `data/perfiles/<perfilId>/*.json`.

Se reemplaza únicamente:
- `leerPerfiles`/`guardarPerfiles`, `buscarPerfilPorEmail`, `buscarPerfilPorId`, `crearPerfil` en `storage.ts` (fs → supabase-js).

Un perfil nuevo sigue necesitando su carpeta local `data/perfiles/<perfilId>/` para que config/categorías/gastos tengan dónde vivir — `crearPerfil` debe seguir generando ese `id` y, aunque ya no "pre-inicialice" los JSON como hoy, el resto de funciones de `storage.ts` (sin cambios) crean esos archivos la primera vez que se leen/escriben, igual que ya hacen con `leerJSON`.

## El spec de referencia

`docs/specs/2026-07-12-migracion-supabase.md`

Resumen del contrato:
- **Alcance v1:** solo `buscarPerfilPorEmail`, `buscarPerfilPorId`, `crearPerfil` (y lo que haga falta de `leerPerfiles`/`guardarPerfiles`) pasan a usar Supabase; acceso solo server-side con service role key; sin RLS; tabla `perfiles` arranca vacía (no se migra el perfil actual de `data/perfiles.json`); `.env.local.example` documenta las variables nuevas.
- **Fuera de v1:** config mensual, categorías y gastos siguen en JSON sin cambios; `scripts/ingesta-davivienda.mjs` no se toca; no se reemplaza el login por Supabase Auth; no hay RLS; no se migra el perfil existente.
- **Comportamiento esperado:** login/signup se comportan igual que hoy (mismo JWT, misma cookie, mismos mensajes de error) pero la búsqueda/creación de perfil ocurre contra Supabase; si faltan las env vars, login/signup fallan con un mensaje claro.

## Lista de tareas

### 1. Instalar `@supabase/supabase-js`
- Agregar la dependencia a `package.json` (`npm install @supabase/supabase-js`).
- **Verificación:** aparece en `dependencies` y `npm install` corre sin errores.

### 2. Definir el esquema SQL y crear la tabla `perfiles` en Supabase
- Escribir el SQL de creación en un archivo nuevo `supabase/schema.sql` (documentado en el repo, se corre a mano en el SQL Editor de Supabase):
  - `perfiles`: `id uuid primary key`, `email text unique not null`, `password_hash text not null`, `creado_en timestamptz not null default now()`.
- Dejar comentado en el mismo archivo que `config_mes`/`categorias`/`gastos` quedan para una iteración futura (no crearlas todavía, para no confundir con tablas vacías sin uso).
- **Depende de:** nada (se puede hacer en paralelo con la tarea 1).
- **Verificación:** la tabla `perfiles` aparece en el Table Editor de Supabase con las columnas esperadas.

### 3. Variables de entorno
- Agregar a `.env.local.example`: `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`, con un comentario indicando que se obtienen en el dashboard de Supabase (Settings → API) y que la service role key nunca debe exponerse al cliente.
- El usuario completa `.env.local` con los valores reales una vez los tenga.
- **Depende de:** nada.
- **Verificación:** `.env.local.example` documenta ambas variables; `.env.local` sigue gitignored.

### 4. Cliente de Supabase server-side
- Crear `src/lib/supabase.ts`: exporta una instancia de `createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)`, marcada `import "server-only"` (igual que `storage.ts`), que lanza un error explícito y legible si falta alguna de las dos env vars (mismo patrón que `obtenerSecret()` en `src/lib/auth/session.ts`).
- **Depende de:** tareas 1 y 3.
- **Verificación:** importar el cliente desde una route handler no rompe el build; si se borra una env var a propósito, el primer acceso a `perfiles` lanza el error claro (no un error críptico de red).

### 5. Reescribir en `storage.ts` las funciones de perfiles
- `buscarPerfilPorEmail(email)`: `select * from perfiles where email = ...` (normalizando a minúsculas como hoy).
- `buscarPerfilPorId(id)`: `select * from perfiles where id = ...`.
- `crearPerfil({ email, passwordHash })`: `insert into perfiles (id, email, password_hash) values (...) returning *` (generar el `id` con `randomUUID()` como hoy). Ya no hace falta "inicializar" config/categorías/gastos en este paso — esas siguen viviendo en `fs` y se crean solas la primera vez que algo las lee/escribe (comportamiento ya existente de `leerJSON`).
- Eliminar `leerPerfiles`/`guardarPerfiles` si, tras revisar, ningún otro módulo los usa fuera de las tres funciones anteriores.
- El resto de `storage.ts` (config, categorías, gastos) **no se toca** en esta tarea.
- **Depende de:** tareas 2 y 4.
- **Verificación:** signup crea una fila nueva en `perfiles` (Supabase) y también la carpeta `data/perfiles/<id>/` local (por el uso normal del resto de `storage.ts`); login encuentra el perfil por email en Supabase y el hash valida correctamente.

### 6. Prueba end-to-end manual
- Signup de un perfil de prueba (nuevo correo) → confirmar en el Table Editor de Supabase que aparece la fila en `perfiles` → login con ese mismo correo/contraseña → confirmar que el dashboard carga (con datos vacíos, ya que config/categorías/gastos siguen en JSON y son nuevos) → logout → intentar login con contraseña incorrecta y confirmar el mensaje de error genérico.
- Confirmar que **tu perfil actual** (el que ya existe en `data/perfiles.json`, con los gastos de julio) ya no puede loguearse hasta que lo vuelvas a crear vía signup contra Supabase (comportamiento esperado según el spec).
- **Depende de:** todas las anteriores.
- **Verificación:** los pasos anteriores funcionan de punta a punta sin errores en consola.

## Fuera de alcance de este plan (a futuro)

Config mensual, categorías, gastos y el script de ingesta de Davivienda se quedan en JSON por ahora. Si más adelante se decide migrarlos, es un plan aparte que reutiliza el mismo cliente de `src/lib/supabase.ts` creado en la tarea 4.
