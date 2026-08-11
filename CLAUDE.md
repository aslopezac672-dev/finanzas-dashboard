# CLAUDE.md

Guía del proyecto para Claude Code. Este archivo es la memoria de trabajo del proyecto: descríbe qué se está construyendo, las decisiones tomadas y las convenciones a respetar.

## Qué es este proyecto

Dashboard personal de finanzas. Objetivos principales:

1. **Lectura de gastos por correo** — Conectarse a Gmail, leer las notificaciones de los bancos y actualizar automáticamente lo **consumido este mes**.
2. **Vista de patrimonio** — Mostrar cuánta plata va **invertida** y cuánta va **ahorrada**.
3. **Calculador mensual** — A partir del ingreso mensual, permite definir cuánto se invierte y calcula cuánta plata queda **restante / disponible**.

Es un proyecto de uso personal (un solo usuario: aslopezac672@gmail.com).

## Stack y decisiones tomadas

| Área | Decisión |
|------|----------|
| Framework | **Next.js + React (TypeScript)** — full-stack, frontend + API routes en un solo proyecto |
| Lectura de correos | **OAuth de Gmail real, en la app** (`gmail.readonly`). El usuario conecta su cuenta desde "Cuentas", la app llama a la API de Gmail con `googleapis`, corre los parsers por banco y guarda los movimientos en Supabase. Hay un botón manual ("Sincronizar correos") y un cron diario de Vercel que hace lo mismo automáticamente. Reemplaza al enfoque inicial (Claude leyendo con su conector de Gmail y escribiendo JSON a mano), que solo se usó para arrancar Davivienda. Ver `docs/specs/2026-07-28-conexion-gmail-oauth.md` y `docs/specs/2026-08-02-sincronizacion-automatica-gmail.md`. |
| Moneda | **Peso colombiano (COP)** — formato `$1.000.000`, punto como separador de miles, sin decimales |
| Almacenamiento | **Supabase (Postgres)** — perfiles, config mensual, categorías, movimientos/gastos, cuentas y gastos fijos viven en tablas de Supabase (acceso solo server-side con la service role key, ver `src/lib/supabase.ts` y `supabase/schema.sql`). Se migró desde JSON local porque el filesystem de Vercel es efímero (ver `docs/specs/2026-07-24-migracion-completa-supabase.md`) |
| Idioma de la app y del código de dominio | Español (la UI y los términos de negocio: gastos, ahorro, inversión, restante) |

## Cuentas y fuentes de datos (correos en Gmail)

El usuario tiene varias cuentas, cada una cumple un rol distinto. Todas notifican por correo al Gmail conectado.

| Fuente | Rol | Qué representa en el dashboard |
|--------|-----|-------------------------------|
| **Bancolombia** | Nómina | Aquí **llega el ingreso** mensual |
| **Davivienda** | Cuenta de uso diario | La mayoría de los **gastos** salen de aquí |
| **Nu (Nubank)** | Ahorros | Los movimientos aquí cuentan como **ahorro** |
| **Happi** | Inversiones | App de inversión. Llega como un **correo de PSE** que muestra lo que se **invierte cada mes** |

> Nota: los remitentes/patrones exactos de cada banco deben confirmarse leyendo correos reales antes de codificar los parsers. Ver "Preguntas abiertas".

## Lógica financiera (reglas de negocio)

- **Consumido / Gastos del mes** — Suma de los gastos detectados en los correos (principalmente Davivienda) dentro del mes en curso.
- **Invertido** — Definido por **categorías manuales**. Happi aporta el dato de la inversión mensual (correo PSE), pero el usuario confirma/clasifica qué cuenta como inversión.
- **Ahorrado** — Definido por **categorías manuales** (principalmente Nu). No se calcula automáticamente; el usuario marca qué movimientos son ahorro.
- **Calculador mensual** — El usuario **define manualmente cada mes** cuánto va a invertir. El dashboard calcula lo **restante**:
  ```
  restante = ingreso_mensual − gastos_del_mes − inversión_definida_manualmente
  ```
  (ajustar la fórmula si el ahorro debe restarse aparte — ver Preguntas abiertas.)

