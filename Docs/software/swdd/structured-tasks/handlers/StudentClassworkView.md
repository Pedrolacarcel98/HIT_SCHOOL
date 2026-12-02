---
id: SWDD-TASK-STUDENT-CLASSWORK
summary: Implementación en StudentLayout, Login, StudentCourseView, StudentClassworkTab, ClassworkTab y TasksManagement
parent: [SSD-TASK-STUDENT-UX]
children: []
related: [SWDD-NOTIF-EMAIL-SERVICES]
origin: frontend/src/components/StudentClassworkTab.tsx, StudentLayout.tsx, TeacherLayout.tsx, Login.tsx, StudentCourseView.tsx, ClassworkTab.tsx, TasksManagement.tsx
---
# SWDD-TASK-STUDENT-CLASSWORK — Vista de tareas del alumno y redirección tras login

## Redirección autenticada
- **`StudentLayout.tsx` / `TeacherLayout.tsx`:** si falta `token` o rol válido, redirigen con `navigate('/?redirect=' + encodeURIComponent(location.pathname + location.search), { replace: true })`.
- **`Login.tsx`:** `resolvePostLoginPath(userRole)` lee `searchParams.get('redirect')`, rechaza URLs que no empiecen por `/` o empiecen por `//`, y valida prefijo `/student` (`STUDENT`/`PARENT`) o `/teacher` (`TEACHER`/`ADMIN`).

## Vista del curso y tareas del alumno
- **`StudentCourseView.tsx`:** lee `targetTaskId = searchParams.get('taskId')`, selecciona `classwork` por defecto si existe `taskId` sin `tab`, limpia `taskId` al cambiar a pestañas no-tarea y pasa `targetTaskId` + `onRequestTabSwitch={setActiveTab}` a `StudentClassworkTab`.
- **`StudentClassworkTab.tsx`:**
  - Interfaz `StructuredTask` incluye `description?: string | null`; `AssignedMaterial` incluye `taskDescription?: string | null`.
  - Efecto de foco por `targetTaskId` (`focusedTargetRef`, `highlightedTaskId`, `student-task-${task.id}`): conmuta entre `classwork` y `completed` según estado de pasos, expande categoría + tarea, marca leída y hace `scrollIntoView`.
  - Buscador `searchTerm` filtra `task.title`, `task.description`, `step.title` y `step.material.title`.
  - Bloque «Instrucciones» en tarjetas categorizadas/no categorizadas y dentro del modal (`viewingMaterial.taskDescription` + `Notas del material` si `viewingMaterial.description` difiere).
  - `renderStepActionButton(step, task, isBlocked)`: muestra `Entregar / Adjuntar archivo` (con badge `Requiere entrega`), `Realizar examen`, `Ver y completar`/`Marcar hecho`, o `Ver entrega`/`Ver corrección`.

## Etiqueta docente
- **`ClassworkTab.tsx` / `TasksManagement.tsx`:** texto del checkbox `requiresSubmission` actualizado a `📝 Paso evaluable / entregable (permite al alumno subir archivos, redactar y recibir nota)`.
