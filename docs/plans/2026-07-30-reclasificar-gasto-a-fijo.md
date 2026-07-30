# Plan de implementación: Reclasificar gasto detectado como gasto fijo

## Objetivo

Agregar una acción "Marcar como gasto fijo" por movimiento en "Movimientos", que borra el movimiento de la tabla `movimientos` y crea (o reutiliza) un gasto fijo con su nombre/valor. Además, modificar `fusionarGastos` para que futuras detecciones (Gmail o "Importar extracto") descarten automáticamente cualquier gasto cuya descripción coincida con un gasto fijo ya existente del perfil.

## Contexto del problema

Ver `docs/specs/2026-07-30-reclasificar-gasto-a-fijo.md`. Código relevante hoy:

- `src/lib/storage.ts`: `fusionarGastos(perfilId, nuevos)` ya dedupe por `id` contra los movimientos existentes antes de insertar — hay que agregarle un segundo filtro por descripción contra `gastos_fijos`.
- `src/lib/storage.ts`: ya existen `leerGastosFijos`/`actualizarGastosFijos` para el CRUD de gastos fijos (patrón a reutilizar para "crear o reutilizar si ya existe").
- `src/components/MovimientosPorCategoria.tsx`: client component, ya recibe `gastos: Movimiento[]` como prop desde `src/app/(app)/movimientos/page.tsx` (server component). Hoy solo muestra, sin acciones por fila — hay que agregar el botón ahí.
- `src/app/api/gastos-manuales/route.ts` y `src/app/api/gmail/sync/route.ts`: ambos llaman `fusionarGastos` — al arreglarlo ahí, los dos flujos quedan cubiertos sin tocar las rutas.
- Patrón de componente ya usado en `ConexionGmail.tsx`: acción async + `router.refresh()` al terminar, sin duplicar estado del resumen en el cliente — mismo criterio para esta UI nueva.

## El spec de referencia

`docs/specs/2026-07-30-reclasificar-gasto-a-fijo.md` (aprobado).

**Alcance v1 (resumen):** botón "Marcar como gasto fijo" por movimiento en Movimientos; borra el movimiento y crea/reutiliza el gasto fijo; futuras detecciones con descripción coincidente (case-insensitive, exacta) se descartan automáticamente vía `fusionarGastos`. Fuera de alcance: deshacer, editar+reclasificar a la vez, matching difuso.

**Comportamiento esperado (resumen):** la reclasificación es inmediata y recalcula los totales; la prevención de duplicados es automática y no requiere acción del usuario.

## Tareas

### 1. Funciones nuevas en `storage.ts`
**Archivo:** `src/lib/storage.ts`

- `buscarMovimientoPorId(perfilId: string, id: string): Promise<Movimiento | null>` — `select * from movimientos where perfil_id = perfilId and id = id`, usando `maybeSingle()`.
- `borrarMovimiento(perfilId: string, id: string): Promise<void>` — `delete from movimientos where perfil_id = perfilId and id = id`.
- `asegurarGastoFijo(perfilId: string, nombre: string, monto: number): Promise<GastoFijo>` — busca en `leerGastosFijos(perfilId)` un gasto fijo cuyo `nombre` coincida con `nombre` ignorando mayúsculas/minúsculas (`.trim().toLowerCase()`); si existe, lo devuelve tal cual (sin tocar su monto); si no existe, crea uno nuevo (mismo patrón de `id`/`creadoEn` que ya usa `POST /api/gastos-fijos`) vía `actualizarGastosFijos`.

**Depende de:** nada (usa infraestructura ya existente).
**Verificación:** `next build` sin errores; probar cada función de forma aislada (o directo en el paso 3).

### 2. Filtro anti-duplicados en `fusionarGastos`
**Archivo:** `src/lib/storage.ts`

- Antes de insertar los movimientos nuevos (después del filtro por `id` ya existente), traer `leerGastosFijos(perfilId)` y armar un `Set` de nombres normalizados (`trim().toLowerCase()`).
- Filtrar `aAgregar` para excluir cualquier movimiento cuya `descripcion` normalizada esté en ese set.
- El conteo que devuelve la función (`agregados`) debe reflejar solo lo que realmente se insertó (los descartados por match de gasto fijo no cuentan como agregados, pero tampoco como error — se ignoran en silencio, igual que un correo sin match).

**Depende de:** Tarea 1 (usa `leerGastosFijos`, ya existente, no hace falta nada nuevo de la tarea 1 en realidad — puede ir en paralelo).
**Verificación:** con un gasto fijo ya creado (ej. "ANTHROPIC* CLAUDE SUB"), correr `fusionarGastos` con un movimiento nuevo con esa misma descripción (distinto `id`) y confirmar que no se inserta.

### 3. Ruta API `/api/movimientos/marcar-fijo`
**Archivo nuevo:** `src/app/api/movimientos/marcar-fijo/route.ts`

- `POST` — body `{ id: string }`.
  - Verificar sesión (401 si no hay).
  - `buscarMovimientoPorId(sesion.perfilId, id)`; si no existe, 404 `"Movimiento no encontrado"`.
  - `asegurarGastoFijo(sesion.perfilId, movimiento.descripcion || "Gasto fijo", movimiento.monto)`.
  - `borrarMovimiento(sesion.perfilId, id)`.
  - Responder `{ ok: true, resumen: await calcularResumen(sesion.perfilId) }` (mismo patrón que el resto de las rutas).

**Depende de:** Tarea 1.
**Verificación:** con un movimiento real, `POST` a esta ruta y confirmar que desaparece de `movimientos` y aparece en `gastos_fijos`.

### 4. UI: botón en `MovimientosPorCategoria.tsx`
**Archivo:** `src/components/MovimientosPorCategoria.tsx`

- Agregar un botón "Marcar como gasto fijo" en cada `<li>` de movimiento individual (junto al monto).
- Estado local: `procesandoId: string | null` (qué movimiento está en curso) y `error: string | null`.
- `onClick`: `fetch("/api/movimientos/marcar-fijo", { method: "POST", body: JSON.stringify({ id: m.id }) })`; si `res.ok`, `router.refresh()` (importado de `next/navigation`, mismo patrón que `ConexionGmail.tsx`); si falla, mostrar el error con el componente `Alert` ya existente (`src/components/ui/Alert.tsx`).
- Deshabilitar el botón de esa fila mientras `procesandoId === m.id`.

**Depende de:** Tarea 3.
**Verificación:** en el navegador, marcar un movimiento real como fijo, confirmar que desaparece de la lista y de "Gastos por categoría", y que aparece en la tarjeta "Gastos fijos" del Panel al volver ahí.

### 5. Verificación end-to-end
- `npm run build` sin errores de TypeScript.
- Con datos reales (los que ya trajo la sincronización de Gmail):
  1. Marcar "ANTHROPIC* CLAUDE SUB" (o cualquier suscripción real) como gasto fijo → desaparece de Movimientos, aparece en Gastos fijos con el mismo monto.
  2. Confirmar en Supabase que la fila de `movimientos` ya no existe y que `gastos_fijos` tiene la nueva.
  3. Simular una sincronización nueva (o correr el script de ingesta) con un movimiento de la misma descripción pero otro `id` → confirmar que `fusionarGastos` lo descarta (no aparece en Movimientos, no se duplica el total).
  4. Marcar un segundo movimiento con una descripción que ya coincide con un gasto fijo existente (creado a mano, no por esta vía) → confirmar que no se crea un gasto fijo duplicado, solo se borra el movimiento.
