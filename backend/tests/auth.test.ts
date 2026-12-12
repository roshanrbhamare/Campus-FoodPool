import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, registerStudent } from './helpers.js';

describe('auth', () => {
  it('registers, sets an http-only cookie and returns the profile', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Asha', email: 'asha@iiits.in', password: 'Password123', college: 'IIIT Sri City', hostel: 'Girls Hostel 1',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('asha@iiits.in');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(String(res.headers['set-cookie'])).toMatch(/fp_token=.*HttpOnly/i);
  });

  it('rejects duplicate emails and invalid input', async () => {
    const { user } = await registerStudent();
    const dup = await request(app).post('/api/auth/register').send({ name: 'X Y', email: user.email, password: 'Password123', college: 'IIIT Sri City', hostel: 'A' });
    expect(dup.status).toBe(409);
    const bad = await request(app).post('/api/auth/register').send({ name: 'X', email: 'nope', password: '1' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.length).toBeGreaterThan(0);
  });

  it('logs in with correct credentials only', async () => {
    const { user } = await registerStudent();
    const ok = await request(app).post('/api/auth/login').send({ email: user.email, password: 'Password123' });
    expect(ok.status).toBe(200);
    const bad = await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrongpass' });
    expect(bad.status).toBe(401);
  });

  it('cookie session works for /me and logout clears it', async () => {
    const { user } = await registerStudent();
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: user.email, password: 'Password123' });
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.id).toBe(user.id);
    await agent.post('/api/auth/logout');
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('protects private routes', async () => {
    expect((await request(app).get('/api/foodpools')).status).toBe(401);
    expect((await request(app).get('/api/foodpools').set({ Authorization: 'Bearer garbage' })).status).toBe(401);
  });

  it('blocks students from admin routes', async () => {
    const s = await registerStudent();
    expect((await request(app).get('/api/admin/dashboard').set(s.auth)).status).toBe(403);
  });
});
