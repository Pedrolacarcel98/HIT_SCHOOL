---
id: REQ-SYS-FUNC-TASK-002
summary: Visibilidad de instrucciones de la tarea y botón explícito de entrega/adjunto de archivos para alumnos
parent: []
children: [REQ-SS-TASK-FUNC-002]
related: [REQ-SYS-FUNC-TASK-001]
origin: Reporte cliente 2026-12-02 (puntos 4 y 5)
---
# REQ-SYS-FUNC-TASK-002 — Instrucciones visibles y entrega explícita de archivos en tareas

- **Declaración:** El sistema deberá mostrar al alumno las instrucciones redactadas por el profesor en cada tarea estructurada y ofrecer una acción explícita y visible para entregar texto o adjuntar archivos (hasta 10 MB) en los pasos marcados como entregables/evaluables.
- **Criterio de aceptación:**
  1. La descripción/instrucciones de la tarea (`description`) es visible tanto en la tarjeta de la tarea como dentro del modal de cada paso para alumnos y tutores.
  2. Cada paso marcado por el profesor como entregable/evaluable (`requiresSubmission = true`) muestra un distintivo y un botón explícito «Entregar / Adjuntar archivo» que abre directamente el formulario de entrega y carga de ficheros.
  3. El profesor dispone de una etiqueta inequívoca al crear/editar pasos para activar la entrega de archivos y evaluación.
- **Origen:** Reporte de cliente 2026-12-02 (puntos 4 y 5).
