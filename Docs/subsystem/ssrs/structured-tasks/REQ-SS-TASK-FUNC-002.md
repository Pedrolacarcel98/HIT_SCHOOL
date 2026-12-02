---
id: REQ-SS-TASK-FUNC-002
summary: Renderizado de task.description en tarjeta/modal y botones explícitos por tipo de paso en StudentClassworkTab
parent: [REQ-SYS-FUNC-TASK-002]
children: [SSD-TASK-STUDENT-UX]
related: [REQ-SS-TASK-FUNC-001]
origin: Derivado de REQ-SYS-FUNC-TASK-002
---
# REQ-SS-TASK-FUNC-002 — Visibilidad de instrucciones y acciones explícitas de entrega

- **Declaración:** El subsistema `structured-tasks` deberá renderizar la descripción de la tarea tanto en la tarjeta del alumno como en el modal del paso, y presentar botones de acción explícitos acordes al tipo de paso (entregable, examen, formativo o completado) y al rol (alumno vs tutor en solo lectura).
- **Criterio de aceptación:**
  1. Si `task.description` existe, se muestra un bloque «Instrucciones» en la tarjeta de la tarea y dentro del modal del paso (separado de las notas del material si difieren).
  2. En pasos evaluables pendientes no-examen para `STUDENT`, se muestra el badge «Requiere entrega» y el botón primario «Entregar / Adjuntar archivo».
  3. En la interfaz docente (`ClassworkTab`, `TasksManagement`), el checkbox de paso evaluable indica explícitamente que habilita subida de archivos, redacción y nota.
- **Origen:** Derivado de `REQ-SYS-FUNC-TASK-002`.
