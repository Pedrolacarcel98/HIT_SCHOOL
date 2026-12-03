---
id: REQ-SYS-FUNC-BILL-001
summary: Impago de recibos pendientes desde el inicio del día 1
parent: []
children: [REQ-SS-BILL-FUNC-001]
related: []
origin: Conversación de usuario 2026-12-03
---
# REQ-SYS-FUNC-BILL-001 — Impago de recibos desde el día 1

- **Declaración:** El sistema deberá considerar impagado un recibo pendiente
  desde el inicio del día 1 del mes al que corresponde, en la zona horaria
  de Madrid, sin aplicar un plazo de gracia.
- **Criterio de aceptación:**
  1. Un recibo pendiente no es impago antes de las
     00:00 del día 1 de ese mes y sí lo es desde ese instante.
  2. La regla se aplica también a recibos pendientes de meses anteriores;
     los recibos de meses futuros no son impagos.
  3. Los recibos ya pagados o exentos no se consideran impagos.
  4. La regla incluye cuotas, libros y pagos extraordinarios.
  5. Los indicadores y vistas de impagos aplican la misma regla a los recibos
     afectados.
- **Origen:** Conversación de usuario 2026-12-03; ADR-002, ADR-003 y ADR-004.