## Convenciones

- Todos los montos se manejan internamente como números enteros en COP; el formateo `$1.000.000` es solo de presentación (crear un helper `formatCOP`).
- La "vista mensual" siempre se refiere al mes calendario en curso salvo que el usuario elija otro.
- La lectura de correos usa OAuth real de Gmail (`gmail.readonly`), operado por la app — no por Claude. El token vive en la tabla `gmail_tokens` de Supabase, aislado por perfil.
- Al parsear correos, no asumir formatos: validar con correos reales y manejar el caso de correos que no matcheen.

## Seguridad / privacidad

- La integración con el correo usa **OAuth 2.0 de Google** (`src/lib/google/oauth.ts`, `src/lib/google/gmail.ts`). El proyecto sí guarda `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`/`GOOGLE_REDIRECT_URI` (y `CRON_SECRET` para el cron) en variables de entorno — ver `.env.local.example` — y el refresh token de cada perfil en Supabase (`gmail_tokens`), nunca en un archivo ni compartido entre perfiles.
- Si Google devuelve `invalid_grant` (token expirado o revocado), la app borra el token guardado y el perfil vuelve a mostrar "Gmail no conectado" para poder reconectar. Causa típica: la app de OAuth en Google Cloud Console sigue en estado **"Testing"**, y Google expira los refresh tokens emitidos ahí cada 7 días — pasarla a "In production" evita esa expiración recurrente.
- Los datos financieros (JSON de gastos/ahorros/inversiones) son personales: mantenerlos fuera de control de versiones si el repo se llega a compartir.

## Preguntas abiertas (por definir durante el desarrollo)

- Remitentes/asuntos exactos de Bancolombia, Davivienda, Nu y Happi, y el formato del monto en cada correo (para escribir los parsers).
- ¿El **ahorro** se resta también del ingreso en el calculador, o solo se muestra como saldo acumulado?
- ¿Se necesita histórico por meses (comparar meses anteriores) o solo el mes actual?
- ¿Cómo se ingresa el **ingreso mensual**: se lee del correo de nómina de Bancolombia o lo escribe el usuario a mano?
- ¿El correo PSE de Happi trae el monto invertido de forma parseable o hay que ingresarlo manualmente?

## Skills del proyecto

Skills personalizados que viven en `.claude/skills/`:

- **brainstorming** (`.claude/skills/brainstorming/SKILL.md`) — Se usa al **iniciar un nuevo feature**. Hace preguntas para eliminar la ambigüedad del objetivo y al final presenta **2 o 3 approaches** para que el usuario elija cómo armar el plan. No escribe código ni el plan definitivo hasta que el usuario decide el enfoque.
- **design-spec** (`.claude/skills/design-spec/SKILL.md`) — Se usa **en la parte de ejecución**, justo después de que el objetivo y el approach ya quedaron claros (normalmente tras `brainstorming`) y **antes de escribir código**. Redacta el documento de especificación en `docs/specs/YYYY-MM-DD-titulo.md` desde el punto de vista del usuario, con las secciones Overview, Usuario Objetivo, Contexto del problema, Alcance v1, Comportamiento esperado y Posibles errores y mitigaciones. Termina con un **approval gate**: el usuario debe aprobar el spec (o pedir iterar) antes de pasar al plan.
- **design-plan** (`.claude/skills/design-plan/SKILL.md`) — Se usa justo después de que el usuario **aprueba el spec**. Genera el plan de implementación técnica en `docs/plans/YYYY-MM-DD-titulo.md`, con las secciones Objetivo, Contexto del problema, El spec de referencia, y la lista de tareas a implementar con detalles.
- **verify-after-changes** (`.claude/skills/verify-after-changes/SKILL.md`) — Se usa cuando la implementación del plan se considera **terminada**. Levanta el servidor, elige 5 casos de prueba importantes, los prueba en el navegador, y compara el resultado contra el plan y el spec. Arregla lo que falle y repite hasta dar **luz verde** para cerrar el feature.

