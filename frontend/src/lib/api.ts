// Every backend call lives here. The token is persisted in localStorage and
// sent as a Bearer header. A 401 fires the 'pm:unauthorized' event, which the
// auth provider listens to and uses to sign the user out.
import type {
  Admin, AdminDashboard, AuthResponse, Customer, Device, GeneratedSample, Payment,
  PaymentMethod, PaymentStatus, PaperSize, PrintRun, Role, Sample, SampleInput, Settings,
  SubscriptionStatus,
} from './types';

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const TOKEN_KEY = 'pm_token';
const DEVICE_KEY = 'pm_device';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Stable random id per browser — the backend uses it to enforce maxDevices. */
export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/-/g, '');
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  const token = tokenStore.get();
  if (token) headers.authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is the backend running?');
  }

  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }

  if (!res.ok) {
    let msg: string = data?.error || data?.message || `Request failed (${res.status})`;
    // Zod validation errors: surface the first field message.
    const fe = data?.issues?.fieldErrors ?? data?.details?.fieldErrors;
    if (fe && typeof fe === 'object') {
      const first = Object.values(fe).flat()[0];
      if (typeof first === 'string') msg = first;
    }
    const formErr = data?.issues?.formErrors?.[0];
    if (msg === 'Validation failed' && typeof formErr === 'string') msg = formErr;
    if (res.status === 401 && token) window.dispatchEvent(new CustomEvent('pm:unauthorized', { detail: msg }));
    throw new ApiError(res.status, msg, data?.details);
  }
  return data as T;
}

const get = <T,>(p: string) => request<T>('GET', p);
const post = <T,>(p: string, b?: unknown) => request<T>('POST', p, b ?? {});
const put = <T,>(p: string, b: unknown) => request<T>('PUT', p, b);
const del = <T,>(p: string) => request<T>('DELETE', p);

export const api = {
  health: () => get<{ ok: boolean; time: string }>('/health'),

  auth: {
    login: (email: string, password: string) =>
      post<AuthResponse>('/api/auth/login', { email, password, deviceId: getDeviceId() }),
    adminLogin: (email: string, password: string) =>
      post<AuthResponse>('/api/auth/admin/login', { email, password }),
    signup: (b: { name: string; email: string; password: string; phone: string; organization?: string }) =>
      post<AuthResponse>('/api/auth/signup', { ...b, deviceId: getDeviceId() }),
    me: () => get<{ role: Role; user: Customer | Admin }>('/api/auth/me'),
    logout: () => post<{ ok: true }>('/api/auth/logout'),
  },

  samples: {
    list: (customerId?: string) =>
      get<Sample[]>(`/api/samples${customerId ? `?customerId=${encodeURIComponent(customerId)}` : ''}`),
    get: (id: string) => get<Sample>(`/api/samples/${id}`),
    create: (b: SampleInput, customerId?: string) =>
      post<Sample>(`/api/samples${customerId ? `?customerId=${encodeURIComponent(customerId)}` : ''}`, b),
    update: (id: string, b: SampleInput) => put<Sample>(`/api/samples/${id}`, b),
    remove: (id: string) => del<{ ok: true }>(`/api/samples/${id}`),
  },

  prints: {
    list: () => get<PrintRun[]>('/api/prints'),
    record: (b: { sampleId?: string; sampleName: string; labelCount: number }) =>
      post<{ run: PrintRun; user: Customer }>('/api/prints', b),
  },

  payments: {
    list: () => get<Payment[]>('/api/payments'),
    create: (b: { amount: number; method: PaymentMethod; planMonths: number }) => post<Payment>('/api/payments', b),
  },

  settings: {
    get: () => get<Settings>('/api/settings'),
    update: (b: Settings) => put<Settings>('/api/settings', b),
    paperSizes: () => get<PaperSize[]>('/api/settings/paper-sizes'),
    createPaperSize: (b: Omit<PaperSize, 'id'>) => post<PaperSize>('/api/settings/paper-sizes', b),
    updatePaperSize: (id: string, b: Omit<PaperSize, 'id'>) => put<PaperSize>(`/api/settings/paper-sizes/${id}`, b),
    removePaperSize: (id: string) => del<{ ok: true }>(`/api/settings/paper-sizes/${id}`),
  },

  admin: {
    dashboard: () => get<AdminDashboard>('/api/admin/dashboard'),
    customers: () => get<Customer[]>('/api/admin/customers'),
    createCustomer: (b: { name: string; email: string; password: string; organization?: string; phone?: string }) =>
      post<Customer>('/api/admin/customers', b),
    updateCustomer: (id: string, b: Partial<Pick<Customer, 'name' | 'maxSamples' | 'maxDevices'>> & { organization?: string | null; phone?: string | null }) =>
      put<Customer>(`/api/admin/customers/${id}`, b),
    deleteCustomer: (id: string) => del<{ ok: true }>(`/api/admin/customers/${id}`),
    setSubscription: (id: string, status: SubscriptionStatus, until?: string | null) =>
      put<Customer>(`/api/admin/customers/${id}/subscription`, { status, until }),
    resetCustomerPassword: (id: string, password: string) =>
      post<{ ok: true }>(`/api/admin/customers/${id}/reset-password`, { password }),
    devices: (id: string) => get<Device[]>(`/api/admin/customers/${id}/devices`),
    revokeDevice: (cid: string, did: string) => del<{ ok: true }>(`/api/admin/customers/${cid}/devices/${did}`),
    payments: () => get<Payment[]>('/api/admin/payments'),
    setPaymentStatus: (id: string, status: PaymentStatus) => put<Payment>(`/api/admin/payments/${id}`, { status }),
    prints: (limit = 500) => get<PrintRun[]>(`/api/admin/prints?limit=${limit}`),
    admins: () => get<Admin[]>('/api/admin/admins'),
    createAdmin: (b: { name: string; email: string; password: string }) => post<Admin>('/api/admin/admins', b),
    deleteAdmin: (id: string) => del<{ ok: true }>(`/api/admin/admins/${id}`),
    resetAdminPassword: (id: string, password: string) =>
      post<{ ok: true }>(`/api/admin/admins/${id}/reset-password`, { password }),
    generateFromImage: (imageBase64: string, mimeType: string) =>
      post<GeneratedSample>('/api/admin/samples/generate-from-image', { imageBase64, mimeType }),
  },
};
