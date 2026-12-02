---
id: SSD-NOTIF-EMAIL-LIMITER
summary: Arquitectura de cola FIFO de correo, cooldown por cuota y despacho secuencial anti-bucle
parent: [REQ-SS-NOTIF-NFR-001]
children: [SWDD-NOTIF-EMAIL-SERVICES]
related: [SSD-TASK-STUDENT-UX]
origin: Diseño e implementación 2026-12-01 (commit a811294)
---
# SSD-NOTIF-EMAIL-LIMITER — Control de tasa, cuota y despacho secuencial de correo

## Arquitectura interna
- **Cola global serializada (`email.ts`):** un único encadenamiento de promesas FIFO en proceso garantiza un intervalo mínimo entre llamadas salientes (`EMAIL_MIN_INTERVAL_MS`, defecto 600 ms → ≤1,66 req/s bajo el límite de 2 req/s de Resend).
- **Clasificación de errores (`EmailSendError`):** distingue `QUOTA_EXCEEDED` (429/403 con cuota diaria/mensual agotada), `RATE_LIMITED` (429 puntual, 1 único reintento respetando `Retry-After`) y `PROVIDER_ERROR`.
- **Circuito de cooldown (`quotaExhaustedUntil`):** cuando salta `QUOTA_EXCEEDED`, los despachos masivos de tareas y anuncios se pausan durante `EMAIL_QUOTA_COOLDOWN_MS` (defecto 1 h) sin volver a golpear la API.
- **Respaldo SMTP seguro:** solo usa Nodemailer SMTP si el host configurado no pertenece a `resend.com` y el error no fue de cuota.

## Flujo de notificaciones de tareas y anuncios
1. **Tareas estructuradas (`taskNotifications.ts`):**
   - Verifica `isEmailQuotaExhausted()` antes de consultar/enviar.
   - Si la tarea supera `TASK_NOTIFICATION_MAX_AGE_HOURS` (24 h) sin `notificationSentAt`, la reclama y la marca sin reenviar (anti-spam retroactivo).
   - Reclama la tarea atómicamente (`updateMany` donde `notificationSentAt: null`) **antes** del bucle de envío secuencial; ante `QUOTA_EXCEEDED` aborta inmediatamente el resto del lote.
2. **Anuncios del tablón (`courses.ts`):**
   - Responde `201 Created` de inmediato al docente.
   - En segundo plano precarga la imagen inline de Drive **una sola vez** y despacha secuencialmente, abortando ante `QUOTA_EXCEEDED`.
