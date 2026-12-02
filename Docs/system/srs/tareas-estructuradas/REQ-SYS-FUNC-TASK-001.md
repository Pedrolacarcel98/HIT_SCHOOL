---
id: REQ-SYS-FUNC-TASK-001
summary: Acceso directo a la tarea concreta desde el enlace enviado por correo electrónico
parent: []
children: [REQ-SS-TASK-FUNC-001]
related: [REQ-SYS-NFR-NOTIF-001, REQ-SYS-FUNC-TASK-002]
origin: Reporte cliente 2026-12-02 (punto 3)
---
# REQ-SYS-FUNC-TASK-001 — Enlace directo a tareas desde notificaciones por correo

- **Declaración:** El sistema deberá dirigir al alumno o tutor directamente a la tarea concreta al pulsar el enlace incluido en el correo de notificación, preservando el destino si es necesario iniciar sesión previamente.
- **Criterio de aceptación:**
  1. El enlace enviado por correo identifica el curso, la pestaña de tareas y el identificador concreto de la tarea.
  2. Si el usuario no tiene sesión activa al abrir el enlace, tras autenticarse es redirigido automáticamente a la URL original solicitada (validada según su rol).
  3. Al cargar la vista del curso, la categoría y la tarjeta de la tarea enlazada se despliegan y enfocan automáticamente (cambiando a tareas completadas si ya estuviera finalizada).
- **Origen:** Reporte de cliente 2026-12-02 (punto 3).