### Flujo de ejecución de un feature nuevo
1. `brainstorming` — aclarar objetivo y elegir approach.
2. `design-spec` — documentar el approach elegido en `docs/specs/` → approval gate (aprobar o iterar).
3. `design-plan` — una vez aprobado el spec, generar el plan técnico en `docs/plans/`.
4. Implementación — se escribe el código siguiendo el plan.
5. `verify-after-changes` — probar los cambios en el navegador contra el plan y el spec, arreglar lo que falle, y dar luz verde.

## Enfoque elegido (iteración actual)

El proyecto arrancó con **Approach B — Vertical de gastos con Davivienda**, usando el conector de Gmail de Claude (sin OAuth) para no bloquearse en credenciales de Google Cloud. Ese approach ya fue **reemplazado**: desde `docs/specs/2026-07-28-conexion-gmail-oauth.md` la app tiene OAuth real y auto-gestiona sus correos.

- El usuario conecta su Gmail una vez desde "Cuentas" (`/api/auth/google` → consentimiento de Google → callback guarda el token en Supabase, por perfil).
- Con el token guardado, la app llama a la API de Gmail directamente (`src/lib/google/gmail.ts`, `googleapis`), corre los **parsers por banco** (`src/lib/google/parsers/*` — la misma lógica que ya se había validado con el conector de Claude, adaptada para recibir el texto del correo desde la API en vez del conector) y fusiona los gastos nuevos sin duplicar.
- Dos formas de disparar la sincronización: el botón manual **"Sincronizar correos"** (`POST /api/gmail/sync`) y un **cron diario de Vercel** a las 6am hora Colombia (`GET /api/cron/sync-gmail`, ver `docs/specs/2026-08-02-sincronizacion-automatica-gmail.md`) que recorre todos los perfiles con Gmail conectado.
- Bancos activos: **Davivienda** y **Bancolombia** (ambos solo gastos). Nu y Happi siguen con parsers stub sin validar.
- Si Google reporta el token expirado/revocado (`invalid_grant`), la app borra el token guardado y el perfil vuelve a "Gmail no conectado" para poder reconectar desde la UI.

## Estado del proyecto

Scaffolding completo y funcionando (Next.js 15 + React 19 + TypeScript + Tailwind, App Router, `src/`).

