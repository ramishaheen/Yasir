// Yaser Assistant — turns a plain-language instruction into real actions in
// Yaser. Uses Claude (tool-use agent) for planning when ANTHROPIC_API_KEY is
// set; otherwise falls back to a deterministic intent parser so the feature
// still works. Every tool executes a real, persisted action — no mocks.
import Anthropic from '@anthropic-ai/sdk';
import { prisma } from './lib/db';
import { getCurrentFacility, evaluateExpiry } from './lib/facility';
import { buildQuote, buildQrPayload, genReference, CASHBACK_RATE, TENOR_OPTIONS } from './lib/eligibility';

const MODEL = process.env.ASSISTANT_MODEL ?? 'claude-opus-4-8';
const round2 = (v: number) => Math.round(v * 100) / 100;

interface Ctx {
  navigate?: string; // screen name, or `confirmation:<txId>`
  actions: string[]; // human-readable list of what was done
}

const SYSTEM = `You are the Yaser Assistant, an in-app helper for the Yaser Buy-Now-Pay-Later product inside the Bank al Etihad (Jordan) mobile app. The customer gives you a plain-language instruction; carry it out by calling the available tools, then confirm what you did in one or two short, friendly sentences.

Rules:
- Currency is the Jordanian Dinar (JOD).
- Use the tools to read state and take real actions — never invent balances, plans, limits, or confirmations.
- For a purchase, you need the store, amount, and number of months. If the number of months isn't given, default to 6. If the store or amount is missing, ask one short clarifying question instead of guessing.
- If the request is outside Yaser (unrelated banking, transfers, etc.), say you can only help with Yaser: spending limit, shopping, installments, payments, and rewards.
- Keep replies concise. Do not include your step-by-step reasoning in the reply.`;

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'get_account_summary',
    description:
      'Get the customer’s Yaser facility: approved limit, available to spend, used amount, status, CRIF score, cashback rewards balance, and number of active plans.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'list_payments_due',
    description: 'List the next upcoming installment for each active plan (vendor, amount, due date) and the total due.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'list_stores',
    description: 'List the partner stores the customer can shop at with Yaser.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'make_purchase',
    description: 'Create and confirm a Buy-Now-Pay-Later purchase at a store, split over a number of months. Use when the customer wants to buy something.',
    input_schema: {
      type: 'object',
      properties: {
        store: { type: 'string', description: 'Store name, e.g. "Atimar Electronics"' },
        amount: { type: 'number', description: 'Purchase amount in JOD' },
        tenorMonths: { type: 'number', enum: [3, 6, 9, 12], description: 'Number of monthly installments' },
      },
      required: ['store', 'amount', 'tenorMonths'],
    },
  },
  {
    name: 'pay_installment',
    description: 'Pay the next due installment. Optionally give a store name to choose which plan; otherwise the soonest-due plan is paid.',
    input_schema: { type: 'object', properties: { store: { type: 'string', description: 'Store name of the plan (optional)' } } },
  },
  {
    name: 'request_limit_increase',
    description: 'Submit a request to increase the customer’s approved Yaser spending limit.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'open_screen',
    description: 'Navigate the app to a section for the customer (use when they ask to open/show/go to something).',
    input_schema: {
      type: 'object',
      properties: { screen: { type: 'string', enum: ['home', 'stores', 'scan', 'payments', 'profile', 'spendingLimit', 'notifications'] } },
      required: ['screen'],
    },
  },
];

