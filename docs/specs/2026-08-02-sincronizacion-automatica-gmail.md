# Sincronización automática diaria de Gmail

## Overview

Hoy sincronizar los gastos de Davivienda/Bancolombia requiere que el usuario entre a "Cuentas" y apriete "Sincronizar correos" cada vez. Este feature agrega una sincronización automática una vez al día (limitación del plan gratuito de Vercel), para que los gastos del día anterior ya estén cargados sin que el usuario tenga que acordarse de hacerlo a mano.

## Usuario Objetivo

El dueño del proyecto (aslopezac672@gmail.com), que ya conectó su Gmail (ver `docs/specs/2026-07-28-conexion-gmail-oauth.md`) y quiere revisar su Panel a la mañana sin tener que sincronizar manualmente primero.

## Contexto del problema

Actualmente:
- La sincronización de Gmail (Davivienda + Bancolombia) es 100% manual — el usuario tiene que recordar entrar a "Cuentas" y apretar el botón cada vez que quiere ver gastos nuevos.
- Esto se decidió a propósito como fuera de alcance en el feature de conexión OAuth ("Sincronización automática/programada (cron): la sincronización es manual, con un botón"), para no complicar la primera versión.
- El plan gratuito de Vercel (Hobby, el que usa este proyecto) limita los *cron jobs* a correr **como máximo una vez al día** — no es posible sincronizar en tiempo real ni cada pocas horas sin pasar a un plan pago. El usuario confirmó que una vez al día es suficiente.

## Alcance v1

**Incluye:**
- Un *cron job* de Vercel que corre **una vez al día, a las 6:00am hora Colombia (11:00 UTC)**.
- El cron sincroniza automáticamente los correos de Davivienda y Bancolombia para **todos los perfiles que ya conectaron Gmail** (hoy es uno solo, pero la lógica no asume un único perfil), usando exactamente la misma lógica de detección/dedupe que ya usa el botón manual (incluyendo el filtro que evita duplicar gastos ya reclasificados como fijos).
- El botón manual **"Sincronizar correos"** en Cuentas se mantiene disponible sin cambios, por si el usuario quiere forzar una sincronización antes de que corra el cron automático.
- El endpoint que dispara la sincronización automática queda protegido para que solo Vercel (el cron real) pueda invocarlo — no cualquiera que conozca la URL.

**Explícitamente fuera de v1:**
- No hay sincronización más de una vez al día (limitación de plan, no de diseño).
- No se le avisa al usuario (por correo, notificación push, etc.) cuando termina la sincronización automática — el usuario ve el resultado simplemente al entrar al dashboard.
- No se agrega ninguna pantalla nueva para configurar el horario del cron — queda fijo en 6:00am Colombia; cambiarlo requiere modificar el código.
- Perfiles sin Gmail conectado se ignoran silenciosamente en cada corrida (no es un error).

## Comportamiento esperado

**Corrida automática diaria:**
1. Todos los días a las 6:00am hora Colombia, sin que el usuario haga nada, el sistema busca todos los perfiles con Gmail conectado.
2. Para cada uno, sincroniza sus correos de Davivienda/Bancolombia igual que si hubiera apretado "Sincronizar correos" manualmente: detecta gastos nuevos, los agrega sin duplicar, y descarta los que ya están cubiertos por un gasto fijo.
3. Cuando el usuario entra al dashboard más tarde ese día, ya ve reflejados los gastos que se sincronizaron automáticamente esa mañana.

**Sincronización manual (sin cambios):**
1. El usuario sigue pudiendo apretar "Sincronizar correos" en Cuentas en cualquier momento, para traer gastos más recientes que los de la corrida automática de esa mañana.

**Perfil sin Gmail conectado:**
1. El cron simplemente lo salta — no genera ningún error ni intenta nada con ese perfil.

## Posibles errores y mitigaciones

- **Token de Gmail expirado o revocado para algún perfil**: ese perfil se salta en esa corrida (no rompe la sincronización de los demás perfiles); el usuario lo nota cuando entra a "Cuentas" y ve "Gmail no conectado", y puede reconectar manualmente como ya funciona hoy.
- **Alguien intenta invocar el endpoint del cron directamente (sin ser Vercel)**: se rechaza con un error de autenticación explícito — el endpoint verifica un secreto que solo Vercel conoce antes de ejecutar nada.
- **La sincronización automática falla a mitad de camino para un perfil** (ej. error de red con Gmail): no afecta a los demás perfiles de la misma corrida; los gastos que sí se llegaron a detectar antes del error quedan guardados (mismo comportamiento que ya tiene `fusionarGastos` hoy, que no es todo-o-nada).
- **El proyecto de Supabase está pausado a la hora del cron** (plan gratuito, se pausa por inactividad): esa corrida falla para todos los perfiles; no se reintenta automáticamente, simplemente se sincroniza igual la próxima corrida del día siguiente (o el usuario puede sincronizar manualmente apenas note que Supabase está despierto).
