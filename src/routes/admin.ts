import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { customerDTO, deviceDTO, paymentDTO, printRunDTO, adminDTO } from '../lib/dto';
import { hashPassword } from '../lib/passwords';
import { conflict, notFound } from '../lib/errors';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { generateSampleFromImage } from '../lib/visionGenerate';
import { readPricing, writePricing, pricingSchema } from './pricing';

const router = Router();
// requireAuth must run first so req.auth is populated before requireAdmin
// reads req.auth.role. Without this, requireAdmin always 401s.
router.use(requireAuth);
router.use(requireAdmin);

// ---------- Strong-password Zod (mirrors frontend validatePassword) ----------
//
// 8+ chars, at least one uppercase letter, one digit, one symbol.
// This is defense-in-depth: the same rules the UI shows so API-direct callers
// can't bypass them. Reused for every place an admin sets a password
// (customer create, admin create, password reset on either kind of account).
const strongPassword = z.string()
  .min(8,  'Password must be at least 8 characters.')
  .max(200, 'Password is too long.')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one symbol (e.g. ! @ # $ %).');

// ---------- Customers ----------

const customerCreateSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().toLowerCase(),
  password: strongPassword,
  organization: z.string().max(120).optional(),
  phone: z.string().max(40).optional(),
});

const customerUpdateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  organization: z.string().max(120).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  // 0 = no samples allowed (admin must raise it). Upper bound is a sanity cap.
  maxSamples: z.number().int().min(0).max(10000).optional(),
  // 0 = nobody can log in (effectively locks the account). Upper bound sanity.
  maxDevices: z.number().int().min(0).max(100).optional(),
  // Allow this customer to upload PDFs and use Gemini-powered table extraction.
  allowPdf: z.boolean().optional(),
});

const subscriptionSchema = z.object({
  status: z.enum(['trial', 'active', 'expired']),
  until: z.string().datetime().optional().nullable(),
});

router.get('/customers', async (_req, res, next) => {
  try {
    const list = await prisma.customer.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(list.map(customerDTO));
  } catch (e) { next(e); }
});

router.post('/customers', validate(customerCreateSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof customerCreateSchema>;
    const existing = await prisma.customer.findUnique({ where: { email: body.email } });
    if (existing) throw conflict('An account with that email already exists.');
    const passwordHash = await hashPassword(body.password);
    const created = await prisma.customer.create({
      data: {
        name: body.name,
        email: body.email,
        passwordHash,
        organization: body.organization,
        phone: body.phone,
        // Admin-created accounts also start on the 7-day free trial.
        subscriptionStatus: 'trial',
      },
    });
    res.status(201).json(customerDTO(created));
  } catch (e) { next(e); }
});

router.put('/customers/:id', validate(customerUpdateSchema), async (req, res, next) => {
  try {
    const c = await prisma.customer.findUnique({ where: { id: req.params.id } });
    if (!c) throw notFound('Customer not found');
    const body = req.body as z.infer<typeof customerUpdateSchema>;
    const updated = await prisma.customer.update({
      where: { id: c.id },
      data: {
        name: body.name ?? c.name,
        organization: body.organization === undefined ? c.organization : body.organization ?? null,
        phone: body.phone === undefined ? c.phone : body.phone ?? null,
        maxSamples: body.maxSamples === undefined ? c.maxSamples : body.maxSamples,
        maxDevices: body.maxDevices === undefined ? c.maxDevices : body.maxDevices,
        allowPdf: body.allowPdf === undefined ? c.allowPdf : body.allowPdf,
      },
    });
    res.json(customerDTO(updated));
  } catch (e) { next(e); }
});

