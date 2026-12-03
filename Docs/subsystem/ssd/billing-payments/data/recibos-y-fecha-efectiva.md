---
id: SSD-BILL-DATOS-IMPAGO
summary: Recibos existentes y fecha efectiva de impago
parent: [REQ-SS-BILL-FUNC-001]
children: [SWDD-BILL-DOMAIN-IMPAGO]
related: [SSD-BILL-ESTADO-IMPAGO, SSD-BILL-API-IMPAGO]
origin: REQ-SS-BILL-FUNC-001, ADR-003 y ADR-004
---
# SSD-BILL-DATOS-IMPAGO — Recibos y fecha efectiva

Cada recibo conserva su concepto, mes, año, estado de pago, exención y fecha
almacenada. La fecha efectiva para cada recibo es el comienzo de su
mes en Madrid y se deriva al consultar; no sustituye la fecha ya guardada.

El diseño detallado especificará cómo evitar que la sincronización de
calendario reescriba las fechas existentes para aplicar la regla. No se
modificarán registros pagados ni exentos para aplicar la regla.
