import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from './helpers.js';
import { seedDatabase } from '../src/seed/seed.js';

describe('seed, demo login, matching, assistant and admin', () => {
  it('seeds a meaningful demo and serves the admin dashboard', async () => {
    const summary = await seedDatabase();
    expect(summary.restaurants).toBeGreaterThanOrEqual(10);
    expect(summary.users).toBeGreaterThanOrEqual(16);

    const admin = request.agent(app);
    await admin.post('/api/auth/demo-login').send({ persona: 'admin' }).expect(200);
    const dash = await admin.get('/api/admin/dashboard');
    expect(dash.status).toBe(200);
    expect(dash.body.data.kpis.completedPools).toBeGreaterThanOrEqual(5);
    expect(dash.body.data.kpis.activePools).toBeGreaterThanOrEqual(6);
    expect(dash.body.data.activity).toHaveLength(30);

    const student = request.agent(app);
    await student.post('/api/auth/demo-login').send({ persona: 'student' }).expect(200);
    const recs = await student.get('/api/foodpools/recommended');
    expect(recs.body.data[0].headline).toMatch(/Hostel Block A/);

    const menu = await student.get('/api/restaurants?limit=50');
    expect(menu.body.data.length).toBeGreaterThanOrEqual(10);
    const totalItems = (await Promise.all(menu.body.data.map((r: { id: string }) => student.get(`/api/restaurants/${r.id}/menu`))))
      .reduce((a, r) => a + r.body.data.reduce((x: number, g: { items: unknown[] }) => x + g.items.length, 0), 0);
    expect(totalItems).toBeGreaterThanOrEqual(40);

    const ans = await student.post('/api/assistant/chat').send({ message: 'Which FoodPool should I join?' });
    expect(ans.body.data.mode).toBe('rules');
    expect(ans.body.data.answer).toMatch(/Friday Night Feast/);
    const budget = await student.post('/api/assistant/chat').send({ message: 'Cheapest option under ₹200?' });
    expect(budget.body.data.intent).toBe('budget');

    const reset = await admin.post('/api/admin/demo/reset');
    expect(reset.body.data.reset).toBe(true);
  }, 120000);
});
