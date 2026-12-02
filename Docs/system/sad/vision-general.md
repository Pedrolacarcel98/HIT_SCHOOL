# HitSchool — Visión General de Arquitectura (SAD)

> **Fuente de verdad de la taxonomía de componentes de HitSchool.** Todo agente (`capture-agent`, `design-agent`, `decision-agent`) consulta este documento antes de crear o clasificar átomos en SRS, SSRS, SSD o SWDD.

## 1. Propósito del sistema

**HitSchool** es una plataforma web SaaS integral para academias de idiomas (específicamente inglés) que unifica:
- **LMS (Learning Management System):** aulas virtuales, tablón de anuncios, materiales multimedia, cuestionarios interactivos autocorregibles y tareas estructuradas paso a paso.
- **ERP Académico ligero:** gestión de alumnos (ficha extendida), profesores, tutores/padres, matrículas y asignación de aulas presenciales y online.
- **Evaluación por competencias:** calificaciones de entregas/exámenes y boletines trimestrales CEFR (`Grammar`, `Reading`, `Writing`, `Listening`, `Speaking`).
- **Control financiero y facturación:** matriz mensual de cuotas, detección de impagos y generación de recibos/facturas PDF.
- **Comunicación multi-rol:** chat directo privado con hilos aislados por alumno/hijo y notificaciones automáticas por correo electrónico.

## 2. Actores y roles (`RBAC`)

| Rol | Código | Responsabilidad principal | Restricciones clave |
|---|---|---|---|
| **Directora / Admin** | `ADMIN` | Gobierno global de academia, gestión CRUD de usuarios/clases y control financiero/impagos. | Acceso exclusivo a facturación y alta/baja global. |
| **Profesor** | `TEACHER` | Docencia, materiales, exámenes, corrección y chat con alumnos/padres. | Aislamiento total de métricas/endpoints financieros. Clases presenciales abiertas; clases online solo si es titular o asignado (`CourseTeacher`). |
| **Alumno** | `STUDENT` | Consumo de aulas, realización de exámenes/tareas, consulta de notas, chat y facturas (si es independiente). | Solo accede a sus cursos, entregas y datos propios. |
| **Padre / Tutor** | `PARENT` | Supervisión en solo lectura de sus hijos (`ParentContext`), descarga de recibos y chat aislado por hijo. | Solo lectura académica; nunca ve datos de otras familias. |

## 3. Estilo arquitectónico

Arquitectura **Web Full-Stack Monolito Modular + Automatización Asíncrona**:
- **Frontend SPA (`frontend/`):** React 19 + TypeScript estricto (`noUnusedLocals: true`) + Vite + React Router v7 + CSS nativo (Design System `--primary: #4e9b75`, `--background: #f7f8f5`) + PWA + generación PDF cliente (`jspdf`, `jspdf-autotable`).
- **Backend API REST (`backend/`):** Node.js v20 + Express 5 + TypeScript + Prisma ORM 6 + JWT + Bcrypt. Organizado por capas: `routes/` (controladores HTTP), `middleware/` (autenticación/RBAC), `services/` (lógica de negocio y correo/notificaciones) y `prisma/` (esquema y acceso a datos).
- **Base de datos (`PostgreSQL 15`):** esquema relacional tipado en `backend/prisma/schema.prisma`, sincronizado mediante `npm run schema:sync` (incluye índices parciales SQL).
- **Motor de automatización (`n8n`):** webhooks locales (`hit_school_n8n`) para envíos de correo electrónico (bienvenida, credenciales, notificaciones de anuncios).
- **Reverse Proxy (`Nginx`):** terminación HTTP y enrutamiento entre SPA frontend y API `/api/*`.

## 4. Taxonomía de componentes (subsistemas canónicos)

Esta taxonomía organiza los directorios de `docs/subsystem/ssrs/`, `docs/subsystem/ssd/` y `docs/software/swdd/`:

