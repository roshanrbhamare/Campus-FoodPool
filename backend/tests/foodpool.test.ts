import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app, createPool, expireDeadline, makeRestaurant, menuId, poolBody, registerStudent } from './helpers.js';

let restaurant: Awaited<ReturnType<typeof makeRestaurant>>;
let rid: string;
beforeEach(async () => {
  restaurant = await makeRestaurant();
  rid = String(restaurant._id);
});

describe('create FoodPool', () => {
  it('creates a pool with an invite code and the creator as organizer', async () => {
    const org = await registerStudent();
    const pool = await createPool(org.auth, rid);
    expect(pool.inviteCode).toMatch(/^[A-Z0-9]{8}$/);
    expect(pool.targetValue).toBe(100000); // ₹1000 stored as paise
    expect(pool.memberCount).toBe(1);
    expect(pool.viewer.isOrganizer).toBe(true);
    expect(pool.campus).toBe('IIIT Sri City');
    const byInvite = await request(app).get(`/api/foodpools/invite/${pool.inviteCode}`).set(org.auth);
    expect(byInvite.body.data.id).toBe(pool.id);
  });

  it('validates deadline and pickup time', async () => {
    const org = await registerStudent();
    const past = await request(app).post('/api/foodpools').set(org.auth).send(poolBody(rid, { joinDeadline: new Date(Date.now() - 1000).toISOString() }));
    expect(past.status).toBe(400);
    const badPickup = await request(app).post('/api/foodpools').set(org.auth).send(poolBody(rid, { pickupTime: new Date(Date.now() + 30 * 60_000).toISOString() }));
    expect(badPickup.status).toBe(400);
    const tooMany = await request(app).post('/api/foodpools').set(org.auth).send(poolBody(rid, { maxMembers: 50 }));
    expect(tooMany.status).toBe(400);
  });
});

