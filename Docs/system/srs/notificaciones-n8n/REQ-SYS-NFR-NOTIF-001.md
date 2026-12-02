---
id: REQ-SYS-NFR-NOTIF-001
summary: Control de tasa, corte por cuota y cero reenvíos en bucle para notificaciones por correo
parent: []
children: [REQ-SS-NOTIF-NFR-001]
related: [REQ-SYS-FUNC-TASK-001]
origin: Incidente Resend 2026-12-01 (1.898 envíos, 43.41% entrega) y código backend
---
# REQ-SYS-NFR-NOTIF-001 — Fiabilidad y control de tasa en notificaciones por email

- **Declaración:** El sistema deberá enviar notificaciones masivas por correo electrónico (anuncios de tablón y nuevas tareas estructuradas) respetando los límites de tasa del proveedor, deteniendo envíos masivos si se agota la cuota y garantizando que ningún fallo parcial provoque reenvíos duplicados en bucle.
- **Criterio de aceptación:**
  1. Los envíos concurrentes se serializan por debajo de 2 peticiones/segundo (intervalo mínimo configurable de 600 ms).
  2. Un fallo en un destinatario no provoca el reenvío de correos a los destinatarios que ya recibieron la notificación.
  3. Ante un rechazo de cuota agotada (`QUOTA_EXCEEDED`), el sistema aborta inmediatamente el lote y pausa los envíos masivos durante el periodo de enfriamiento configurado.
  4. Tareas pendientes con antigüedad superior a 24 horas no generan oleadas retroactivas de correos.
- **Origen:** Incidente Resend (2026-12-01) y auditoría de `backend/src/services/email.ts`, `taskNotifications.ts` y `courses.ts`.