| Categoría / Subsistema | Slug canónico | Código ID (`SS`) | Módulos backend (`backend/src/`) | Módulos frontend (`frontend/src/`) |
|---|---|---|---|---|
| **Autenticación, Usuarios y Roles** | `auth-users` | `AUTH` | `middleware/auth.ts`, `routes/auth.ts`, `routes/admins.ts`, `routes/teachers.ts`, `routes/students.ts`, `routes/parents.ts`, `services/parentStatus.ts` | `pages/Login.tsx`, `AdminsManagement.tsx`, `TeachersManagement.tsx`, `StudentsManagement.tsx`, `ParentsManagement.tsx`, `SettingsModal.tsx`, `ParentContext.tsx` |
| **Aulas Virtuales, Matrículas y Tablón** | `academics-courses` | `ACAD` | `routes/courses.ts`, `routes/enrollments.ts`, `routes/dashboard.ts` | `TeacherCourses.tsx`, `CourseView.tsx`, `StudentCourses.tsx`, `StudentCourseView.tsx`, `EnrollmentsManagement.tsx`, `StreamTab.tsx`, `PeopleTab.tsx`, `DashboardTeacher.tsx`, `DashboardStudent.tsx` |
| **Materiales Multimedia y Exámenes** | `materials-exams` | `MAT` | `routes/materials.ts`, `routes/assignments.ts`, `services/examGrades.ts` | `MaterialsManagement.tsx`, `FormPlayer.tsx`, `ExamReviewModal.tsx`, `AudioPlayer.tsx`, `VideoPlayer.tsx`, `DocumentViewer.tsx`, `AttachmentViewerModal.tsx` |
| **Tareas Estructuradas Paso a Paso** | `structured-tasks` | `TASK` | `routes/structuredTasks.ts`, `services/taskNotifications.ts` | `TasksManagement.tsx`, `TaskCard.tsx`, `TaskDeliveryReviewModal.tsx`, `ClassworkTab.tsx`, `StudentClassworkTab.tsx` |
| **Calificaciones y Competencias CEFR** | `grades-evaluation` | `GRAD` | `routes/termGrades.ts`, `services/examGrades.ts` | `TeacherGrades.tsx`, `StudentGrades.tsx`, `GradesTab.tsx`, `StudentGradesTab.tsx`, `ClassGradesDetail.tsx`, `ExpedienteAcademico.tsx`, `StudentCompetencyGrades.tsx`, `utils/reportCard.ts` |
| **Facturación, Cuotas e Impagos** | `billing-payments` | `BILL` | `routes/payments.ts`, `services/payments.ts` | `TeacherPayments.tsx`, `StudentPayments.tsx`, `utils/invoice.ts`, `utils/paymentStatus.ts` |
| **Comunicación y Chat Multi-Rol** | `chat-messaging` | `CHAT` | `routes/chat.ts` | `pages/Chat.tsx` |
| **Notificaciones y Automatización n8n** | `notifications-n8n` | `NOTIF` | `services/email.ts`, `services/taskNotifications.ts`, `update_n8n.js` | `hooks/useLearningNotifications.ts`, `QuickActionNotification.tsx` |
| **Plataforma, Shell UI y Despliegue** | `platform-shell` | `PLAT` | `index.ts`, `prisma/schema.prisma`, `nginx/`, `docker-compose.yml` | `App.tsx`, `TeacherLayout.tsx`, `StudentLayout.tsx`, `Sidebar.tsx`, `PWAInstallButton.tsx`, `usePWAInstall.ts` |

## 5. Reglas de límites entre subsistemas

1. **Aislamiento financiero (`BILL`):** Ningún módulo de `ACAD` o `GRAD` destinado a `TEACHER` puede exponer métricas ni endpoints de `billing-payments`.
2. **Fuente de verdad de matrícula:** `courseStartDate` y `monthlyFee` residen en `AcademyEnrollment`, nunca duplicados en `User`.
3. **Tolerancia a fallos en `NOTIF`:** Un fallo de `n8n` o SMTP no debe abortar operaciones transaccionales principales de `AUTH`, `ACAD` o `TASK`.
