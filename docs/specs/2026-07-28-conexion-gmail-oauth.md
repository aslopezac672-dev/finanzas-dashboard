# Conexión de Gmail vía OAuth (Davivienda + Bancolombia)

## Overview

Hoy la única forma de traer gastos de los correos al dashboard es que Claude lea el Gmail manualmente y corra un script. Este feature agrega un botón real en la app para que el usuario **conecte su propia cuenta de Gmail** (login de Google, sin que Claude intervenga) y sincronice sus gastos de Davivienda y Bancolombia con un clic, desde el dashboard.

## Usuario Objetivo

El dueño del proyecto (aslopezac672@gmail.com), en el momento en que quiere actualizar sus gastos del mes sin pedirle a Claude que lea sus correos — entra al dashboard, conecta su Gmail una vez, y después solo aprieta "Sincronizar" cuando quiere traer los movimientos nuevos.

## Contexto del problema

Actualmente:
- El único pipeline real es `scripts/ingesta-davivienda.mjs`, que Claude corre a mano después de leer los correos con su propio conector de Gmail — no hay forma de que el usuario lo dispare por su cuenta.
- Existe un scaffold de OAuth sin usar (`src/app/api/auth/google/*`, `src/lib/google/oauth.ts`, `src/lib/google/gmail.ts`, `/api/gmail/sync`) que nunca se activó, y tiene un bug de fondo: guarda el token en un solo archivo global (`data/gmail-token.json`), no por perfil — inválido ahora que la app tiene múltiples perfiles.
- El parser de Bancolombia era un stub sin validar; ya se reemplazó por uno real (compra con tarjeta débito + transferencia por llave/Bre-B) en un PR aparte, usando correos reales del usuario.

Este feature resuelve la dependencia de Claude para el día a día: una vez conectado, el usuario sincroniza sus propios correos cuando quiera.

## Alcance v1

**Incluye:**
- Botón **"Conectar Gmail"** (en Cuentas) que dispara el login de Google y guarda el permiso de lectura de Gmail asociado al perfil logueado.
- Botón **"Sincronizar correos"** que, una vez conectado, busca los correos nuevos de Davivienda y Bancolombia, extrae los gastos, y los agrega al dashboard (mismo criterio de "fusionar sin duplicar" que ya usa `fusionarGastos`).
- El token de Gmail se guarda en Supabase, **aislado por perfil** (nunca en un archivo JSON ni compartido entre perfiles).
- Indicador de estado: si Gmail está conectado o no, visible donde estén los botones.
- Cobertura de bancos en esta iteración: **Davivienda** (gastos) y **Bancolombia** (gastos: compra con débito + transferencia por llave). Ambos parsers ya están validados con correos reales.

**Explícitamente fuera de v1:**
- **Ingreso/nómina de Bancolombia**: no se parsea ningún correo de nómina. El ingreso mensual sigue siendo 100% manual en "Al iniciar el mes" (decisión explícita del usuario).
- **Nu (ahorro) y Happi (inversión)**: sus parsers siguen siendo stubs sin validar; no se activan en este feature.
- **Sincronización automática/programada** (cron): la sincronización es manual, con un botón — el usuario decide cuándo traer los correos nuevos.
- **Desconectar Gmail** desde la UI, o reconectar con otra cuenta distinta a la ya conectada.
- Otros tipos de movimiento de Bancolombia no vistos todavía (tarjeta de crédito, retiros, PSE, etc.) — solo compra con débito y transferencia por llave.

## Comportamiento esperado

**Conectar Gmail:**
1. El usuario entra a "Cuentas" y ve un estado "Gmail no conectado" con un botón "Conectar Gmail".
2. Al hacer clic, se redirige al consentimiento de Google (mismo scope de solo lectura que ya define el scaffold: `gmail.readonly`).
3. Si el usuario autoriza, vuelve al dashboard y el estado cambia a "Gmail conectado" — el token queda guardado en Supabase asociado a su perfil.
4. Si cancela o hay un error, vuelve al dashboard con un mensaje de error claro, sin romper la sesión ni el resto del dashboard.

**Sincronizar correos:**
1. Con Gmail conectado, el usuario aprieta "Sincronizar correos".
2. La app busca los correos de Davivienda y Bancolombia de los últimos ~60 días (mismo criterio que ya usan los parsers), extrae los gastos con los parsers ya validados, y los agrega a los movimientos del perfil sin duplicar (por id de correo).
3. Al terminar, se muestra un resumen: cuántos gastos nuevos se agregaron, y el dashboard (Panel, Movimientos, Gastos por categoría) refleja los nuevos montos de inmediato.
4. Si no hay correos nuevos, se informa igual ("No hay gastos nuevos") — no es un error.

**Estados de error:**
1. Si el token expiró o el usuario revocó el acceso desde su cuenta de Google, "Sincronizar" falla con un mensaje claro pidiendo reconectar, y el estado vuelve a "Gmail no conectado".
2. Si faltan las credenciales de Google Cloud (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`/`GOOGLE_REDIRECT_URI`) en el entorno, el botón "Conectar Gmail" muestra un error explícito en vez de fallar en silencio.

## Posibles errores y mitigaciones

- **Credenciales de Google Cloud no configuradas**: error explícito al intentar conectar, mencionando qué variable falta (mismo patrón ya usado con Supabase/`AUTH_SECRET`).
- **Token expirado o revocado**: la sincronización falla con un mensaje claro ("Reconectá tu Gmail"), sin afectar el resto de la sesión ni los datos ya guardados.
- **Correo que no matchea ningún formato conocido**: se descarta silenciosamente (se cuenta como "sin match" en el resumen), igual que ya hacen los parsers hoy — no es un error visible para el usuario.
- **Dos sincronizaciones casi simultáneas**: `fusionarGastos` ya dedupe por id de correo, así que correr "Sincronizar" dos veces seguidas no duplica gastos.
- **Límite de la API de Gmail (rate limit)**: la sincronización de un solo usuario, manual, está muy por debajo de los límites de Gmail API — no se espera que ocurra en este alcance, pero si pasa, se muestra el error tal cual devuelve la API en vez de fallar en silencio.
- **Redirect URI distinto entre local y producción**: hay que registrar ambos (`http://localhost:3000/api/auth/google/callback` y el de Vercel) como URIs autorizados en Google Cloud — se documenta en `.env.local.example` y en la guía de configuración.
