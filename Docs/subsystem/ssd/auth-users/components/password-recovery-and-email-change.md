---
id: SSD-AUTH-RECOVERY-EMAIL
summary: Flujo de recuperación de contraseña tolerante a tildes y renovación de JWT en cambio de email
parent: [REQ-SS-AUTH-FUNC-001]
children: [SWDD-AUTH-RECOVERY-HANDLERS]
related: []
origin: Diseño e implementación 2026-12-02 (commit 8526a5b)
---
# SSD-AUTH-RECOVERY-EMAIL — Recuperación de contraseña y sincronización de email

## Diseño del flujo `/forgot-password`
1. Normaliza el correo a minúsculas y consulta `User` con comparación case-insensitive (`mode: 'insensitive'`), `role` y `status: 'ACTIVE'`.
2. Para `TEACHER` y `PARENT`, selecciona `candidates[0]`.
3. Para `STUDENT`:
   - Si `candidates.length === 1`: selección directa sin riesgo de falso negativo por tildes o segundo apellido.
   - Si `candidates.length > 1` (hermanos con email compartido): aplica `normalizePersonName` (NFD sin diacríticos, trim, espacios colapsados, minúsculas ES) en 3 niveles de desambiguación (exacto nombre+apellidos → nombre+primer apellido → nombre único).
4. Ante ausencia o ambigüedad mantiene respuesta neutra `200 OK` (anti-enumeración). Solo actualiza `passwordHash` tras éxito del envío.

## Diseño de actualización de correo propio (`/me/profile`)
1. Actualiza `email` normalizado y perfil en PostgreSQL.
2. Invoca `notifyAccountEmailChange` para enviar nuevas credenciales si el correo cambió y la cuenta está `ACTIVE`.
3. Emite y devuelve un JWT renovado con `{ id, role, email: updatedUser.email }`, que `SettingsModal` persiste en `localStorage`.
