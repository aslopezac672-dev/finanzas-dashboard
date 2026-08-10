# Plan de implementación: Sincronización automática diaria de Gmail

## Objetivo

Agregar un *cron job* de Vercel que corra una vez al día y sincronice automáticamente los correos de Davivienda/Bancolombia para todos los perfiles con Gmail conectado, reutilizando exactamente la misma lógica de detección/dedupe que ya usa el botón manual "Sincronizar correos".

## Contexto del problema

Ver `docs/specs/2026-08-02-sincronizacion-automatica-gmail.md`. Código relevante hoy:

- `src/lib/google/gmail.ts`: `sincronizarDesdeGmail(perfilId)` ya hace todo el trabajo de traer y parsear correos para un perfil — se reutiliza tal cual.
- `src/lib/storage.ts`: `fusionarGastos(perfilId, movimientos)` ya persiste con dedupe por id **y** por nombre de gasto fijo (ver `docs/specs/2026-07-30-reclasificar-gasto-a-fijo.md`) — se reutiliza tal cual.
- `src/app/api/gmail/sync/route.ts`: la ruta manual de hoy hace `sesionActual()` → `sincronizarDesdeGmail(sesion.perfilId)` → filtra por `rol === "gasto"` → `fusionarGastos`. El cron necesita la misma secuencia, pero **para cada perfil conectado**, sin sesión de usuario (un cron no tiene cookie de sesión).
- No existe hoy ninguna forma de listar "todos los perfiles con Gmail conectado" — hay que agregarla (`gmail_tokens` tiene una fila por perfil conectado, así que es una simple lectura de esa tabla).
- No existe `vercel.json` en el proyecto — hay que crearlo para declarar el cron.
- Vercel agrega automáticamente el header `Authorization: Bearer <CRON_SECRET>` a las requests que dispara un cron, si la variable de entorno `CRON_SECRET` está configurada — ese es el mecanismo estándar para verificar que la request viene realmente de Vercel y no de cualquiera que adivine la URL.

## El spec de referencia

`docs/specs/2026-08-02-sincronizacion-automatica-gmail.md` (aprobado).

**Alcance v1 (resumen):** cron diario a las 6:00am hora Colombia (11:00 UTC), sincroniza todos los perfiles con Gmail conectado, misma lógica que el botón manual (que se mantiene). Endpoint protegido contra invocación externa. Un perfil con error no bloquea a los demás.

**Comportamiento esperado (resumen):** corre solo, sin acción del usuario; los perfiles sin Gmail conectado se saltan; el usuario ve los gastos nuevos la próxima vez que entra al dashboard.

## Tareas

### 1. Listar perfiles con Gmail conectado
**Archivo:** `src/lib/storage.ts`

- Agregar `listarPerfilesConGmailConectado(): Promise<string[]>` — `select perfil_id from gmail_tokens` (sin filtro de perfil, a diferencia del resto de las funciones de este archivo, porque acá el llamador **es** el proceso que necesita ver todos los perfiles).

**Depende de:** nada (la tabla `gmail_tokens` ya existe).
**Verificación:** `next build` sin errores; probar la función devuelve al menos el perfil real ya conectado.

### 2. Ruta del cron
**Archivo nuevo:** `src/app/api/cron/sync-gmail/route.ts`

- `GET` (Vercel Cron siempre dispara `GET`):
  - Verificar el header `Authorization` contra `Bearer ${process.env.CRON_SECRET}`; si no coincide (o `CRON_SECRET` no está configurado), responder 401 sin hacer nada más.
  - `listarPerfilesConGmailConectado()`.
  - Para cada `perfilId`, en un `try/catch` individual (un perfil que falla no debe frenar a los demás):
    - `sincronizarDesdeGmail(perfilId)`.
    - Filtrar `rol === "gasto"` y `fusionarGastos(perfilId, gastos)` (mismo criterio que `/api/gmail/sync`).
  - Devolver un resumen JSON: por perfil, cuántos se agregaron o el error puntual si falló — útil para revisar en los logs de Vercel.

**Depende de:** Tarea 1.
**Verificación:** invocar la ruta a mano con el header `Authorization` correcto (vía `curl`/fetch) y confirmar que sincroniza igual que el botón manual; invocarla sin el header y confirmar 401.

### 3. Declarar el cron en `vercel.json`
**Archivo nuevo:** `vercel.json`

```json
{
  "crons": [
    {
      "path": "/api/cron/sync-gmail",
      "schedule": "0 11 * * *"
    }
  ]
}
```

(`11:00 UTC` = `6:00am` hora Colombia, que no tiene horario de verano).

**Depende de:** Tarea 2 (el path debe existir).
**Verificación:** después de desplegar, Vercel debería mostrar el cron en Project Settings → Cron Jobs.

### 4. Configurar `CRON_SECRET`
- Generar un secreto aleatorio y configurarlo como variable de entorno `CRON_SECRET` en Vercel (Production) — mismo procedimiento ya usado para el resto de las variables de este proyecto.
- No hace falta en `.env.local`: el cron solo corre en producción, y localmente se puede probar sin el chequeo (o seteando la misma variable a mano si se quiere probar el 401 en local).

**Depende de:** nada, se puede hacer en paralelo a las tareas 1-3.
**Verificación:** `vercel env ls production` muestra `CRON_SECRET` configurada.

### 5. Verificación end-to-end
- `npm run build` sin errores de TypeScript.
- Con el deploy ya en producción y `CRON_SECRET` configurada:
  1. Invocar manualmente `GET /api/cron/sync-gmail` con el header `Authorization: Bearer <CRON_SECRET>` correcto → confirmar que sincroniza los gastos reales del perfil conectado, igual que el botón manual.
  2. Invocar la misma ruta sin el header (o con uno incorrecto) → confirmar 401.
  3. Confirmar en el dashboard de Vercel (Project Settings → Cron Jobs) que el cron aparece programado para las 11:00 UTC diarias.
  4. (Opcional, al día siguiente) Confirmar en los logs de Vercel que el cron corrió solo a la hora esperada.
