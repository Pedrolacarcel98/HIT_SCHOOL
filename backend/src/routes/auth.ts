import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomInt } from 'crypto';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { sendPasswordResetEmail } from '../services/email';
import { CredentialsError, notifyAccountEmailChange, sendAccountCredentials } from '../services/accountCredentials';

const JWT_SECRET = process.env.JWT_SECRET || 'secret';

// Helper para obtener todos los hijos (alumnos) asociados a un tutor por parentId o email
export const getChildrenForParent = async (prisma: PrismaClient, parentId: string, parentEmail: string) => {
  const children = await prisma.user.findMany({
    where: {
      role: 'STUDENT',
      status: 'ACTIVE',
      OR: [
        { parentId },
        { parent: { email: { equals: parentEmail.trim().toLowerCase(), mode: 'insensitive' } } }
      ]
    },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
      profile: true,
      parentId: true,
      enrollments: {
        select: {
          courseId: true,
          course: {
            select: {
              id: true,
              title: true
            }
          }
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });

  // Asegurar la sincronización de parentId en la base de datos si faltaba
  for (const child of children) {
    if (!child.parentId) {
      await prisma.user.update({
        where: { id: child.id },
        data: { parentId }
      }).catch(() => {});
    }
  }

  return children;
};

export const normalizePersonName = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es');

export interface ForgotPasswordCandidate {
  id: string;
  email: string;
  role: string;
  profile?: { firstName?: string | null; lastName?: string | null } | null;
}

export const resolveForgotPasswordCandidate = <T extends ForgotPasswordCandidate>(
  candidates: T[],
  role: string,
  firstName?: unknown,
  lastName?: unknown
): T | undefined => {
  if (candidates.length === 0) return undefined;
  if (role !== 'STUDENT') return candidates[0];

  // Si solo existe una cuenta activa de alumno con ese correo, no hay ambigüedad:
  // nunca debemos bloquear el envío por una tilde o un segundo apellido.
  if (candidates.length === 1) return candidates[0];

  const inputFirst = typeof firstName === 'string' ? normalizePersonName(firstName) : '';
  const inputLast = typeof lastName === 'string' ? normalizePersonName(lastName) : '';
  if (!inputFirst && !inputLast) return undefined;

  // 1. Coincidencia exacta (sin tildes ni espacios duplicados) en nombre y apellidos
  if (inputFirst && inputLast) {
    const exactMatches = candidates.filter((candidate) => (
      normalizePersonName(candidate.profile?.firstName || '') === inputFirst &&
      normalizePersonName(candidate.profile?.lastName || '') === inputLast
    ));
    if (exactMatches.length === 1) return exactMatches[0];

    // 2. Coincidencia en nombre + primer apellido (prefijo/token)
    const partialLastMatches = candidates.filter((candidate) => {
      const candFirst = normalizePersonName(candidate.profile?.firstName || '');
      const candLast = normalizePersonName(candidate.profile?.lastName || '');
      const firstMatches = candFirst === inputFirst || candFirst.startsWith(`${inputFirst} `) || inputFirst.startsWith(`${candFirst} `);
      const lastMatches = candLast.startsWith(`${inputLast} `) || inputLast.startsWith(`${candLast} `) || candLast === inputLast;
      return firstMatches && lastMatches;
    });
    if (partialLastMatches.length === 1) return partialLastMatches[0];
  }

  // 3. Coincidencia única por nombre (habitual entre hermanos con mismo correo familiar)
  if (inputFirst) {
    const firstNameMatches = candidates.filter((candidate) => {
      const candFirst = normalizePersonName(candidate.profile?.firstName || '');
      return candFirst === inputFirst || candFirst.startsWith(`${inputFirst} `) || inputFirst.startsWith(`${candFirst} `);
    });
    if (firstNameMatches.length === 1) return firstNameMatches[0];
  }

  return undefined;
};

export const createAuthRouter = (prisma: PrismaClient, sendCredentialsEmail = sendPasswordResetEmail) => {
const router = Router();

router.post('/login', async (req, res) => {
  const { email, password, role, accountId } = req.body;
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const allowedRoles = ['STUDENT', 'TEACHER', 'PARENT'];
  if (!normalizedEmail || typeof password !== 'string' || !allowedRoles.includes(role)) {
    return res.status(400).json({ error: 'Indica un correo, contraseña y tipo de perfil válidos.' });
  }

  try {
    const roles = role === 'TEACHER' ? ['TEACHER', 'ADMIN'] : [role];
    const candidates = await prisma.user.findMany({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' }, role: { in: roles } },
      include: { profile: true }
    });

    const matchingUsers = (await Promise.all(candidates.map(async (candidate) => (
      await bcrypt.compare(password, candidate.passwordHash) ? candidate : null
    )))).filter((candidate) => candidate !== null);
    const user = accountId
      ? matchingUsers.find((candidate) => candidate.id === accountId)
      : matchingUsers.length === 1 ? matchingUsers[0] : null;

    if (!user && !accountId && matchingUsers.length > 1) {
      return res.status(409).json({
        error: 'Hay varias cuentas con esas credenciales. Selecciona una.',
        accounts: matchingUsers.map((candidate) => ({
          id: candidate.id,
          role: candidate.role,
          name: `${candidate.profile?.firstName || ''} ${candidate.profile?.lastName || ''}`.trim()
        }))
      });
    }

    if (!user) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    if (user.status !== 'ACTIVE' && user.role !== 'ADMIN') {
      const error = user.status === 'PENDING'
        ? 'Cuenta pendiente de alta. Contacta con la administración.'
        : 'Cuenta desactivada. Contacta con la administración.';
      return res.status(403).json({ error });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    let children: any[] = [];
    if (user.role === 'PARENT') {
      children = await getChildrenForParent(prisma, user.id, user.email);
    }

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        profile: user.profile,
        parentId: user.parentId,
        children
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error del servidor al iniciar sesión' });
  }
});

router.post('/forgot-password', async (req, res) => {
  const { email, role, firstName, lastName } = req.body;
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const allowedRoles = ['STUDENT', 'TEACHER', 'PARENT'];

  if (!normalizedEmail || !allowedRoles.includes(role)) {
    return res.status(400).json({ error: 'Indica un correo y un tipo de perfil válido.' });
  }

  try {
    const candidates = await prisma.user.findMany({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' }, role, status: 'ACTIVE' },
      include: { profile: true }
    });
    const user = resolveForgotPasswordCandidate(candidates, role, firstName, lastName);

    // Responder igual cuando los datos no identifican una cuenta activa.
    if (!user) {
      return res.json({ message: 'Si los datos son válidos, recibirás un correo con tu nueva contraseña.' });
    }

    const temporaryPassword = `hit${randomInt(100000, 1000000)}`;
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);

    await sendCredentialsEmail(
      user.email,
      user.profile?.firstName || 'usuario',
      temporaryPassword,
      user.role === 'STUDENT' ? 'alumno' : user.role === 'PARENT' ? 'tutor' : 'profesor'
    );

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash }
    });

    res.json({ message: 'Si los datos son válidos, recibirás un correo con tu nueva contraseña.' });
  } catch (error) {
    console.error('Error al recuperar la contraseña:', error);
    res.status(502).json({ error: 'No se pudo enviar el correo de recuperación. Inténtalo de nuevo más tarde.' });
  }
});