describe('join FoodPool', () => {
  it('lets a student join and shows them as a member', async () => {
    const org = await registerStudent();
    const s = await registerStudent();
    const pool = await createPool(org.auth, rid);
    const res = await request(app).post(`/api/foodpools/${pool.id}/join`).set(s.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.memberCount).toBe(2);
    expect(res.body.data.viewer.isMember).toBe(true);
    const again = await request(app).post(`/api/foodpools/${pool.id}/join`).set(s.auth);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_MEMBER');
  });

  it('rejects joining after the deadline', async () => {
    const org = await registerStudent();
    const s = await registerStudent();
    const pool = await createPool(org.auth, rid);
    await expireDeadline(pool.id);
    const res = await request(app).post(`/api/foodpools/${pool.id}/join`).set(s.auth);
    expect(res.status).toBe(409);
    expect(['DEADLINE_PASSED', 'POOL_CLOSED']).toContain(res.body.error.code);
  });

  it('rejects joining when full, even under concurrent requests', async () => {
    const org = await registerStudent();
    const pool = await createPool(org.auth, rid, { maxMembers: 3 });
    const students = await Promise.all([1, 2, 3, 4].map(() => registerStudent()));
    const results = await Promise.all(students.map((s) => request(app).post(`/api/foodpools/${pool.id}/join`).set(s.auth)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(2);
    expect(results.filter((r) => r.status === 409).every((r) => r.body.error.code === 'POOL_FULL')).toBe(true);
    const fresh = await request(app).get(`/api/foodpools/${pool.id}`).set(org.auth);
    expect(fresh.body.data.memberCount).toBe(3);
  });

  it('rejects joining closed, cancelled or other-campus pools', async () => {
    const org = await registerStudent();
    const s = await registerStudent();
    const other = await registerStudent({ college: 'IIT Tirupati' });
    const pool = await createPool(org.auth, rid);
    expect((await request(app).post(`/api/foodpools/${pool.id}/join`).set(other.auth)).status).toBe(403);
    await request(app).post(`/api/foodpools/${pool.id}/close`).set(org.auth).expect(200);
    const closed = await request(app).post(`/api/foodpools/${pool.id}/join`).set(s.auth);
    expect(closed.body.error.code).toBe('POOL_CLOSED');
  });

  it('lists open pools with filters and pagination', async () => {
    const org = await registerStudent();
    await createPool(org.auth, rid, { name: 'Pool One' });
    await createPool(org.auth, rid, { name: 'Pool Two', location: 'Hostel Block B' });
    const all = await request(app).get('/api/foodpools?limit=1').set(org.auth);
    expect(all.body.data).toHaveLength(1);
    expect(all.body.meta.total).toBe(2);
    const blockB = await request(app).get('/api/foodpools?location=Hostel%20Block%20B').set(org.auth);
    expect(blockB.body.data.map((p: { name: string }) => p.name)).toEqual(['Pool Two']);
  });

  it('members can leave (removing their items) but organizers cannot', async () => {
    const org = await registerStudent();
    const s = await registerStudent();
    const pool = await createPool(org.auth, rid);
    await request(app).post(`/api/foodpools/${pool.id}/join`).set(s.auth);
    await request(app).post(`/api/foodpools/${pool.id}/items`).set(s.auth).send({ menuItemId: menuId(restaurant, 'Coke'), quantity: 2 });
    expect((await request(app).post(`/api/foodpools/${pool.id}/leave`).set(org.auth)).status).toBe(400);
    expect((await request(app).post(`/api/foodpools/${pool.id}/leave`).set(s.auth)).status).toBe(200);
    const p = await request(app).get(`/api/foodpools/${pool.id}`).set(org.auth);
    expect(p.body.data.memberCount).toBe(1);
    expect(p.body.data.currentValue).toBe(0);
  });
});

describe('organizer permissions', () => {
  it('only the organizer can edit, close or cancel', async () => {
    const org = await registerStudent();
    const s = await registerStudent();
    const pool = await createPool(org.auth, rid);
    await request(app).post(`/api/foodpools/${pool.id}/join`).set(s.auth);
    expect((await request(app).patch(`/api/foodpools/${pool.id}`).set(s.auth).send({ name: 'Hacked' })).status).toBe(403);
    expect((await request(app).post(`/api/foodpools/${pool.id}/close`).set(s.auth)).status).toBe(403);
    expect((await request(app).post(`/api/foodpools/${pool.id}/cancel`).set(s.auth).send({})).status).toBe(403);
    expect((await request(app).post(`/api/foodpools/${pool.id}/checkout`).set(s.auth).send({})).status).toBe(403);

    const edit = await request(app).patch(`/api/foodpools/${pool.id}`).set(org.auth).send({ name: 'Renamed Feast', targetValue: 1500 });
    expect(edit.status).toBe(200);
    expect(edit.body.data.name).toBe('Renamed Feast');
    expect(edit.body.data.targetValue).toBe(150000);
    expect((await request(app).patch(`/api/foodpools/${pool.id}`).set(org.auth).send({ maxMembers: 1 })).status).toBe(400);
  });

  it('cancel is allowed before checkout but not after', async () => {
    const org = await registerStudent();
    const p1 = await createPool(org.auth, rid);
    const c = await request(app).post(`/api/foodpools/${p1.id}/cancel`).set(org.auth).send({ reason: 'Not enough people' });
    expect(c.body.data.status).toBe('cancelled');

    const p2 = await createPool(org.auth, rid);
    await request(app).post(`/api/foodpools/${p2.id}/items`).set(org.auth).send({ menuItemId: menuId(restaurant, 'Margherita') });
    await request(app).post(`/api/foodpools/${p2.id}/checkout`).set(org.auth).send({}).expect(201);
    const late = await request(app).post(`/api/foodpools/${p2.id}/cancel`).set(org.auth).send({});
    expect(late.status).toBe(409);
  });
});