async function executeTool(name: string, input: any, userId: string, ctx: Ctx): Promise<string> {
  const facility = await evaluateExpiry(await getCurrentFacility(userId));

  switch (name) {
    case 'get_account_summary': {
      if (!facility) return 'The customer has no active Yaser facility yet.';
      const confirmed = await prisma.transaction.count({ where: { facility: { userId }, status: 'CONFIRMED' } });
      const rewards = await prisma.transaction.aggregate({ _sum: { cashbackEarned: true }, where: { facility: { userId }, status: 'CONFIRMED' } });
      return JSON.stringify({
        status: facility.status,
        approvedLimit: facility.approvedLimit,
        available: facility.availableLimit,
        used: round2(facility.approvedLimit - facility.availableLimit),
        crifScore: (await prisma.user.findUnique({ where: { id: userId } }))?.crifScore,
        rewardsBalance: round2(rewards._sum.cashbackEarned ?? 0),
        activePlans: confirmed,
        currency: 'JOD',
      });
    }
    case 'list_payments_due': {
      const txns = await prisma.transaction.findMany({
        where: { facility: { userId }, status: 'CONFIRMED' },
        include: { vendor: true, installments: { where: { status: 'DUE' }, orderBy: { number: 'asc' }, take: 1 } },
      });
      const due = txns
        .filter((t) => t.installments.length)
        .map((t) => ({ store: t.vendor.name, amount: t.installments[0].amount, dueDate: t.installments[0].dueDate.toISOString().slice(0, 10) }));
      const total = round2(due.reduce((s, d) => s + d.amount, 0));
      return JSON.stringify({ count: due.length, total, payments: due, currency: 'JOD' });
    }
    case 'list_stores': {
      const vendors = await prisma.vendor.findMany({ where: { active: true } });
      return JSON.stringify(vendors.map((v) => ({ name: v.name, category: v.category })));
    }
    case 'make_purchase': {
      if (!facility || facility.status !== 'ACTIVE') return 'No active Yaser facility — the customer must activate Yaser first.';
      const amount = Number(input.amount);
      const tenor = Number(input.tenorMonths) || 6;
      if (!(TENOR_OPTIONS as readonly number[]).includes(tenor)) return `tenorMonths must be one of ${TENOR_OPTIONS.join(', ')}.`;
      if (!(amount > 0)) return 'A positive amount is required.';
      const vendors = await prisma.vendor.findMany({ where: { active: true } });
      const vendor =
        vendors.find((v) => v.name.toLowerCase() === String(input.store).toLowerCase()) ??
        vendors.find((v) => v.name.toLowerCase().includes(String(input.store).toLowerCase())) ??
        vendors.find((v) => v.category.toLowerCase().includes(String(input.store).toLowerCase()));
      if (!vendor) return `No store matching "${input.store}". Available: ${vendors.map((v) => v.name).join(', ')}.`;
      if (amount > facility.availableLimit) return `Amount JOD ${amount} exceeds available limit JOD ${facility.availableLimit.toFixed(2)}.`;

      const quote = buildQuote(amount, tenor);
      const reference = genReference();
      const tx = await prisma.transaction.create({
        data: {
          facilityId: facility.id,
          vendorId: vendor.id,
          reference,
          amount,
          tenorMonths: tenor,
          annualRate: quote.annualRate,
          totalProfit: quote.totalProfit,
          totalPayable: quote.totalPayable,
          monthlyInstallment: quote.monthlyInstallment,
          status: 'CONFIRMED',
          paymentMethod: 'SALARY_ACCOUNT',
          cashbackEarned: quote.cashbackEarned,
          confirmedAt: new Date(),
          qrPayload: buildQrPayload({ reference, amount, vendor: vendor.name, tenor, date: new Date().toISOString() }),
          installments: {
            create: quote.installments.map((i) => ({ number: i.number, dueDate: new Date(i.dueDate), principal: i.principal, profit: i.profit, amount: i.amount, status: 'DUE' })),
          },
        },
      });
      await prisma.creditFacility.update({ where: { id: facility.id }, data: { availableLimit: { decrement: amount }, lastActivityAt: new Date() } });
      await prisma.notification.create({
        data: { userId, type: 'TRANSACTION', title: 'Purchase confirmed', body: `Your Yaser purchase of JOD ${amount.toFixed(2)} at ${vendor.name} (ref ${reference}) is confirmed.` },
      });
      ctx.actions.push(`Purchased JOD ${amount.toFixed(2)} at ${vendor.name} over ${tenor} months`);
      ctx.navigate = `confirmation:${tx.id}`;
      return JSON.stringify({ ok: true, reference, store: vendor.name, amount, tenorMonths: tenor, monthlyInstallment: quote.monthlyInstallment, cashbackEarned: quote.cashbackEarned });
    }
    case 'pay_installment': {
      const txns = await prisma.transaction.findMany({
        where: { facility: { userId }, status: 'CONFIRMED' },
        include: { vendor: true, installments: { where: { status: 'DUE' }, orderBy: { number: 'asc' } } },
      });
      let candidates = txns.filter((t) => t.installments.length);
      if (input?.store) candidates = candidates.filter((t) => t.vendor.name.toLowerCase().includes(String(input.store).toLowerCase()));
      candidates.sort((a, b) => a.installments[0].dueDate.getTime() - b.installments[0].dueDate.getTime());
      const tx = candidates[0];
      if (!tx) return input?.store ? `No due installment found for a plan matching "${input.store}".` : 'No due installments to pay.';
      const next = tx.installments[0];
      await prisma.installment.update({ where: { id: next.id }, data: { status: 'PAID' } });
      await prisma.creditFacility.update({ where: { id: tx.facilityId }, data: { availableLimit: { increment: next.principal }, lastActivityAt: new Date() } });
      await prisma.notification.create({ data: { userId, type: 'TRANSACTION', title: 'Installment paid', body: `Installment ${next.number} of JOD ${next.amount.toFixed(2)} paid for ${tx.vendor.name}.` } });
      ctx.actions.push(`Paid JOD ${next.amount.toFixed(2)} installment for ${tx.vendor.name}`);
      return JSON.stringify({ ok: true, store: tx.vendor.name, paid: next.amount, installmentNumber: next.number });
    }
    case 'request_limit_increase': {
      if (!facility || facility.status !== 'ACTIVE') return 'No active facility to increase.';
      const oldLimit = facility.approvedLimit;
      const newLimit = Math.min(25000, round2(oldLimit * 1.2));
      const delta = round2(newLimit - oldLimit);
      if (delta <= 0) return `The customer is already at the maximum limit (JOD ${oldLimit.toFixed(0)}).`;
      await prisma.creditFacility.update({ where: { id: facility.id }, data: { approvedLimit: newLimit, availableLimit: round2(facility.availableLimit + delta) } });
      await prisma.notification.create({ data: { userId, type: 'LIMIT_INCREASE', title: `Your Yaser limit increased to JOD ${newLimit.toFixed(0)}`, body: `Approved via the Yaser Assistant — from JOD ${oldLimit.toFixed(0)} to JOD ${newLimit.toFixed(0)}.` } });
      ctx.actions.push(`Increased limit to JOD ${newLimit.toFixed(0)}`);
      return JSON.stringify({ ok: true, oldLimit, newLimit });
    }
    case 'open_screen': {
      ctx.navigate = String(input.screen);
      ctx.actions.push(`Opened ${input.screen}`);
      return JSON.stringify({ ok: true, screen: input.screen });
    }
    default:
      return `Unknown tool: ${name}`;
  }
}

