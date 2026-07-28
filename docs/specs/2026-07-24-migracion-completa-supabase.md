# Migración completa de storage a Supabase

## Overview

Hoy solo la identidad de los perfiles (login/signup) vive en Supabase; el resto de los datos financieros (config mensual, categorías de ahorro/inversión, gastos, cuentas de ahorro/inversión, gastos fijos) sigue en archivos JSON locales. En Vercel, el sistema de archivos es efímero: esos datos se pierden entre despliegues/invocaciones, por lo que lo que el usuario carga en el dashboard desplegado desaparece con el tiempo. Este feature completa la migración moviendo **todos** los datos financieros a tablas de Supabase, para que persistan de forma confiable sin importar qué instancia de Vercel atienda el request.

## Usuario Objetivo

El dueño del proyecto (aslopezac672@gmail.com), usando el dashboard desplegado en Vercel (`finance-aid-dashboard.vercel.app`) desde cualquier dispositivo, en cualquier momento — sin que lo que cargó antes (ingreso del mes, gastos fijos, cuentas de ahorro/inversión) se borre por sí solo.

## Contexto del problema

Actualmente:
- `docs/specs/2026-07-12-migracion-supabase.md` migró únicamente la tabla `perfiles` (identidad), dejando explícitamente config/categorías/gastos en JSON "para una iteración futura si hace falta migrarlos".
- Esa iteración futura es necesaria ahora: el usuario probó el dashboard desplegado, cargó datos (gastos fijos), y notó que se pierden — confirmando que el filesystem de Vercel no es un lugar confiable para persistir estos archivos.
- Esto afecta a **todo** el dashboard: el ingreso/config del mes, las categorías manuales de ahorro/inversión, los gastos detectados/importados, las cuentas de ahorro/inversión, y los gastos fijos (el feature más reciente) — todos viven hoy en JSON y todos comparten el mismo problema.

Este feature resuelve el problema de raíz para todos esos datos a la vez, en vez de ir migrando tabla por tabla cada vez que alguien note que algo se borró.

## Alcance v1

**Incluye:**
- Migrar a tablas de Supabase los 5 stores que hoy son JSON por perfil:
  - Config mensual (ingreso, inversión definida, % ahorro, % inversión, presupuesto — por mes).
  - Categorías manuales de ahorro e inversión.
  - Gastos/movimientos (detectados por correo o importados a mano).
  - Cuentas de ahorro e inversión (nombre + saldo base, máximo una de cada tipo).
  - Gastos fijos (nombre + valor).
- Todas las lecturas/escrituras de estos datos pasan a consultar Supabase en vez de `fs`. El acceso sigue siendo **solo server-side** con la *service role key* (mismo patrón que ya existe para `perfiles`) — no se expone ningún cliente de Supabase al navegador.
- Se documenta el SQL de las tablas nuevas (para correrlo una vez en el proyecto de Supabase), siguiendo el estilo de `supabase/schema.sql`.
- **Se migran los datos reales que el usuario ya tiene** en `data/perfiles/<su-id>/*.json` hacia las tablas nuevas, para no perder lo cargado hasta ahora (hoy es poco: el ingreso/config de julio 2026; gastos, categorías, cuentas y gastos fijos están vacíos en su cuenta real).
- El resto de la lógica de negocio (fórmulas de `resumen.ts`, reglas de categorización, validaciones de las rutas API) **no cambia** — solo cambia dónde se lee/escribe el dato.

**Explícitamente fuera de v1:**
- No se usa Row Level Security ni políticas por perfil en Supabase (mismo criterio ya usado para `perfiles`).
- No se cambia el login/signup (sigue igual, ya migrado).
- No se agrega ningún cliente de Supabase accesible desde el navegador ni desde componentes cliente.
- No se toca `scripts/ingesta-davivienda.mjs` en su forma de invocarse (sigue corriendo manualmente vía Claude), pero su destino de escritura pasa a ser Supabase en vez del JSON (ver "Comportamiento esperado").
- No se agrega histórico/versionado adicional al que ya existe hoy en cada store (esto es una migración de "dónde vive el dato", no un rediseño de qué datos se guardan).
- Los datos huérfanos del perfil viejo (`data/perfiles/f6c8caf6-...`, previo a la migración de `perfiles` a Supabase) no se migran — no está atado a ninguna cuenta real hoy.

## Comportamiento esperado

**Uso normal del dashboard (sin cambios visibles para el usuario):**
1. El usuario entra al dashboard (local o en Vercel), y ve exactamente los mismos datos, con el mismo comportamiento de cálculo (restante, % gastado, aportes de ahorro/inversión, etc.).
2. Cualquier cambio que guarde (ingreso del mes, agregar/editar/borrar un gasto fijo, crear una cuenta de ahorro, etc.) queda persistido en Supabase de inmediato, y **sigue estando ahí** sin importar cuántos despliegues de Vercel pasen entre medio.

**Migración de los datos existentes:**
1. Antes de dar el feature por terminado, los datos actuales del perfil real (`654e14b9-a334-46d5-a767-2bb596b543f4`) — el config de julio 2026 (ingreso $3.200.000, 19% ahorro, 5% inversión) — quedan copiados en las tablas nuevas.
2. Después de confirmar que la migración de datos fue exitosa, los archivos JSON viejos dejan de usarse (no hace falta borrarlos del disco local, pero el código ya no los lee ni los escribe).

**Ingesta de correos (Davivienda y las que se agreguen a futuro):**
1. El pipeline que corre Claude (leer correos vía el conector de Gmail, parsear, y guardar los movimientos) pasa a escribir directamente en la tabla de gastos/movimientos de Supabase, en vez de en `data/perfiles/<id>/gastos.json`.

## Posibles errores y mitigaciones

- **Faltan las variables de entorno de Supabase:** ya están configuradas (mismo `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` que usa `perfiles`); si llegaran a faltar, el error es el mismo patrón explícito que ya existe hoy (`"... no está configurado"`).
- **El proyecto de Supabase está pausado/inactivo (plan gratuito):** las consultas fallan con un error de conexión; se comunica igual que cualquier otro error de guardado (mensaje genérico, sin romper la sesión). El usuario deberá reactivar el proyecto desde el dashboard de Supabase si esto ocurre.
- **Falla la migración de datos existentes a mitad de camino:** los archivos JSON originales no se tocan/borran durante el proceso, así que no hay pérdida de datos — se puede reintentar la migración sin riesgo.
- **Dos guardados casi simultáneos sobre el mismo dato (ej. dos tarjetas del Panel guardando config a la vez):** Supabase maneja cada escritura como una operación atómica propia; se revisa que no se pisen entre sí de la misma forma en que hoy lo evita la cola de bloqueo por archivo en `storage.ts`.
- **Un gasto fijo, cuenta o categoría con datos inválidos:** las mismas validaciones que ya existen en cada ruta API (nombre requerido, monto positivo, etc.) se mantienen sin cambios — el cambio es solo dónde se persiste, no qué se valida.
