---
id: REQ-SS-AUTH-FUNC-001
summary: Resolución tolerante en forgot-password, búsqueda case-insensitive y renovación JWT en cambio de perfil
parent: [REQ-SYS-FUNC-AUTH-001]
children: [SSD-AUTH-RECOVERY-EMAIL]
related: []
origin: Derivado de REQ-SYS-FUNC-AUTH-001
---
# REQ-SS-AUTH-FUNC-001 — Resolución de cuentas y sincronización de sesión en auth-users

- **Declaración:** El subsistema `auth-users` deberá buscar cuentas por correo en modo insensible a mayúsculas, normalizar nombre y apellidos eliminando diacríticos y espacios redundantes para desambiguar múltiples alumnos con el mismo correo, seleccionar directamente la cuenta cuando exista un único alumno activo con ese correo, y emitir un JWT renovado al actualizar el correo propio.
- **Criterio de aceptación:**
  1. `/api/auth/login` y `/api/auth/forgot-password` consultan `email` con `mode: 'insensitive'`.
  2. En `/api/auth/forgot-password` para rol `STUDENT`, con 1 único candidato activo se envía siempre el correo; con >1 candidatos se aplica desambiguación sin tildes (exacta → primer apellido → nombre único).
  3. `PUT /api/auth/me/profile` devuelve un nuevo JWT con el `email` actualizado y el cliente lo persiste en `localStorage`.
- **Origen:** Derivado de `REQ-SYS-FUNC-AUTH-001`.
