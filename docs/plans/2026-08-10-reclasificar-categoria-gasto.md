# Plan: reclasificar la categoría de un gasto detectado

## Objetivo

Agregar una acción en "Movimientos" para corregir la categoría de un gasto, con dos columnas nuevas (`categoria`, `categoria_emoji`) en la tabla `movimientos` de Supabase, un endpoint que persiste la corrección con dedupe de nombre, y una resolución en memoria en `agruparGastosPorCategoria` que hace que la corrección se "recuerde" automáticamente para todo gasto (pasado o futuro) con la misma descripción — sin tocar el pipeline de sincronización de Gmail ni crear tablas nuevas.

## Contexto del problema

Hoy la categoría de un gasto es 100% derivada: `categoriaDeComercio` (`src/lib/categorias-gasto.ts`) aplica un heurístico regex sobre `descripcion` cada vez que se agrupa, y `agruparGastosPorCategoria` la usa tanto en `GastosPorCategoria.tsx` (Panel) como en `MovimientosPorCategoria.tsx` (Movimientos) — no hay ningún dato persistido, así que no hay forma de corregir un comercio mal clasificado. El precedente más cercano en UX/código es "Marcar como gasto fijo" (`src/app/api/movimientos/marcar-fijo/route.ts` + botón en `MovimientosPorCategoria.tsx`), que sirve de patrón para el endpoint y la interacción, aunque ese feature saca el gasto de "Movimientos" — este no: el gasto sigue siendo variable, solo cambia su categoría.

`Movimiento` (`src/lib/types.ts`) hoy no tiene ningún campo de categoría; se agrega como opcional para no romper nada de lo existente (sync de Gmail, importación manual, gastos fijos siguen sin tocarse).

## El spec de referencia

`docs/specs/2026-08-10-reclasificar-categoria-gasto.md` (aprobado).

**Alcance v1:** acción para corregir categoría en cada gasto de "Movimientos"; dropdown con las 6 categorías actuales + crear una nueva (nombre + emoji opcional); la corrección se recuerda por descripción exacta (case-insensitive), aplicando a gastos ya existentes y a los que se detecten después (sync manual o cron); afecta "Movimientos" y "Gastos por categoría" del Panel; nombres de categoría duplicados (case-insensitive) se reutilizan, no se duplican.

**Fuera de v1:** editar/borrar categorías creadas, deshacer, match difuso de comercio, cambios al heurístico por defecto, gastos fijos y ahorro/inversión no se tocan.

## Lista de tareas a implementar con detalles

### 1. Migración: columnas `categoria` y `categoria_emoji` en `movimientos`
- Vía Supabase MCP (`apply_migration`): `alter table movimientos add column if not exists categoria text; alter table movimientos add column if not exists categoria_emoji text;`
- Actualizar `supabase/schema.sql` (la definición `create table if not exists movimientos (...)`) agregando ambas columnas, para que el archivo siga siendo la fuente de verdad del schema.
- Sin dependencias — es la base de todo lo demás.
- Verificación: `list_tables` (Supabase MCP) muestra las columnas nuevas en `movimientos`; filas existentes quedan con ambas en `NULL` (ningún gasto pierde su categoría heurística actual).

### 2. Tipos: reflejar las columnas nuevas
- `src/lib/supabase.ts`: en `FilaMovimiento` (línea ~40), agregar `categoria: string | null; categoria_emoji: string | null;`.
- `src/lib/types.ts`: en `Movimiento` (línea ~14), agregar `categoria?: string; categoriaEmoji?: string;` con un comentario corto de que es la corrección manual (si falta, se usa el heurístico).
- Depende de: tarea 1 (para que el nombre de columna sea real, aunque en sí es un cambio de TypeScript puro).
- Verificación: `npx tsc --noEmit` sigue limpio (se re-verifica al final junto con las tareas 3-4, que son las que realmente consumen estos tipos).

### 3. Storage: leer/escribir la categoría de un movimiento
- `src/lib/storage.ts`:
  - `filaAMovimiento` (línea ~196): mapear `categoria: fila.categoria ?? undefined, categoriaEmoji: fila.categoria_emoji ?? undefined`.
  - `movimientoAFila` (línea ~207): mapear `categoria: m.categoria ?? null, categoria_emoji: m.categoriaEmoji ?? null`.
  - Nueva función `actualizarCategoriaMovimiento(perfilId: string, id: string, categoria: string, categoriaEmoji: string): Promise<void>` — `UPDATE movimientos SET categoria=?, categoria_emoji=? WHERE perfil_id=? AND id=?` (mismo estilo que `borrarMovimiento`).
  - Nueva función `listarCategoriasPersonalizadas(perfilId: string): Promise<{ nombre: string; emoji: string }[]>` — `SELECT DISTINCT categoria, categoria_emoji FROM movimientos WHERE perfil_id=? AND categoria IS NOT NULL`, con un de-dupe final en memoria por `nombre.toLowerCase()` (por si alguna fila vieja quedara con el mismo nombre y distinto emoji).
- Depende de: tareas 1 y 2.
- Verificación: probar `actualizarCategoriaMovimiento` y `listarCategoriasPersonalizadas` indirectamente a través del endpoint de la tarea 5 (no hace falta un test aislado).