// Obtener perfil actual del usuario logueado
router.get('/me', authenticateToken, async (req: AuthRequest, res) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'No autenticado' });

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        modality: true,
        profile: true,
        parentId: true,
        parent: {
          select: {
            id: true,
            email: true,
            profile: true
          }
        },
        academyEnrollments: {
          select: {
            monthlyFee: true,
            startDate: true,
            endDate: true
          },
          orderBy: { startDate: 'desc' },
          take: 1
        }
      }
    });

    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    let children: any[] = [];
    if (user.role === 'PARENT') {
      children = await getChildrenForParent(prisma, user.id, user.email);
    }

    const activeEnrollment = (user as any).academyEnrollments?.[0];
    const monthlyFee = activeEnrollment ? activeEnrollment.monthlyFee : null;
    const courseStartDate = activeEnrollment ? activeEnrollment.startDate : null;

    res.json({
      ...user,
      monthlyFee,
      courseStartDate,
      children
    });
  } catch (error) {
    console.error('Error al obtener perfil:', error);
    res.status(500).json({ error: 'Error al obtener perfil de usuario' });
  }
});

router.post('/me/credentials', authenticateToken, async (req: AuthRequest, res) => {
  if (!req.user?.id) return res.status(401).json({ error: 'No autenticado' });
  try {
    await sendAccountCredentials(prisma, req.user.id, {}, sendCredentialsEmail);
    return res.json({ message: 'Nuevas credenciales enviadas al correo actual de tu cuenta.', credentialsSent: true });
  } catch (error) {
    console.error('Error al reenviar credenciales de la cuenta:', error);
    return res.status(error instanceof CredentialsError ? error.status : 502).json({
      error: error instanceof CredentialsError ? error.message : 'No se pudo completar el envío. Revisa la dirección y reintenta; si persiste, contacta con soporte.'
    });
  }
});

