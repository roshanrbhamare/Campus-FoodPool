import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { FoodPool } from '../models/FoodPool.js';
import { Restaurant } from '../models/Restaurant.js';
import { User } from '../models/User.js';
import { getCart } from './cart.service.js';
import { recommendPools } from './foodpool.service.js';
import { computePoolPricing } from './pricing.service.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

const rs = (p: number) => `₹${Math.round(p / 100).toLocaleString('en-IN')}`;

export interface AssistantReply {
  answer: string;
  mode: 'llm' | 'rules';
  intent: string;
  actions: { label: string; href: string }[];
}

type Intent = 'recommend' | 'budget' | 'contribution' | 'gap' | 'restaurants' | 'help';

function detectIntent(msg: string): Intent {
  const m = msg.toLowerCase();
  if (/(budget|cheap|under|within|afford|₹\s?\d+|rs\.?\s?\d+|\b\d{2,4}\b)/.test(m) && !/contribut|my share|i pay/.test(m)) return 'budget';
  if (/(contribut|my share|how much (will|do|should) i|i (pay|owe))/.test(m)) return 'contribution';
  if (/(more|need to (order|add)|unlock|milestone|reach|target|discount)/.test(m)) return 'gap';
  if (/(join|which (food)?pool|recommend|suggest|best pool)/.test(m)) return 'recommend';
  if (/(restaurant|veg|biryani|pizza|burger|chinese|south|dessert|cuisine|food option|eat)/.test(m)) return 'restaurants';
  return 'help';
}

function parseBudget(msg: string): number | null {
  const match = msg.replace(/,/g, '').match(/(?:₹|rs\.?|inr)?\s?(\d{2,5})/i);
  return match ? Number(match[1]) * 100 : null;
}

