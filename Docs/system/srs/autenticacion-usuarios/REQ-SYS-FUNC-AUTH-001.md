---
id: REQ-SYS-FUNC-AUTH-001
summary: Recuperación de contraseña tolerante a tildes/mayúsculas y sincronización de sesión al cambiar correo
parent: []
children: [REQ-SS-AUTH-FUNC-001]
related: []
origin: Reporte cliente 2026-12-02 (puntos 1 y 2) y PR #12
---
# REQ-SYS-FUNC-AUTH-001 — Recuperación de contraseña fiable y actualización de correo electrónico

- **Declaración:** El sistema deberá localizar cuentas activas en inicio de sesión y recuperación de contraseña sin sensibilidad a mayúsculas ni tildes en el nombre/apellidos, desambiguando hermanos que compartan correo familiar y manteniendo sincronizada la sesión del usuario cuando actualice su correo electrónico.
- **Criterio de aceptación:**
  1. Si existe un único alumno activo con el correo indicado en recuperación de contraseña, el sistema envía la nueva clave temporal sin bloquear el envío por diferencias de tildes, espacios o segundo apellido.
  2. Si existen varios hermanos activos con el mismo correo, el sistema desambigua mediante comparación sin tildes/diacríticos y tolerante a primer apellido.
  3. Al actualizar el correo electrónico de una cuenta activa, se envían nuevas credenciales al correo actualizado y, si el cambio es sobre el perfil propio, se renueva el token de sesión.
- **Origen:** Reporte de cliente 2026-12-02 (puntos 1 y 2) y PR #12 (`error-editar-email`).
