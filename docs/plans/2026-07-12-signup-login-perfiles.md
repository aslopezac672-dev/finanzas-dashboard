# Plan de implementación: Signup y login con perfiles separados

## Objetivo

Construir un signup/login con contraseña (Approach A del brainstorming: cookie de sesión firmada con `jose`) que proteja todo el dashboard y separe los datos financieros por perfil. Cada perfil vive en su propia carpeta dentro de `/data`, y un middleware de Next.js bloquea el acceso a cualquier ruta (página o API) sin una sesión válida.

## Contexto del problema

Hoy `storage.ts` lee/escribe un único set de archivos globales (`data/gastos.json`, `config.json`, `categorias.json`) y no existe ningún control de acceso: `page.tsx` renderiza el dashboard directo. Para soportar perfiles con datos aislados, `storage.ts` y `resumen.ts` deben parametrizarse por `perfilId`, y hay que introducir una capa de autenticación (hash de contraseña, sesión firmada, middleware) que hoy no existe en el proyecto. `data/` ya está en `.gitignore`, así que los nuevos archivos de perfiles/datos no requieren tratamiento especial de privacidad adicional.

## El spec de referencia

Ver [`docs/specs/2026-07-12-signup-login-perfiles.md`](../specs/2026-07-12-signup-login-perfiles.md).

**Alcance v1 (resumen):** signup (correo + contraseña + clave de invitación) y login (correo + contraseña), sesión persistente ~30 días vía cookie, todas las rutas del dashboard protegidas, datos completamente aislados por perfil, perfiles nuevos arrancan vacíos (sin migrar `/data` actual), botón de logout. Fuera de alcance: recuperar contraseña, editar perfil, roles, verificación de correo, límite explícito de perfiles.

**Comportamiento esperado (resumen):** clave de invitación incorrecta o correo duplicado bloquean el signup con error explícito; login con credenciales inválidas muestra error genérico; sin sesión válida cualquier ruta protegida redirige a `/login`; cada request opera siempre sobre el perfil de la sesión actual, nunca sobre uno pasado por parámetro.

## Tareas

### 1. Dependencias
Agregar `bcryptjs` (hash de contraseña, JS puro) y `jose` (firmar/verificar JWT, compatible con Edge Runtime para el middleware).
- Archivos: `package.json`.
- Comando: `npm install bcryptjs jose` + `npm install -D @types/bcryptjs`.
- Verificación: `npm run build` no falla por dependencias faltantes.

### 2. Tipos de dominio para perfiles
Agregar a `src/lib/types.ts`:
```ts
export interface Perfil {
  id: string;
  email: string;
  passwordHash: string;
  creadoEn: string; // ISO
}
export interface PerfilesStore {
  perfiles: Perfil[];
}
```
- Verificación: compila sin errores de tipos.

### 3. Reestructurar `storage.ts` por perfil
- `data/perfiles.json` (raíz, fuera de cualquier carpeta de perfil): lista de cuentas (`PerfilesStore`). Nuevas funciones `leerPerfiles`, `guardarPerfiles`, `buscarPerfilPorEmail(email)`, `buscarPerfilPorId(id)`, `crearPerfil({email, passwordHash})` (genera `id`, agrega a la lista, crea la carpeta `data/perfiles/<id>/` con los 3 JSON vacíos vía `asegurarDir`).
- `leerConfig`, `guardarConfig`, `leerCategorias`, `guardarCategorias`, `leerGastos`, `guardarGastos`, `fusionarGastos` pasan a recibir `perfilId: string` como primer argumento y resuelven la ruta como `path.join(DATA_DIR, "perfiles", perfilId, archivo)`.
- Archivos: `src/lib/storage.ts`.
- Dependencia: Tarea 2 (tipos).
- Verificación: `leerConfig("test-id")` crea `data/perfiles/test-id/config.json` con la semilla por defecto si no existe.

### 4. Actualizar `resumen.ts`
`calcularResumen(perfilId: string, mes?: string)` — pasa `perfilId` a `leerConfig`/`leerCategorias`/`leerGastos`.
- Archivos: `src/lib/resumen.ts`.
- Dependencia: Tarea 3.
- Verificación: compila; la firma nueva rompe temporalmente a los callers (se arreglan en tareas 8-9).