/** Gathers verified facts from the database. Used by both the rules engine and the LLM prompt. */
async function gatherFacts(userId: string, intent: Intent, message: string, poolId?: string) {
  const user = await User.findById(userId).lean();
  const facts: string[] = [];
  const actions: AssistantReply['actions'] = [];
  let answer = '';

  if (!user) return { answer: 'Please log in again.', facts, actions };
  facts.push(`Student: ${user.name}, ${user.hostel}, ${user.college}. Diet preference: ${user.preferences?.diet}. Favourite cuisines: ${(user.preferences?.cuisines ?? []).join(', ') || 'none set'}.`);

  if (intent === 'recommend' || intent === 'help') {
    const recs = await recommendPools(userId, 3);
    if (recs.length === 0) {
      answer = `There are no open FoodPools you can join on ${user.college} right now. You could start one and invite your block.`;
      actions.push({ label: 'Create a FoodPool', href: '/pools/new' });
    } else {
      const top = recs[0];
      answer = `I'd join **${top.pool.name}** (${top.pool.restaurant.name}, pickup at ${top.pool.location}). ${top.reasons.slice(0, 3).join(' · ')}.`;
      if (recs.length > 1) answer += `\n\nAlso worth a look: ${recs.slice(1).map((r) => `${r.pool.name} (${r.pool.restaurant.name}, ${r.pool.progressPercent}% to target)`).join('; ')}.`;
      recs.forEach((r) => actions.push({ label: `View ${r.pool.name}`, href: `/pools/${r.pool.id}` }));
    }
    recs.forEach((r) => facts.push(`Open pool "${r.pool.name}" at ${r.pool.restaurant.name}, location ${r.pool.location}, ${r.pool.memberCount}/${r.pool.maxMembers} members, ${rs(r.pool.currentValue)} of ${rs(r.pool.targetValue)} target, deadline ${new Date(r.pool.joinDeadline).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}. Match reasons: ${r.reasons.join('; ')}.`));
  }

  if (intent === 'budget') {
    const budget = parseBudget(message) ?? user.preferences?.budgetPerOrder ?? 25000;
    const pools = await FoodPool.find({ campus: user.college, status: 'open', joinDeadline: { $gt: new Date() } }).populate('restaurant').lean();
    const options: { pool: any; item: any; est: number }[] = [];
    // Only pools the student can actually order in: ones they belong to, or ones with a free spot.
    const usable = (pools as any[]).filter((p) => p.members.some((m: any) => String(m.user) === userId) || p.members.length < p.maxMembers);
    for (const p of usable) {
      // Estimate what this student would pay if they added one item, including their share of fees.
      for (const item of p.restaurant?.menu ?? []) {
        if (!item.isAvailable) continue;
        if (user.preferences?.diet === 'veg' && !item.isVeg) continue;
        const pricing = computePoolPricing({
          lines: [{ userId: 'others', quantity: 1, subtotal: p.currentValue }, { userId: 'me', quantity: 1, subtotal: item.price }],
          memberIds: ['others', 'me'],
          milestones: p.milestones,
          targetValue: p.targetValue,
        });
        const mine = pricing.members.find((m) => m.userId === 'me')!;
        if (mine.total <= budget) options.push({ pool: p, item, est: mine.total });
      }
    }
    options.sort((a, b) => b.item.price - a.item.price); // most food for the budget
    const seen = new Set<string>();
    const best = options.filter((o) => (seen.has(String(o.pool._id)) ? false : (seen.add(String(o.pool._id)), true))).slice(0, 3);
    if (best.length === 0) {
      answer = `I couldn't find an item in any open FoodPool that keeps your estimated share within ${rs(budget)}. Try a slightly higher budget or start a pool at a budget-friendly restaurant.`;
    } else {
      answer = `With a ${rs(budget)} budget, here are your best options (estimated share including tax and your part of the delivery fee):\n` +
        best.map((o) => `• **${o.item.name}** in ${o.pool.name} (${o.pool.restaurant.name}) - about ${rs(o.est)}`).join('\n');
      best.forEach((o) => actions.push({ label: `Open ${o.pool.name}`, href: `/pools/${o.pool._id}` }));
    }
    best.forEach((o) => facts.push(`Option: ${o.item.name} (${rs(o.item.price)}) in pool ${o.pool.name}, estimated share ${rs(o.est)}.`));
  }

  if (intent === 'contribution' || intent === 'gap') {
    const pools = poolId
      ? await FoodPool.find({ _id: poolId, 'members.user': user._id }).lean()
      : await FoodPool.find({ 'members.user': user._id, status: { $in: ['open', 'locked'] } }).sort({ joinDeadline: 1 }).limit(3).lean();
    if (pools.length === 0) {
      answer = "You're not in an active FoodPool yet. Join one and I can work out your share.";
      actions.push({ label: 'Explore FoodPools', href: '/pools' });
    }
    const parts: string[] = [];
    for (const p of pools) {
      const cart = await getCart(String(p._id), userId);
      const me = cart.me;
      if (intent === 'contribution') {
        parts.push(me && me.foodValue > 0
          ? `In **${p.name}** your estimated contribution is **${rs(me.total)}**: food ${rs(me.foodValue)}, group discount −${rs(me.discountShare)}, tax ${rs(me.taxShare)}, delivery share ${rs(me.deliveryShare)}. Ordering alone would be about ${rs(me.soloEstimate)}.`
          : `In **${p.name}** you haven't added anything yet, so you owe nothing.`);
      } else {
        parts.push(`**${p.name}**: ${cart.optimizer.message}${cart.optimizer.suggestions.length ? ` Easy add: ${cart.optimizer.suggestions.map((s) => `${s.qty}× ${s.name} (${rs(s.total)})`).join(', ')}.` : ''}`);
      }
      facts.push(`Pool ${p.name}: group food ${rs(cart.pricing.foodValue)}, target ${rs(cart.pricing.targetValue)}, my total ${rs(me?.total ?? 0)}, optimizer: ${cart.optimizer.message}`);
      actions.push({ label: `Open ${p.name}`, href: `/pools/${p._id}` });
    }
    if (parts.length) answer = parts.join('\n\n');
  }

  if (intent === 'restaurants') {
    const m = message.toLowerCase();
    const all = await Restaurant.find({ isActive: true }).lean();
    const wantVeg = /\bveg\b|vegetarian/.test(m) || user.preferences?.diet === 'veg';
    const matches = all
      .filter((r) => (wantVeg ? r.isPureVeg || r.menu.some((i) => i.isVeg) : true))
      .filter((r) => {
        const words = m.split(/\W+/).filter((w) => w.length > 3);
        return words.some((w) => r.cuisines.some((c) => c.toLowerCase().includes(w)) || r.name.toLowerCase().includes(w) || r.menu.some((i) => i.name.toLowerCase().includes(w)));
      });
    const list = (matches.length ? matches : all).sort((a, b) => b.rating - a.rating).slice(0, 4);
    answer = `${matches.length ? 'These restaurants fit' : 'Popular picks on campus'}:\n` +
      list.map((r) => `• **${r.name}** - ${r.cuisines.join(', ')} · ${r.rating}★ (demo) · ~${r.deliveryEstimateMins} min${wantVeg ? ` · ${r.menu.filter((i) => i.isVeg).length} veg dishes` : ''}`).join('\n');
    list.forEach((r) => actions.push({ label: r.name, href: `/restaurants/${r._id}` }));
    list.forEach((r) => facts.push(`Restaurant ${r.name}: ${r.cuisines.join(', ')}, rating ${r.rating} (demo), cost for two ${rs(r.costForTwo)}.`));
  }

  if (intent === 'help' && !answer) answer = 'I can help you pick a FoodPool, find options within a budget, work out your contribution, or tell you how much more your group needs for the next offer.';
  return { answer, facts, actions };
}

let gemini: GoogleGenAI | null = null;

export async function ask(userId: string, message: string, poolId?: string): Promise<AssistantReply> {
  const intent = detectIntent(message);
  const { answer, facts, actions } = await gatherFacts(userId, intent, message, poolId);

  if (!env.GEMINI_API_KEY) return { answer, mode: 'rules', intent, actions: actions.slice(0, 3) };

  try {
    gemini ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    const res = await gemini.interactions.create({
      model: env.GEMINI_MODEL,
      store: false, // prompts contain student details, so do not keep them server-side
      generation_config: { max_output_tokens: 2000, thinking_level: 'low' }, // the cap includes thinking tokens
      system_instruction:
        'You are the Campus FoodPool group-ordering assistant for college students. Answer in at most 90 words, friendly and specific. ' +
        'Use ONLY the facts provided; never invent pools, prices, restaurants or offers. Group offers are simulated demo promotions, not real Swiggy offers. ' +
        'Amounts are in Indian rupees. If the facts do not answer the question, say so and suggest what the student can do in the app.',
      input: `Facts from the app database:\n${facts.join('\n') || '(none)'}\n\nDraft answer from the rules engine:\n${answer}\n\nStudent question: ${message}`,
    });
    const text = res.status === 'completed' ? res.output_text?.trim() : '';
    if (!text) return { answer, mode: 'rules', intent, actions: actions.slice(0, 3) };
    return { answer: text, mode: 'llm', intent, actions: actions.slice(0, 3) };
  } catch (err) {
    console.warn('Gemini request failed, using rules answer:', err instanceof Error ? err.message : err);
    return { answer, mode: 'rules', intent, actions: actions.slice(0, 3) };
  }
}