export interface AssistantResult {
  reply: string;
  actions: string[];
  navigate?: string;
  usedAI: boolean;
}

export async function runAssistant(instruction: string, userId: string): Promise<AssistantResult> {
  const ctx: Ctx = { actions: [] };

  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const client = new Anthropic();
      const messages: Anthropic.MessageParam[] = [{ role: 'user', content: instruction }];
      let reply = '';
      for (let i = 0; i < 5; i++) {
        const resp = await client.messages.create({ model: MODEL, max_tokens: 1024, system: SYSTEM, tools: TOOLS, messages });
        if (resp.stop_reason !== 'tool_use') {
          reply = resp.content
            .filter((b): b is Anthropic.TextBlock => b.type === 'text')
            .map((b) => b.text)
            .join('\n')
            .trim();
          break;
        }
        messages.push({ role: 'assistant', content: resp.content });
        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const block of resp.content) {
          if (block.type === 'tool_use') {
            const out = await executeTool(block.name, block.input, userId, ctx).catch((e) => `Error: ${e instanceof Error ? e.message : e}`);
            results.push({ type: 'tool_result', tool_use_id: block.id, content: out });
          }
        }
        messages.push({ role: 'user', content: results });
      }
      return { reply: reply || 'Done.', actions: ctx.actions, navigate: ctx.navigate, usedAI: true };
    } catch (e) {
      // Fall through to the deterministic parser on any AI error.
      const reply = await fallbackPlan(instruction, userId, ctx);
      return { reply, actions: ctx.actions, navigate: ctx.navigate, usedAI: false };
    }
  }

  const reply = await fallbackPlan(instruction, userId, ctx);
  return { reply, actions: ctx.actions, navigate: ctx.navigate, usedAI: false };
}