### 5. Hash de contraseña
`src/lib/auth/password.ts`: `hashPassword(password: string): Promise<string>` y `verifyPassword(password: string, hash: string): Promise<boolean>` usando `bcryptjs` (costo 10).
- Dependencia: Tarea 1.
- Verificación: hash de una contraseña de prueba y `verifyPassword` da `true` con la original y `false` con otra.

### 6. Sesión firmada (JWT)
`src/lib/auth/session.ts` (sin `server-only`, debe poder correr en el middleware/Edge Runtime):
- `crearTokenSesion({ perfilId, email })`: firma un JWT (`HS256`) con `jose`, `exp` a 30 días, secret desde `process.env.AUTH_SECRET`.
- `verificarTokenSesion(token)`: verifica y devuelve el payload, o `null` si es inválido/expiró.
- Constante `COOKIE_SESION = "session"`.
- Archivos: `src/lib/auth/session.ts`.
- Dependencia: Tarea 1.
- Verificación: firmar y verificar un token de prueba en un script/test manual da el payload esperado; un token alterado devuelve `null`.

### 7. Helper de sesión actual (server-only)
`src/lib/auth/sesion-actual.ts`: `sesionActual()` — lee la cookie `COOKIE_SESION` vía `next/headers` `cookies()` y devuelve `{ perfilId, email } | null` usando `verificarTokenSesion`. Se usa desde Server Components y route handlers (Node runtime), no desde el middleware.
- Dependencia: Tarea 6.
- Verificación: llamada sin cookie devuelve `null`; con cookie válida devuelve el payload.

### 8. API routes de autenticación
- `src/app/api/auth/signup/route.ts` (POST): body `{ email, password, claveInvitacion }`.
  1. Si `process.env.SIGNUP_INVITE_CODE` no está configurado o `claveInvitacion` no coincide → 400 con error claro.
  2. Si `buscarPerfilPorEmail(email)` ya existe → 400 "ya existe una cuenta con ese correo".
  3. `hashPassword`, `crearPerfil`, `crearTokenSesion`, setear cookie `httpOnly`, `secure` (en prod), `sameSite: "lax"`, `maxAge` 30 días.
  4. Devuelve `{ ok: true }`.
- `src/app/api/auth/login/route.ts` (POST): body `{ email, password }`. Busca perfil por email; si no existe o `verifyPassword` falla → 401 `"correo o contraseña incorrectos"` (mismo mensaje en ambos casos). Si es válido, igual que signup: firma token, setea cookie, `{ ok: true }`.
- `src/app/api/auth/logout/route.ts` (POST): borra la cookie de sesión (`maxAge: 0`), `{ ok: true }`.
- Dependencia: Tareas 3, 5, 6.
- Verificación: `curl`/Thunder Client contra los 3 endpoints con casos válidos e inválidos (clave de invitación mala, correo duplicado, credenciales malas) — status codes y mensajes correctos; la cookie se setea/borra según corresponda.

### 9. Middleware de protección de rutas
`src/middleware.ts` en la raíz de `src/`:
- `matcher` excluye `_next/static`, `_next/image`, `favicon.ico`.
- Rutas públicas: `/login`, `/signup`, `/api/auth/login`, `/api/auth/signup`.
- Para el resto: lee la cookie de sesión, la verifica con `verificarTokenSesion` (Edge-compatible por `jose`).
  - Sin sesión válida y la ruta empieza con `/api/` → `401 { error: "No autenticado" }`.
  - Sin sesión válida y es una página → redirige a `/login`.
  - Con sesión válida → `NextResponse.next()`.
- Dependencia: Tarea 6.
- Verificación: entrar a `/` sin cookie redirige a `/login`; llamar `/api/finanzas` sin cookie da 401; con cookie válida ambas pasan.

### 10. Adaptar API routes existentes al perfil de la sesión
- `src/app/api/finanzas/route.ts` (GET y POST): resolver `perfilId` con `sesionActual()` (defensivo: si es `null`, 401 — aunque el middleware ya debería garantizarlo). Pasar `perfilId` a `calcularResumen`, `leerConfig`, `guardarConfig`.
- `src/app/api/categorias/route.ts` (POST y DELETE): mismo patrón con `leerCategorias`/`guardarCategorias`.
- Dependencia: Tareas 4, 7, 9.
- Verificación: con dos perfiles distintos (dos cookies de sesión), cada uno solo ve/edita sus propias categorías y config — confirmar manualmente que no hay fuga cruzada.

