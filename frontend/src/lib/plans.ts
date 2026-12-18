// Subscription plans shown on the Billing page. Prices are in NPR.
// Change here — the backend accepts any amount/planMonths combination.
export interface Plan { id: string; name: string; months: number; amount: number; tagline: string; popular?: boolean }

export const PLANS: Plan[] = [
  { id: 'monthly', name: 'Monthly', months: 1, amount: 999, tagline: 'Try it out, cancel anytime' },
  { id: 'quarterly', name: 'Quarterly', months: 3, amount: 2699, tagline: 'Save 10% vs monthly', popular: true },
  { id: 'yearly', name: 'Yearly', months: 12, amount: 9599, tagline: 'Best value — 2 months free' },
];

export const PLAN_FEATURES = [
  'Unlimited print runs',
  'Excel / CSV bulk printing',
  'Barcodes & QR codes',
  'Custom paper & label sizes',
];