// Deterministic keyword router used when no API key is configured.
async function fallbackPlan(instruction: string, userId: string, ctx: Ctx): Promise<string> {
  const t = instruction.toLowerCase();
  const num = (s: string) => {
    const m = s.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
    return m ? Number(m[1]) : undefined;
  };

  if (/\b(limit|balance|available|how much|spend)\b/.test(t) && !/increase|raise|more/.test(t)) {
    const out = await executeTool('get_account_summary', {}, userId, ctx);
    const d = JSON.parse(out);
    if (d.available === undefined) return 'You don’t have an active Yaser facility yet.';
    return `You have JOD ${d.available} available of your JOD ${d.approvedLimit} limit, with JOD ${d.rewardsBalance} cashback and ${d.activePlans} active plan(s).`;
  }
  if (/increase|raise/.test(t) && /limit/.test(t)) {
    const out = await executeTool('request_limit_increase', {}, userId, ctx);
    const d = JSON.parse(out);
    return d.ok ? `Done — your limit is now JOD ${d.newLimit}.` : d.toString();
  }
  if (/\b(pay|settle)\b/.test(t)) {
    const out = await executeTool('pay_installment', {}, userId, ctx);
    const d = JSON.parse(out);
    return d.ok ? `Paid your JOD ${d.paid} installment for ${d.store}.` : 'You have no due installments to pay.';
  }
  if (/\b(buy|purchase|shop for|get)\b/.test(t)) {
    const amount = num(t);
    const tenorM = t.match(/(\d+)\s*month/);
    const stores = await prisma.vendor.findMany({ where: { active: true } });
    const store = stores.find((v) => t.includes(v.name.toLowerCase())) ?? stores.find((v) => t.includes(v.category.toLowerCase()));
    if (amount && store) {
      const out = await executeTool('make_purchase', { store: store.name, amount, tenorMonths: tenorM ? Number(tenorM[1]) : 6 }, userId, ctx);
      const d = JSON.parse(out);
      return d.ok ? `Purchased JOD ${d.amount} at ${d.store} over ${d.tenorMonths} months (JOD ${d.monthlyInstallment}/mo).` : String(out);
    }
    return 'Tell me the store and amount, e.g. "buy 500 from Atimar over 6 months".';
  }
  if (/\b(due|payment|installment|upcoming)\b/.test(t)) {
    const out = await executeTool('list_payments_due', {}, userId, ctx);
    const d = JSON.parse(out);
    if (!d.count) return 'You have no payments due right now.';
    return `You have ${d.count} payment(s) due, totalling JOD ${d.total}: ${d.payments.map((p: any) => `${p.store} JOD ${p.amount} (${p.dueDate})`).join('; ')}.`;
  }
  if (/\b(store|shop|browse)\b/.test(t)) {
    await executeTool('open_screen', { screen: 'stores' }, userId, ctx);
    return 'Opening the stores for you.';
  }
  if (/\b(profile|account)\b/.test(t)) {
    await executeTool('open_screen', { screen: 'profile' }, userId, ctx);
    return 'Opening your profile.';
  }
  return 'I can help with your spending limit, shopping, installments, payments due, and rewards. Try: "what’s my balance", "pay my next installment", or "buy 500 from Atimar over 6 months".';
}
