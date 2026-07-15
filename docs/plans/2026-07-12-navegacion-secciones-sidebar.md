# Plan de implementación: Navegación de secciones del sidebar

## Objetivo

Convertir el sidebar en navegación real (7 rutas), construir a fondo **Movimientos** (gastos agrupados por categoría, expandibles), agregar la tarjeta **Gasto diario** al Panel, y modelar **Ahorro**/**Inversión** como cuentas con saldo manual + aporte mensual automático acumulado. **Importar extracto**, **Cuentas** y **Presupuesto** quedan como versiones simples de lectura.

## Contexto del problema

Hoy solo existe la ruta `/` (Panel); el resto de los ítems del sidebar (`Sidebar.tsx`) son botones sin `href`. El shell (Sidebar + Topbar) está duplicado dentro de `src/app/page.tsx`; para no repetirlo en 7 archivos, conviene extraerlo a un layout compartido de Next.js (route group). El almacenamiento por perfil (`storage.ts`) ya sigue el patrón "archivo JSON por perfil + operación atómica" (`leerX`/`actualizarX`) que se reutiliza para el nuevo archivo `cuentas.json`. La lógica de agrupar gastos por categoría ya existe una vez (`GastosPorCategoria.tsx`) y se necesita una segunda vez (Movimientos), así que conviene extraerla a una función compartida. El modal "Registrar gastos" (`RegistrarGastosModal.tsx`) ya tiene toda la lógica de parseo/guardado que también necesita la página `/importar`, así que se extrae el formulario a un componente reutilizable.

> Nota: `storage.ts`/`types.ts` fueron migrados en paralelo para que los **perfiles** (identidad de login) vivan en Supabase; los datos financieros (config/categorías/gastos, y ahora cuentas) siguen en JSON local por perfil — este plan no toca esa parte.

## El spec de referencia

Ver [`docs/specs/2026-07-12-navegacion-secciones-sidebar.md`](../specs/2026-07-12-navegacion-secciones-sidebar.md) (versión actualizada, aprobada).

**Alcance v1 (resumen):** rutas `/movimientos`, `/importar`, `/cuentas`, `/ahorro`, `/inversion`, `/presupuesto` protegidas por sesión; sidebar con navegación real y sección activa; Movimientos con desglose expandible por categoría; Gasto diario (14 días calendario móviles) en el Panel; Ahorro/Inversión como cuenta única por tipo (nombre + saldo manual + aporte automático histórico acumulado); Cuentas e Presupuesto como vistas simples de lectura. Sin metas individuales, sin múltiples cuentas del mismo tipo, sin selección de mes distinto al actual.

## Tareas

### 1. Tipos: `Cuenta` / `CuentasStore`
Agregar a `src/lib/types.ts`:
```ts
export interface Cuenta {
  tipo: "ahorro" | "inversion";
  nombre: string;
  saldoBase: number;
  actualizadoEn: string; // ISO
}
export interface CuentasStore {
  cuentas: Cuenta[]; // máximo una por tipo
}
```
- Verificación: compila sin errores de tipos.

### 2. `storage.ts`: `leerCuentas` / `actualizarCuentas`
Agregar `ARCHIVOS.cuentas = "cuentas.json"`, `CUENTAS_DEFAULT: CuentasStore = { cuentas: [] }`, y:
```ts
export function leerCuentas(perfilId: string) { ... } // mismo patrón que leerCategorias
export function actualizarCuentas(perfilId: string, mutar: (actual: CuentasStore) => CuentasStore) { ... } // mismo patrón que actualizarCategorias (atómico)
```
- Dependencia: Tarea 1.
- Verificación: `leerCuentas("test-id")` crea `data/perfiles/test-id/cuentas.json` con `{ cuentas: [] }` si no existe.

### 3. `resumen.ts`: `calcularResumenCuentas` y `calcularGastoDiario`
- `calcularResumenCuentas(perfilId, mes = mesActual())`: lee `config` y `cuentas`, y para cada tipo (`ahorro`, `inversion`) calcula `aporteHistoricoTotal` (suma de `ingreso × pct/100` de **todos** los meses en `config.meses`), `aporteEsteMes` (el de `mes`), y `saldoTotal = (cuenta?.saldoBase ?? 0) + aporteHistoricoTotal`. Devuelve `ResumenCuenta[]` (longitud 2, `cuenta: Cuenta | null` si no fue creada) — nuevo tipo `ResumenCuenta` en `types.ts`.
- `calcularGastoDiario(perfilId, dias = 14, hoy = new Date())`: lee `leerGastos(perfilId)` (todos los movimientos, sin filtrar por mes — ya vienen todos en el archivo), filtra `rol === "gasto"`, agrupa por fecha exacta, y devuelve un array de `{ fecha, total }` para cada uno de los últimos `dias` días calendario (rellenando con `total: 0` los días sin gasto), más el promedio (`suma / dias`) calculado aparte o devuelto junto.
- Archivos: `src/lib/resumen.ts`, `src/lib/types.ts` (tipo `ResumenCuenta`).
- Dependencia: Tareas 1, 2.
- Verificación: con gastos de prueba en dos días distintos dentro de la ventana, `calcularGastoDiario` devuelve 14 entradas, en orden cronológico, con los totales correctos y ceros en el resto.

### 4. Extraer agrupación de gastos por categoría
En `src/lib/categorias-gasto.ts`, agregar:
```ts
export function agruparGastosPorCategoria(gastos: Movimiento[]): CategoriaAgrupada[] // { nombre, emoji, total, count, movimientos } ordenado desc por total
```
Refactorizar `GastosPorCategoria.tsx` para usar esta función en vez de su loop inline (mismo resultado visual, sin duplicar lógica).
- Dependencia: ninguna (puede ir en paralelo con 1-3).
- Verificación: `GastosPorCategoria` en el Panel sigue mostrando exactamente lo mismo que antes del refactor.

### 5. Shell compartido: route group `(app)` con layout
Crear `src/app/(app)/layout.tsx`: hace `sesionActual()` + `redirect("/login")` si no hay sesión, y renderiza `<Sidebar />` + `<Topbar email={sesion.email} />` + `{children}` (mismo JSX que hoy tiene `src/app/page.tsx`). Mover `src/app/page.tsx` a `src/app/(app)/page.tsx`, quitándole el shell (que ahora vive en el layout) y dejando solo el contenido del Panel.
- Archivos: `src/app/(app)/layout.tsx` (nuevo), `src/app/(app)/page.tsx` (movido desde `src/app/page.tsx`).
- Dependencia: ninguna.
- Verificación: `/` sigue funcionando igual que antes (mismo shell, mismo contenido); `/login` y `/signup` (fuera del grupo) no se ven afectadas.

### 6. Sidebar con navegación real
Convertir `src/components/Sidebar.tsx` en client component: usa `usePathname()` de `next/navigation` para resaltar el ítem activo, y cada `Item` pasa a ser un `<Link href="...">` en vez de `<button>`. Mapeo de rutas: Panel→`/`, Importar extracto→`/importar`, Movimientos→`/movimientos`, Cuentas→`/cuentas`, Ahorro→`/ahorro`, Inversión→`/inversion`, Presupuesto→`/presupuesto`.
- Dependencia: Tarea 5 (para que las rutas existan al navegar; el componente en sí no depende de ella).
- Verificación: clic en cada ítem navega y lo resalta como activo; los demás quedan sin resaltar.

### 7. API `/api/cuentas`
`src/app/api/cuentas/route.ts`:
- `GET`: `sesionActual()` (401 si no hay), devuelve `{ cuentas: await calcularResumenCuentas(perfilId) }`.
- `POST` `{ tipo: "ahorro"|"inversion", nombre, saldoBase }`: valida `tipo`, `nombre` no vacío, `saldoBase` número finito ≥ 0; hace upsert en `cuentas.json` vía `actualizarCuentas` (reemplaza la cuenta del mismo `tipo` si ya existe, o la agrega); devuelve `{ ok: true, cuentas: await calcularResumenCuentas(perfilId) }`.
- Dependencia: Tareas 2, 3.
- Verificación: crear una cuenta de ahorro con `saldoBase: 3000000`, confirmar que `saldoTotal` en la respuesta es `3000000 + aporteHistoricoTotal`; volver a hacer POST con el mismo `tipo` y confirmar que actualiza (no duplica) la cuenta.

### 8. Extraer `RegistrarGastosForm` reutilizable
Mover toda la lógica de `RegistrarGastosModal.tsx` (tabs, parseo, fetch a `/api/gastos-manuales`, campos) a `src/components/RegistrarGastosForm.tsx`, con props `{ onGuardado: (resumen) => void; onCancelar?: () => void }` (el botón "Cancelar" solo se muestra si `onCancelar` está definido). `RegistrarGastosModal.tsx` pasa a ser un wrapper delgado: overlay + botón "×" + `<RegistrarGastosForm onGuardado={...} onCancelar={onClose} />`.
- Dependencia: ninguna (puede ir en paralelo).
- Verificación: el modal "Registrar gastos" del Panel sigue funcionando exactamente igual que antes del refactor (mismo comportamiento verificado previamente).

### 9. Página `/movimientos`
`src/app/(app)/movimientos/page.tsx` (server): `sesionActual()` + `calcularResumen(perfilId)`, pasa `resumen.gastos` a un nuevo client component `src/components/MovimientosPorCategoria.tsx` que usa `agruparGastosPorCategoria` (Tarea 4) y renderiza cada categoría como una sección expandible (acordeón: un `useState` con la categoría abierta) mostrando fecha, descripción, banco (`fuente`) y monto de cada movimiento, ordenados por fecha descendente. Estado vacío si no hay gastos.
- Dependencia: Tareas 4, 5.
- Verificación en navegador: entrar a `/movimientos`, ver las categorías con sus subtotales, expandir una y confirmar que los movimientos individuales coinciden con los que aparecen en "Gasto por cuenta"/"Gastos por categoría" del Panel.

### 10. Página `/importar`
`src/app/(app)/importar/page.tsx` (client, sin fetch de datos iniciales): título + `<RegistrarGastosForm onGuardado={...} />` (sin `onCancelar`, ya que no hay modal que cerrar) dentro de una tarjeta de página completa. Al guardar, muestra confirmación en la misma página (reutiliza el mensaje de éxito/aviso ya construido en el form).
- Dependencia: Tareas 5, 8.
- Verificación en navegador: pegar un CSV de prueba en `/importar`, guardar, y confirmar (vía `/api/finanzas` o navegando a `/movimientos`) que los movimientos se agregaron al perfil.

### 11. Página `/cuentas`
`src/app/(app)/cuentas/page.tsx` (server): `calcularResumen(perfilId)`, arma un arreglo estático de las 4 fuentes (`davivienda`/`bancolombia`→rol "gasto", suma desde `resumen.gastos` filtrado por `fuente`; `nu`→rol "ahorro", `resumen.ahorradoAcumulado`; `happi`→rol "inversión", `resumen.inversionDefinida`) y las renderiza en una lista simple de solo lectura.
- Dependencia: Tarea 5.
- Verificación en navegador: los 4 totales coinciden con los que ya se ven en el Panel.

### 12. Componente `CuentaTipoView` + páginas `/ahorro` y `/inversion`
`src/components/CuentaTipoView.tsx` (client), props `{ tipo: "ahorro" | "inversion"; titulo: string; inicial: ResumenCuenta }`:
- Si `inicial.cuenta` es `null`: muestra formulario de creación (nombre + saldo inicial) que hace `POST /api/cuentas`.
- Si existe: muestra nombre, saldo total, "Aporte de este mes" (`inicial.aporteEsteMes`), y un botón "Editar saldo" que abre el mismo formulario prellenado para actualizar `saldoBase` (mismo endpoint, upsert).
- Al guardar, reemplaza el estado local con la entrada correspondiente de la respuesta de `/api/cuentas`.
`src/app/(app)/ahorro/page.tsx` y `src/app/(app)/inversion/page.tsx` (server): `calcularResumenCuentas(perfilId)`, filtran la entrada de su `tipo` y renderizan `<CuentaTipoView tipo="..." titulo="..." inicial={...} />`.
- Dependencia: Tareas 3, 5, 7.
- Verificación en navegador: en `/ahorro` sin cuenta creada, crear una con nombre "Nubank" y saldo `3000000`; confirmar que el saldo mostrado es `3000000 + aporte histórico calculado`; editar el saldo a otro valor y confirmar que se actualiza. Repetir en `/inversion`.

### 13. Página `/presupuesto`
`src/app/(app)/presupuesto/page.tsx` (server, solo lectura): `calcularResumen(perfilId)` + `diasRestantesMes()`, muestra ingreso, inversión definida, gastado, restante y días restantes en una vista más detallada que la tarjeta "Plata restante" del Panel (mismos números, sin cálculos nuevos).
- Dependencia: Tarea 5.
- Verificación en navegador: los números coinciden exactamente con los de "Plata restante" en el Panel.

### 14. Tarjeta "Gasto diario" en el Panel
Antes de escribir el componente del gráfico, **consultar el skill `dataviz`** (paleta, forma, estilo) para mantener consistencia visual con el resto del dashboard. Crear `src/components/GastoDiario.tsx` (client o presentational): recibe `{ datos: {fecha, total}[], promedio: number }`, renderiza un SVG de área/línea (14 puntos) + el promedio diario formateado con `formatCOP`. `src/app/(app)/page.tsx` llama `calcularGastoDiario(perfilId)` (Tarea 3) y pasa los datos a `Dashboard.tsx`, que agrega la tarjeta al grid existente (junto a "Gasto por cuenta" o donde mejor calce visualmente).
- Dependencia: Tareas 3, 5.
- Verificación en navegador: la tarjeta muestra 14 días de datos reales (comparar contra los gastos ya cargados del perfil) y el promedio coincide con `suma/14` calculado a mano.

### 15. Verificación manual end-to-end
Con el server corriendo, para el perfil real (`aslopezac672@gmail.com`):
1. Navegar por los 7 ítems del sidebar, confirmar que cada uno resalta correctamente y carga sin errores.
2. `/movimientos`: expandir 2-3 categorías, comparar contra el Panel.
3. `/importar`: registrar un movimiento de prueba (y borrarlo del JSON después de verificar, igual que en iteraciones anteriores).
4. `/cuentas`: comparar los 4 totales contra el Panel.
5. `/ahorro` e `/inversion`: crear/editar saldo, confirmar el cálculo de `saldoTotal`.
6. `/presupuesto`: comparar contra "Plata restante" del Panel.
7. Panel: confirmar que "Gasto diario" aparece con datos correctos.
- Dependencia: todas las anteriores.

## Notas fuera de alcance
- No se tocan los módulos OAuth obsoletos ni la migración de Supabase (ya en curso por separado).
- No se implementan metas individuales, múltiples cuentas por tipo, edición de movimientos/categorías, ni selección de mes/rango distinto al actual — confirmado como fuera de alcance en el spec.
