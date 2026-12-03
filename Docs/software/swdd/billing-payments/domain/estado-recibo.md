---
id: SWDD-BILL-DOMAIN-IMPAGO
summary: Datos necesarios para determinar el estado de un recibo
parent: [SSD-BILL-DATOS-IMPAGO]
children: []
related: [SWDD-BILL-SERVICE-IMPAGO, SWDD-BILL-HANDLERS-IMPAGO]
origin: SSD-BILL-DATOS-IMPAGO y ADR-004
---
# SWDD-BILL-DOMAIN-IMPAGO — Datos de recibo

El cálculo recibe los campos existentes de `PaymentStatus`: `month: number`,
`year: number`, `isPaid: boolean`, `isExempt: boolean` y `status: PaymentState`.
No depende de `concept`, `isCustom` ni de la fecha histórica `dueDate`.

El estado visual sigue siendo `PAID | PENDING | OVERDUE | EXEMPT`. Los
campos persistidos y el contrato existente de `dueDate` no cambian. No se
requiere migración de esquema ni actualización de fechas históricas.
