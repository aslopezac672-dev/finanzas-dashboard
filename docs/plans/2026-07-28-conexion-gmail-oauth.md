# Plan de implementación: Conexión de Gmail vía OAuth (Davivienda + Bancolombia)

## Objetivo

Activar el scaffold de OAuth existente (hoy sin usar) para que el usuario conecte su propio Gmail desde la app y sincronice sus gastos de Davivienda y Bancolombia con un botón, guardando el token de acceso en Supabase **por perfil** (no en un archivo global como hace el scaffold actual).

## Contexto del problema

Ver `docs/specs/2026-07-28-conexion-gmail-oauth.md` para el detalle completo. Código relevante hoy:

- `src/lib/google/oauth.ts`: ya tiene `crearOAuthClient`, `urlDeAutorizacion`, `guardarToken`/`leerToken`/`clienteAutenticado`, pero estos dos últimos leen/escriben `data/gmail-token.json` — un solo archivo, sin `perfilId`. Hay que parametrizarlos por perfil y moverlos a Supabase (mismo motivo que el resto de la migración: el filesystem de Vercel es efímero, y un archivo único no aísla perfiles).
- `src/lib/google/gmail.ts`: `sincronizarDesdeGmail()` ya arma el cliente de Gmail y corre `PARSERS` contra los correos — hay que parametrizarlo por perfil y limitarlo a los parsers ya validados (Davivienda + Bancolombia), no a `PARSERS` completo (que incluye los stubs sin validar de Nu/Happi).
- `src/app/api/auth/google/route.ts` y `.../callback/route.ts`: redirigen a Google e intercambian el code por tokens — hay que agregarles verificación de sesión y pasar el `perfilId` a `guardarToken`.
- `src/app/api/gmail/sync/route.ts`: ya llama `fusionarGastos` (ya migrado a Supabase) — solo hay que pasarle el `perfilId` a `sincronizarDesdeGmail`.
- `src/app/api/finanzas/route.ts` (GET): ya devuelve `gmailConectado: auth !== null`, pero llama `clienteAutenticado()` sin `perfilId` — hay que corregirlo.
- `src/lib/google/parsers/bancolombia.ts`: `bancolombiaGastoParser` ya está validado con correos reales (compra débito + transferencia por llave) — ver PR de parsers.
- `src/app/(app)/cuentas/page.tsx`: página server-side simple, buen lugar para agregar la UI de conexión/sincronización.

## El spec de referencia

`docs/specs/2026-07-28-conexion-gmail-oauth.md` (aprobado).

**Alcance v1 (resumen):** botón "Conectar Gmail" (OAuth real) + botón "Sincronizar correos" (Davivienda + Bancolombia gastos), token en Supabase por perfil. Fuera de alcance: nómina/ingreso (sigue manual), Nu/Happi, sync automático/cron, desconectar.

**Comportamiento esperado (resumen):** conectar redirige a Google y vuelve con el estado actualizado; sincronizar trae los gastos nuevos sin duplicar y actualiza el dashboard al instante; errores (credenciales faltantes, token expirado) se comunican explícitamente sin romper la sesión.

## Tareas

### 1. Tabla `gmail_tokens` en Supabase
**Archivo:** `supabase/schema.sql` (agregar) + aplicar en el proyecto real.

```sql
create table if not exists gmail_tokens (
  perfil_id uuid primary key,
  access_token text not null,
  refresh_token text,
  scope text,
  token_type text,
  expiry_date bigint,
  actualizado_en timestamptz not null default now()
);
```

**Depende de:** nada.
**Verificación:** `list_tables` confirma la tabla nueva.

### 2. Tipos del cliente de Supabase
**Archivo:** `src/lib/supabase.ts`

- Agregar `FilaGmailToken` (mismo patrón que `FilaPerfil`/`FilaGastoFijo`) y extender `Database["public"]["Tables"]` con `gmail_tokens`.

**Depende de:** Tarea 1.
**Verificación:** `next build` sin errores de tipos.

### 3. Funciones de storage para el token de Gmail
**Archivo:** `src/lib/storage.ts`

- Agregar `leerGmailToken(perfilId): Promise<Credentials | null>` y `guardarGmailToken(perfilId, tokens: Credentials): Promise<void>` (upsert por `perfil_id`), siguiendo el mismo patrón de conversión fila↔dominio que el resto del archivo.
- `Credentials` es el tipo de `google-auth-library` (ya usado en `oauth.ts`).

**Depende de:** Tareas 1 y 2.
**Verificación:** `next build` sin errores.

### 4. Reescribir `src/lib/google/oauth.ts` para Supabase + por perfil
**Archivo:** `src/lib/google/oauth.ts`

- Quitar `TOKEN_PATH`, el uso de `fs`, y las funciones de lectura/escritura de archivo.
- `guardarToken(perfilId: string, tokens: Credentials)`: llama a `guardarGmailToken` de storage.ts.
- `leerToken(perfilId: string)`: llama a `leerGmailToken`.
- `clienteAutenticado(perfilId: string)`: igual que hoy, pero recibe `perfilId` y lo usa para leer/re-persistir el token (incluyendo el caso de refresh automático vía el listener `client.on("tokens", ...)`).
- `crearOAuthClient()` y `urlDeAutorizacion()` no cambian.

