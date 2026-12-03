import { Router, Request, Response } from 'express';
import { PrismaClient, StructuredTaskAssignmentType } from '@prisma/client';
import { authenticateToken, requireTeacher } from '../middleware/auth';
import { getEffectiveExamGrades } from '../services/examGrades';
import { ensureStudentPaymentScheduleById, isPaymentOverdue } from '../services/payments';

interface AuthRequest extends Request {
  user?: any;
}

export const createDashboardRouter = (prisma: PrismaClient) => {
const router = Router();

// ==========================================
// Dashboard Teacher
// ==========================================
router.get('/teacher', authenticateToken, requireTeacher, async (req: AuthRequest, res: Response) => {
  try {
    const isTeacher = req.user?.role === 'TEACHER';
    const teacherId = req.user?.id;

    const courseWhere: any = isTeacher ? {
      OR: [
        { modality: 'PRESENCIAL' },
        {
          modality: 'ONLINE',
          OR: [
            { teacherId },
            { assignedTeachers: { some: { teacherId } } }
          ]
        }
      ]
    } : {};
    const activeCourses = await prisma.course.count({ where: courseWhere });

    const activeStudents = isTeacher ? await prisma.user.count({
      where: {
        role: 'STUDENT',
        status: 'ACTIVE',
        enrollments: { some: { course: courseWhere } }
      }
    }) : await prisma.user.count({
      where: { role: 'STUDENT', status: 'ACTIVE' }
    });

    const pendingSubmissionWhere: any = {
      grade: null,
      content: { not: null },
      assignment: {
        ...(isTeacher ? {
          OR: [
            { teacherId },
            { course: courseWhere }
          ]
        } : {}),
        NOT: {
          material: {
            type: 'FORM'
          }
        },
        OR: [
          { structuredTaskStepId: null },
          { structuredTaskStep: { requiresSubmission: true } }
        ]
      }
    };

    const unscoredSubmissions = await prisma.submission.count({
      where: pendingSubmissionWhere
    });

    // Overdue payments is exclusive to ADMIN; teachers receive 0
    let overduePayments = 0;
    if (!isTeacher) {
      const referenceDate = new Date();
      const students = await prisma.user.findMany({
        where: { role: 'STUDENT', status: 'ACTIVE' },
        select: { id: true }
      });
      await Promise.all(students.map(student => ensureStudentPaymentScheduleById(prisma, student.id, referenceDate)));
      const payments = await prisma.paymentStatus.findMany({
        where: {
          isPaid: false,
          isExempt: false,
          status: { not: 'EXEMPT' },
          student: { role: 'STUDENT', status: 'ACTIVE' }
        },
        select: { isPaid: true, isExempt: true, status: true, month: true, year: true }
      });
      overduePayments = payments.filter(payment => isPaymentOverdue(payment, referenceDate)).length;
    }

    const activeMaterials = await prisma.material.count();

    const latestSubmissions = await prisma.submission.findMany({
      where: pendingSubmissionWhere,
      orderBy: { submittedAt: 'desc' },
      take: 5,
      include: {
        student: { select: { id: true, profile: { select: { firstName: true, lastName: true } } } },
        assignment: {
          include: {
            course: { select: { title: true } }
          }
        }
      }
    });

    res.json({
      activeStudents,
      activeCourses,
      unscoredSubmissions,
      overduePayments,
      activeMaterials,
      latestSubmissions: latestSubmissions.map(sub => ({
        id: sub.id,
        assignmentId: sub.assignmentId,
        studentName: sub.student?.profile ? `${sub.student.profile.firstName} ${sub.student.profile.lastName}`.trim() : 'Alumno',
        taskTitle: (sub as any).assignment?.title || 'Tarea',
        courseTitle: (sub as any).assignment?.course?.title || 'Curso',
        submittedAt: sub.submittedAt
      }))
    });

  } catch (error) {
    console.error('Error fetching teacher dashboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// Dashboard Student / Parent
// ==========================================
router.get('/me', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const userRole = req.user!.role;
    let studentsToFetch = [];

    if (userRole === 'PARENT') {
      const userEmail = (req.user as any)?.email || '';
      const children = await prisma.user.findMany({
        where: {
          role: 'STUDENT',
          OR: [
            { parentId: req.user!.id },
            { parent: { email: { equals: userEmail, mode: 'insensitive' } } }
          ]
        },
        include: { profile: true }
      });
      studentsToFetch = children;
    } else {
      const student = await prisma.user.findUnique({
        where: { id: req.user!.id },
        include: { profile: true }
      });
      if (student) studentsToFetch.push(student);
    }

    const dashboardData = await Promise.all(studentsToFetch.map(async (student) => {
      // 1. Payments Summary
      let pendingPaymentsCount = 0;
      let nextDueDate: Date | null = null;
      let hasParent = !!student.parentId;

      if (!hasParent || userRole === 'PARENT') {
        const payments = await prisma.paymentStatus.findMany({
          where: { studentId: student.id, isPaid: false }
        });
        pendingPaymentsCount = payments.length;
        const upcoming = payments
          .filter(p => p.dueDate)
          .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime());
        if (upcoming.length > 0) nextDueDate = upcoming[0].dueDate;
      }

      // 2. Pending Assignments
      const enrollments = await prisma.enrollment.findMany({
        where: { studentId: student.id },
        select: { courseId: true }
      });
      const courseIds = enrollments.map(e => e.courseId);

      const tasks = await prisma.assignment.findMany({
        where: {
          structuredTaskStepId: null,
          AND: [
            {
              OR: [
                { studentId: student.id },
                { courseId: { in: courseIds } }
              ]
            },
            {
              OR: [
                { publishAt: null },
                { publishAt: { lte: new Date() } }
              ]
            }
          ]
        },
        include: {
          course: { select: { title: true } },
          submissions: { where: { studentId: student.id } }
        }
      });

      let pendingTasksCount = 0;
      const upcomingTasks = [];

      for (const t of tasks) {
        const sub = t.submissions[0];
        if (!sub) {
          pendingTasksCount++;
          upcomingTasks.push({ id: t.id, title: t.title, course: t.course?.title || 'General', deadline: t.dueDate });
        }
      }

      const structuredTasks = await prisma.structuredTask.findMany({
        where: {
          isTemplate: false,
          AND: [{ OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }] }],
          OR: [
            { assignmentType: StructuredTaskAssignmentType.CLASS, courseId: { in: courseIds } },
            { assignmentType: StructuredTaskAssignmentType.INDIVIDUAL, assignedStudentId: student.id },
            { assignmentType: StructuredTaskAssignmentType.INDIVIDUAL, assignedStudents: { some: { studentId: student.id } } }
          ]
        },
        include: {
          course: { select: { title: true } },
          steps: {
            include: {
              progress: { where: { studentId: student.id }, select: { id: true } },
              assignment: {
                include: {
                  submissions: { where: { studentId: student.id }, select: { id: true } }
                }
              }
            }
          }
        }
      });

      for (const task of structuredTasks) {
        const isCompleted = task.steps.length > 0 && task.steps.every((step) =>
          step.progress.length > 0 || Boolean(step.assignment?.submissions[0])
        );
        if (!isCompleted) {
          pendingTasksCount++;
          upcomingTasks.push({ id: task.id, title: task.title, course: task.course?.title || 'Tarea individual', deadline: task.dueDate });
        }
      }

      upcomingTasks.sort((a, b) => {
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      });

      // 3. Grades
      const gradesData = await prisma.submission.findMany({
        where: {
          studentId: student.id,
          grade: { not: null },
          assignment: { courseId: { in: courseIds } }
        },
        include: { assignment: { include: { course: { select: { title: true } } } } }
      });

      const courseGrades: Record<string, { total: number, count: number }> = {};
      gradesData.forEach(g => {
        if (!g.assignment?.course?.title) return;
        const title = g.assignment.course.title;
        if (!courseGrades[title]) courseGrades[title] = { total: 0, count: 0 };
        courseGrades[title].total += g.grade!;
        courseGrades[title].count++;
      });

      const averages = Object.keys(courseGrades).map(title => ({
        courseTitle: title,
        average: courseGrades[title].total / courseGrades[title].count
      }));

      const examRecords = await prisma.termGrade.findMany({
        where: { studentId: student.id, courseId: { in: courseIds } },
        include: { course: { select: { title: true } } },
        orderBy: [{ academicYear: 'desc' }, { term: 'asc' }]
      });
      const examGrades = examRecords.flatMap(record => {
        const grades = getEffectiveExamGrades(record);
        return grades.middleExamGrade === null && grades.finalExamGrade === null ? [] : [{
          courseId: record.courseId,
          courseTitle: record.course.title,
          term: record.term,
          academicYear: record.academicYear,
          ...grades
        }];
      });

      return {
        student: {
          id: student.id,
          name: student.profile ? `${student.profile.firstName} ${student.profile.lastName}`.trim() : 'Alumno'
        },
        hasParent,
        payments: {
          pendingCount: pendingPaymentsCount,
          nextDueDate
        },
        assignments: {
          pendingCount: pendingTasksCount,
          upcoming: upcomingTasks.slice(0, 3)
        },
        grades: averages,
        examGrades
      };
    }));

    res.json({ data: dashboardData });

  } catch (error) {
    console.error('Error fetching student dashboard:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

return router;
};

export default createDashboardRouter(new PrismaClient());
