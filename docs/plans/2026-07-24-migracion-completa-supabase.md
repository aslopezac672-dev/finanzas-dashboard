# Plan de implementación: Migración completa de storage a Supabase

## Objetivo

Reemplazar el backend de los 5 stores financieros que hoy viven en JSON local (`config`, `categorías`, `gastos/movimientos`, `cuentas`, `gastos fijos`) por tablas de Supabase, manteniendo **exactamente las mismas firmas de función** en `src/lib/storage.ts` para que `resumen.ts` y las rutas API no necesiten cambios. Se migran también los datos reales existentes del perfil activo.

## Contexto del problema

Ver `docs/specs/2026-07-24-migracion-completa-supabase.md` para el detalle completo. En resumen: el filesystem de Vercel es efímero, así que los JSON en `data/perfiles/<id>/*.json` no persisten de forma confiable en producción. `perfiles` ya vive en Supabase (tabla `perfiles`, cliente en `src/lib/supabase.ts`, service role key server-only) — este plan extiende ese mismo patrón a los 5 stores restantes.

Código relevante hoy:
- `src/lib/storage.ts`: contiene la infraestructura genérica de JSON (`leerJSON`/`escribirJSON`/`actualizarJSON`/`conBloqueo`, cola de bloqueo por archivo) y las funciones por dominio (`leerConfig`/`actualizarConfig`, `leerCategorias`/`actualizarCategorias`, `leerGastos`/`guardarGastos`/`fusionarGastos`, `leerCuentas`/`guardarCuentas`/`actualizarCuentas`, `leerGastosFijos`/`guardarGastosFijos`/`actualizarGastosFijos`).
- `src/lib/resumen.ts` y las rutas `/api/finanzas`, `/api/categorias`, `/api/cuentas`, `/api/gastos-fijos`, `/api/gastos-manuales`, `/api/gmail/sync` llaman a esas funciones por nombre — **no deben requerir cambios** si las firmas se mantienen.
- `src/lib/supabase.ts`: cliente server-only con `Database` type que hoy solo declara la tabla `perfiles`.
- Datos reales a migrar: `data/perfiles/654e14b9-a334-46d5-a767-2bb596b543f4/config.json` tiene un mes cargado (`2026-07`: ingreso 3.200.000, ahorroPct 19, inversionPct 5); `categorias.json`, `cuentas.json` y `gastos.json` están vacíos para ese perfil.

## El spec de referencia

`docs/specs/2026-07-24-migracion-completa-supabase.md` (aprobado).

**Alcance v1 (resumen):** migrar config/categorías/gastos/cuentas/gastos-fijos a Supabase, sin RLS, solo server-side con service role key, sin cambiar la lógica de negocio ni el login. Se migran los datos reales existentes del perfil activo. Fuera de alcance: RLS, versionado/histórico adicional, tocar `perfiles`, o migrar el perfil huérfano viejo.

**Comportamiento esperado (resumen):** el dashboard se ve y calcula exactamente igual; los cambios que el usuario guarda persisten en Supabase y sobreviven a redeploys de Vercel; la ingesta de correos escribe directo a Supabase.

## Tareas

### 1. Esquema SQL de las tablas nuevas
**Archivo:** `supabase/schema.sql` (agregar al final) + ejecutar en el proyecto real de Supabase.

```sql
create table if not exists config_mensual (
  perfil_id uuid not null,
  mes text not null, -- "YYYY-MM"
  ingreso bigint not null default 0,
  inversion_definida bigint not null default 0,
  ahorro_pct integer not null default 10,
  inversion_pct integer not null default 10,
  presupuesto bigint not null default 0,
  primary key (perfil_id, mes)
);

create table if not exists categorias (
  id text primary key,
  perfil_id uuid not null,
  tipo text not null check (tipo in ('inversion', 'ahorro')),
  etiqueta text not null,
  monto bigint not null,
  fecha date not null
);
create index if not exists categorias_perfil_idx on categorias (perfil_id);

create table if not exists movimientos (
  id text primary key,
  perfil_id uuid not null,
  fuente text not null,
  rol text not null,
  monto bigint not null,
  descripcion text,
  fecha date not null
);
create index if not exists movimientos_perfil_idx on movimientos (perfil_id);

create table if not exists cuentas (
  perfil_id uuid not null,
  tipo text not null check (tipo in ('ahorro', 'inversion')),
  nombre text not null,
  saldo_base bigint not null default 0,
  actualizado_en timestamptz not null default now(),
  primary key (perfil_id, tipo)
);

create table if not exists gastos_fijos (
  id text primary key,
  perfil_id uuid not null,
  nombre text not null,
  monto bigint not null,
  creado_en timestamptz not null default now()
);
create index if not exists gastos_fijos_perfil_idx on gastos_fijos (perfil_id);
```