router.delete('/customers/:id', async (req, res, next) => {
  try {
    const c = await prisma.customer.findUnique({ where: { id: req.params.id } });
    if (!c) throw notFound('Customer not found');
    await prisma.customer.delete({ where: { id: c.id } });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.put('/customers/:id/subscription', validate(subscriptionSchema), async (req, res, next) => {
  try {
    const c = await prisma.customer.findUnique({ where: { id: req.params.id } });
    if (!c) throw notFound('Customer not found');
    const body = req.body as z.infer<typeof subscriptionSchema>;
    const updated = await prisma.customer.update({
      where: { id: c.id },
      data: {
        subscriptionStatus: body.status,
        subscriptionUntil:
          body.until !== undefined
            ? body.until
              ? new Date(body.until)
              : null
            : c.subscriptionUntil,
      },
    });
    res.json(customerDTO(updated));
  } catch (e) { next(e); }
});

// ---------- Devices ----------

router.get('/customers/:id/devices', async (req, res, next) => {
  try {
    const c = await prisma.customer.findUnique({ where: { id: req.params.id } });
    if (!c) throw notFound('Customer not found');
    const list = await prisma.device.findMany({
      where: { customerId: c.id },
      orderBy: { lastSeenAt: 'desc' },
    });
    res.json(list.map(deviceDTO));
  } catch (e) { next(e); }
});

router.delete('/customers/:cid/devices/:did', async (req, res, next) => {
  try {
    const d = await prisma.device.findUnique({ where: { id: req.params.did } });
    if (!d || d.customerId !== req.params.cid) throw notFound('Device not found');
    await prisma.device.delete({ where: { id: d.id } });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// ---------- Payments ----------

const paymentStatusSchema = z.object({
  status: z.enum(['pending', 'verified', 'rejected']),
});

router.get('/payments', async (_req, res, next) => {
  try {
    const list = await prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      include: { customer: { select: { name: true } } },
    });
    res.json(list.map(paymentDTO));
  } catch (e) { next(e); }
});

// PUT /api/admin/payments/:id — admin verifies, rejects, or re-opens a payment.
//
// Subscription activation happens HERE, not on payment create. When an admin
// transitions a payment from any state to 'verified', we extend the customer's
// subscriptionUntil by planMonths (appending to any remaining time, never
// resetting it), and mark the customer active. Re-verifying an already-
// verified payment is a no-op on the subscription so admins can edit fields
// safely. Flipping back to 'pending' or 'rejected' does NOT roll back the
// extension — operators must adjust the date manually if they need to.
router.put('/payments/:id', validate(paymentStatusSchema), async (req, res, next) => {
  try {
    const p = await prisma.payment.findUnique({ where: { id: req.params.id } });
    if (!p) throw notFound('Payment not found');
    const body = req.body as z.infer<typeof paymentStatusSchema>;

    const becomingVerified = body.status === 'verified' && p.status !== 'verified';

    if (becomingVerified) {
      const customer = await prisma.customer.findUnique({
        where: { id: p.customerId },
        select: { subscriptionUntil: true },
      });
      if (!customer) throw notFound('Customer not found');

      // Extend from existing end date if still in the future, else from today.
      const base = customer.subscriptionUntil && customer.subscriptionUntil > new Date()
        ? new Date(customer.subscriptionUntil)
        : new Date();
      base.setMonth(base.getMonth() + p.planMonths);

      const [updated] = await prisma.$transaction([
        prisma.payment.update({
          where: { id: p.id },
          data: { status: 'verified', verifiedAt: new Date() },
          include: { customer: { select: { name: true } } },
        }),
        prisma.customer.update({
          where: { id: p.customerId },
          data: { subscriptionStatus: 'active', subscriptionUntil: base },
        }),
      ]);
      return res.json(paymentDTO(updated));
    }

    const updated = await prisma.payment.update({
      where: { id: p.id },
      data: {
        status: body.status,
        verifiedAt: body.status === 'verified' ? p.verifiedAt ?? new Date() : null,
      },
      include: { customer: { select: { name: true } } },
    });
    res.json(paymentDTO(updated));
  } catch (e) { next(e); }
});

// ---------- Vision-based sample generation ----------
//
// Takes a base64-encoded image of an existing label, returns a draft Sample
// (without id / customerId) that the admin can review and save in the editor.

const generateFromImageSchema = z.object({
  imageBase64: z.string().min(100, 'imageBase64 is required'),
  mimeType: z.string().min(1),
});

router.post(
  '/samples/generate-from-image',
  validate(generateFromImageSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof generateFromImageSchema>;
      const draft = await generateSampleFromImage({
        imageBase64: body.imageBase64,
        mimeType: body.mimeType,
      });
      res.json(draft);
    } catch (e) { next(e); }
  },
);

// ---------- Print runs (admin view) ----------

router.get('/prints', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const list = await prisma.printRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { customer: { select: { name: true, email: true } } },
    });
    res.json(list.map((r) => ({
      ...printRunDTO(r),
      customerName: r.customer.name,
      customerEmail: r.customer.email,
    })));
  } catch (e) { next(e); }
});

// ---------- Admin user management ----------

const adminCreateSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().toLowerCase(),
  password: strongPassword,
});

