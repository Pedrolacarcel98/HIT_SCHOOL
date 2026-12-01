import assert from 'node:assert/strict';
import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient, Role, UserStatus } from '@prisma/client';
import { createStudentsRouter } from './src/routes/students';

async function main() {
  const originalHash = await bcrypt.hash('original-password', 10);
  const makeUser = (id: string, role: Role = 'STUDENT') => ({
    id, role, email: `${id}@example.invalid`, status: 'ACTIVE' as UserStatus,
    passwordHash: originalHash, parent: null,
    profile: { firstName: 'Test', lastName: id }
  });
  let users = [makeUser('student'), makeUser('sibling'), makeUser('parent', 'PARENT')];
  let failMail = false;
  let activeEnrollment: { id: string; monthlyFee: number; billingPeriod: 'MONTHLY' | 'QUARTERLY' } | null = null;
  let beforeDelivery: (() => void) | undefined;
  const sent: { email: string; password: string }[] = [];
  const database = {
    user: {
      findUnique: async ({ where }: { where: { id: string; role?: Role } }) => {
        const user = users.find(user => user.id === where.id && (!where.role || user.role === where.role));
        return user ? structuredClone(user) : null;
      },
      update: async ({ where, data }: {
        where: { id: string };
        data: { email?: string; profile?: { upsert: { update: { firstName: string; lastName: string } } } };
      }) => {
        const user = users.find(user => user.id === where.id)!;
        if (data.email) user.email = data.email;
        if (data.profile) Object.assign(user.profile, data.profile.upsert.update);
        return structuredClone(user);
      },
      updateMany: async ({ where, data }: {
        where: { id: string; role: Role; status: UserStatus; email: string; passwordHash: string };
        data: { passwordHash: string };
      }) => {
        const user = users.find(user => user.id === where.id && user.role === where.role &&
          user.status === where.status && user.email === where.email && user.passwordHash === where.passwordHash);
        if (!user) return { count: 0 };
        user.passwordHash = data.passwordHash;
        return { count: 1 };
      }
    },
    academyEnrollment: {
      findFirst: async () => structuredClone(activeEnrollment),
      findMany: async () => [],
      update: async ({ data }: { data: { monthlyFee: number; billingPeriod: 'MONTHLY' | 'QUARTERLY' } }) => {
        assert.ok(activeEnrollment);
        Object.assign(activeEnrollment, data);
        return structuredClone(activeEnrollment);
      }
    },
    $transaction: async (callback: (transaction: PrismaClient) => Promise<unknown>) => {
      const before = structuredClone(users);
      const beforeEnrollment = structuredClone(activeEnrollment);
      try { return await callback(prisma); }
      catch (error) { users = before; activeEnrollment = beforeEnrollment; throw error; }
    }
  };
  const prisma: PrismaClient = database as unknown as PrismaClient;
  const send = async (email: string, _name: string, password: string) => {
    if (failMail) throw new Error('Simulated provider rejection');
    beforeDelivery?.();
    sent.push({ email, password });
  };
  const app = express();
  app.use(express.json());
  app.use('/students', createStudentsRouter(prisma, send));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/students`;
  const request = (path: string, method: string, body: object, role: Role = 'ADMIN') => fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jwt.sign({ id: 'viewer', role }, process.env.JWT_SECRET || 'secret')}`
    },
    body: JSON.stringify(body)
  });
  const edit = (email: string, extra = {}) => request('/student', 'PUT', { firstName: 'Test', lastName: 'Student', email, ...extra });
  const resend = (role: Role = 'ADMIN', id = 'student') => request(`/${id}/credentials`, 'POST', {}, role);
  try {
    let response = await edit(' NEW@example.invalid ');
    const success = await response.json();
    assert.equal(response.status, 200);
    assert.equal(success.credentialsSent, true);
    assert.equal(success.student.email, 'new@example.invalid');
    assert.equal(sent[0].email, 'new@example.invalid');
    assert.equal(await bcrypt.compare(sent[0].password, users[0].passwordHash), true);
    assert.equal(await bcrypt.compare('original-password', users[0].passwordHash), false);
    assert.equal(users[0].email, 'new@example.invalid', 'The stored login name is the new email');
    assert.equal('passwordHash' in success.student, false);
    assert.equal('generatedPassword' in success, false);

    await edit(' NEW@example.invalid ', { phone: '123456789' });
    assert.equal(sent.length, 1, 'Normalization-only and other field changes must not send credentials');
    users[0].status = 'INACTIVE';
    const inactiveHash = users[0].passwordHash;
    response = await edit('inactive@example.invalid');
    assert.equal((await response.json()).credentialsSent, null);
    assert.equal(users[0].email, 'inactive@example.invalid');
    assert.equal(users[0].passwordHash, inactiveHash);
    assert.equal(sent.length, 1);
    assert.equal((await resend()).status, 400);
    users[0].status = 'ACTIVE';
    console.log('PASS changed email, usable new password, unrelated edits and inactive students');

    failMail = true;
    response = await edit('corrected@example.invalid');
    const failed = await response.json();
    assert.equal(response.status, 200);
    assert.equal(failed.credentialsSent, false);
    assert.ok(failed.warning);
    assert.equal(users[0].email, 'corrected@example.invalid');
    assert.equal(users[0].passwordHash, inactiveHash);
    response = await resend();
    assert.equal(response.status, 502);
    assert.equal(users[0].passwordHash, inactiveHash);
    failMail = false;
    users[1].email = users[0].email;
    response = await resend('TEACHER');
    assert.equal(response.status, 200);
    assert.equal(sent.at(-1)?.email, 'corrected@example.invalid');
    assert.equal(await bcrypt.compare(sent.at(-1)!.password, users[0].passwordHash), true);
    assert.equal(users[1].passwordHash, originalHash);
    assert.equal(users[2].passwordHash, originalHash);
    assert.equal((await resend('STUDENT')).status, 403);
    assert.equal((await resend('PARENT')).status, 403);
    assert.equal((await resend('ADMIN', 'parent')).status, 404);
    assert.equal((await resend('ADMIN', 'missing')).status, 404);
    console.log('PASS provider failure preserves current password, retry works and access is protected');

    const count = sent.length;
    response = await edit('not-saved@example.invalid', { billingAmount: 35 });
    assert.equal(response.status, 400);
    assert.equal(users[0].email, 'corrected@example.invalid', 'Billing errors must not partially save a changed email without sending credentials');
    assert.equal(sent.length, count);
    console.log('PASS failed billing edit rolls back the email change');

    activeEnrollment = { id: 'enrollment', monthlyFee: 35, billingPeriod: 'MONTHLY' };
    response = await edit('billing@example.invalid', { billingAmount: 65, billingPeriod: 'QUARTERLY' });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).credentialsSent, true);
    assert.equal(activeEnrollment.monthlyFee, 65);
    assert.equal(activeEnrollment.billingPeriod, 'QUARTERLY');
    assert.equal(sent.at(-1)?.email, 'billing@example.invalid');
    assert.equal(await bcrypt.compare(sent.at(-1)!.password, users[0].passwordHash), true);
    console.log('PASS billing and email can be updated together without skipping credential delivery');

    beforeDelivery = () => { users[0].passwordHash = originalHash; };
    response = await resend();
    assert.equal(response.status, 409);
    assert.equal(users[0].passwordHash, originalHash, 'A concurrent password change must not be overwritten');
    console.log('PASS concurrent credential updates are reported without overwriting the newer password');
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