- Actualizar el comentario de cabecera de `supabase/schema.sql` (ya no dice "solo perfiles").
- Ejecutar este SQL en el proyecto real (vía la herramienta de migración de Supabase disponible, o el SQL Editor del dashboard).

**Depende de:** nada (primer paso).
**Verificación:** listar las tablas del proyecto y confirmar que las 5 existen con las columnas esperadas.

### 2. Tipos del cliente de Supabase
**Archivo:** `src/lib/supabase.ts`

- Agregar tipos de fila `FilaConfigMensual`, `FilaCategoria`, `FilaMovimiento`, `FilaCuenta`, `FilaGastoFijo` (mismo patrón que `FilaPerfil`: `type` plano, snake_case igual que las columnas).
- Extender el `Database["public"]["Tables"]` con las 5 tablas nuevas (`Row`/`Insert`/`Update`/`Relationships: []`).

**Depende de:** Tarea 1 (necesita saber las columnas exactas).
**Verificación:** `tsc`/`next build` sin errores de tipos en este archivo.

### 3. Reescribir las funciones de storage.ts por Supabase
**Archivo:** `src/lib/storage.ts`

Mantener exactamente los mismos nombres y firmas exportadas; cambiar el cuerpo de cada una:

- **Config** (`leerConfig`, `guardarConfig`, `actualizarConfig`):
  - `leerConfig(perfilId)`: `select * from config_mensual where perfil_id = perfilId`, arma `{ meses: { [mes]: {...} } }`.
  - `guardarConfig`/`actualizarConfig`: como `mutar` nunca borra un mes (solo agrega/actualiza, ver `/api/finanzas`), el resultado se persiste con `upsert` (conflict en `perfil_id, mes`) de cada entrada de `nuevo.meses` — no hace falta borrar filas viejas.
- **Categorías** (`leerCategorias`, `guardarCategorias`, `actualizarCategorias`):
  - `leerCategorias`: `select * from categorias where perfil_id = perfilId`, separa por `tipo`.
  - `actualizarCategorias`: dado que `mutar` puede agregar o quitar entradas del array, se persiste con "borrar todas las filas de ese perfil + insertar las del array resultante" (mismo criterio de "sobreescribir el archivo completo" que ya existe hoy con JSON). Volumen de datos siempre pequeño (categorías manuales), sin problema de rendimiento.
- **Movimientos/gastos** (`leerGastos`, `guardarGastos`, `fusionarGastos`):
  - `leerGastos`: `select * from movimientos where perfil_id = perfilId`.
  - `guardarGastos`: mismo criterio "borrar todo + insertar todo" (queda para uso del script de migración, no se llama desde ninguna ruta hoy).
  - `fusionarGastos`: en vez de reescribir todo, selecciona los `id` ya existentes para ese perfil, filtra `nuevos` a los que no estén, e inserta solo esas filas nuevas (igual semántica de dedupe que hoy, pero sin reescribir toda la tabla en cada sync de correos).
- **Cuentas** (`leerCuentas`, `guardarCuentas`, `actualizarCuentas`):
  - `leerCuentas`: `select * from cuentas where perfil_id = perfilId`.
  - `actualizarCuentas`: como máximo hay una fila por `(perfil_id, tipo)`, se persiste con `upsert` (conflict en `perfil_id, tipo`) de cada cuenta en `nuevo.cuentas` — no hace falta borrar.
- **Gastos fijos** (`leerGastosFijos`, `guardarGastosFijos`, `actualizarGastosFijos`):
  - Mismo criterio que categorías: `actualizarGastosFijos` borra todas las filas de ese perfil + inserta las del array resultante.