**Depende de:** Tarea 3.
**Verificación:** `next build` sin errores; ningún otro archivo debería quedar importando algo que ya no existe.

### 5. Parsers activos vs. registrados
**Archivo:** `src/lib/google/parsers/index.ts`

- Agregar `export const PARSERS_ACTIVOS: Parser[] = [bancolombiaGastoParser, daviviendaParser];` — el subconjunto ya validado con correos reales. `PARSERS` (con Nu/Happi incluidos) se mantiene como registro completo para referencia futura, pero no se usa en la sincronización real de este feature.

**Depende de:** nada (ya existen ambos parsers).
**Verificación:** `next build` sin errores.

### 6. Reescribir `src/lib/google/gmail.ts` por perfil y con parsers activos
**Archivo:** `src/lib/google/gmail.ts`

- `sincronizarDesdeGmail(perfilId: string)`: recibe `perfilId`, llama `clienteAutenticado(perfilId)`, y itera `PARSERS_ACTIVOS` en vez de `PARSERS`.

**Depende de:** Tareas 4 y 5.
**Verificación:** `next build` sin errores.

### 7. Actualizar las rutas API que usan OAuth/Gmail
**Archivos:**
- `src/app/api/auth/google/route.ts`: agregar `sesionActual()` al inicio (401 si no hay sesión) antes de redirigir a Google.
- `src/app/api/auth/google/callback/route.ts`: obtener `sesionActual()` (si no hay sesión, redirigir a `/login`), y pasar `sesion.perfilId` a `guardarToken`.
- `src/app/api/gmail/sync/route.ts`: pasar `sesion.perfilId` a `sincronizarDesdeGmail(...)`.
- `src/app/api/finanzas/route.ts` (GET): cambiar `clienteAutenticado()` por `clienteAutenticado(sesion.perfilId)`.

**Depende de:** Tareas 4 y 6.
**Verificación:** con sesión iniciada, pegar `/api/auth/google` en el navegador debe redirigir a la pantalla de consentimiento de Google (una vez haya credenciales reales, ver Tarea 9); sin sesión, debe rechazar con 401/redirect.

### 8. UI: conectar y sincronizar desde Cuentas
**Archivo nuevo:** `src/components/ConexionGmail.tsx` (client component)
**Archivo:** `src/app/(app)/cuentas/page.tsx`

- `ConexionGmail` recibe `gmailConectado: boolean` como prop inicial (calculado server-side en `CuentasPage` llamando `clienteAutenticado(sesion.perfilId)` directamente, sin ida y vuelta extra al cliente).
- Si no está conectado: botón "Conectar Gmail" que navega a `/api/auth/google` (redirect completo de página, no fetch).
- Si está conectado: badge "Gmail conectado" + botón "Sincronizar correos" que hace `POST /api/gmail/sync`, muestra el resultado (`gastosNuevos`, `sinMatch`) con un `Alert`, y - si hubo gastos nuevos - refresca la página o dispara un `router.refresh()` para que el resto del dashboard (Panel, Movimientos) refleje los montos nuevos la próxima vez que se visiten.
- Insertar `<ConexionGmail gmailConectado={...} />` en `CuentasPage`, debajo del grid de fuentes.

**Depende de:** Tarea 7.
**Verificación:** en el navegador, ver el estado correcto (conectado/no conectado) y que "Sincronizar correos" muestre un resultado (aunque sea "0 gastos nuevos" si no hay credenciales reales todavía).

### 9. Configuración de credenciales de Google Cloud (setup, no código)
- Guiar al usuario a crear un proyecto/credenciales OAuth 2.0 en Google Cloud Console (tipo "Web application"), habilitar la Gmail API, y registrar **dos** redirect URIs autorizados: `http://localhost:3000/api/auth/google/callback` (local) y el de producción en Vercel.
- Completar `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` en `.env.local` (local) y como variables de entorno en Vercel (producción) — mismo patrón ya usado con las variables de Supabase.
- Actualizar `.env.local.example` si hace falta aclarar algo del proceso.

**Depende de:** nada técnicamente, pero sin esto ninguna de las tareas 7-8 se puede probar de punta a punta contra Google real.
**Verificación:** `GET /api/auth/google` redirige a una pantalla real de consentimiento de Google (no a un error de configuración).

### 10. Verificación end-to-end
- `npm run build` sin errores de TypeScript.
- Con credenciales reales configuradas (Tarea 9) y sesión iniciada:
  1. "Cuentas" muestra "Gmail no conectado" + botón conectar.
  2. Conectar Gmail → pantalla de Google → autorizar → vuelve a "Cuentas" con "Gmail conectado".
  3. "Sincronizar correos" trae los gastos nuevos de Davivienda/Bancolombia (si hay correos reales de esos remitentes en la bandeja) sin duplicar en una segunda corrida.
  4. El Panel y Movimientos reflejan los gastos nuevos.
  5. Confirmar en Supabase que `gmail_tokens` tiene una fila para el perfil real, y que `movimientos` tiene las filas nuevas con `fuente: "bancolombia"` o `"davivienda"`.
