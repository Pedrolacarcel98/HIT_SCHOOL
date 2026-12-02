---
id: REQ-SS-TASK-FUNC-001
summary: Enlace con taskId, preservación de redirect por rol y auto-expansión de tarea en StudentCourseView
parent: [REQ-SYS-FUNC-TASK-001]
children: [SSD-TASK-STUDENT-UX]
related: [REQ-SS-NOTIF-NFR-001, REQ-SS-TASK-FUNC-002]
origin: Derivado de REQ-SYS-FUNC-TASK-001
---
# REQ-SS-TASK-FUNC-001 — Navegación directa (deep-link) a tareas estructuradas

- **Declaración:** El subsistema `structured-tasks` (junto al enrutado de acceso) deberá incluir `taskId` en la URL de notificación, conservar la URL destino en `?redirect=...` cuando falte sesión, validar el prefijo de redirección según el rol tras iniciar sesión y auto-desplegar y enfocar la tarea objetivo en la vista del curso.
- **Criterio de aceptación:**
  1. Las notificaciones de tarea enlazan a `/student/course/{courseId}?tab=classwork&taskId={taskId}` (o `/student/courses?taskId={taskId}` si no tiene curso).
  2. `Login` solo acepta redirecciones internas que empiecen por `/student` (para `STUDENT`/`PARENT`) o `/teacher` (para `TEACHER`/`ADMIN`), rechazando URLs externas o `//`.
  3. `StudentClassworkTab` expande categoría y tarea, hace scroll suave, marca la tarea como leída y conmuta a `completed` si ya no tiene pasos pendientes.
- **Origen:** Derivado de `REQ-SYS-FUNC-TASK-001`.
