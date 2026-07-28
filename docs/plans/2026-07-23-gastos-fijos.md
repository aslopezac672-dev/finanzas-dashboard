# Plan de implementación: Gastos fijos

## Objetivo

Agregar un nuevo store de datos "gastos fijos" (nombre + monto, sin fecha) que se suma automáticamente a `gastosDelMes` en cada cálculo del resumen mensual, más una tarjeta en el Panel para crear, editar el valor y borrar esos gastos fijos — siguiendo el mismo patrón ya usado para "cuentas" (ahorro/inversión: `storage.ts` → `resumen.ts` → API route → componente con `resumen`/`onResumen`).

## Contexto del problema

Ver `docs/specs/2026-07-23-gastos-fijos.md` para el detalle completo. En resumen: hoy `gastosDelMes` (en `calcularResumen`, `src/lib/resumen.ts`) solo suma los `Movimiento[]` con `rol === "gasto"` del mes en curso (correos + "Importar extracto"). No existe ningún concepto de gasto recurrente. Este feature agrega un segundo store, `gastos-fijos.json` (mismo patrón de archivo por perfil que `cuentas.json`/`categorias.json` en `src/lib/storage.ts`), cuyo total se suma a `gastosDelMes` sin filtrar por fecha (un gasto fijo cuenta en cualquier mes mientras exista).

Patrones existentes a reutilizar tal cual:
- `src/lib/storage.ts`: función `actualizarJSON` con cola de bloqueo por archivo (evita escrituras concurrentes perdidas) — mismo patrón que `actualizarCuentas`/`actualizarCategorias`.
- `src/app/api/cuentas/route.ts`: la API devuelve el dato recalculado completo (`cuentas`) en vez de solo el objeto creado — para "gastos fijos" el equivalente es devolver el `ResumenMensual` recalculado (`resumen`), igual que hace `/api/finanzas`.
- Componentes `CuentaTipoView.tsx` / `GastoPorCuenta.tsx`: reciben `resumen` + `onResumen` como props y llaman `fetch` + `onResumen(data.resumen)` al guardar — mismo patrón para el nuevo componente.
- `src/components/ui/{Button,Input,Alert,Card}.tsx`: ya existen (del reskin Finance Aid), se reutilizan tal cual para el formulario y los mensajes de error.

## El spec de referencia

`docs/specs/2026-07-23-gastos-fijos.md` (aprobado).

**Alcance v1 (resumen):** tarjeta "Gastos fijos" en el Panel con formulario de alta (nombre + monto), lista de gastos fijos con editar valor / borrar, y el total sumado a `gastosDelMes` (afecta "Plata restante" y % gastado). Sin historial por mes, sin categorización, sin mezclarse con "Gastos por categoría"/"Movimientos".

**Comportamiento esperado (resumen):** crear/editar/borrar actualiza el cálculo al instante (mismo mes y futuros, porque no hay noción de mes en el gasto fijo — existe o no existe).

## Tareas

### 1. Tipos de dominio
**Archivo:** `src/lib/types.ts`

- Agregar:
  ```ts
  export interface GastoFijo {
    id: string;
    nombre: string;
    monto: number;
    creadoEn: string; // ISO
  }

  export interface GastosFijosStore {
    gastosFijos: GastoFijo[];
  }
  ```
- Extender `ResumenMensual` con `gastosFijos: GastoFijo[]` (junto a los ya existentes `gastos`, `inversiones`, `ahorros`).

**Verificación:** `tsc`/`next build` no debería fallar todavía (nada más los referencia aún).

### 2. Capa de almacenamiento
**Archivo:** `src/lib/storage.ts`

- Agregar a `ARCHIVOS`: `gastosFijos: "gastos-fijos.json"`.
- Agregar semilla `GASTOS_FIJOS_DEFAULT: GastosFijosStore = { gastosFijos: [] }`.
- Agregar funciones (mismo patrón que `leerCuentas`/`guardarCuentas`/`actualizarCuentas`):
  ```ts
  export function leerGastosFijos(perfilId: string) { ... }
  export function guardarGastosFijos(perfilId: string, store: GastosFijosStore) { ... }
  export function actualizarGastosFijos(perfilId: string, mutar: (actual: GastosFijosStore) => GastosFijosStore): Promise<GastosFijosStore> { ... }
  ```

**Depende de:** Tarea 1 (tipos).
**Verificación:** revisar que sigue el mismo formato de las funciones de `cuentas` línea por línea (nombre de archivo, default, bloqueo por cola).

### 3. Cálculo del resumen mensual
**Archivo:** `src/lib/resumen.ts`

- En `calcularResumen`:
  - Agregar `leerGastosFijos(perfilId)` al `Promise.all` inicial (junto a config/categorias/gastos).
  - Calcular `totalGastosFijos = suma(gastosFijos.gastosFijos.map(g => g.monto))`.
  - Cambiar `gastosDelMes` para que sea `suma(gastos.map(...)) + totalGastosFijos` (la variable `restante` ya se calcula a partir de `gastosDelMes`, así que no hace falta tocar esa fórmula).
  - Incluir `gastosFijos: gastosFijos.gastosFijos` en el objeto que retorna la función.

