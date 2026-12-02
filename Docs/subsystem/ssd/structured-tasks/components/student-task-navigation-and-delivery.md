---
id: SSD-TASK-STUDENT-UX
summary: Deep-link de tareas tras login, visibilidad de instrucciones y UX explícita de entregas con archivos
parent: [REQ-SS-TASK-FUNC-001, REQ-SS-TASK-FUNC-002]
children: [SWDD-TASK-STUDENT-CLASSWORK]
related: [SSD-NOTIF-EMAIL-LIMITER]
origin: Diseño e implementación 2026-12-02 (commit 8526a5b)
---
# SSD-TASK-STUDENT-UX — Navegación directa, instrucciones y entrega en tareas de alumno

## Flujo de enlace directo (deep-link)
1. El correo incluye `?tab=classwork&taskId=<id>` (enlazado desde `taskNotifications.ts`).
2. Si el usuario llega sin token válido a `StudentLayout` (o `TeacherLayout`), se redirige a `/?redirect=<pathname+search>`.
3. Tras autenticarse en `Login`, `resolvePostLoginPath` valida que `redirect` sea ruta interna (sin `//`) y coherente con el rol (`/student...` o `/teacher...`) antes de navegar.
4. `StudentCourseView` pasa `targetTaskId` y `onRequestTabSwitch` a `StudentClassworkTab`, que al cargar:
   - Conmuta entre `classwork` y `completed` si la tarea ya está terminada.
   - Auto-expande su categoría y tarjeta, marca como leída, desplaza suavemente con `scrollIntoView` y aplica resaltado visual temporal.

## Visibilidad de instrucciones y acciones de entrega
- **Instrucciones (`task.description`):** renderizadas como bloque «Instrucciones» en la tarjeta de la tarea y dentro del modal del paso (manteniendo separadas las notas del material cuando difieren).
- **Botón explícito por tipo de paso (`renderStepActionButton`):** reemplaza la dependencia oculta del checkbox por acciones claras según tipo de paso y rol (`Entregar / Adjuntar archivo`, `Realizar examen`, `Ver y completar` / `Marcar hecho`, `Ver entrega` / `Ver corrección`).
- **Claridad docente:** `ClassworkTab` y `TasksManagement` etiquetan el checkbox de `requiresSubmission` indicando explícitamente que habilita subida de archivos, redacción y nota.
