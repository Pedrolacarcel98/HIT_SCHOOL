import { PrismaClient, Role, UserStatus } from '@prisma/client';
import bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { sendPasswordResetEmail } from './email';

export class CredentialsError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const roleLabels: Record<Role, string> = {
  STUDENT: 'alumno', PARENT: 'tutor', TEACHER: 'profesor', ADMIN: 'administrador'
};

export const sendAccountCredentials = async (
  prisma: PrismaClient,
  userId: string,
  options: { role?: Role; expectedEmail?: string } = {},
  send = sendPasswordResetEmail
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId, role: options.role },
    select: { id: true, role: true, email: true, status: true, passwordHash: true, profile: { select: { firstName: true } } }
  });
  if (!user) throw new CredentialsError(404, 'Cuenta no encontrada.');
  if (user.status !== 'ACTIVE') throw new CredentialsError(400, 'Primero debes dar de alta la cuenta.');
  if (options.expectedEmail !== undefined && user.email !== options.expectedEmail) {
    throw new CredentialsError(409, 'El correo cambió durante la operación. Actualiza los datos antes de reintentar.');
  }

  const password = `hit${randomInt(100000, 1000000)}`;
  const passwordHash = await bcrypt.hash(password, 10);
  // Mantener la clave vigente si el proveedor rechaza el mensaje.
  await send(user.email, user.profile?.firstName || roleLabels[user.role], password, roleLabels[user.role]);
  const updated = await prisma.user.updateMany({
    where: { id: user.id, role: user.role, status: 'ACTIVE', email: user.email, passwordHash: user.passwordHash },
    data: { passwordHash }
  });
  if (updated.count !== 1) {
    throw new CredentialsError(409, 'La cuenta cambió durante el envío y la clave enviada no se ha activado. Actualiza los datos y reintenta.');
  }
};

export const notifyAccountEmailChange = async (
  prisma: PrismaClient,
  role: Role,
  previousEmail: string,
  account: { id: string; email: string; status: UserStatus },
  send = sendPasswordResetEmail
): Promise<{ credentialsSent: boolean | null; warning?: string }> => {
  if (previousEmail.trim().toLowerCase() === account.email.trim().toLowerCase() || account.status !== 'ACTIVE') {
    return { credentialsSent: null };
  }
  try {
    await sendAccountCredentials(prisma, account.id, { role, expectedEmail: account.email }, send);
    return { credentialsSent: true };
  } catch (error) {
    console.error('Datos actualizados, pero falló el envío de nuevas credenciales:', error);
    return {
      credentialsSent: false,
      warning: 'Los datos y el correo se han guardado, pero no se pudo completar el envío de credenciales. Revisa la dirección y pulsa "Reenviar credenciales". No es necesario dar de baja y alta la cuenta. Si persiste, contacta con soporte.'
    };
  }
};