**Depende de:** Tareas 1 y 2.
**Verificación:** con un gasto fijo cargado (aunque sea insertado a mano en el JSON para probar), `gastosDelMes` y `restante` del resumen deben reflejar la suma; sin gastos fijos, el comportamiento debe ser idéntico al actual (regresión cero).

### 4. Ruta de API
**Archivo nuevo:** `src/app/api/gastos-fijos/route.ts`

- `POST` — crear un gasto fijo. Body `{ nombre, monto }`.
  - Validar sesión (`sesionActual()`, 401 si no hay).
  - Validar `nombre` no vacío (trim) → 400 `"El nombre es requerido"`.
  - Validar `monto` numérico y > 0 (`Number.isFinite(monto) && monto > 0`) → 400 `"El valor debe ser un número mayor a 0"`.
  - Crear `{ id: `fijo-${Date.now()}`, nombre, monto: Math.round(monto), creadoEn: new Date().toISOString() }`, push a `gastosFijos` vía `actualizarGastosFijos`.
  - Responder `{ ok: true, resumen: await calcularResumen(sesion.perfilId) }`.
- `PATCH` — editar el valor de un gasto fijo existente. Body `{ id, monto }`.
  - Mismas validaciones de sesión y `monto`.
  - Si el `id` no existe en la lista → 404 `"Gasto fijo no encontrado"`.
  - Actualiza solo el campo `monto` del gasto fijo con ese `id` (el nombre no se edita, según el spec).
  - Responder `{ ok: true, resumen }` igual que POST.
- `DELETE` — borrar. Body `{ id }`.
  - Filtra el array quitando ese `id` (si no existía, no es error — es idempotente, igual que `DELETE /api/categorias`).
  - Responder `{ ok: true, resumen }`.

**Depende de:** Tareas 1, 2 y 3.
**Verificación:** probar con `curl`/Thunder Client (o directo desde el navegador ya logueado) los 3 métodos y confirmar que `resumen.gastosDelMes` cambia como corresponde en cada uno.

### 5. Componente de la tarjeta
**Archivo nuevo:** `src/components/GastosFijos.tsx`

- Recibe `{ resumen, onResumen }: { resumen: ResumenMensual; onResumen: (r: ResumenMensual) => void }` (mismo contrato que `GastoPorCuenta`/`RepartirIngreso`).
- Estructura (usando `Card`, `Input`, `Button`, `Alert` de `src/components/ui/`):
  - Header: título "Gastos fijos" + subtítulo corto (ej. "Se suman solos cada mes").
  - Si `resumen.gastosFijos.length === 0`: estado vacío ("Todavía no tenés gastos fijos. Agregá el primero.").
  - Si hay gastos fijos: lista de filas (nombre + monto en `formatCOP` + botón editar + botón borrar). Editar convierte esa fila en un input inline (o abre el mismo formulario de alta precargado) para cambiar el monto y hacer `PATCH`.
  - Formulario de alta: `Input` de nombre + `Input` de monto (numérico) + `Button variant="secondary"` para guardar. Muestra `Alert tone="negative"` si el POST devuelve error.
  - Cada acción (crear/editar/borrar) hace `fetch` al método correspondiente de `/api/gastos-fijos`, y si `res.ok`, llama `onResumen(data.resumen)`.

**Depende de:** Tarea 4 (necesita la API funcionando para probar de punta a punta).
**Verificación:** crear un gasto fijo desde la tarjeta, confirmar que aparece en la lista y que "Plata restante" del Panel cambia sin recargar la página; editar el valor y confirmar que se refleja; borrar y confirmar que desaparece y el cálculo vuelve a bajar.

### 6. Insertar la tarjeta en el Panel
**Archivo:** `src/components/Dashboard.tsx`

- Importar `GastosFijos` y agregarla dentro de la columna izquierda (`lg:col-span-2`), después de `GastosPorCategoria`.
- Pasar `resumen`/`onResumen` igual que a los demás widgets de esa columna.

**Depende de:** Tarea 5.
**Verificación:** entrar al Panel y ver la tarjeta nueva en el lugar esperado, con el estilo del reskin Finance Aid (Card blanca, `rounded-card`, `shadow-sm`) consistente con las demás tarjetas.

### 7. Verificación end-to-end (todo el feature)
- Con el servidor corriendo y una sesión logueada:
  1. Panel sin gastos fijos → estado vacío visible, "Plata restante" sin cambios.
  2. Agregar un gasto fijo (ej. "Arriendo", 800000) → aparece en la lista, "Plata restante" baja en 800.000 y el % gastado sube.
  3. Editar el valor a 850000 → la lista y el cálculo se actualizan a la nueva cifra.
  4. Borrar el gasto fijo → desaparece de la lista y "Plata restante" vuelve a subir.
  5. Confirmar que "Gastos por categoría" y "Movimientos" siguen mostrando exactamente lo mismo que antes (no se filtran los gastos fijos ahí).
  6. Probar validaciones: nombre vacío, monto 0 o negativo → error explícito sin romper la tarjeta.
- `npm run build` sin errores de TypeScript antes de dar por cerrado el feature.
