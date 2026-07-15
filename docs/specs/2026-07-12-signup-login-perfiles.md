# Signup y login con perfiles separados

## Overview

Hoy el dashboard es de acceso libre: cualquiera que abra la app ve los datos financieros directamente, sin ninguna protección. Este feature agrega un signup/login básico con contraseña, de forma que el dashboard quede protegido detrás de una sesión, y de paso habilita que existan **varios perfiles**, cada uno con su propio conjunto de datos financieros (gastos, ahorro, inversión, config), completamente aislado del resto. El registro de cuentas nuevas queda controlado con una clave de invitación, para que no cualquiera pueda crear un perfil.

## Usuario Objetivo

El usuario objetivo es **cualquier persona que quiera llevar sus finanzas personales** con esta app, no solo el dueño del proyecto. Cada persona entra con su propio perfil (correo y contraseña) y ve exclusivamente sus propios datos — gastos, ahorro, inversión y config son suyos, nunca compartidos ni visibles para otro perfil. El dueño del proyecto (aslopezac672@gmail.com) sigue controlando quién puede sumarse mediante la clave de invitación, pero una vez dentro, cada perfil usa el dashboard en igualdad de condiciones.

## Contexto del problema

Actualmente:
- No hay ninguna barrera de acceso: quien tenga la URL ve los gastos, ahorro e inversión sin loguearse.
- Solo existe un set de datos (`data/gastos.json`, `data/config.json`, `data/categorias.json`) compartido por cualquiera que entre — no hay forma de separar la información de distintas personas.

Este feature resuelve ambos problemas: agrega una puerta de entrada con contraseña, y estructura los datos para que cada perfil tenga su propio espacio aislado.

## Alcance v1

**Incluye:**
- Página de **signup**: correo, contraseña, y clave de invitación (definida de antemano por el dueño del proyecto, fuera del control de versiones).
- Página de **login**: correo y contraseña.
- Sesión persistente (~30 días) mediante cookie; si la sesión es válida, se entra directo al dashboard sin volver a loguearse.
- Todas las rutas del dashboard y sus API quedan protegidas: sin sesión válida, se redirige a `/login`.
- Cada perfil tiene su propio conjunto de datos financieros (gastos, ahorro, inversión, categorías, config mensual), completamente separado de los demás perfiles.
- Botón de **cerrar sesión**.
- Los perfiles nuevos (incluido el primero que cree el dueño del proyecto) **arrancan vacíos** — los datos actuales en `/data` no se migran automáticamente a ningún perfil.

**Explícitamente fuera de v1:**
- Recuperación de contraseña ("olvidé mi contraseña") — si alguien pierde su clave, se resetea manualmente editando el archivo local.
- Edición de perfil (cambiar correo, cambiar contraseña, borrar cuenta) desde la UI.
- Roles o permisos distintos entre perfiles (todos los perfiles tienen las mismas capacidades sobre sus propios datos).
- Verificación de correo (el correo es solo un identificador de login, no se envía nada a esa dirección).
- Límite explícito de cantidad de perfiles — el único control de acceso al registro es conocer la clave de invitación.

## Comportamiento esperado

**Signup:**
1. El usuario entra a `/signup` y completa correo, contraseña y clave de invitación.
2. Si la clave de invitación es incorrecta, se muestra un error claro y no se crea la cuenta.
3. Si el correo ya está registrado, se muestra un error indicando que ya existe una cuenta con ese correo.
4. Si todo es válido, se crea el perfil (con su propio espacio de datos vacío), se inicia sesión automáticamente, y se redirige al dashboard.

**Login:**
1. El usuario entra a `/login` con correo y contraseña.
2. Si las credenciales no coinciden, se muestra un error genérico ("correo o contraseña incorrectos") sin indicar cuál de los dos falló, por seguridad.
3. Si son correctas, se crea la sesión (cookie ~30 días) y se redirige al dashboard.

**Acceso al dashboard:**
1. Cualquier intento de entrar a `/` (o a cualquier ruta del dashboard/API) sin sesión válida redirige a `/login`.
2. Con sesión válida, el dashboard muestra y opera exclusivamente sobre los datos del perfil logueado — nunca mezcla ni expone datos de otro perfil.
3. Existe un botón visible (en el topbar o sidebar) para cerrar sesión, que borra la cookie y redirige a `/login`.

**Cierre de sesión:**
1. Al cerrar sesión, se invalida la cookie y cualquier intento posterior de acceder al dashboard vuelve a pedir login.

## Posibles errores y mitigaciones

- **Clave de invitación incorrecta o no configurada:** se muestra error en el formulario de signup; si no está configurada en el entorno, el signup se bloquea por completo con un mensaje claro (no se crea cuenta sin clave).
- **Correo duplicado en signup:** error explícito, no se sobrescribe el perfil existente.
- **Contraseña incorrecta en login:** error genérico ("correo o contraseña incorrectos"), sin dar pistas de cuál campo falló.
- **Sesión expirada o cookie manipulada/inválida:** se trata igual que "sin sesión" — redirige a `/login` sin exponer datos.
- **Intento de acceder a datos de otro perfil (vía API):** cada request se resuelve siempre contra el perfil de la sesión actual; no hay forma de pasar el id de otro perfil por parámetro.
- **Perfil sin datos aún (recién creado):** el dashboard debe mostrar el estado vacío/cero de forma normal (mismo comportamiento que si no hubiera gastos registrados), sin errores.
