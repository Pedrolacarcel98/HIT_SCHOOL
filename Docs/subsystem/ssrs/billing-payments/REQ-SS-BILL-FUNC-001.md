---
id: REQ-SS-BILL-FUNC-001
summary: Estado coherente de impago de recibos desde el día 1 en Madrid
parent: [REQ-SYS-FUNC-BILL-001]
children: [SSD-BILL-ESTADO-IMPAGO, SSD-BILL-DATOS-IMPAGO, SSD-BILL-API-IMPAGO]
related: []
origin: Derivado de REQ-SYS-FUNC-BILL-001
---
# REQ-SS-BILL-FUNC-001 — Estado de impago de recibos

- **Declaración:** El subsistema deberá determinar y comunicar de forma
  coherente el estado de impago de todos los recibos según el inicio del
  día 1 de su mes en Madrid.
- **Criterio de aceptación:**
  1. Para un recibo pendiente, el estado cambia a impago a las 00:00 del
     día 1 de su mes en Madrid, sin espera adicional.
  2. La regla abarca los recibos pendientes antiguos y actuales, no marca como
     impagados los futuros y excluye los pagados y exentos.
  3. El panel administrativo, el control de pagos y las vistas de alumno y
     tutor concuerdan para un mismo recibo y un mismo instante.
  4. Las fechas ya guardadas no se reescriben para aplicar la regla. La regla
     también se aplica a libros y pagos extraordinarios.
- **Origen:** Derivado de REQ-SYS-FUNC-BILL-001, ADR-002, ADR-003 y ADR-004.
