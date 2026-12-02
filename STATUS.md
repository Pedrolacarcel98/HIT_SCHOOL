# Estado del Proyecto: HIT SCHOOL

## 1. Contexto & Arquitectura

- **Proyecto:** Plataforma interactiva de gestión académica, aulas virtuales y exámenes interactivos para academias de inglés (HIT SCHOOL).
- **Documento maestro de requisitos:** [`REQUIREMENTS.md`](file:///c:/Users/PC1/Desktop/HitSchool/HIT_SCHOOL/REQUIREMENTS.md)
- **Stack Tecnológico:**
  - **Base de Datos:** PostgreSQL 15 + Prisma ORM (Relacional, migraciones y seeds tipados).
  - **Backend:** Node.js (v20) + Express 5 + TypeScript + JWT + Bcrypt.
  - **Frontend:** React 19 + TypeScript + Vite + Vanilla CSS moderno (Design System Verde Pastel / Blanco Crudo + Glassmorphism) + Lucide Icons + React Router v7.
  - **Automatizaciones / Email:** n8n Workflow Automation Engine (Webhooks locales en red Docker).
  - **Contenedores & Despliegue:** Docker Compose (`hit_school_db`, `hit_school_backend`, `hit_school_frontend`, `hit_school_n8n`).

---

## 2. Fase Actual & Progreso Global

- **Fase Actual:** Fase 2 — Consolidación de Módulos Core, tareas estructuradas y cierre de requisitos pendientes.
- **Progreso Global Estimado:** **99% de requisitos base implementados**.
  - 🟢 **Gestión de Clases y Aulas (Estilo Google Classroom):** 95% Completado.
  - 🟢 **Biblioteca Multimedia & Exámenes Interactivos:** 100% Implementado.
  - 🟢 **Gestión de Alumnos, Ficha Extendida y Cuentas Familiares:** 100% Completado para CRUD operativo de admin/profesor, tutores y reactivaciones.
  - 🟢 **Control Visual de Pagos y Mensualidades:** 95% Implementado.
  - 🟢 **Calificaciones y Feedback del Profesor:** 100% Implementado, incluyendo motor trimestral 35/35/30 presencial y medias online por disciplina.
  - 🟢 **Tareas Estructuradas, Recursos y Progreso Individual:** 100% implementado y sincronizado con PostgreSQL.
  - 🟢 **Ajustes de Cuenta y Cambio de Contraseña:** 100% Completado, incluyendo cambio de email y cierre automático de modal tras guardar.
  - 🟢 **Seguridad Backend en Endpoints:** 100% Completado para los flujos actuales de admin, profesor, alumno y tutor.
  - 🟢 **Exportación de Alumnos a Excel:** exportación `.xlsx` completada; importación masiva pendiente.
  - 🟢 **Portal de Padres / Tutores (Vistas de Acceso Familiar):** 100% (selector de hijos, clases, tablón, tareas, calificaciones, pagos y chat en modo solo lectura).

---

## 3. Auditoría Técnica Exhaustiva

### 3.1 Base de Datos (`schema.prisma` & PostgreSQL)
1. **Ficha Extendida y Rol Familiar:** Completado. Añadidos `PARENT` a `Role`, relación `parent` ↔ `children` en `User`, y `dni`, `phone`, `birthDate`, `address` a `Profile`.
2. **Entidad de Facturación / Recibos:** Preparada para generación PDF en frontend/backend (Paso 5).
3. **Tareas Estructuradas y Progreso:** Añadidos `StructuredTask`, `StructuredTaskStep` y `StructuredTaskStepProgress`, además de relaciones de `Assignment` y `Submission` para los exámenes incluidos en pasos. El esquema está sincronizado con PostgreSQL.

### 3.2 Desconexiones y Gaps Detectados entre Frontend y Backend

1. **Navegación y Enrutamiento del Alumno:** *(Solucionado en Paso 1)*.
2. **Corrección y Calificación Manual del Profesor:** *(Solucionado en Paso 2)*.
3. **Chat y Comunicación en Directo (Alumno ↔ Profesor/Tutor/Admin):** *(Solucionado: endpoint /contacts, polling de mensajes, hilos por alumno/tutor, indicador de no leídos en sidebar y entrada sin conversación seleccionada por defecto)*.
4. **Avisos del Tablón y Notificaciones a Padres/Alumnos:** *(Solucionado vía SMTP backend para anuncios y tareas estructuradas; n8n queda como motor opcional para automatizaciones adicionales)*.

---

## 4. Registro de Sesión

- **Sesión actual (2026-12-02):** Resolución completa del reporte de cliente (recuperación de contraseña, enlaces directos a tareas, instrucciones visibles al alumno y botón explícito de entrega/adjuntos).
- **Acciones realizadas:**
  - `backend/src/routes/auth.ts`: búsqueda case-insensitive en `/login` y `/forgot-password`; `resolveForgotPasswordCandidate` con normalización sin tildes ni dobles espacios (y resolución directa cuando hay un único alumno con ese email, evitando fallos silenciosos); renovación de JWT en `PUT /api/auth/me/profile` al cambiar correo.
  - `frontend/src/components/SettingsModal.tsx`: persistencia del JWT renovado tras actualizar el email propio.
  - `backend/src/services/taskNotifications.ts`: enlaces de correo con `&taskId=<id>` para aterrizar directamente en la tarea.
  - `frontend/src/components/StudentLayout.tsx`, `TeacherLayout.tsx` y `frontend/src/pages/Login.tsx`: preservación segura de `?redirect=...` al pasar por login (validando prefijo según rol contra open-redirect).
  - `frontend/src/pages/StudentCourseView.tsx` y `frontend/src/components/StudentClassworkTab.tsx`: auto-despliegue de categoría y tarea + scroll y resaltado al llegar por `?taskId=...` (cambiando a `completed` si ya está terminada); visualización de `task.description` (instrucciones del profesor) en la tarjeta y en el modal del paso; botón explícito **«Entregar / Adjuntar archivo»** + badge «Requiere entrega» en pasos evaluables pendientes; filtro de búsqueda conectado.
  - `frontend/src/components/ClassworkTab.tsx` y `TasksManagement.tsx`: clarificada la etiqueta del checkbox de paso evaluable/entregable.
  - Validación: backend `npx tsc --noEmit` (exit 0), `npx prisma validate` (exit 0), frontend `npm run build` (`tsc -b && vite build`, exit 0), pruebas de `resolveForgotPasswordCandidate` y deep-link `taskId` superadas.
- **Próximo paso:** Desplegar `DEV` en producción y confirmar con el cliente los 5 puntos (incluyendo cuota de Resend recuperada).

- **Sesión anterior (2026-12-01):** Hotfix crítico anti-bucle infinito y rate-limiting en notificaciones por email (Resend) + instalación de Athlas adaptado a Antigravity.
- **Acciones realizadas:**
  - `backend/src/services/email.ts`: añadida cola global serializada (`EMAIL_MIN_INTERVAL_MS=600ms`, <=1,66 req/s bajo el límite de 2 req/s de Resend), distinción de `QUOTA_EXCEEDED` vs `429` puntual (máx. 1 reintento con `Retry-After`), cooldown automático de cuota (`EMAIL_QUOTA_COOLDOWN_MS=1h`), prevención de doble intento contra `smtp.resend.com` y `prefetchBoardPostInlineImage` para descargar imágenes inline una sola vez por anuncio.
  - `backend/src/services/taskNotifications.ts`: reclamación atómica de `notificationSentAt` *antes* de enviar (erradica el bucle infinito cada 60 s ante fallos parciales), envío secuencial sin `Promise.allSettled`, corte inmediato en `QUOTA_EXCEEDED` y guardia anti-spam retroactivo (`TASK_NOTIFICATION_MAX_AGE_HOURS=24h`) para tareas antiguas pendientes.
  - `backend/src/routes/courses.ts`: respuesta HTTP `201` inmediata al crear post en tablón; despacho asíncrono secuencial en segundo plano con imagen inline precargada y corte inmediato si la cuota está agotada.
  - Validación: `npx tsc --noEmit` (exit 0), `npx prisma validate` (exit 0) y pruebas unitarias de fallo parcial, corte por cuota y tareas antiguas (>24h) superadas.
- **Próximo paso:** Evaluar con el cliente el canal futuro de notificaciones (Web Push PWA / campanita In-App / proveedor email alternativo como Brevo o resumen diario) antes de formalizar ADR en Athlas.

- **Sesión anterior:** Diagnóstico del botón «Guardar y enviar credenciales» en Gestión de Alumnos.
- **Acciones realizadas:** En `frontend/src/pages/StudentsManagement.tsx`, el toast de error se eleva por encima del modal y anuncia el error con ARIA; las respuestas no JSON muestran el código HTTP. `npm run build` correcto; permanece el aviso de bundle grande de Vite. La causa concreta del `400` original aún debe leerse en el mensaje visible al repetir el alta.
- **Próximo paso:** Repetir el alta que falla y usar el mensaje visible para corregir la validación concreta si corresponde.

- **Sesión anterior:** Hotfix de emails compartidos por rol y resolución independiente de cuentas de alumno/tutor.
- **Acciones realizadas:**
  - En `backend/prisma/schema.prisma`: email ya no es globalmente único; añadido índice de consulta `(role, email)`.
  - En `backend/prisma/ensure-user-email-index.sql`: añadido índice único parcial PostgreSQL para roles no `STUDENT`, permitiendo varios alumnos con el mismo email.
  - En `backend/package.json`, `README.md`, `DEPLOYMENT_WALKTHROUGH.md`, `DEPLOYMENT_GCP_DEBIAN.md` y `.agents/agents/DEVELOPER.md`: centralizada la sincronización en `npm run schema:sync`, que ejecuta `db push` y reaplica el índice parcial.
  - En rutas de alumnos/tutores/profesores/admin: permitidos emails compartidos entre roles; alta combinada alumno+tutor dentro de una transacción; validaciones de edición acotadas al mismo rol.
  - En `backend/src/routes/auth.ts` y `frontend/src/pages/Login.tsx`: login por perfil y contraseña; selector si varias cuentas de alumno coinciden; recuperación de alumno por email, nombre y apellidos.
  - En `backend/src/services/email.ts`: el mensaje de recuperación identifica si la clave corresponde a alumno, tutor o profesor.
  - Seeds y scripts de mantenimiento migrados a consultas por email y rol.
  - Validación: `prisma validate`, typecheck backend y scripts Prisma, y build frontend correctos. API smoke test en PostgreSQL desechable confirmó varios alumnos por email, tutor/profesor/admin por rol, selección de cuenta e inscripción combinada. Reset SMTP exacto pendiente de prueba por falta de SMTP configurado.
- **Próximo paso:** probar el envío de recuperación con SMTP de pruebas y desplegar `npm run schema:sync` en el entorno objetivo antes de publicar el backend.

- **Sesión anterior:** Pagos, feedback de exámenes autocorregidos, preguntas con imágenes y huecos, y tareas estructuradas asignables con progreso individual.
- **Acciones realizadas:**
  - En `schema.prisma`: Añadido rol `PARENT`, relación autoreferencial `parentId` en `User` y campos extendidos (`dni`, `phone`, `birthDate`, `address`) en `Profile`.
  - En `backend/src/index.ts`: Eliminado el endpoint no autenticado `/api/users` y añadido healthcheck `/api/health`.
  - En `backend/src/routes/auth.ts`: Añadido endpoint seguro `PUT /api/auth/change-password` y `GET /api/auth/me`.
  - En `backend/src/routes/students.ts`: Añadido endpoint `GET /api/students/parents`, soporte de creación/edición de ficha extendida y alta simultánea o vinculación de tutores, con inclusión de payload para n8n.
  - En `frontend/src/components/SettingsModal.tsx`: Creado modal de ajustes de cuenta con cambio de contraseña (permitiendo cambiar la clave temporal generada por n8n por una clave personal).
  - En `frontend/src/pages/StudentsManagement.tsx`: Creado panel completo de gestión de alumnos con ficha extendida, cálculo automático de edad, visualización de expediente modal y asignación de tutores.
  - En `TeacherLayout.tsx` y `StudentDashboard.tsx`: Integrado botón y acceso a `SettingsModal`.
  - **n8n Workflow Automation**: Actualizado el flujo `nuevo-alumno` importando un JSON generado con versión `2.3` del nodo `IF`. Se procesan ramas en paralelo utilizando referencias absolutas (`$('Webhook').item.json.body`) para enviar credenciales separadas a alumno y padre.
  - En pagos: unificada la regla de estados en los tres paneles: pagado si `isPaid`, pendiente si es el mes actual e impago si la cuota no abonada pertenece a un mes anterior; factura disponible solo para pagos abonados.
  - En exámenes: añadidos imágenes por pregunta, preguntas de completar espacios con sintaxis de paréntesis, validación sensible a mayúsculas opcional y revisión compatible con ambos formatos.
  - En calificaciones: habilitado feedback pedagógico para exámenes autocorregidos, con persistencia en `Submission.feedback` y actualización inmediata de los tres paneles.
  - En tareas estructuradas: creadas tareas con pasos, materiales por paso, asignación a clase o alumno, recursos interactivos, progreso individual y exámenes de intento único registrados como entregas estándar.
  - En plantillas de tareas estructuradas: corregido el guardado desde tareas de clase, duplicación, edición, borrado y reutilización desde Material de Clase.
  - En el dashboard del alumno: incorporado el recuento de tareas estructuradas pendientes junto a las tareas normales.
  - En entregas estructuradas: restaurada la apertura del modal desde las casillas de vídeo, audio y documento, con envío de redacción y adjuntos.
  - En calificaciones: los adjuntos PDF del alumno se abren en una pestaña nueva y disponen de descarga independiente.
  - En programación de tareas: añadido `publishAt` opcional para tareas normales, asignaciones directas y tareas estructuradas. Profesor puede programar o reprogramar; alumno y tutor no ven contenidos futuros.
  - En recursos: añadido selector visual de audios e imágenes existentes al creador de exámenes, previsualización de Google Drive y apertura compatible de documentos, vídeos y audios.
  - En tablón: habilitada la publicación de imágenes y vídeos locales o mediante URL de Google Drive, con selector de tipo, reproducción/previsualización y descarga para profesor, alumno y tutor.
  - En chat: habilitada supervisión global de conversaciones para profesorado, con hilos independientes por profesor para alumno/tutor.
  - En Gestión de Alumnos: incorporada exportación `.xlsx` y campos opcionales de curso escolar, alergias, autorización de imagen y observaciones.
  - En calificaciones: las entregas posteriores a la fecha límite siguen permitidas y se identifican como fuera de plazo.
  - En calificaciones trimestrales: sincronizados los paneles de alumno y profesor mediante `TermGrade`, con selector de 1º, 2º y 3º trimestre.
  - En modalidad presencial: aplicada la ponderación 35% `Middle Term` + 35% `Final Term` + 30% tareas prácticas.
  - En modalidad online: calculadas automáticamente las medias de Grammar, Reading, Writing, Listening y Speaking; las disciplinas sin tareas calificadas se muestran como `-` y no afectan a la media global.
  - En historiales trimestrales: excluidos recursos sin contenido evaluable y admitidas entregas reales de texto, enlaces, archivos o notas aunque procedan de vídeo, imagen o documento.
  - En el expediente del profesor: añadido selector trimestral, historial filtrado por trimestre, edición de notas del trimestre activo y selector de alumnos por clase.
  - En seeds y BBDD local: limpiada la base de prueba y consolidado `seed.ts` con usuarios base (`admin@hitschool.com`, `profesor@hitschool.com`, `profesor2@hitschool.com`, `alumno@hitschool.com`, `marpargut@hitschool.com`) y 7 recursos iniciales de Material de Clase.
  - En gestión de perfiles: ajustes de cuenta permiten modificar nombre, apellidos, DNI, teléfono, email y contraseña para admin, profesor, alumno y tutor; los datos administrativos solo se muestran al alumno.
  - En paneles de navegación: añadida sección `Gestión Admin` exclusiva de administradores y refinadas etiquetas visuales de admin/profesor/tutor.
  - En gestión de alumnos y tutores: profesores y administradores pueden crear, editar, dar de alta/baja y eliminar alumnos/tutores; se oculta a profesores el PDF de impagos.
  - En gestión de administradores: creada sección completa para listar, crear, editar, dar de alta/baja y eliminar administradores con protección contra autoeliminación o dejar el sistema sin admin activo.
  - En Material de Clase: restaurados recursos iniciales y convertida la biblioteca en gestionable por admin y profesorado.
  - En chat: añadido contador de mensajes sin leer en sidebar para todos los roles y eliminada la selección automática del primer chat al entrar.
  - En login: añadido botón de ojo para mostrar/ocultar contraseña.
  - En baja/reactivación de alumnos: al dar de baja se eliminan sus matrículas de clase activas; al reactivar no recupera clases antiguas, pero pagos siguen visibles y calificaciones históricas se conservan en BBDD para trazabilidad.
  - Validaciones de esta iteración: TypeScript frontend/backend y `prisma validate` correctos. No se ejecutó `build`.

---

## 5. Próximos Pasos Inmediatos (Roadmap de Desarrollo)

1. [x] **Paso 1 (Completado):** Corregir la ruta inicial del alumno para que aterrice en su Dashboard de Clases (`/student`) y pulir el menú de navegación.
2. [x] **Paso 2 (Completado):** Implementar en `GradesTab.tsx` y en el Centro Maestro `TeacherGrades.tsx` la interfaz interactiva para calificar tareas, feedback cualitativo y doble vista (alumnos/clases) con macro-división Presencial vs Online.
3. [x] **Paso 3 (Completado):** Implementar modal de entrega interactivo de tareas para el alumno en `StudentClassworkTab.tsx`.
4. [x] **Paso 4 (Completado):** Eliminar endpoint inseguro `/api/users`, añadir campos de ficha extendida (`dni`, `phone`, `birthDate`, `address`), soporte de tutores/padres y modal de cambio de contraseña `SettingsModal`.
5. [x] **Paso 5 (Completado funcional):** Consolidar generación y descarga de recibos/facturas en PDF, incluyendo acceso desde la ficha del alumno. Pendiente decidir factura familiar agrupada.
8. [x] **Paso 8 (Completado):** Sincronizar el motor de calificaciones trimestrales entre panel de alumno y profesor, con medias por modalidad y filtrado de contenido evaluable.
6. [x] **Paso 6 (Completado):** Consolidar las vistas familiares; selector de hijos, tablón, pagos, calificaciones y tareas estructuradas están integrados en el panel adaptado.
7. [x] **Paso 7 (Completado):** Sincronizar Prisma y validar el flujo de tareas estructuradas/exámenes con profesor, alumno y tutor.
9. [x] **Paso 9 (Completado):** Permitir emails compartidos entre tutor, múltiples alumnos y distintos roles; resolver login y recuperación por cuenta; actualizar el procedimiento de sincronización PostgreSQL.

---

## 6. Decisiones Técnicas & Bloqueos

- **Decisión:** Mantener compatibilidad total con Docker Compose y n8n para todas las integraciones de notificación externa.
- **Decisión:** Centralizar la gestión de estado de pagos y avisos automáticos en el servicio de backend para asegurar coherencia entre profesor y alumno.
- **Decisión:** Las tareas estructuradas y su progreso se persisten en PostgreSQL. Los exámenes estructurados crean una `Assignment` y una única `Submission` estándar para reutilizar Calificaciones, revisiones y feedback.
- **Decisión:** Al dar de baja un alumno se eliminan solo sus `Enrollment` de clase, manteniendo pagos, entregas y calificaciones en BBDD como histórico trazable.
- **Decisión:** La biblioteca de Material de Clase es compartida y gestionable por admin/profesorado, aunque conserva `teacherId` como creador original del recurso.
- **Bloqueo / Dependencia:** Definir si se implementa factura familiar agrupada para hermanos/tutor como documento único.
- **Bloqueo / Dependencia:** Definir modelo final de visibilidad de calificaciones para profesorado: recomendado filtrar por clases accesibles y no por expediente global del alumno.