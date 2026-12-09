/* eslint-disable @typescript-eslint/no-explicit-any */
import { FoodPool } from '../models/FoodPool.js';
import { Order } from '../models/Order.js';
import { User } from '../models/User.js';
import { Payment } from '../models/Payment.js';

/** Admin/operations metrics. All values come from the database (seeded demo data in the prototype). */
export async function dashboard(days = 30) {
  const since = new Date(Date.now() - days * 86_400_000);
  const [students, poolsByStatus, orderAgg, topRestaurants, activity, recentPools, paymentAgg, hostels] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    FoodPool.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          gov: { $sum: '$pricing.total' },
          food: { $sum: '$pricing.foodValue' },
          savings: { $sum: '$pricing.savings' },
          discount: { $sum: '$pricing.discount' },
          participants: { $sum: { $size: '$participants' } },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
        },
      },
    ]),
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      { $group: { _id: '$restaurant', orders: { $sum: 1 }, gov: { $sum: '$pricing.total' }, participants: { $sum: { $size: '$participants' } } } },
      { $sort: { orders: -1, gov: -1 } },
      { $limit: 6 },
      { $lookup: { from: 'restaurants', localField: '_id', foreignField: '_id', as: 'r' } },
      { $unwind: '$r' },
      { $project: { _id: 0, id: '$_id', name: '$r.name', orders: 1, gov: 1, participants: 1 } },
    ]),
    FoodPool.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
          created: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          value: { $sum: '$currentValue' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    FoodPool.find().sort({ createdAt: -1 }).limit(10).populate('restaurant', 'name').populate('creator', 'name').lean(),
    Payment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$amount' } } }]),
    FoodPool.aggregate([
      { $group: { _id: '$location', pools: { $sum: 1 }, value: { $sum: '$currentValue' } } },
      { $sort: { pools: -1 } },
      { $limit: 8 },
    ]),
  ]);

  const statusCount = (s: string) => poolsByStatus.find((p) => p._id === s)?.count ?? 0;
  const totalPools = poolsByStatus.reduce((a, p) => a + p.count, 0);
  const o = orderAgg[0] ?? { orders: 0, gov: 0, food: 0, savings: 0, discount: 0, participants: 0, completed: 0 };

  // Fill missing days so the chart has a continuous axis.
  const byDay = new Map(activity.map((a) => [a._id, a]));
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const row = byDay.get(d);
    series.push({ date: d, created: row?.created ?? 0, completed: row?.completed ?? 0, value: row?.value ?? 0 });
  }

  return {
    dataNotice: 'Prototype metrics computed from seeded demo data and demo activity. Not real Swiggy data.',
    kpis: {
      totalStudents: students,
      totalPools,
      activePools: statusCount('open') + statusCount('locked') + statusCount('ordered'),
      completedPools: statusCount('completed'),
      cancelledPools: statusCount('cancelled'),
      totalOrders: o.orders,
      totalGroupOrderValue: o.gov,
      avgOrderValue: o.orders ? Math.round(o.gov / o.orders) : 0,
      avgParticipants: o.orders ? Math.round((o.participants / o.orders) * 10) / 10 : 0,
      estimatedSavings: o.savings,
      simulatedDiscounts: o.discount,
      completionRate: totalPools ? Math.round((statusCount('completed') / totalPools) * 100) : 0,
    },
    poolsByStatus: poolsByStatus.map((p) => ({ status: p._id, count: p.count })),
    topRestaurants,
    activity: series,
    hostels: hostels.map((h) => ({ location: h._id, pools: h.pools, value: h.value })),
    payments: paymentAgg.map((p) => ({ status: p._id, count: p.count, amount: p.amount })),
    recentPools: recentPools.map((p: any) => ({
      id: String(p._id),
      name: p.name,
      restaurant: p.restaurant?.name,
      organizer: p.creator?.name,
      location: p.location,
      status: p.status,
      members: p.members.length,
      value: p.currentValue,
      createdAt: p.createdAt,
    })),
  };
}
