---
id: SSD-BILL-API-IMPAGO
summary: Contrato de estado y fecha efectiva para vistas de pagos
parent: [REQ-SS-BILL-FUNC-001]
children: [SWDD-BILL-HANDLERS-IMPAGO]
related: [SSD-BILL-ESTADO-IMPAGO, SSD-BILL-DATOS-IMPAGO]
origin: REQ-SS-BILL-FUNC-001, ADR-003 y ADR-004
---
# SSD-BILL-API-IMPAGO — Estado de recibos

Las interfaces de consulta de pagos deben entregar un estado de impago
calculado por el backend. Si una vista muestra un vencimiento efectivo,
no debe presentar la fecha histórica almacenada como el vencimiento actual.
El contrato existente debe preservarse o extenderse sin cambiar el significado
de los campos ya utilizados.

El indicador administrativo cuenta recibos, no alumnos, y mantiene su
aislamiento por rol. La consulta individual mantiene las comprobaciones de
acceso para alumnos y tutores.
