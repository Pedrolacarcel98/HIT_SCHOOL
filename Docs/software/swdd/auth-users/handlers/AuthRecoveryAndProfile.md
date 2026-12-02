---
id: SWDD-AUTH-RECOVERY-HANDLERS
summary: Implementación de normalizePersonName, resolveForgotPasswordCandidate y renovación JWT en auth.ts y SettingsModal.tsx
parent: [SSD-AUTH-RECOVERY-EMAIL]
children: []
related: []
origin: backend/src/routes/auth.ts, backend/test-account-email.ts, frontend/src/components/SettingsModal.tsx
---
# SWDD-AUTH-RECOVERY-HANDLERS — Recuperación de contraseña y perfil propio

## `backend/src/routes/auth.ts`
- `normalizePersonName(value: string): string` — aplica `.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')`.
- `resolveForgotPasswordCandidate<T extends ForgotPasswordCandidate>(candidates: T[], role: string, firstName?, lastName?): T | undefined`
  - `candidates.length === 1` → devuelve `candidates[0]`.
  - `candidates.length > 1` (`STUDENT`) → cascada: exacto nombre+apellidos → nombre+primer apellido (prefijo) → nombre único.
- `POST /api/auth/login` y `POST /api/auth/forgot-password`: filtro `where: { email: { equals: normalizedEmail, mode: 'insensitive' }, ... }`.
- `PUT /api/auth/me/profile`: firma `refreshedToken = jwt.sign({ id, role, email }, JWT_SECRET, { expiresIn: '24h' })` y lo devuelve en `token`.

## `frontend/src/components/SettingsModal.tsx`
- Tras `PUT /api/auth/me/profile` exitoso, ejecuta `if (data.token) localStorage.setItem('token', data.token)`.

## `backend/test-account-email.ts`
- Helper `matchesEmail(userEmail, filter)` actualizado para soportar `{ equals, mode: 'insensitive' }` en la suite de regresión de credenciales.