### 11. Adaptar `page.tsx` (Home) al perfil de la sesión
Resolver `sesionActual()` server-side (el middleware garantiza que existe), pasar `perfilId` a `calcularResumen`, y pasar el `email` de la sesión a `Topbar`.
- Archivos: `src/app/page.tsx`.
- Dependencia: Tareas 4, 7.
- Verificación: el dashboard renderiza el resumen correcto del perfil logueado.

### 12. Páginas de login y signup
- `src/app/login/page.tsx`: client component, formulario (correo, contraseña), POST a `/api/auth/login`, en éxito `router.push("/")` (o `router.refresh()` + push), en error muestra el mensaje devuelto por la API. Estilo simple reusando las clases de Tailwind ya definidas en `globals.css` (fondo `bg`, tarjeta `surface`, etc.), sin Sidebar/Topbar.
- `src/app/signup/page.tsx`: mismo patrón con (correo, contraseña, clave de invitación), POST a `/api/auth/signup`.
- Ambas páginas enlazan entre sí ("¿ya tienes cuenta? Inicia sesión" / "¿no tienes cuenta? Regístrate").
- Dependencia: Tarea 8.
- Verificación manual en navegador: signup con clave correcta crea cuenta y entra al dashboard; signup con clave incorrecta muestra error y no crea nada; login con credenciales malas muestra error genérico; login correcto entra al dashboard.

### 13. Botón de cerrar sesión en el Topbar
Nuevo componente client `src/components/UsuarioMenu.tsx`: recibe `email`, muestra la inicial (primera letra del correo) en el círculo donde hoy está la "A" fija, con un botón/menu que hace POST a `/api/auth/logout` y redirige a `/login`.
- `src/components/Topbar.tsx` pasa a recibir `email: string` como prop (viene de `page.tsx`) y usa `UsuarioMenu` en vez del `div` hardcodeado con "A".
- Dependencia: Tareas 8, 11.
- Verificación: clic en cerrar sesión borra la cookie y cualquier navegación posterior redirige a `/login`.

### 14. Variables de entorno
Agregar a `.env.local.example` (y documentar que hay que copiarlas a `.env.local`, ya gitignored):
```
# Secret para firmar las cookies de sesión (cualquier string largo y aleatorio)
AUTH_SECRET=

# Clave de invitación requerida para crear una cuenta nueva en /signup
SIGNUP_INVITE_CODE=
```
- Dependencia: ninguna (puede hacerse en paralelo).
- Verificación: sin `AUTH_SECRET`/`SIGNUP_INVITE_CODE` configurados, el signup/login fallan con un error claro en vez de comportarse de forma insegura o silenciosa.

### 15. Actualizar el script de ingesta de Davivienda
`scripts/ingesta-davivienda.mjs` hoy escribe directo en `data/gastos.json` (global). Con datos separados por perfil, debe recibir el `perfilId` como argumento de línea de comandos y escribir en `data/perfiles/<perfilId>/gastos.json`.
- Uso nuevo: `node scripts/ingesta-davivienda.mjs <perfilId>`.
- Si no se pasa `perfilId`, el script termina con error explicando cómo obtenerlo (ver `data/perfiles.json`).
- Archivos: `scripts/ingesta-davivienda.mjs`.
- Dependencia: Tarea 3 (estructura de carpetas por perfil).
- Verificación: correr el script con un `perfilId` de prueba y confirmar que escribe en la carpeta correcta, sin tocar otros perfiles.

### 16. Verificación manual end-to-end
Con el server corriendo:
1. Ir a `/` sin sesión → redirige a `/login`.
2. Signup con clave de invitación incorrecta → error, no crea cuenta.
3. Signup válido (perfil A) → entra al dashboard vacío.
4. Cerrar sesión, signup de un segundo perfil (perfil B) con datos distintos (config/categoría) → confirmar que perfil A y B no se mezclan.
5. Logout y login de vuelta a cada perfil → cada uno ve solo lo suyo.
- Dependencia: todas las anteriores.

## Notas fuera de alcance (no tocar en este plan)
- Los módulos OAuth obsoletos (`src/app/api/auth/google/*`, `src/lib/google/oauth.ts`, `src/lib/google/gmail.ts`, `googleapis`) no se tocan aquí — es limpieza aparte, ya señalada en `CLAUDE.md`.
- No se implementa recuperación de contraseña, edición de perfil, ni roles — confirmado como fuera de alcance en el spec.