### 4. Resolución de categoría efectiva en la agrupación
- `src/lib/categorias-gasto.ts`:
  - Exportar `CATEGORIAS_BASE: CategoriaGasto[]` — la lista deduplicada por `nombre` de las categorías del heurístico actual (Transporte, Restaurantes, Mercado, Suscripciones, Ropa, Otros), para que la UI (tarea 7) y el endpoint (tarea 5) tengan una única fuente de verdad de "categorías incorporadas".
  - Modificar `agruparGastosPorCategoria(gastos)`: antes de agrupar, construir `mapaCorregidas: Map<string, CategoriaGasto>` a partir de todos los `gastos` que ya tengan `categoria` (clave = `descripcion.trim().toLowerCase()`, valor = `{ nombre: categoria, emoji: categoriaEmoji ?? "🏷️" }`). Para cada gasto, la categoría efectiva pasa a ser: `1) su propio categoria/categoriaEmoji` → `2) mapaCorregidas.get(descripcion normalizada)` → `3) categoriaDeComercio(descripcion)` (el heurístico de siempre, sin cambios).
  - `categoriaDeComercio` se mantiene igual (sigue siendo el fallback final).
- Depende de: tarea 2 (tipos).
- Verificación: con datos de prueba, un gasto sin `categoria` se sigue agrupando como hoy (regresión); un gasto con `categoria` seteada se agrupa en la nueva categoría; otro gasto sin `categoria` propia pero con la misma `descripcion` que uno corregido cae también en la categoría corregida.

### 5. Endpoint: `POST /api/movimientos/categorizar`
- Nuevo archivo `src/app/api/movimientos/categorizar/route.ts`, mismo esqueleto que `marcar-fijo/route.ts` (auth con `sesionActual`, parseo de body, 401/400/404 explícitos).
- Body: `{ id: string; categoria: string; categoriaEmoji?: string }`.
- Lógica:
  1. Validar `id` y `categoria` (trim no vacío) → 400 si falta alguno.
  2. `buscarMovimientoPorId(perfilId, id)` → 404 si no existe (cubre el caso "gasto ya borrado por otra pestaña").
  3. Resolver la categoría canónica (dedupe case-insensitive), en este orden:
     - Si `categoria` (trim, lowercase) matchea el `nombre` de alguna de `CATEGORIAS_BASE` → usar ese `{nombre, emoji}` tal cual (se ignora cualquier `categoriaEmoji` que haya mandado el cliente).
     - Si no, buscar en `listarCategoriasPersonalizadas(perfilId)` por `nombre` (case-insensitive) → si existe, reusar ese `{nombre, emoji}` ya guardado (se ignora el emoji nuevo).
     - Si no matchea ninguna de las dos, es una categoría nueva: `nombre = categoria.trim()`, `emoji = (categoriaEmoji ?? "").trim() || "🏷️"`.
  4. `actualizarCategoriaMovimiento(perfilId, id, nombreCanonico, emojiCanonico)`.
  5. `calcularResumen(perfilId)` y devolver `{ ok: true, resumen }` (mismo shape de respuesta que `marcar-fijo`).
- Depende de: tareas 3 y 4 (usa `CATEGORIAS_BASE`, `listarCategoriasPersonalizadas`, `actualizarCategoriaMovimiento`).
- Verificación: con el server corriendo, un `fetch`/curl autenticado — corregir un gasto a "Salud" (categoría nueva) y confirmar 200 + resumen actualizado; volver a mandar "salud" (minúsculas) para otro gasto y confirmar que reusa el mismo emoji en vez de crear una entrada nueva; mandar `id` inexistente → 404; mandar `categoria` vacío → 400.

### 6. Pasar las categorías personalizadas a la página de Movimientos
- `src/app/(app)/movimientos/page.tsx`: además de `calcularResumen`, llamar `listarCategoriasPersonalizadas(sesion.perfilId)` (en paralelo con `Promise.all`, mismo patrón que ya usa `cuentas/page.tsx` con `clienteAutenticado`) y pasarlo como prop `categoriasPersonalizadas` a `<MovimientosPorCategoria />`.
- Depende de: tarea 3.
- Verificación: build/typecheck; visualmente se confirma en la tarea 7 (el selector debe mostrar las categorías ya creadas antes, no solo las 6 base).

### 7. UI: selector de categoría en `MovimientosPorCategoria.tsx`
- Nueva prop `categoriasPersonalizadas: { nombre: string; emoji: string }[]`.
- Junto al botón "Marcar como gasto fijo" de cada movimiento, agregar la acción de corregir categoría:
  - Un `<select>` con `CATEGORIAS_BASE` (importado de `categorias-gasto.ts`) + `categoriasPersonalizadas` (sin duplicar por nombre, case-insensitive) + una opción final `"+ Nueva categoría…"`.
  - Elegir una categoría existente dispara de inmediato `POST /api/movimientos/categorizar` con `{ id, categoria: nombreElegido }` (sin emoji — el servidor ya lo resuelve).
  - Elegir `"+ Nueva categoría…"` revela un input de texto (nombre, requerido) + input opcional de emoji, con un botón para confirmar que dispara el mismo POST con `{ id, categoria, categoriaEmoji }`.
  - Mismo patrón de estado que `marcarComoFijo` (`procesandoId`, `error` con `Alert`), y `router.refresh()` al terminar con éxito para que "Movimientos" y el Panel reflejen el cambio.
- Depende de: tareas 5 y 6.
- Verificación: en el navegador — corregir la categoría de un gasto y ver que se mueve de sección al instante; otro gasto con la misma descripción también cambia de categoría al refrescar; crear una categoría nueva y confirmar que queda disponible en el selector de los demás gastos; volver al Panel y confirmar que "Gastos por categoría" también quedó actualizado.

### 8. Verificación end-to-end
- Usar el flujo de `verify-after-changes`: levantar el dev server y probar en el navegador contra el spec — corregir una categoría existente, crear una categoría nueva, repetir un nombre de categoría ya usado (no debe duplicarse), un gasto sin descripción (se corrige pero no se propaga a otros), y confirmar que dos comercios con nombres parecidos pero no idénticos no se mezclan.
- Depende de: todas las anteriores.
