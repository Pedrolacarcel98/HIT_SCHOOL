import assert from 'node:assert/strict';
import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient, Role, UserStatus } from '@prisma/client';
import { createParentsRouter } from './src/routes/parents';
import { createTeachersRouter } from './src/routes/teachers';
import { createAdminsRouter } from './src/routes/admins';
import { createAuthRouter } from './src/routes/auth';

type Where = {
  id?: string;
  role?: Role | { in: Role[] };
  email?: string | { equals: string; mode?: 'insensitive' };
  status?: UserStatus;
  passwordHash?: string;
  NOT?: { id: string };
  OR?: unknown[];
};

async function main() {
  const originalPassword = 'original-password';
  const originalHash = await bcrypt.hash(originalPassword, 10);
  const roles: Role[] = ['STUDENT', 'PARENT', 'TEACHER', 'ADMIN'];
  const users = roles.flatMap(role => ['account', 'other'].map(suffix => ({
    id: `${role}-${suffix}`, role, status: 'ACTIVE' as UserStatus,
    email: `${role.toLowerCase()}-${suffix}@example.invalid`, passwordHash: originalHash,
    profile: { firstName: 'Test', lastName: role }, parentId: null
  })));
  type User = typeof users[number];
  const matchesEmail = (userEmail: string, filter?: Where['email']) => {
    if (!filter) return true;
    if (typeof filter === 'string') return userEmail === filter;
    return filter.mode === 'insensitive'
      ? userEmail.toLowerCase() === filter.equals.toLowerCase()
      : userEmail === filter.equals;
  };
  const matches = (user: User, where: Where) =>
    (!where.id || user.id === where.id) &&
    (!where.role || (typeof where.role === 'string' ? user.role === where.role : where.role.in.includes(user.role))) &&
    matchesEmail(user.email, where.email) &&
    (!where.status || user.status === where.status) &&
    (!where.passwordHash || user.passwordHash === where.passwordHash) &&
    (!where.NOT || user.id !== where.NOT.id);
  const project = (user: User | undefined, select?: Record<string, unknown>) => {
    if (!user) return null;
    const copy = structuredClone(user);
    return select ? Object.fromEntries(Object.entries(copy).filter(([key]) => select[key])) : copy;
  };
  const database = {
    user: {
      findUnique: async ({ where, select }: { where: Where; select?: Record<string, unknown> }) => project(users.find(user => matches(user, where)), select),
      findFirst: async ({ where, select }: { where: Where; select?: Record<string, unknown> }) => project(users.find(user => matches(user, where)), select),
      findMany: async ({ where }: { where: Where }) => where.OR ? [] : structuredClone(users.filter(user => matches(user, where))),
      update: async ({ where, data, select }: {
        where: Where;
        data: { email?: string; profile?: { upsert: { update: User['profile'] } } };
        select?: Record<string, unknown>;
      }) => {
        const user = users.find(user => matches(user, where));
        assert.ok(user);
        if (data.email) user.email = data.email;
        if (data.profile) Object.assign(user.profile, data.profile.upsert.update);
        return project(user, select);
      },
      updateMany: async ({ where, data }: { where: Where; data: { passwordHash: string } }) => {
        const user = users.find(user => matches(user, where));
        if (!user) return { count: 0 };
        user.passwordHash = data.passwordHash;
        return { count: 1 };
      }
    }
  };
  // La simulación solo implementa las operaciones usadas por estas rutas.
  const prisma = database as unknown as PrismaClient;
  const sent: { email: string; password: string; roleLabel: string }[] = [];
  let failMail = false;
  const send = async (email: string, _name: string, password: string, roleLabel: string) => {
    if (failMail) throw new Error('Simulated provider rejection');
    sent.push({ email, password, roleLabel });
  };
  const app = express();
  app.use(express.json());
  app.use('/parents', createParentsRouter(prisma, send));
  app.use('/teachers', createTeachersRouter(prisma, send));
  app.use('/admins', createAdminsRouter(prisma, send));
  app.use('/auth', createAuthRouter(prisma, send));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  const request = (path: string, method: string, body: object, actor?: { id: string; role: Role }) => fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(actor ? { Authorization: `Bearer ${jwt.sign(actor, process.env.JWT_SECRET || 'secret')}` } : {})
    },
    body: JSON.stringify(body)
  });
  const manager = { id: 'manager', role: 'ADMIN' as const };
  const login = (role: Role, email: string, password: string) => request('/auth/login', 'POST', {
    email, password, role: role === 'ADMIN' ? 'TEACHER' : role
  });
  const editBody = (email: string) => ({ email, firstName: 'Test', lastName: 'Updated' });
  try {
    for (const [role, resource, roleLabel] of [
      ['PARENT', 'parents', 'tutor'], ['TEACHER', 'teachers', 'profesor'], ['ADMIN', 'admins', 'administrador']
    ] as const) {
      const user = users.find(user => user.role === role)!;
      const path = `/${resource}/${user.id}`;
      const oldEmail = user.email;
      let response = await request(path, 'PUT', editBody(` NEW-${oldEmail.toUpperCase()} `), manager);
      const result = await response.json();
      assert.equal(response.status, 200);
      assert.equal(result.credentialsSent, true);
      assert.equal(user.email, `new-${oldEmail}`);
      assert.equal(sent.at(-1)?.email, user.email);
      assert.equal(sent.at(-1)?.roleLabel, roleLabel);
      let password = sent.at(-1)!.password;
      assert.equal((await login(role, user.email, password)).status, 200, 'New login credentials must work');
      assert.equal((await login(role, oldEmail, password)).status, 401);
      assert.equal((await login(role, user.email, originalPassword)).status, 401);
      assert.equal(JSON.stringify(result).includes('passwordHash'), false);
      assert.equal(JSON.stringify(result).includes(password), false);

      const count = sent.length;
      response = await request(path, 'PUT', editBody(` ${user.email.toUpperCase()} `), manager);
      assert.equal((await response.json()).credentialsSent, null);
      assert.equal(sent.length, count);
      const oldHash = user.passwordHash;
      failMail = true;
      response = await request(path, 'PUT', editBody(`corrected-${oldEmail}`), manager);
      assert.equal(response.status, 200);
      const failure = await response.json();
      assert.equal(failure.credentialsSent, false);
      assert.ok(failure.warning);
      assert.equal(user.email, `corrected-${oldEmail}`);
      assert.equal(user.passwordHash, oldHash);
      assert.equal((await login(role, user.email, password)).status, 200);
      assert.equal((await request(`${path}/credentials`, 'POST', {}, manager)).status, 502);
      assert.equal(user.passwordHash, oldHash);
      failMail = false;
      response = await request(`${path}/credentials`, 'POST', {}, manager);
      assert.equal(response.status, 200);
      password = sent.at(-1)!.password;
      assert.equal((await login(role, user.email, password)).status, 200);

      user.status = role === 'PARENT' ? 'PENDING' : 'INACTIVE';
      const inactiveHash = user.passwordHash;
      const beforeInactive = sent.length;
      response = await request(path, 'PUT', editBody(`inactive-${oldEmail}`), manager);
      assert.equal((await response.json()).credentialsSent, null);
      assert.equal(user.passwordHash, inactiveHash);
      assert.equal(sent.length, beforeInactive);
      assert.equal((await request(`${path}/credentials`, 'POST', {}, manager)).status, 400);
      user.status = 'ACTIVE';

      const other = users.find(other => other.role === role && other.id !== user.id)!;
      assert.equal((await request(path, 'PUT', editBody(other.email), manager)).status, 400, 'Duplicate emails remain rejected');
      assert.equal((await request(`/${resource}/STUDENT-account/credentials`, 'POST', {}, manager)).status, 404);
      for (const actorRole of roles) {
        const allowed = actorRole === 'ADMIN' || (role === 'PARENT' && actorRole === 'TEACHER');
        if (!allowed) {
          const actor = { id: `${actorRole}-other`, role: actorRole };
          assert.equal((await request(path, 'PUT', editBody('blocked@example.invalid'), actor)).status, 403);
          assert.equal((await request(`${path}/credentials`, 'POST', {}, actor)).status, 403);
        }
      }
      if (role === 'PARENT') {
        assert.equal((await request(`${path}/credentials`, 'POST', {}, { id: 'teacher', role: 'TEACHER' })).status, 200);
      }
      console.log(`PASS ${role}: changed login, delivery failure, retry, normalization, inactive/pending and permissions`);
    }

    for (const role of roles) {
      const user = users.find(user => user.role === role)!;
      const actor = { id: user.id, role };
      const other = users.find(other => other.role === role && other.id !== user.id)!;
      const otherBefore = structuredClone(other);
      let response = await request('/auth/me/profile', 'PUT', {
        ...editBody(`self-${role.toLowerCase()}@example.invalid`), id: other.id, role: 'ADMIN'
      }, actor);
      const result = await response.json();
      assert.equal(response.status, 200);
      assert.equal(result.credentialsSent, true);
      assert.equal(result.email, user.email);
      assert.equal(sent.at(-1)?.email, user.email);
      const password = sent.at(-1)!.password;
      assert.equal((await login(role, user.email, password)).status, 200);
      const count = sent.length;
      assert.equal((await (await request('/auth/me/profile', 'PUT', editBody(user.email.toUpperCase()), actor)).json()).credentialsSent, null);
      assert.equal(sent.length, count);
      if (role !== 'STUDENT') {
        assert.equal((await request('/auth/me/profile', 'PUT', editBody(other.email), actor)).status, 400);
      }
      const hash = user.passwordHash;
      failMail = true;
      response = await request('/auth/me/profile', 'PUT', editBody(`retry-${user.email}`), actor);
      assert.equal(response.status, 200);
      assert.equal((await response.json()).credentialsSent, false);
      assert.equal(user.passwordHash, hash);
      assert.equal((await login(role, user.email, password)).status, 200);
      failMail = false;
      assert.equal((await request('/auth/me/credentials', 'POST', { id: other.id }, actor)).status, 200);
      assert.equal((await login(role, user.email, sent.at(-1)!.password)).status, 200);
      assert.deepEqual(other, otherBefore, 'Self-service must never edit or resend credentials for a supplied account id');
      user.status = 'INACTIVE';
      const inactiveHash = user.passwordHash;
      response = await request('/auth/me/profile', 'PUT', editBody(`inactive-${user.email}`), actor);
      assert.equal((await response.json()).credentialsSent, null);
      assert.equal((await request('/auth/me/credentials', 'POST', {}, actor)).status, 400);
      assert.equal(user.passwordHash, inactiveHash);
      console.log(`PASS self ${role}: new login, unchanged email, failure/retry, inactive and self-only updates`);
    }
    assert.equal((await request('/auth/me/credentials', 'POST', {})).status, 401);
    for (const resource of ['parents', 'teachers', 'admins']) {
      assert.equal((await request(`/${resource}/missing/credentials`, 'POST', {})).status, 401);
    }
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
