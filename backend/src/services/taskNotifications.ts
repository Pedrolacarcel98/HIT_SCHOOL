import { PrismaClient, StructuredTaskAssignmentType } from '@prisma/client';
import {
  EmailSendError,
  getEmailQuotaResetAt,
  isEmailQuotaExhausted,
  sendStructuredTaskNotification
} from './email';

const prisma = new PrismaClient();
const frontendUrl = (process.env.FRONTEND_URL || 'https://app.hitschool.es').replace(/\/+$/, '');
// Evita oleadas retroactivas de tareas antiguas que quedaron con notificationSentAt = null tras un fallo previo.
const TASK_NOTIFICATION_MAX_AGE_MS = Math.max(
  1,
  Number(process.env.TASK_NOTIFICATION_MAX_AGE_HOURS || 24)
) * 60 * 60 * 1000;

let processing = false;
let lastQuotaSkipLogAt = 0;

type Recipient = { email: string; firstName: string };

const addRecipient = (recipients: Map<string, Recipient>, user: any, teacherId: string | null) => {
  if (!user || user.status !== 'ACTIVE' || user.id === teacherId) return;
  const normalizedEmail = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
  if (!normalizedEmail) return;
  recipients.set(normalizedEmail, {
    email: user.email.trim(),
    firstName: user.profile?.firstName || 'usuario'
  });
};

export interface TaskNotificationOutcome {
  status: 'sent' | 'partial' | 'skipped_stale' | 'skipped_empty' | 'already_claimed' | 'aborted_quota';
  sent: number;
  failed: number;
}

export const processTask = async (
  task: any,
  deps: {
    claimTask?: (taskId: string) => Promise<boolean>;
    sendNotification?: typeof sendStructuredTaskNotification;
    now?: Date;
  } = {}
): Promise<TaskNotificationOutcome> => {
  const now = deps.now || new Date();
  const claimTask = deps.claimTask || (async (taskId: string) => {
    const claimed = await prisma.structuredTask.updateMany({
      where: { id: taskId, notificationSentAt: null },
      data: { notificationSentAt: new Date() }
    });
    return claimed.count > 0;
  });
  const sendNotification = deps.sendNotification || sendStructuredTaskNotification;

  const effectivePublishedAt: Date = task.publishAt ? new Date(task.publishAt) : new Date(task.createdAt);
  const ageMs = now.getTime() - effectivePublishedAt.getTime();

  // Guardia anti-spam retroactivo: si la tarea lleva más de 24h sin notificarse (p. ej. tras agotarse cuota),
  // la cerramos sin enviar correos antiguos.
  if (Number.isFinite(ageMs) && ageMs > TASK_NOTIFICATION_MAX_AGE_MS) {
    const claimed = await claimTask(task.id);
    if (!claimed) {
      return { status: 'already_claimed', sent: 0, failed: 0 };
    }
    console.warn(
      `[taskNotifications] Tarea ${task.id} ("${task.title}") superó la ventana de ${Math.round(TASK_NOTIFICATION_MAX_AGE_MS / 3600000)}h sin enviarse; marcada como procesada sin reenviar correos.`
    );
    return { status: 'skipped_stale', sent: 0, failed: 0 };
  }

  const recipients = new Map<string, Recipient>();
  const students = task.assignmentType === StructuredTaskAssignmentType.CLASS
    ? (task.course?.enrollments || []).map((enrollment: any) => enrollment.student)
    : [task.assignedStudent, ...(task.assignedStudents || []).map((item: any) => item.student)];

  for (const student of students) {
    addRecipient(recipients, student, task.teacherId);
    addRecipient(recipients, student?.parent, task.teacherId);
  }

  // Reclamar la tarea ATÓMICAMENTE ANTES de enviar ningún correo:
  // impide bucles infinitos de reenvío y envíos duplicados si falla 1 destinatario o se reinicia el proceso.
  const claimed = await claimTask(task.id);
  if (!claimed) {
    return { status: 'already_claimed', sent: 0, failed: 0 };
  }

  if (recipients.size === 0) {
    return { status: 'skipped_empty', sent: 0, failed: 0 };
  }

  const courseTitle = task.course?.title || 'tu espacio de tareas';
  const teacherName = `${task.teacher?.profile?.firstName || ''} ${task.teacher?.profile?.lastName || ''}`.trim() || task.teacher?.email || 'tu profesor';
  const taskIdParam = encodeURIComponent(String(task.id));
  const taskUrl = task.courseId
    ? `${frontendUrl}/student/course/${task.courseId}?tab=classwork&taskId=${taskIdParam}`
    : `${frontendUrl}/student/courses?taskId=${taskIdParam}`;

  let sent = 0;
  let failed = 0;
  const recipientList = Array.from(recipients.values());

  // Envío SECUENCIAL (nunca Promise.allSettled en ráfaga) para respetar el rate-limit global de email.ts
  for (const recipient of recipientList) {
    try {
      await sendNotification(
        recipient.email,
        recipient.firstName,
        task.title,
        task.description || '',
        courseTitle,
        teacherName,
        task.dueDate,
        taskUrl
      );
      sent += 1;
    } catch (error) {
      failed += 1;
      if (error instanceof EmailSendError && error.code === 'QUOTA_EXCEEDED') {
        console.error(
          `[taskNotifications] Cuota de correo agotada al notificar la tarea ${task.id} (${sent}/${recipientList.length} enviados). Se aborta el resto para evitar tormenta de reintentos.`
        );
        return { status: 'aborted_quota', sent, failed: recipientList.length - sent };
      }
      console.error(
        `[taskNotifications] Error al notificar a ${recipient.email} en la tarea ${task.id}:`,
        error instanceof Error ? error.message : error
      );
    }
  }

  if (failed > 0) {
    console.warn(
      `[taskNotifications] Tarea ${task.id} completada con fallos parciales (${sent}/${recipientList.length} enviados, ${failed} fallidos). No se reenviará en bucle.`
    );
    return { status: 'partial', sent, failed };
  }

  return { status: 'sent', sent, failed: 0 };
};

export const processPendingTaskNotifications = async () => {
  if (processing) return;
  if (isEmailQuotaExhausted()) {
    const nowMs = Date.now();
    if (nowMs - lastQuotaSkipLogAt > 10 * 60 * 1000) {
      lastQuotaSkipLogAt = nowMs;
      console.warn(
        `[taskNotifications] Envío pausado por cuota agotada hasta ${getEmailQuotaResetAt()?.toISOString() || 'próximo ciclo'}.`
      );
    }
    return;
  }

  processing = true;

  try {
    const now = new Date();
    const tasks = await prisma.structuredTask.findMany({
      where: {
        isTemplate: false,
        notificationSentAt: null,
        OR: [{ publishAt: null }, { publishAt: { lte: now } }]
      },
      include: {
        teacher: { include: { profile: true } },
        course: {
          include: {
            enrollments: {
              include: {
                student: { include: { profile: true, parent: { include: { profile: true } } } }
              }
            }
          }
        },
        assignedStudent: { include: { profile: true, parent: { include: { profile: true } } } },
        assignedStudents: {
          include: { student: { include: { profile: true, parent: { include: { profile: true } } } } }
        }
      },
      orderBy: { createdAt: 'asc' },
      take: 20
    });

    for (const task of tasks) {
      const outcome = await processTask(task, { now });
      if (outcome.status === 'aborted_quota' || isEmailQuotaExhausted()) {
        break;
      }
    }
  } finally {
    processing = false;
  }
};