**Ya implementado:**
- Dominio: `formatCOP`/`parseCOP`, tipos, helpers de fecha (`fechaLargaES`, `diasRestantesMes`), capa de almacenamiento en Supabase (`src/lib/storage.ts`), y `calcularResumen`.
- **Migración completa a Supabase**: perfiles, config mensual, categorías, movimientos/gastos, cuentas y gastos fijos viven en tablas de Supabase (antes solo `perfiles`, el resto en JSON local — se migró porque el filesystem de Vercel es efímero). Ver `docs/specs/2026-07-24-migracion-completa-supabase.md` y `supabase/schema.sql`.
- **Gastos fijos**: tarjeta en el Panel para cargar gastos recurrentes (arriendo, suscripciones) que se suman solos cada mes a `gastosDelMes`. Ver `docs/specs/2026-07-23-gastos-fijos.md`.
- **Reskin "Finance Aid"**: rediseño editorial completo (paleta ink/paper/lime, tipografía Neue Machina/DM Sans/Arimo, sin toggle de tema), reemplazando el look "miplata" original.
- **UI "miplata"** (rediseño): shell con sidebar + topbar, tema claro (cream) / oscuro con toggle (variables CSS + `darkMode:"class"`). Panel con tarjetas: **Gasto por cuenta** (por banco, desde `resumen.gastos`), **Al iniciar el mes** (reparte el ingreso con % ahorro/inversión → "para gastar"), **Plata restante del mes** (presupuesto − gastado) y **Gastos por categoría** (mapeo comercio→categoría en `src/lib/categorias-gasto.ts`). Componentes en `src/components/` (Sidebar, Topbar, ThemeToggle, GastoPorCuenta, RepartirIngreso, PlataRestante, GastosPorCategoria, Dashboard, icons).
- **Modelo de config del mes extendido** (`ConfigMes`/`ResumenMensual`): además de `ingreso`/`inversionDefinida`, ahora `ahorroPct`, `inversionPct`, `presupuesto`. `POST /api/finanzas` hace update parcial y deriva `inversionDefinida` desde el % de inversión.
- **Ingesta inicial de Davivienda vía conector de Claude** (bootstrap, ya reemplazado por OAuth para uso diario): `scripts/ingesta-davivienda.mjs` + `data/correos-davivienda.json` → tabla `movimientos` de Supabase. Parser real en `src/lib/google/parsers/davivienda.ts` (filtra declinadas y holds). Julio 2026: 18 gastos aprobados = $367.300, verificado en el dashboard.
- **Conexión Gmail vía OAuth real** (`docs/specs/2026-07-28-conexion-gmail-oauth.md`): botón "Conectar Gmail" + "Sincronizar correos" en `/cuentas` (`src/components/ConexionGmail.tsx`), token por perfil en Supabase (`gmail_tokens`), parsers de Davivienda y Bancolombia activos.
- **Sincronización automática diaria** (`docs/specs/2026-08-02-sincronizacion-automatica-gmail.md`): cron de Vercel (`GET /api/cron/sync-gmail`, protegido con `CRON_SECRET`) que corre la misma lógica del botón manual para todos los perfiles con Gmail conectado.
- **Auto-reset de la conexión ante token muerto**: si Google devuelve `invalid_grant` al sincronizar (manual o cron), la app borra el token guardado (`eliminarGmailToken` en `src/lib/storage.ts`) para que el perfil vuelva a "Gmail no conectado" y el botón "Conectar Gmail" reaparezca — antes se quedaba mostrando "conectado" indefinidamente porque solo se chequeaba si existía una fila, no si el token seguía siendo válido.
- **Reclasificar categoría de un gasto** (`docs/specs/2026-08-10-reclasificar-categoria-gasto.md`): en "Movimientos", cada gasto tiene un selector para corregir su categoría (las 6 base o crear una nueva con nombre+emoji). Columnas `categoria`/`categoria_emoji` en `movimientos` (nullable); `agruparGastosPorCategoria` (`src/lib/categorias-gasto.ts`) resuelve en memoria con prioridad categoría propia → mapa por descripción (comercio) → heurístico regex, así la corrección se "recuerda" para todo gasto pasado/futuro con la misma descripción sin tocar el pipeline de sync. Endpoint `POST /api/movimientos/categorizar` con dedupe de nombre case-insensitive contra las 6 base y contra categorías ya creadas.
- API routes: `GET/POST /api/finanzas`, `POST/DELETE /api/categorias`.

**Decisiones tomadas sobre las Preguntas abiertas (provisionales, fáciles de cambiar):**
- El **ahorro** se muestra como saldo acumulado; NO se resta en el calculador.
- El **ingreso mensual** se ingresa a mano (a futuro leerlo de Bancolombia).
- El **monto de Happi (PSE)** se ingresa a mano hasta validar el correo real.

**Pendiente / próximos pasos:**
- Confirmar remitentes/asuntos y formato de monto reales de Nu y Happi para activar sus parsers (hoy son stubs sin validar).
- Pasar la app de OAuth en Google Cloud Console de "Testing" a "In production" para que los refresh tokens no expiren cada 7 días (causa raíz de los `invalid_grant` vistos en agosto 2026).
- Opcional: histórico por meses (los datos ya se guardan por mes) y clasificación de ingresos/ahorros/inversiones desde correos.

Para correr: `npm run dev` → http://localhost:3000. Build verificado con `npm run build`.
