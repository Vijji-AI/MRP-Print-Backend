// Helpers to project DB rows into the JSON shape the frontend expects.
import type { Customer, Sample, Payment, Settings, PrintRun, Admin, Device, PaperSize, SubscriptionRequest } from '@prisma/client';

/** Length of the free trial granted to every new customer. */
const TRIAL_MS = 7 * 24 * 60 * 60 * 1000;

export const customerDTO = (c: Customer) => {
  // Treat any legacy 'inactive' rows (pre-trial-status migration) as 'trial'
  // so status handling stays uniform even if a row slipped past the backfill.
  const rawStatus = c.subscriptionStatus === 'inactive' ? 'trial' : c.subscriptionStatus;

  // Lazy expiry — projected at read time so no background job is needed:
  //  • active  → expired once the subscriptionUntil date has passed.
  //  • trial   → expired once 7 days have elapsed since the account was created.
  const activeExpired =
    rawStatus === 'active' &&
    !!c.subscriptionUntil &&
    c.subscriptionUntil.getTime() < Date.now();
  const trialExpired =
    rawStatus === 'trial' &&
    c.createdAt.getTime() + TRIAL_MS < Date.now();

  return {
    id: c.id,
    name: c.name,
    email: c.email,
    organization: c.organization ?? undefined,
    phone: c.phone ?? undefined,
    subscriptionStatus: activeExpired || trialExpired ? 'expired' : rawStatus,
    subscriptionUntil: c.subscriptionUntil?.toISOString() ?? undefined,
    totalPrints: c.totalPrints,
    maxSamples: c.maxSamples,
    maxDevices: c.maxDevices,
    allowPdf: c.allowPdf,
    createdAt: c.createdAt.toISOString(),
  };
};

export const deviceDTO = (d: Device) => ({
  id: d.id,
  deviceId: d.deviceId,
  userAgent: d.userAgent ?? undefined,
  lastSeenAt: d.lastSeenAt.toISOString(),
  createdAt: d.createdAt.toISOString(),
});

export const paperSizeDTO = (p: PaperSize) => ({
  id: p.id,
  name: p.name,
  widthMm: p.widthMm,
  heightMm: p.heightMm,
  isLabel: p.isLabel,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

export const adminDTO = (a: Admin) => ({
  id: a.id,
  name: a.name,
  email: a.email,
  isSuperAdmin: a.email === 'admin@printmrp.app',
});

export const sampleDTO = (s: Sample) => ({
  id: s.id,
  customerId: s.customerId,
  name: s.name,
  description: s.description ?? undefined,
  width: s.width,
  height: s.height,
  fields: s.fields as unknown,
  createdAt: s.createdAt.toISOString(),
  updatedAt: s.updatedAt.toISOString(),
});

export const paymentDTO = (p: Payment & { customer?: { name: string } }) => ({
  id: p.id,
  customerId: p.customerId,
  customerName: p.customer?.name ?? '',
  amount: p.amount,
  method: p.method,
  txnRef: p.txnRef,
  status: p.status,
  planMonths: p.planMonths,
  createdAt: p.createdAt.toISOString(),
  verifiedAt: p.verifiedAt?.toISOString() ?? undefined,
});

export const settingsDTO = (s: Settings) => ({
  paperSize: s.paperSize,
  printer: s.printer,
  copies: s.copies,
});

export const subscriptionRequestDTO = (
  r: SubscriptionRequest & { customer?: { name: string; email: string } },
) => ({
  id: r.id,
  customerId: r.customerId,
  customerName: r.customer?.name ?? '',
  customerEmail: r.customer?.email ?? '',
  maxSamples: r.maxSamples,
  maxDevices: r.maxDevices,
  planMonths: r.planMonths,
  note: r.note ?? undefined,
  status: r.status,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

export const printRunDTO = (r: PrintRun) => ({
  id: r.id,
  customerId: r.customerId,
  sampleId: r.sampleId ?? undefined,
  sampleName: r.sampleName,
  labelCount: r.labelCount,
  createdAt: r.createdAt.toISOString(),
});
