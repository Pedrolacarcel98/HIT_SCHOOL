---
id: REQ-SS-NOTIF-NFR-001
summary: Cola serializada de correo, reclamación atómica de tareas y despacho no bloqueante de anuncios
parent: [REQ-SYS-NFR-NOTIF-001]
children: [SSD-NOTIF-EMAIL-LIMITER]
related: [REQ-SS-TASK-FUNC-001]
origin: Derivado de REQ-SYS-NFR-NOTIF-001
---
# REQ-SS-NOTIF-NFR-001 — Despacho controlado de correos transaccionales y masivos

- **Declaración:** El subsistema `notifications-n8n` deberá serializar todos los envíos de correo con un intervalo mínimo entre peticiones, reclamar atómicamente cada tarea pendiente antes de iniciar el envío, omitir tareas vencidas (>24h sin envío) y despachar los anuncios del tablón de forma secuencial y asíncrona sin bloquear la respuesta HTTP.
- **Criterio de aceptación:**
  1. Toda llamada de envío pasa por una cola FIFO con pausa mínima de 600 ms y máximo 1 reintento ante `429` transitorio.
  2. Ante `daily_quota_exceeded` / `monthly_quota_exceeded`, se activa un cooldown de cuota y no se intenta respaldo SMTP si el host SMTP pertenece al mismo proveedor (`resend.com`).
  3. Las tareas estructuradas actualizan `notificationSentAt` de forma atómica antes de enviar y nunca se reenvían en ciclos posteriores del temporizador.
  4. En anuncios del tablón con imagen inline de Drive, la imagen se descarga una única vez por anuncio y la API responde `201` inmediatamente.
- **Origen:** Derivado de `REQ-SYS-NFR-NOTIF-001`.
