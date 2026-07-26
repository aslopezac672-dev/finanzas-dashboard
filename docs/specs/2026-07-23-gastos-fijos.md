# Gastos fijos

## Overview

Hoy el dashboard solo detecta gastos puntuales (correos de banco o carga manual vía "Importar extracto"), pero no tiene forma de registrar gastos que se repiten todos los meses con el mismo valor aproximado — arriendo, servicios públicos, suscripciones. Este feature agrega una tarjeta de **"Gastos fijos"** en el Panel donde el usuario carga esos gastos una sola vez (nombre + valor) y quedan contando automáticamente cada mes, sin tener que volver a registrarlos.

## Usuario Objetivo

El dueño del proyecto (aslopezac672@gmail.com), en el momento en que revisa su Panel mensual y quiere que su arriendo, sus suscripciones (Netflix, Spotify) y sus servicios recurrentes ya estén reflejados en "lo gastado este mes" sin tener que pegarlos a mano cada vez desde un extracto o correo.

## Contexto del problema

Actualmente:
- Los únicos gastos que existen son los detectados en correos de banco o los cargados a mano una vez (vía "Importar extracto" / modal "Registrar gastos"), y esos gastos manuales quedan fechados solo en el mes en que se cargaron — el mes siguiente hay que volver a cargarlos si se quieren reflejar de nuevo.
- No hay ningún concepto de "esto se repite todos los meses". Para un gasto que es igual (o casi igual) mes a mes, como el arriendo o una suscripción, esto obliga a repetir manualmente la misma carga cada mes, algo tedioso y fácil de olvidar.
- Esto hace que "Plata restante del mes" y el % gastado no reflejen la realidad si el usuario no se acuerda de recargar sus gastos fijos ese mes.

Este feature resuelve el problema de tener que re-cargar lo mismo cada mes: el gasto fijo se define una vez y cuenta automáticamente de ahí en adelante.

## Alcance v1

**Incluye:**
- Tarjeta nueva **"Gastos fijos"** en el Panel, junto a las demás tarjetas del dashboard (Gasto por cuenta, Gasto diario, Plata restante, Gastos por categoría, Al iniciar el mes).
- Un formulario para **agregar** un gasto fijo: nombre (texto libre, ej. "Arriendo", "Netflix") y valor en COP.
- Lista de los gastos fijos ya creados, cada uno con nombre y valor, con acciones para **editar el valor** y **borrar**.
- El **total** de todos los gastos fijos activos se suma a "lo gastado este mes" (`gastosDelMes`), y por lo tanto afecta "Plata restante del mes" y el % gastado — se calcula igual todos los meses mientras el gasto fijo exista, sin que el usuario tenga que hacer nada mes a mes.
- Editar el valor de un gasto fijo aplica **desde ese momento hacia adelante** (no hay forma de saber, más adelante, cuánto valía antes de la edición — mismo criterio que el resto del dashboard hoy, que tampoco versiona cambios por mes).

**Explícitamente fuera de v1:**
- Historial o versionado por mes de cuánto valía un gasto fijo en el pasado (si se edita el valor, no se puede reconstruir qué valor tenía en un mes anterior).
- Los gastos fijos **no** aparecen mezclados en "Gastos por categoría" ni en "Movimientos" — esas vistas siguen mostrando exclusivamente lo detectado en correos o cargado vía "Importar extracto". Los gastos fijos viven solo en su propia tarjeta.
- Pausar un gasto fijo sin borrarlo (ej. "saltar" un mes puntual) — la única forma de que deje de contar es borrarlo.
- Fecha de vigencia, día de cobro, o recordatorios de pago — solo interesa el nombre y el valor.
- Categorización del gasto fijo (no se le asigna un emoji/categoría como a los gastos de correo).

## Comportamiento esperado

**Agregar un gasto fijo:**
1. En la tarjeta "Gastos fijos" del Panel, el usuario completa nombre y valor (COP, entero) y guarda.
2. El gasto fijo aparece de inmediato en la lista de la tarjeta, y su valor pasa a sumarse a "lo gastado este mes" (se refleja al instante en "Plata restante" y el % gastado del Panel).
3. Desde el mes en que se crea en adelante, cuenta automáticamente todos los meses — no hace falta ninguna acción mensual del usuario.

**Editar el valor:**
1. El usuario elige un gasto fijo existente y cambia su valor.
2. El nuevo valor se usa de inmediato en el cálculo de "lo gastado este mes" — reemplaza al anterior, no se guarda un histórico de cuánto era antes.

**Borrar un gasto fijo:**
1. El usuario borra un gasto fijo de la lista.
2. Deja de sumar a "lo gastado este mes" inmediatamente (y en todos los meses futuros, ya que no hay concepto de mes en los gastos fijos — simplemente existen o no existen).

**Relación con el resto del dashboard:**
1. El total de gastos fijos se suma al total de gastos derivados de correos/importados para formar `gastosDelMes`. "Plata restante del mes" (`ingreso − gastosDelMes − inversión definida`) y el % gastado reflejan esa suma.
2. "Gastos por categoría" y "Movimientos" no cambian: siguen mostrando solo los gastos de correos/importados, sin los fijos.

## Posibles errores y mitigaciones

- **Nombre vacío al agregar:** se rechaza con un error explícito ("El nombre es requerido"), igual que ya valida el formulario de ahorro/inversión.
- **Valor inválido (negativo, cero, no numérico):** se rechaza con un error explícito ("El valor debe ser un número mayor a 0"), mismo criterio que ya usa `/api/categorias`.
- **Sin gastos fijos todavía:** la tarjeta muestra un estado vacío ("Todavía no tenés gastos fijos. Agregá el primero.") en vez de una lista vacía sin contexto.
- **Editar o borrar un gasto fijo que ya no existe (ej. dos pestañas abiertas):** la acción falla con un error explícito, sin romper la vista; el usuario puede refrescar para ver el estado real.
- **Borrar por error:** no hay confirmación de "deshacer" en v1 — el usuario puede volver a crear el gasto fijo con el mismo nombre y valor si se equivocó.
