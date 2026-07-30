# Reclasificar un gasto detectado como gasto fijo

## Overview

Algunos gastos que la app detecta automáticamente (por correo o importados a mano) son en realidad recurrentes — suscripciones como Amazon Prime, Google One o Anthropic Claude — pero hoy quedan mezclados en "Movimientos" como si fueran compras sueltas del día a día. Este feature agrega una acción para marcar uno de esos gastos como **gasto fijo**: se saca de "Movimientos" y pasa a vivir en la tarjeta de "Gastos fijos", sumando solo cada mes de ahí en adelante, sin que las próximas detecciones de esa misma suscripción se vuelvan a contar por separado.

## Usuario Objetivo

El dueño del proyecto (aslopezac672@gmail.com), revisando "Movimientos" después de sincronizar sus correos, al notar que una suscripción recurrente (que ya sabe que paga todos los meses) aparece mezclada con sus compras normales, y prefiere verla clasificada como gasto fijo en vez de tener que ignorarla mentalmente cada vez.

## Contexto del problema

Actualmente:
- Los gastos detectados por correo (Davivienda, Bancolombia) y los gastos fijos manuales son dos sistemas completamente separados: los primeros viven en la tabla de movimientos y alimentan "Movimientos"/"Gastos por categoría"; los segundos viven aparte y se suman directo a `gastosDelMes` sin pasar por esas vistas (ver `docs/specs/2026-07-23-gastos-fijos.md`).
- No hay forma de "pasar" un gasto de un sistema al otro. Si el usuario quiere que una suscripción cuente como gasto fijo, tendría que crearla a mano en "Gastos fijos" y además acordarse de ignorar (o borrar) la detección automática de esa misma suscripción cada mes, para no contarla dos veces.
- Con la conexión de Gmail ya activa (Davivienda + Bancolombia), este problema se nota más: suscripciones como "ANTHROPIC* CLAUDE SUB" o "AMAZON PRIME" ya aparecen detectadas automáticamente todos los meses.

Este feature conecta ambos sistemas: una acción simple para decir "esto es un gasto fijo", que además evita que se vuelva a duplicar en el futuro.

## Alcance v1

**Incluye:**
- En "Movimientos", cada movimiento individual (dentro de una categoría expandida) tiene una acción **"Marcar como gasto fijo"**.
- Al usarla: el movimiento se borra de la tabla de movimientos (deja de contar en "Movimientos" y "Gastos por categoría"), y se crea un gasto fijo nuevo con **nombre = descripción del movimiento** y **valor = monto del movimiento** — o, si ya existe un gasto fijo con ese mismo nombre (por ejemplo, porque el usuario ya lo marcó otro mes), no se duplica: simplemente se borra el movimiento y se deja el gasto fijo existente como está.
- **Prevención de duplicados futuros**: a partir de este momento, cualquier gasto nuevo que se detecte (por sincronización de Gmail o por "Importar extracto") cuya descripción coincida (sin importar mayúsculas/minúsculas) con el nombre de un gasto fijo ya existente del perfil, se descarta automáticamente antes de guardarse — no aparece en "Movimientos" ni se cuenta aparte, porque ya está cubierto por el gasto fijo.
- Esto aplica tanto a los gastos que llegan por Gmail (Davivienda/Bancolombia) como a los que se cargan manualmente por "Importar extracto".

**Explícitamente fuera de v1:**
- No hay forma de "deshacer" la reclasificación (volver un gasto fijo a la lista de movimientos) — si el usuario se equivoca, borra el gasto fijo a mano desde "Gastos fijos" (ya existe esa acción).
- No se ofrece "editar y reclasificar a la vez" — la reclasificación usa el monto y la descripción tal como están en el movimiento original; si el usuario quiere otro nombre o valor, lo edita después desde "Gastos fijos" (ya existe esa acción también).
- El match de descripción para evitar duplicados es exacto (ignorando mayúsculas/minúsculas) — no hay coincidencia aproximada/difusa. Si el comercio cambia levemente el texto de la descripción entre meses, el filtro no lo va a reconocer como el mismo gasto fijo.
- No se toca la integración de Nu (ahorro) — sigue sin conectarse, como se decidió aparte.

## Comportamiento esperado

**Marcar un movimiento como gasto fijo:**
1. El usuario entra a "Movimientos", expande una categoría, y ve la acción "Marcar como gasto fijo" junto a cada movimiento individual.
2. Al usarla, el movimiento desaparece de la lista al instante, y el total de esa categoría (y de "Gastos por categoría"/"Plata restante" en el Panel) se recalcula sin ese monto.
3. El gasto pasa a aparecer en la tarjeta "Gastos fijos" del Panel, con el mismo nombre y valor, sumando desde ese momento (igual que cualquier otro gasto fijo).

**Sincronización futura (Gmail o importar extracto):**
1. El usuario sincroniza correos nuevos o importa un extracto.
2. Cualquier gasto detectado cuya descripción coincida con el nombre de un gasto fijo ya existente se descarta automáticamente — no se agrega a "Movimientos", y el resumen de la sincronización lo refleja como parte de los gastos ignorados (mismo criterio que los correos "sin match").
3. El usuario no tiene que hacer nada para que esto pase — es automático desde que el gasto fijo existe.

**Relación con el resto del dashboard:**
1. El gasto fijo creado por esta vía se comporta exactamente igual que uno creado a mano: se puede editar el valor o borrar desde "Gastos fijos" (ver `docs/specs/2026-07-23-gastos-fijos.md`).
2. Si se borra ese gasto fijo más adelante, las futuras detecciones de esa misma descripción **vuelven** a aparecer normalmente en "Movimientos" (porque ya no hay ningún gasto fijo con ese nombre para filtrarlas).

## Posibles errores y mitigaciones

- **Marcar como fijo un movimiento que ya fue borrado/modificado por otra pestaña**: la acción falla con un error explícito, sin romper la vista; el usuario puede refrescar para ver el estado real.
- **Ya existe un gasto fijo con ese nombre exacto**: no es un error — se borra igual el movimiento y se deja el gasto fijo existente sin duplicar.
- **El movimiento no tiene descripción** (poco común, pero posible si un correo no trae comercio): se usa igual el texto que haya (puede ser genérico), consistente con cómo ya se maneja hoy la falta de descripción en otras partes del dashboard.
- **Dos gastos fijos distintos con nombres parecidos pero no idénticos** (ej. "Amazon Prime" vs "AMAZON PRIME MX"): no se consideran el mismo gasto fijo — el match es exacto salvo mayúsculas/minúsculas, así que ambos podrían coexistir. Es un caso borde aceptado en este alcance (ver "Explícitamente fuera de v1").
