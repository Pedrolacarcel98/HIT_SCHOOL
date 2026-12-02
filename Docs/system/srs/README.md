# SRS — instancia de HitSchool

Las **convenciones del método** para este nivel están en `_convenciones.md` (materializado por Athlas; no editar a mano). Este fichero declara las **áreas funcionales reales de HitSchool**.

> Los agentes leen **los dos**: `_convenciones.md` para el *cómo*, y este `README.md` para la *instancia*.

## Áreas funcionales canónicas (`docs/system/srs/{area}/`)

| Carpeta (`{area}`) | Código `{AREA}` en ID | Alcance funcional |
|---|---|---|
| `autenticacion-usuarios/` | `AUTH` | Login JWT, roles (`ADMIN`, `TEACHER`, `STUDENT`, `PARENT`), cambio de contraseña, fichas extendidas y vinculación familiar. |
| `aulas-matriculas/` | `ACAD` | Cursos presenciales y online, aislamiento docente (`CourseTeacher`), matriculaciones (`AcademyEnrollment`), tablón y duplicación de clases. |
| `materiales-examenes/` | `MAT` | Biblioteca multimedia (audio, vídeo, PDF, infografías) y cuestionarios interactivos autocorregibles + `OPEN_TEXT` (`FormPlayer`). |
| `tareas-estructuradas/` | `TASK` | Entregas multiformato (texto, enlace, adjunto ≤10 MB) y tareas estructuradas paso a paso con seguimiento de progreso. |
| `calificaciones-cefr/` | `GRAD` | Corrección docente, feedback cualitativo, calificaciones por aula y evaluación trimestral por competencias CEFR. |
| `facturacion-pagos/` | `BILL` | Matriz mensual de cuotas, control de impagos (exclusivo `ADMIN`), descarga de recibos/facturas PDF. |
| `comunicacion-chat/` | `CHAT` | Mensajería directa profesor-alumno y profesor-tutor con hilos aislados por hijo. |
| `notificaciones-n8n/` | `NOTIF` | Envío de credenciales SMTP/n8n, bienvenida y notificaciones de eventos académicos. |
| `plataforma-nfr/` | `NFR` | Rendimiento, seguridad OWASP/RGPD, PWA/responsive, despliegue Docker/GCP y observabilidad. |

Patrón de IDs: `REQ-SYS-{FUNC|NFR}-{AREA}-{NNN}` (ej. `REQ-SYS-FUNC-AUTH-001`, `REQ-SYS-NFR-NFR-001`).
