---
id: SWDD-BILL-HANDLERS-IMPAGO
summary: Estados de pago y contadores coherentes en API y vistas
parent: [SSD-BILL-API-IMPAGO, SSD-BILL-ESTADO-IMPAGO]
children: []
related: [SWDD-BILL-DOMAIN-IMPAGO, SWDD-BILL-SERVICE-IMPAGO]
origin: SSD-BILL-API-IMPAGO y SSD-BILL-ESTADO-IMPAGO
---
# SWDD-BILL-HANDLERS-IMPAGO — Consultas y vistas

## Backend

- En `GET /api/payments` y `GET /api/payments/me`, pasar mes, año y estado
  al cálculo compartido. Mantener `dueDate` como fecha histórica y devolver
  `isOverdue` y `visualStatus` coherentes.
- En `GET /api/dashboard/teacher`, solo para administradores, contar los
  recibos de alumnos activos cuyo estado compartido sea `OVERDUE`; conservar
  el cero para profesores. Antes de contar, asegurar que los calendarios de
  alumnos activos están actualizados, respetando las reglas existentes.
  Los fallos de sincronización deben producir un error, no un total parcial.
- Capturar una sola fecha de referencia por consulta para evitar diferencias
  entre recibos si cambia el mes mientras se procesa la respuesta.

## Frontend

- `TeacherPayments.tsx` suma los estados `OVERDUE` recibidos. Tras marcar o
  desmarcar un pago, actualizar desde la respuesta o recargar los datos para
  que el contador no muestre `PENDING` incorrectamente.
- `StudentPayments.tsx` utiliza el `visualStatus` de la API para la tarjeta;
  no recalcula el estado según la zona del navegador.
- Conservar filtros, permisos, importes, presentación de pagos y demás
  comportamiento existente. Si una vista muestra un vencimiento efectivo,
  usar el día 1 del mes del recibo, no la fecha histórica como si fuera el
  vencimiento vigente.

## Validación

Añadir pruebas enfocadas de límites de Madrid, estados y conceptos, y de
consistencia entre el contador y las respuestas de pagos. Comprobar que
marcar y desmarcar pagado actualiza el indicador y que los registros antiguos
mantienen sus fechas. Ejecutar las pruebas relevantes y compilaciones
disponibles, sin usar datos de producción.
