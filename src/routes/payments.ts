import { Router } from 'express';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { paymentDTO } from '../lib/dto';
import { notFound } from '../lib/errors';
import { requireAuth, requireCustomer } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();
// requireAuth must run first so req.auth is populated before requireCustomer
// reads req.auth.role. Without this, requireCustomer always 401s.
router.use(requireAuth);
router.use(requireCustomer);

// planMonths cap matches subscriptionRequests.createSchema (24). The legacy
// 36-month cap that lived here let one flow disagree with the other; both
// flows now agree on the same maximum plan length.
const createSchema = z.object({
  amount: z.number().int().min(1).max(1_000_000),
  method: z.enum(['khalti', 'esewa']),
  planMonths: z.number().int().min(1).max(24),
});

// GET /api/payments — own payment history
router.get('/', async (req, res, next) => {
  try {
    const list = await prisma.payment.findMany({
      where: { customerId: req.auth!.sub },
      orderBy: { createdAt: 'desc' },
      include: { customer: { select: { name: true } } },
    });
    res.json(list.map(paymentDTO));
  } catch (e) { next(e); }
});

// POST /api/payments — record a new (mock) payment in 'pending' status.
//
// SECURITY: Creating a payment does NOT activate the customer's subscription.
// The subscription is only extended when an admin flips the payment to
// 'verified' (see PUT /api/admin/payments/:id). Previously this endpoint
// applied the plan immediately on create, which let any authenticated
// customer self-grant a paid subscription by hitting it directly with
// {amount:1, method:'khalti', planMonths:24}. That side effect has been
// removed; activation lives entirely on the admin verify path.
router.post('/', validate(createSchema), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = req.body as z.infer<typeof createSchema>;
    const txnRef = `${body.method.toUpperCase()}-${cryptoRandom()}`;
    const customer = await prisma.customer.findUnique({ where: { id: auth.sub } });
    if (!customer) throw notFound('Customer not found');

    const payment = await prisma.payment.create({
      data: {
        customerId: auth.sub,
        amount: body.amount,
        method: body.method,
        planMonths: body.planMonths,
        txnRef,
        status: 'pending',
      },
      include: { customer: { select: { name: true } } },
    });

    res.status(201).json(paymentDTO(payment));
  } catch (e) { next(e); }
});

function cryptoRandom() {
  // Mock transaction reference for the manual-verification flow. Uses
  // crypto.randomBytes for unpredictability (avoids the Math.random() pitfall
  // — predictable txn refs let an attacker guess/replay them). Returns a
  // 12-character base32-style string.
  const buf = randomBytes(8);
  return Array.from(buf).map((b) => b.toString(36).padStart(2, '0')).join('').toUpperCase().slice(0, 12);
}

export default router;
