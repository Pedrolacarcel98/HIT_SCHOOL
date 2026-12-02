---
id: SWDD-NOTIF-EMAIL-SERVICES
summary: Implementación concreta de EmailSendError, cola FIFO, processTask atómico y despacho de anuncios
parent: [SSD-NOTIF-EMAIL-LIMITER]
children: []
related: [SWDD-TASK-STUDENT-CLASSWORK]
origin: backend/src/services/email.ts, backend/src/services/taskNotifications.ts, backend/src/routes/courses.ts
---
# SWDD-NOTIF-EMAIL-SERVICES — Servicios de correo y notificaciones

## Módulos y firmas clave

### `backend/src/services/email.ts`
- `EmailSendError(message, code: 'QUOTA_EXCEEDED' | 'RATE_LIMITED' | 'PROVIDER_ERROR', status?, retryable?)`
- `isEmailQuotaExhausted(): boolean` · `getEmailQuotaResetAt(): Date | null` · `markEmailQuotaExhausted(cooldownMs?)`
- `enqueueEmailSend<T>(task: () => Promise<T>): Promise<T>` — serializa con `EMAIL_MIN_INTERVAL_MS` (defecto `600` ms).
- `sendViaResendApi(options, attempt = 0)` — detecta cuotas (`daily_quota_exceeded`, `monthly_quota_exceeded`, etc.) y limita reintento `429` a 1 vez con `Retry-After`.
- `prefetchBoardPostInlineImage(mediaInlineUrl?, mediaType?): Promise<InlineImageAttachment | null>` — precarga única para anuncios.
- `sendBoardPostNotification(..., preloadedInlineImage?)` — acepta imagen precargada.

### `backend/src/services/taskNotifications.ts`
- `processTask(task, deps?): Promise<TaskNotificationOutcome>` — estados: `sent | partial | skipped_stale | skipped_empty | already_claimed | aborted_quota`.
- Guardia temporal: `TASK_NOTIFICATION_MAX_AGE_HOURS` (defecto `24` h).
- Reclamación atómica previa al bucle: `prisma.structuredTask.updateMany({ where: { id: task.id, notificationSentAt: null }, data: { notificationSentAt: new Date() } })`.
- URL de tarea: `${frontendUrl}/student/course/${task.courseId}?tab=classwork&taskId=${encodeURIComponent(task.id)}` (o `/student/courses?taskId=...`).

### `backend/src/routes/courses.ts`
- `POST /api/courses/:id/posts`: devuelve `res.status(201).json(post)` inmediatamente y despacha en IIFE asíncrona secuencial con `prefetchBoardPostInlineImage` y corte inmediato ante `QUOTA_EXCEEDED`.