// Actualizar perfil del usuario actual
router.put('/me/profile', authenticateToken, async (req: AuthRequest, res) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'No autenticado' });

  const { firstName, lastName, email, dni, phone } = req.body;
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!firstName || !lastName) {
    return res.status(400).json({ error: 'Nombre y apellidos son obligatorios' });
  }
  if (!normalizedEmail) {
    return res.status(400).json({ error: 'El email es obligatorio' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: 'La sesión ya no es válida. Vuelve a iniciar sesión.' });
    }

    if (user.role !== 'STUDENT') {
      const duplicateEmail = await prisma.user.findFirst({
        where: {
          email: normalizedEmail,
          role: user.role,
          NOT: { id: userId }
        },
        select: { id: true }
      });

      if (duplicateEmail) {
        return res.status(400).json({ error: 'Este email ya está asociado a otra cuenta del mismo perfil.' });
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        email: normalizedEmail,
        profile: {
          upsert: {
            create: {
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              dni: dni?.trim() || null,
              phone: phone?.trim() || null
            },
            update: {
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              dni: dni !== undefined ? (dni?.trim() || null) : undefined,
              phone: phone !== undefined ? (phone?.trim() || null) : undefined
            }
          }
        }
      },
      include: {
        profile: true
      }
    });

    const delivery = await notifyAccountEmailChange(prisma, user.role, user.email, updatedUser, sendCredentialsEmail);
    const refreshedToken = jwt.sign(
      { id: updatedUser.id, role: updatedUser.role, email: updatedUser.email },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
    res.json({ success: true, token: refreshedToken, email: updatedUser.email, profile: updatedUser.profile, ...delivery });
  } catch (error) {
    console.error('Error al actualizar perfil:', error);
    res.status(500).json({ error: 'Error del servidor al actualizar perfil' });
  }
});

// Cambiar contraseña (para cambiar la contraseña temporal generada por n8n o actualizarla)
router.put('/change-password', authenticateToken, async (req: AuthRequest, res) => {
  const userId = req.user?.id;
  const { currentPassword, newPassword } = req.body;

  if (!userId) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Debes indicar la contraseña actual y la nueva contraseña.' });
  }

  if (typeof newPassword !== 'string' || newPassword.trim().length < 6) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid) {
      return res.status(400).json({ error: 'La contraseña actual no es correcta.' });
    }

    const newHash = await bcrypt.hash(newPassword.trim(), 10);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash }
    });

    res.json({ success: true, message: 'Contraseña actualizada correctamente.' });
  } catch (error) {
    console.error('Error al cambiar contraseña:', error);
    res.status(500).json({ error: 'Error del servidor al cambiar la contraseña.' });
  }
});

return router;
};

export default createAuthRouter(new PrismaClient());
