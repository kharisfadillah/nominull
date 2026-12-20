import { loadTestEnv } from './env';
loadTestEnv();

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure';

describe('NomiNull API', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let cookie: string;
  let outsider: string;
  let inviteCode: string;

  const as = (c: string) => ({
    get: (url: string) => http.get(url).set('Cookie', c),
    post: (url: string, body?: object) => http.post(url).set('Cookie', c).send(body),
    put: (url: string, body?: object) => http.put(url).set('Cookie', c).send(body),
    del: (url: string) => http.delete(url).set('Cookie', c),
  });
  const sessionOf = (res: request.Response) => (res.headers['set-cookie'] as unknown as string[])[0].split(';')[0];

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    http = request(app.getHttpServer());
  });
  afterAll(() => app.close());

  it('rejects unauthenticated requests', async () => {
    await http.get('/api/state').expect(401);
  });

  it('lets the first account register and seeds the household', async () => {
    const res = await http
      .post('/api/auth/register')
      .send({ name: 'Kharis Fadillah', email: 'Kharis@Example.com', password: 'correct-horse' })
      .expect(201);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/);
    cookie = sessionOf(res);
    const state = (await as(cookie).get('/api/state').expect(200)).body;
    expect(state.me.member).toBe('KHARIS');
    expect(state.members.map((m: { name: string }) => m.name)).toEqual(['KHARIS', 'JOINT']);
    expect(state.categories.length).toBeGreaterThan(10);
    expect(state.wallets).toHaveLength(1);
    expect(state.aiEnabled).toBe(false);
    expect(JSON.stringify(state)).not.toMatch(/passwordHash/);
    inviteCode = state.household.inviteCode;
  });

  it('closes registration after the first account, except by invite', async () => {
    const body = { name: 'Nadia', email: 'nadia@example.com', password: 'correct-horse' };
    await http.post('/api/auth/register').send(body).expect(403);
    await http.post('/api/auth/register').send({ ...body, inviteCode: 'NOPE' }).expect(400);
    await http.post('/api/auth/register').send({ ...body, inviteCode }).expect(201);
    const state = (await as(cookie).get('/api/state')).body;
    expect(state.members.map((m: { name: string }) => m.name)).toEqual(['KHARIS', 'NADIA', 'JOINT']);
  });

  it('logs in with the right password only', async () => {
    await http.post('/api/auth/login').send({ email: 'kharis@example.com', password: 'wrong-horse' }).expect(401);
    await http.post('/api/auth/login').send({ email: 'kharis@example.com', password: 'correct-horse' }).expect(200);
  });

  it('updates the profile and changes the password', async () => {
    const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    await http.patch('/api/auth/profile').send({ name: 'X' }).expect(401);
    await http.patch('/api/auth/profile').set('Cookie', cookie).send({ avatar: 'javascript:alert(1)' }).expect(400);
    const saved = await http.patch('/api/auth/profile').set('Cookie', cookie).send({ name: ' Kharis F ', avatar: pixel }).expect(200);
    expect(saved.body).toEqual({ name: 'Kharis F', avatar: pixel });
    expect((await as(cookie).get('/api/state')).body.me).toMatchObject({ name: 'Kharis F', avatar: pixel });
    await http.patch('/api/auth/profile').set('Cookie', cookie).send({ avatar: null }).expect(200);
    expect((await as(cookie).get('/api/state')).body.me.avatar).toBeNull();

    await as(cookie).post('/api/auth/password', { currentPassword: 'nope', newPassword: 'battery-staple' }).expect(400);
    await as(cookie).post('/api/auth/password', { currentPassword: 'correct-horse', newPassword: 'short' }).expect(400);
    const other = sessionOf(await http.post('/api/auth/login').send({ email: 'kharis@example.com', password: 'correct-horse' }));
    const changed = await as(cookie).post('/api/auth/password', { currentPassword: 'correct-horse', newPassword: 'battery-staple' }).expect(200);
    // Every earlier session is signed out; the device that changed it gets a fresh one.
    await as(other).get('/api/state').expect(401);
    await as(cookie).get('/api/state').expect(401);
    cookie = sessionOf(changed);
    await as(cookie).get('/api/state').expect(200);
    await http.post('/api/auth/login').send({ email: 'kharis@example.com', password: 'correct-horse' }).expect(401);
    await http.post('/api/auth/login').send({ email: 'kharis@example.com', password: 'battery-staple' }).expect(200);
  });

  it('validates input', async () => {
    const tx = { date: '2026-12-16', title: 'X', category: 'DINING', type: 'EXPENSE', member: 'KHARIS', account: 'CASH ON HAND' };
    await as(cookie).post('/api/transactions', { ...tx, amount: 10.5 }).expect(400);
    await as(cookie).post('/api/transactions', { ...tx, amount: -5 }).expect(400);
    await as(cookie).post('/api/transactions', { ...tx, amount: 5, householdId: 'x' }).expect(400);
    await as(cookie).post('/api/transactions', { ...tx, amount: 5, category: 'NOPE' }).expect(400);
  });

  it('derives balances and blocks overdrafts on BLOCK wallets', async () => {
    const c = as(cookie);
    await c
      .post('/api/wallets', { name: 'bca', institution: 'BCA', kind: 'BANK', owner: 'JOINT', openingBalance: 1_000_000, negativePolicy: 'WARN' })
      .expect(201);
    await c.post('/api/wallets', { name: 'BCA', institution: '', kind: 'BANK', owner: 'JOINT', openingBalance: 0, negativePolicy: 'WARN' }).expect(409);

    const tx = { date: '2026-12-16', title: 'Lunch', category: 'DINING', type: 'EXPENSE', amount: 35_000, member: 'KHARIS' };
    // CASH ON HAND starts at 0 with policy BLOCK.
    await c.post('/api/transactions', { ...tx, account: 'CASH ON HAND' }).expect(400);
    await c.post('/api/transfers', { date: '2026-12-16', from: 'CASH ON HAND', to: 'BCA', amount: 1 }).expect(400);
    await c.post('/api/transfers', { date: '2026-12-16', from: 'BCA', to: 'CASH ON HAND', amount: 100_000 }).expect(201);
    await c.post('/api/transactions', { ...tx, account: 'CASH ON HAND' }).expect(201);
    // WARN wallets may go negative.
    await c.post('/api/transactions', { ...tx, title: 'Rent', category: 'HOUSING', amount: 2_000_000, account: 'BCA' }).expect(201);
    await c
      .post('/api/transactions', { ...tx, title: 'Pay', category: 'SALARY', type: 'INCOME', amount: 9_007_199_254_740_000, account: 'BCA' })
      .expect(201);

    const state = (await c.get('/api/state')).body;
    expect(state.transactions).toHaveLength(3);
    expect(state.transfers).toHaveLength(1);
    const summary = (await c.get('/api/reports/summary?month=2026-12').expect(200)).body;
    const bal = Object.fromEntries(summary.wallets.map((w: { name: string; balance: number }) => [w.name, w.balance]));
    expect(bal['CASH ON HAND']).toBe(65_000);
    expect(bal['BCA']).toBe(1_000_000 - 100_000 - 2_000_000 + 9_007_199_254_740_000);
    expect(summary.expense).toBe(2_035_000);

    // Wallets with history cannot be deleted.
    const bca = state.wallets.find((w: { name: string }) => w.name === 'BCA');
    await c.del(`/api/wallets/${bca.id}`).expect(409);
  });

  it('handles budgets, recurring, planned and vaults', async () => {
    const c = as(cookie);
    await c.put('/api/budgets', { month: '2026-11', category: 'DINING', type: 'EXPENSE', limit: 500_000 }).expect(200);
    await c.put('/api/budgets', { month: '2026-11', category: 'DINING', type: 'EXPENSE', limit: 600_000 }).expect(200);
    const copied = (await c.post('/api/budgets/copy-previous', { month: '2026-12' }).expect(201)).body;
    expect(copied).toMatchObject([{ month: '2026-12', category: 'DINING', limit: 600_000 }]);
    expect((await c.post('/api/budgets/copy-previous', { month: '2026-12' })).body).toHaveLength(0);

    const rec = (
      await c
        .post('/api/recurring', { title: 'Netflix', category: 'LEISURE', type: 'EXPENSE', amount: 50_000, dayOfMonth: 5, frequency: 'MONTHLY', member: 'KHARIS', account: 'BCA' })
        .expect(201)
    ).body;
    const logged = (await c.post(`/api/recurring/${rec.id}/log`, { date: '2026-12-05' }).expect(201)).body;
    expect(logged).toMatchObject({ title: 'Netflix', amount: 50_000, fromRecurringId: rec.id });

    const plan = (
      await c
        .post('/api/planned', { title: 'Laptop', category: 'EQUIPMENT', targetAmount: 1_000_000, targetDate: '2027-01-10', priority: 'SCHEDULED', owner: 'KHARIS' })
        .expect(201)
    ).body;
    expect((await c.post(`/api/planned/${plan.id}/allocate`, { amount: 5_000_000 })).body.fundedAmount).toBe(1_000_000);
    // Executing against a BLOCK wallet without funds rolls back both the entry and the plan.
    await c.post(`/api/planned/${plan.id}/execute`, { date: '2026-12-16', account: 'CASH ON HAND' }).expect(400);
    expect((await c.get('/api/state')).body.planned[0].executed).toBe(false);
    const done = (await c.post(`/api/planned/${plan.id}/execute`, { date: '2026-12-16', account: 'BCA' }).expect(201)).body;
    expect(done.planned.executed).toBe(true);
    expect(done.transaction.fromPlannedId).toBe(plan.id);
    await c.post(`/api/planned/${plan.id}/execute`, { date: '2026-12-16', account: 'BCA' }).expect(400);

    const vault = (await c.post('/api/vaults', { name: 'Emergency', target: 10_000_000 }).expect(201)).body;
    expect((await c.post(`/api/vaults/${vault.id}/deposit`, { amount: 250_000 })).body.balance).toBe(250_000);
  });

  it('isolates households from each other', async () => {
    process.env.ALLOW_SIGNUP = 'true';
    outsider = sessionOf(
      await http.post('/api/auth/register').send({ name: 'Mallory', email: 'm@example.com', password: 'correct-horse' }).expect(201),
    );
    process.env.ALLOW_SIGNUP = 'false';
    const mine = (await as(cookie).get('/api/state')).body;
    const theirs = (await as(outsider).get('/api/state')).body;
    expect(theirs.transactions).toHaveLength(0);
    expect(theirs.household.inviteCode).not.toBe(mine.household.inviteCode);

    const o = as(outsider);
    const tx = mine.transactions[0];
    await o.del(`/api/transactions/${tx.id}`).expect(404);
    await o
      .put(`/api/transactions/${tx.id}`, { date: tx.date, title: 'x', category: 'DINING', type: 'EXPENSE', amount: 1, account: 'CASH ON HAND', member: 'MALLORY' })
      .expect(404);
    await o.del(`/api/wallets/${mine.wallets[0].id}`).expect(404);
    await o.post(`/api/vaults/${mine.vaults[0].id}/deposit`, { amount: 1 }).expect(404);
    await o.post(`/api/recurring/${mine.recurring[0].id}/log`, { date: '2026-12-05' }).expect(404);
    await o.post(`/api/planned/${mine.planned[0].id}/allocate`, { amount: 1 }).expect(404);
    // Names from another household do not resolve.
    await o.post('/api/transfers', { date: '2026-12-16', from: 'BCA', to: 'CASH ON HAND', amount: 1 }).expect(400);
    expect((await as(cookie).get('/api/state')).body.transactions).toHaveLength(mine.transactions.length);
  });

  it('tells the client to use built-in rules when no AI key is set', async () => {
    const res = await as(cookie)
      .post('/api/nomi/chat', { today: '2026-12-16', messages: [{ role: 'user', content: 'saldo?' }] })
      .expect(200);
    expect(res.body).toEqual({ kind: 'FALLBACK', reason: 'NOT_CONFIGURED' });
  });
});
