---
id: SWDD-BILL-SERVICE-IMPAGO
summary: Cálculo de impago por mes en hora de Madrid
parent: [SSD-BILL-ESTADO-IMPAGO]
children: []
related: [SWDD-BILL-DOMAIN-IMPAGO, SWDD-BILL-HANDLERS-IMPAGO]
origin: SSD-BILL-ESTADO-IMPAGO y ADR-004
---
# SWDD-BILL-SERVICE-IMPAGO — Cálculo de impago

En `backend/src/services/payments.ts`, centralizar el estado con los campos
de `SWDD-BILL-DOMAIN-IMPAGO` y una fecha de referencia opcional para pruebas.
Extraer año y mes de la referencia mediante `Intl.DateTimeFormat` con
`timeZone: 'Europe/Madrid'`, independientemente de la zona del servidor.

1. Devolver `EXEMPT` si el recibo está exento por bandera o estado.
2. Devolver `PAID` si está pagado.
3. Comparar `(year, month)` del recibo con el año y mes de Madrid: si es
   anterior o igual, devolver `OVERDUE`; si es posterior, `PENDING`.
4. `isPaymentOverdue` y `getPaymentVisualStatus` comparten esa decisión y
   reciben los datos de mes y año; no usan la espera de diez días.

La sincronización usa el mismo mes de Madrid y la misma referencia temporal
que la consulta, de modo que genera el recibo del nuevo mes desde su primer
instante aunque el servidor esté en otra zona horaria. No debe reescribir
fechas existentes para implementar la regla. El cálculo no depende de la fecha almacenada y no
modifica pagos, exenciones ni importes. La generación de recibos debe seguir
respetando bajas, pagos eliminados y reglas de matrícula existentes.

Las pruebas cubrirán antes y exactamente en medianoche de Madrid en invierno
y verano, cambio de año, meses anteriores y futuros, pagados, exentos y
conceptos extraordinarios. Se comprobará la igualdad de resultados con el
servidor en zonas horarias diferentes.
