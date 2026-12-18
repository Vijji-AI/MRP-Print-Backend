// Mirrors backend/src/lib/dto.ts one-to-one.

export type Role = 'customer' | 'admin';
export type SubscriptionStatus = 'inactive' | 'active' | 'expired';
export type PaymentStatus = 'pending' | 'verified' | 'rejected';
export type PaymentMethod = 'khalti' | 'esewa';

export interface Customer {
  id: string;
  name: string;
  email: string;
  organization?: string;
  phone?: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionUntil?: string;
  totalPrints: number;
  maxSamples: number;
  maxDevices: number;
  createdAt: string;
}

export interface Admin {
  id: string;
  name: string;
  email: string;
  isSuperAdmin: boolean;
}

export type FieldKind = 'text' | 'product' | 'mrp' | 'sku' | 'barcode' | 'qrcode' | 'date' | 'custom';
export type Align = 'left' | 'center' | 'right';

export interface SampleField {
  id: string;
  kind: FieldKind;
  label: string;
  staticValue?: string;
  columnKey?: string;
  fontSize?: number;
  bold?: boolean;
  align?: Align;
}

export interface Sample {
  id: string;
  customerId: string;
  name: string;
  description?: string;
  width: number;
  height: number;
  fields: SampleField[];
  createdAt: string;
  updatedAt: string;
}

export type SampleInput = Pick<Sample, 'name' | 'width' | 'height' | 'fields'> & { description?: string | null };

export interface Payment {
  id: string;
  customerId: string;
  customerName: string;
  amount: number;
  method: PaymentMethod;
  txnRef: string;
  status: PaymentStatus;
  planMonths: number;
  createdAt: string;
  verifiedAt?: string;
}

export interface Settings {
  paperSize: string;
  printer: string;
  copies: number;
}

export interface PaperSize {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  isLabel: boolean;
  createdAt?: string;
  updatedAt?: string;
  builtin?: boolean;
}

export interface PrintRun {
  id: string;
  customerId: string;
  sampleId?: string;
  sampleName: string;
  labelCount: number;
  createdAt: string;
  customerName?: string;
  customerEmail?: string;
}

export interface Device {
  id: string;
  deviceId: string;
  userAgent?: string;
  lastSeenAt: string;
  createdAt: string;
}

export interface AdminDashboard {
  counts: { customers: number; samples: number; pendingPayments: number; verifiedPayments: number };
  revenue: number;
  totalPrints: number;
  recentPayments: Payment[];
  topCustomers: Customer[];
  recentPrintRuns: PrintRun[];
}

export interface AuthResponse {
  token: string;
  role: Role;
  user: Customer | Admin;
}

export type GeneratedSample = Omit<SampleInput, 'fields'> & { fields: Omit<SampleField, 'id'>[] };
