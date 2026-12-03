---
id: SSD-BILL-ESTADO-IMPAGO
summary: Cálculo compartido del estado de los recibos y contadores
parent: [REQ-SS-BILL-FUNC-001]
children: [SWDD-BILL-SERVICE-IMPAGO, SWDD-BILL-HANDLERS-IMPAGO]
related: [SSD-BILL-DATOS-IMPAGO, SSD-BILL-API-IMPAGO]
origin: REQ-SS-BILL-FUNC-001, ADR-003 y ADR-004
---
# SSD-BILL-ESTADO-IMPAGO — Cálculo de impagos

El backend determina el estado de cada recibo pendiente. La referencia es
el primer instante del mes del recibo en `Europe/Madrid`; los recibos pagados
y exentos no son impagos. La regla incluye libros y pagos extraordinarios.

Las respuestas de pagos y el contador administrativo utilizan esa misma
clasificación. Las vistas de alumno y tutor consumen el resultado del backend,
en vez de recalcular el estado con la fecha o zona horaria del navegador.

La obtención del contador deberá tener en cuenta los recibos que correspondan
al calendario antes de contarlos. El flujo de generación no debe alterar las
fechas de vencimiento ya guardadas para aplicar esta nueva regla.

**Divergencia actual:** el contador del panel consulta la fecha almacenada y
los diez días de gracia; las vistas de alumno y tutor usan un cálculo propio.
