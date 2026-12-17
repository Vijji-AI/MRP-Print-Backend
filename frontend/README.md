# PrintMRP — Frontend

React 18 + Vite + TypeScript. Talks to the Express API in the repo root through
`/api` (proxied in dev, so no CORS setup is needed).

## Run locally

You need Node 20+ and the backend running on `http://localhost:4000`
(see the root README — `npm run dev` in the repo root).

```bash
cd frontend
npm install
npm run dev            # → http://localhost:5173
```

- **Customer**: click *Create an account* on the sign-in page.
- **Admin**: http://localhost:5173/admin/login with the `SEED_ADMIN_*`
  credentials from the backend `.env` (default `admin@printmrp.app` / `admin123`).

Backend on another host/port? Create `frontend/.env.local`:

```
VITE_API_PROXY=http://192.168.1.20:4000
```

Other scripts: `npm run build` (typecheck + production build to `dist/`),
`npm run preview` (serve the build on :4173, still proxying `/api`),
`npm run lint` (typecheck only).

## What's in it

**Customer — label studio** (`/app`)
| Page | What it does |
| --- | --- |
| Dashboard | Labels printed, 14-day chart, design quota, subscription status, onboarding checklist |
| Label designs | Grid of designs with live previews; duplicate, delete, quota bar |
| Designer | Size presets / custom mm, 8 field types (product, MRP, SKU, date, barcode, QR, static text, custom column), drag-to-reorder, font/bold/alignment, zoom, live preview with test data, Ctrl+S, unsaved-changes guard |
| Print labels | 4-step wizard: design → data (upload .xlsx/.csv, paste from Excel, or type rows) → review (auto column matching, per-row include/exclude, qty column) → print (paper size, copies, preview, exact-mm pages). Asks to record the run after the print dialog |
| Print history | Filter by range, chart, Excel export, reprint |
| Billing | Plans, Khalti/eSewa checkout (mock), receipts with status |
| Settings | Print defaults, custom paper sizes, account info, theme |

**Admin console** (`/admin`)
| Page | What it does |
| --- | --- |
| Overview | Revenue, customers, labels, 30-day print volume, expiring subscriptions, pending-payment alert |
| Customers | Search/filter/sort, export, add customer |
| Customer detail | Subscription (quick +1/3/6/12 mo), limits, edit, reset password, designs, payments, prints, devices (sign out) |
| Payments | Verify / reject / undo, totals by status, export |
| Label designs | All customers' designs, create on behalf, **generate from a label photo (AI)** |
| Print activity | Cross-customer runs, chart, export |
| Admin users | Add/remove admins; super admin resets passwords |

Everywhere: command palette (**Ctrl/⌘ K**), light/dark theme, responsive down
to phone width, toasts, confirm dialogs.

## Printing notes

- Label rolls (thermal printers): each label is its own `@page` sized to the
  design in mm. In the print dialog choose margins **None**, scale **100%**.
- Sheets (A4/Letter): labels tile in a grid with 8 mm margins.
- Barcodes are CODE128; QR codes accept any text/URL.

## Project layout

```
src/
  lib/          api.ts (every endpoint), auth.tsx, types.ts (mirror backend DTOs),
                fields.ts (label field logic), excel.ts, paper.ts, plans.ts, format.ts
  components/   ui.tsx (buttons, modal, toasts, confirm…), Layout.tsx (sidebar nav),
                LabelPreview.tsx (mm-accurate renderer), PrintSheet.tsx, CommandPalette.tsx
  pages/        auth/, customer/, admin/, SampleEditor.tsx (shared)
  styles.css    design tokens + components (light/dark), print CSS
```

## Extending

- **New page**: add an entry in `NAV` in `components/Layout.tsx` and a `<Route>`
  in `App.tsx`. Items marked `soon: true` show as roadmap placeholders
  (Product catalog, Template gallery, Team members, Plans & pricing,
  Integrations) — flip the flag when the page ships.
- **Plan prices**: `src/lib/plans.ts`.
- **Built-in paper sizes / label presets**: `src/lib/paper.ts`.
- **Real Khalti / eSewa**: replace the mock in `pages/customer/Billing.tsx`
  `pay()` with the gateway redirect; the backend payment record stays the same.

## Deploy (later)

`frontend/Dockerfile` builds the static app and serves it with nginx
(`nginx.conf` proxies `/api` to a service named `backend:4000`).
