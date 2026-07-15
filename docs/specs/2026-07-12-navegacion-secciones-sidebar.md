# Navegación de secciones del sidebar

## Overview

El sidebar del dashboard tiene seis ítems (Panel, Importar extracto, Movimientos, Cuentas, Ahorro, Inversión, Presupuesto) pero hoy solo "Panel" funciona — el resto es decorativo. Este feature convierte esos ítems en rutas reales de la app, construye a fondo la sección **Movimientos** (desglose de gastos del mes agrupados por categoría, expandible a los movimientos individuales), agrega una tarjeta de **Gasto diario** al Panel, y define **Ahorro**/**Inversión** como cuentas con saldo propio (manual + aporte mensual automático), en vez de la versión simple planeada originalmente.

> Esta versión reemplaza el alcance de "Ahorro"/"Inversión" y agrega "Gasto diario" respecto a la primera versión de este documento — el resto de las secciones (Movimientos, Importar extracto, Cuentas, Presupuesto) no cambia.

## Usuario Objetivo

Cualquier persona con un perfil en la app (ver spec de [signup/login con perfiles separados](./2026-07-12-signup-login-perfiles.md)) que, además del resumen del "Panel", quiera revisar el detalle de en qué se fue la plata mes a mes, o navegar a las demás secciones del sidebar sin toparse con botones muertos.

## Contexto del problema

Hoy `Sidebar.tsx` marca "Panel" como activo de forma fija y los demás ítems no tienen `href` ni lógica — son solo visuales, documentado así en el propio código ("se irán activando a medida que existan esas secciones"). Esto dejó dos huecos concretos:
- No hay forma de ver el detalle transacción por transacción de los gastos; "Gastos por categoría" en el Panel solo muestra un subtotal por categoría, sin los movimientos que lo componen.
- La API `/api/categorias` (para registrar ahorro/inversión manuales) existe desde antes pero nunca tuvo una pantalla — hoy es imposible cargar esos datos sin editar el JSON a mano.

## Alcance v1

**Incluye:**
- Rutas nuevas: `/movimientos`, `/importar`, `/cuentas`, `/ahorro`, `/inversion`, `/presupuesto`, todas protegidas por el middleware de sesión existente (igual que `/`).
- El sidebar navega de verdad (cada ítem es un link) y resalta la sección activa según la URL actual.
- **Movimientos** (sección completa): gastos del mes agrupados por categoría (mismas categorías que ya calcula `categoriaDeComercio`), cada grupo con su subtotal y la cantidad de compras, expandible para listar los movimientos individuales (fecha, descripción, banco de origen, monto).
- **Importar extracto**: la misma funcionalidad del modal "Registrar gastos" (pegar CSV / agregar uno) que ya existe en el Panel, pero como página propia en vez de modal.
- **Cuentas**: lista de las 4 fuentes conectadas (Davivienda, Bancolombia, Nu, Happi) con su rol (gasto/ahorro/inversión/nómina) y el total del mes en curso para cada una.
- **Ahorro** e **Inversión** (rediseñadas): cada perfil puede tener **una cuenta de ahorro y una de inversión, como máximo una de cada tipo**. Cada cuenta tiene un nombre libre (ej. "Nubank", "Happi", "Efectivo") y un saldo base que el usuario escribe/actualiza a mano. El saldo mostrado en cada página = saldo base manual + la suma de los aportes automáticos (`ingreso × %ahorro` o `ingreso × %inversión`, según el tipo) de **todos los meses** que tengan ingreso definido en la configuración del perfil (acumulado histórico, no solo el mes en curso). Si el perfil todavía no creó la cuenta de ese tipo, la página ofrece crearla (nombre + saldo inicial).
- **Gasto diario** (tarjeta nueva en el Panel): gráfico de área/línea con el gasto total por día de los **últimos 14 días calendario** (ventana móvil desde hoy, puede incluir días del mes anterior), sumando gastos de todas las fuentes, más el promedio de gasto diario en ese período.
- **Presupuesto**: vista ampliada del cálculo que ya existe en "Plata restante" — ingreso, inversión definida, gastado, restante, y días restantes del mes. No reintroduce un presupuesto manual (esa idea se descartó en un cambio anterior).

**Explícitamente fuera de v1:**
- Editar o borrar movimientos individuales de gasto (los que vienen de correos o de "Importar extracto") desde la sección Movimientos — solo lectura agrupada.
- Metas de ahorro con nombre propio y objetivo individual (ej. "Fondo de emergencia", "Viaje fin de año") — queda para una iteración futura. Esta iteración solo trae el saldo total por tipo de cuenta (ahorro / inversión).
- Más de una cuenta del mismo tipo (ej. dos cuentas de ahorro) — el modelo soporta máximo una cuenta de ahorro y una de inversión por perfil.
- Editar o borrar el nombre de una cuenta ya creada, o el histórico de aportes mes a mes — solo se puede editar el saldo base actual.
- Filtros avanzados en Movimientos (por fecha, por banco, búsqueda) — la agrupación por categoría es el único orden/filtro de esta iteración.
- Selección de mes o rango de fechas distinto al definido (mes en curso para la mayoría de secciones, últimos 14 días fijos para Gasto diario).
- Contenido nuevo o distinto para "Cuentas" más allá del resumen descrito (sin edición de cuentas, sin conexión real a bancos).

## Comportamiento esperado

**Navegación:**
1. Al hacer clic en cualquier ítem del sidebar, la app navega a su ruta y el ítem correspondiente queda resaltado como activo.
2. Todas las rutas nuevas respetan la protección de sesión ya existente: sin sesión válida, redirigen a `/login` igual que `/`.
3. El shell (sidebar + topbar) se mantiene igual en todas las secciones; solo cambia el contenido principal.

**Movimientos:**
1. Se muestran las categorías del mes en curso ordenadas de mayor a menor gasto (mismo criterio que "Gastos por categoría" del Panel), cada una con su emoji, subtotal y cantidad de compras.
2. Al expandir una categoría, se listan sus movimientos individuales: fecha, descripción (comercio), banco de origen, y monto — ordenados por fecha descendente.
3. Si no hay gastos este mes, se muestra un estado vacío equivalente al que ya tiene "Gastos por categoría" en el Panel.

**Importar extracto:**
1. Misma funcionalidad ya construida en el modal "Registrar gastos" (pegar CSV con líneas `fecha, descripción, valor`, o agregar un gasto suelto), ahora como página dedicada.
2. Al guardar, se confirma cuántos movimientos se agregaron (y cuántas líneas, si las hay, no se pudieron interpretar), igual que hoy en el modal.

**Cuentas:**
1. Se listan las 4 fuentes con: nombre, rol (gasto / ahorro / inversión / nómina) y total del mes en curso asociado a esa fuente (gasto para Davivienda/Bancolombia, ahorro acumulado para Nu, inversión definida para Happi).

**Gasto diario (Panel):**
1. Se calcula el gasto total (todas las fuentes) por cada uno de los últimos 14 días calendario, incluyendo días en $0 si no hubo gasto ese día.
2. Se muestra como gráfico de área/línea, más el promedio diario del período (suma de los 14 días ÷ 14).
3. Si no hay gastos en ningún día del período, se muestra la línea en $0 en todo el rango (no es un error).

**Ahorro / Inversión:**
1. Si el perfil no tiene todavía una cuenta de ese tipo (ahorro o inversión), la página muestra un formulario para crearla: nombre y saldo inicial.
2. Si ya existe, la página muestra: nombre de la cuenta, saldo total (saldo base + aportes automáticos acumulados de todos los meses con ingreso definido), y el aporte correspondiente al mes en curso como dato aparte ("Aporte de este mes").
3. El usuario puede editar el saldo base en cualquier momento (ej. para sincronizarlo con el saldo real del banco); al guardar, el saldo total se recalcula de inmediato.
4. El aporte automático de cada mes se calcula como `ingreso_del_mes × (ahorroPct o inversionPct)/100`, usando la configuración ya guardada de "Al iniciar el mes" para cada mes — no requiere ninguna acción manual del usuario para "aplicarlo".

**Presupuesto:**
1. Muestra ingreso del mes, inversión definida, gastado, restante (misma fórmula que "Plata restante" del Panel) y días restantes del mes, en una vista más detallada que la tarjeta del Panel.

## Posibles errores y mitigaciones

- **Sin sesión válida en cualquiera de las rutas nuevas:** el middleware ya existente redirige a `/login`, igual que en `/` — no requiere lógica adicional.
- **Mes sin gastos/categorías en cualquiera de las secciones:** se muestra un estado vacío explicativo (ej. "Aún no hay gastos este mes", "Todavía no registraste ahorros este mes"), consistente con el que ya existe en "Gastos por categoría".
- **Formulario de Ahorro/Inversión con datos inválidos (monto ≤ 0, etiqueta vacía):** la API `/api/categorias` ya valida esto y devuelve un error explícito; el formulario debe mostrarlo en vez de fallar en silencio.
- **Movimientos con descripción vacía o comercio no reconocido:** caen en la categoría "Otros", igual que ya ocurre hoy en "Gastos por categoría" — no es un error, es el comportamiento esperado del clasificador heurístico.
- **Saldo base de una cuenta con valor inválido (negativo, no numérico):** se rechaza con un error explícito, igual que ya hace la validación de ingreso en "Al iniciar el mes".
- **Cambios retroactivos al ingreso o al % de ahorro/inversión de un mes pasado:** el saldo de la cuenta correspondiente se recalcula automáticamente la próxima vez que se muestra (es una consecuencia esperada del cálculo acumulado histórico, no un error).
- **"Gasto diario" cruzando un cambio de mes:** el cálculo de gasto por día no depende de en qué mes calendario cae cada día — simplemente suma los gastos de cada fecha dentro de la ventana de 14 días, sin importar si pertenecen al mes actual o al anterior.