router.get('/admins', async (req, res, next) => {
  try {
    const viewerIsSuperAdmin = req.auth!.email === 'admin@printmrp.app';
    const list = await prisma.admin.findMany({
      orderBy: { createdAt: 'desc' },
      // Regular admins cannot see the super admin row.
      where: viewerIsSuperAdmin ? undefined : { email: { not: 'admin@printmrp.app' } },
    });
    res.json(list.map(adminDTO));
  } catch (e) { next(e); }
});

router.post('/admins', validate(adminCreateSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof adminCreateSchema>;
    const existing = await prisma.admin.findUnique({ where: { email: body.email } });
    if (existing) throw conflict('An admin with that email already exists.');
    const passwordHash = await hashPassword(body.password);
    const created = await prisma.admin.create({
      data: { name: body.name, email: body.email, passwordHash },
    });
    res.status(201).json(adminDTO(created));
  } catch (e) { next(e); }
});

router.delete('/admins/:id', async (req, res, next) => {
  try {
    // Prevent an admin from deleting themselves.
    if (req.auth!.sub === req.params.id) {
      res.status(400).json({ error: 'You cannot delete your own admin account.' });
      return;
    }
    const a = await prisma.admin.findUnique({ where: { id: req.params.id } });
    if (!a) throw notFound('Admin not found');
    // The super admin account is protected — it can never be deleted.
    if (a.email === 'admin@printmrp.app') {
      res.status(403).json({ error: 'The super admin account cannot be deleted.' });
      return;
    }
    await prisma.admin.delete({ where: { id: a.id } });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// ---------- Password reset ----------

const resetPasswordSchema = z.object({
  password: strongPassword,
});

// Customer password reset — any admin can do this. Revokes ALL of the
// customer's active devices in the same transaction so any browser logged in
// under the old password is kicked out on its next request (requireAuth's
// device check turns the stale token into a 401 once the device row is gone).
// This is the whole point of a password reset in a compromise scenario.
router.post('/customers/:id/reset-password', validate(resetPasswordSchema), async (req, res, next) => {
  try {
    const c = await prisma.customer.findUnique({ where: { id: req.params.id } });
    if (!c) throw notFound('Customer not found');
    const passwordHash = await hashPassword(req.body.password);
    await prisma.$transaction([
      prisma.customer.update({ where: { id: c.id }, data: { passwordHash } }),
      prisma.device.deleteMany({ where: { customerId: c.id } }),
    ]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Admin password reset — only admin@printmrp.app can reset other admin passwords.
router.post('/admins/:id/reset-password', validate(resetPasswordSchema), async (req, res, next) => {
  try {
    if (req.auth!.email !== 'admin@printmrp.app') {
      res.status(403).json({ error: 'Only admin@printmrp.app can reset admin passwords.' });
      return;
    }
    const a = await prisma.admin.findUnique({ where: { id: req.params.id } });
    if (!a) throw notFound('Admin not found');
    const passwordHash = await hashPassword(req.body.password);
    await prisma.admin.update({ where: { id: a.id }, data: { passwordHash } });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// ---------- Pricing config ----------

router.get('/pricing', (_req, res) => {
  res.json(readPricing());
});

router.put('/pricing', validate(pricingSchema), (req, res) => {
  writePricing(req.body);
  res.json(req.body);
});

// ---------- Dashboard ----------

router.get('/dashboard', async (_req, res, next) => {
  try {
    const [customers, payments, samplesCount, prints, recentPayments, recentPrintRuns] = await Promise.all([
      prisma.customer.findMany({ orderBy: { totalPrints: 'desc' }, take: 6 }),
      prisma.payment.findMany(),
      prisma.sample.count(),
      prisma.customer.aggregate({ _sum: { totalPrints: true } }),
      prisma.payment.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: { customer: { select: { name: true } } },
      }),
      prisma.printRun.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { customer: { select: { name: true, email: true } } },
      }),
    ]);

    const verified = payments.filter((p) => p.status === 'verified');
    const pending = payments.filter((p) => p.status === 'pending');
    const revenue = verified.reduce((s, p) => s + p.amount, 0);

    res.json({
      counts: {
        customers: await prisma.customer.count(),
        samples: samplesCount,
        pendingPayments: pending.length,
        verifiedPayments: verified.length,
      },
      revenue,
      totalPrints: prints._sum.totalPrints ?? 0,
      recentPayments: recentPayments.map(paymentDTO),
      topCustomers: customers.map(customerDTO),
      recentPrintRuns: recentPrintRuns.map((r) => ({
        ...printRunDTO(r),
        customerName: r.customer.name,
        customerEmail: r.customer.email,
      })),
    });
  } catch (e) { next(e); }
});

export default router;
