# Migración de storage a Supabase

## Overview

Hoy los datos del dashboard (perfiles, config mensual, categorías y gastos) viven en archivos JSON locales dentro de `/data`, leídos y escritos por `src/lib/storage.ts` con `fs`. Este feature migra a Supabase (Postgres administrado) únicamente la parte de **perfiles** (identidad para el login/manejo de usuarios), manteniendo exactamente el mismo comportamiento de login propio (JWT + bcrypt + cookie de sesión). Config mensual, categorías y gastos **siguen en JSON** por ahora — se migrarán en una iteración futura si hace falta. El objetivo de esta iteración es tener la identidad de los perfiles en una base de datos real, sin cambiar nada de cara al usuario.

## Usuario Objetivo

El dueño del proyecto (aslopezac672@gmail.com) y cualquier otro perfil que se registre en el dashboard (ver `docs/specs/2026-07-12-signup-login-perfiles.md`). Para el usuario final, este feature es invisible: sigue entrando con su correo/contraseña, viendo su dashboard y editando su config/categorías igual que antes. El cambio es puramente de infraestructura, y limitado a dónde vive el registro de cuentas (signup/login).

## Contexto del problema

Actualmente:
- Los datos viven en archivos JSON dentro de `/data`, aislados por perfil en `data/perfiles/<perfilId>/*.json`, y la lista de cuentas en `data/perfiles.json`. Esto funciona para uso local, pero no escala a un entorno desplegado (por ejemplo Vercel), donde el sistema de archivos no es persistente entre despliegues/instancias.
- El usuario ya creó un proyecto en Supabase con la intención de resolver esto, mismo que se usa como primer paso solo para la gestión de usuarios (signup/login), acotando el riesgo del cambio antes de mover datos financieros.

Este feature resuelve el problema de persistencia para la identidad de los perfiles (quién puede entrar al dashboard), sin tocar todavía cómo se guardan los datos financieros ni la lógica de negocio.

## Alcance v1

**Incluye:**
- Las funciones de `src/lib/storage.ts` relacionadas con **perfiles** (`buscarPerfilPorEmail`, `buscarPerfilPorId`, `crearPerfil`, y lo que haga falta de `leerPerfiles`/`guardarPerfiles`) pasan a leer/escribir en una tabla `perfiles` de Supabase en vez de `data/perfiles.json`.
- El acceso a Supabase es **solo desde el servidor** (route handlers de auth), usando la *service role key*. No se expone ningún cliente de Supabase al navegador.
- Las rutas `/api/auth/login` y `/api/auth/signup` siguen funcionando igual (mismo JWT, misma cookie, mismos mensajes de error), solo que la búsqueda/creación de perfil ocurre contra Supabase.
- La tabla `perfiles` arranca **vacía**: no se migra el perfil que ya existe hoy en `data/perfiles.json` (el usuario deberá volver a crear su cuenta con signup).
- Se documenta en `.env.local.example` qué variables de entorno de Supabase hacen falta (Project URL y service role key), y el usuario las completa a mano en `.env.local` después de buscarlas en el dashboard de Supabase (Settings → API).

**Explícitamente fuera de v1:**
- **Config mensual, categorías y gastos siguen en JSON** (`data/perfiles/<perfilId>/*.json`), sin ningún cambio — `leerConfig`, `actualizarConfig`, `leerCategorias`, `actualizarCategorias`, `leerGastos`, `guardarGastos`, `fusionarGastos` no se tocan en esta iteración.
- `scripts/ingesta-davivienda.mjs` no cambia: sigue escribiendo en `data/perfiles/<perfilId>/gastos.json`.
- No se reemplaza el login actual por Supabase Auth — sigue siendo JWT + bcrypt + cookie propia.
- No se usa Row Level Security ni políticas por usuario de Supabase.
- No se migra el perfil/cuenta existente hacia la tabla nueva.
- No se agrega ningún cliente de Supabase accesible desde el navegador ni desde componentes cliente.
- No se cambia la UI ni el flujo de uso del dashboard: este feature no agrega ni quita pantallas.

**Nota:** dado que un perfil nuevo creado por signup queda con su `id` en Supabase, pero sus carpetas de datos (`data/perfiles/<perfilId>/`) se siguen creando en el filesystem local igual que hoy — la carpeta se crea con el mismo `id` que la fila de Supabase, así que todo sigue amarrado correctamente por `perfilId`.

## Comportamiento esperado

**Uso normal del dashboard (sin cambios visibles):**
1. El usuario hace login como siempre; su sesión sigue viniendo de la cookie JWT.
2. El dashboard carga su config, categorías y gastos exactamente igual que hoy, desde los archivos JSON del perfil — nada cambia en esta parte.

**Signup:**
1. Al crear una cuenta nueva, el perfil (correo + hash de contraseña) se inserta en la tabla `perfiles` de Supabase en vez de en `data/perfiles.json`.
2. Se sigue creando localmente la carpeta `data/perfiles/<perfilId>/` (con el mismo `id` que quedó en Supabase) para que config/categorías/gastos de ese perfil tengan dónde vivir, igual que hoy.

**Login:**
1. La búsqueda de perfil por correo (login) y por id (verificación de sesión) consulta la tabla `perfiles` de Supabase en vez de `data/perfiles.json`.

**Ingesta de correos (Davivienda):**
1. No cambia: `scripts/ingesta-davivienda.mjs` sigue leyendo `data/correos-davivienda.json`, parseando y escribiendo en `data/perfiles/<perfilId>/gastos.json` como hoy.

**Primer arranque / entorno nuevo:**
1. Si `.env.local` no tiene las variables de Supabase configuradas, cualquier intento de login o signup debe fallar con un mensaje de error claro (no un error críptico de conexión).
2. La tabla `perfiles` debe poder crearse en Supabase (vía SQL) antes de usar login/signup por primera vez contra ese proyecto.

## Posibles errores y mitigaciones

- **Faltan las variables de entorno de Supabase (`SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`):** login/signup lanzan un error explícito al primer intento de acceso a la tabla `perfiles`, mencionando qué variable falta (mismo patrón que ya existe hoy con `AUTH_SECRET`).
- **La tabla `perfiles` no existe todavía en el proyecto de Supabase:** las queries fallan con el error nativo de Postgres/Supabase (tabla inexistente); se documenta el SQL de creación de la tabla para correrlo una sola vez antes del primer uso.
- **Pérdida de conectividad con Supabase:** login/signup responden con un error controlado (igual que hoy se maneja cualquier falla de `fs`), sin romper la sesión de otros usuarios ya logueados (su cookie sigue siendo válida sin depender de Supabase).
- **El perfil existente en `data/perfiles.json` no se migra:** el usuario deberá crear su cuenta de nuevo vía signup una vez esté conectado a Supabase; sus datos financieros en `data/perfiles/<perfilId-viejo>/` no se pierden pero quedarán "huérfanos" hasta que se decida qué hacer con ellos (fuera de alcance de este spec).
- **Credenciales de Supabase filtradas:** el service role key nunca se expone al cliente ni se comitea; vive solo en `.env.local` (gitignored) y en las variables de entorno del entorno de despliegue.