- Quitar la infraestructura genérica de JSON que queda sin uso: `leerJSON`, `escribirJSON`, `actualizarJSON`, `leerJSONSinBloqueo`, `escribirJSONSinBloqueo`, `conBloqueo`, `colasPorArchivo`, `ARCHIVOS`, los objetos `*_DEFAULT`, y el import de `fs`/`path` si ya no se usan (`perfilDir` también queda sin uso — confirmar antes de borrar, ya que no se necesita una carpeta por perfil si no hay más archivos locales).

**Depende de:** Tareas 1 y 2.
**Verificación:** `next build` sin errores; probar cada función manualmente (ver Tarea 7).

### 4. Script de migración de los datos existentes
**Archivo nuevo:** `scripts/migrar-datos-supabase.mjs`

- Lee los 4 JSON del perfil real (`data/perfiles/654e14b9-a334-46d5-a767-2bb596b543f4/{config,categorias,gastos,cuentas}.json` — `gastos-fijos.json` no existe todavía para este perfil, se omite si no está) directamente del filesystem (sin pasar por `storage.ts`, ya que ese módulo dejará de leer JSON).
- Inserta cada uno en su tabla nueva de Supabase usando el mismo cliente (`SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` de `.env.local`, vía `@supabase/supabase-js` directo, mismo patrón que `src/lib/supabase.ts` pero como script standalone).
- Uso: `node scripts/migrar-datos-supabase.mjs <perfilId>` (mismo estilo que `scripts/ingesta-davivienda.mjs`).
- Se corre una sola vez, a mano, para el perfil real.

**Depende de:** Tareas 1 y 2 (las tablas y tipos deben existir).
**Verificación:** después de correrlo, consultar las tablas en Supabase y confirmar que el mes `2026-07` con ingreso 3.200.000 quedó en `config_mensual` para ese `perfil_id`.

### 5. Actualizar el pipeline de ingesta de Davivienda
**Archivo:** `scripts/ingesta-davivienda.mjs`

- Cambiar el destino final de escritura: en vez de leer/escribir `data/perfiles/<perfilId>/gastos.json`, insertar los movimientos nuevos (deduplicados por `id`, mismo criterio que hoy) directamente en la tabla `movimientos` de Supabase, usando el mismo cliente standalone de la Tarea 4.
- El parseo de correos (`extraerDavivienda`, `parseMontoDavivienda`) no cambia — solo el destino de la escritura final.

**Depende de:** Tareas 1, 2 y 3 (la tabla `movimientos` y el criterio de dedupe ya definidos).
**Verificación:** correr el script con un correo de prueba y confirmar que el movimiento aparece en la tabla `movimientos` de Supabase, sin duplicarse si se corre dos veces con el mismo correo.

### 6. Actualizar documentación
**Archivos:** `CLAUDE.md`, `supabase/schema.sql` (encabezado), `docs/specs/2026-07-12-migracion-supabase.md` (nota opcional indicando que esta iteración quedó completada por el spec nuevo).

- Reflejar en el "Estado del proyecto" de `CLAUDE.md` que todos los datos financieros ahora viven en Supabase, no solo `perfiles`.

**Depende de:** Tareas 1-5 completas.
**Verificación:** lectura manual, sin impacto en runtime.

### 7. Verificación end-to-end
- `npm run build` sin errores de TypeScript.
- Con una sesión válida (real o de prueba, según disponibilidad de Supabase):
  1. Ver el Panel y confirmar que el ingreso/config de julio 2026 migrado se ve igual que antes (ingreso $3.200.000, 19%/5%).
  2. Agregar/editar/borrar un gasto fijo → confirmar que persiste (recargar la página y seguir viéndolo).
  3. Crear una cuenta de ahorro o inversión → confirmar que persiste.
  4. Agregar una categoría manual (si aplica alguna pantalla que la use) → confirmar que persiste.
  5. Simular una ingesta de Davivienda (correr el script actualizado) → confirmar que el movimiento aparece en el dashboard sin duplicarse en una segunda corrida.
- Confirmar en el dashboard de Supabase (o vía `list_tables`/`execute_sql`) que las 5 tablas tienen los datos esperados.
