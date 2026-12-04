# VYBEX — Custom Streetwear & Roll-Based DTF T-Shirt Printing Platform

VYBEX is a full-stack e-commerce, interactive T-shirt customizer, WhatsApp order enquiry, and roll-based DTF production management platform built with **Next.js 15 (App Router, TypeScript)**, **Prisma ORM**, **Tailwind CSS**, and **Sharp**.

> **Important Build / Setup Note:**
> Project source files, database schema, API routes, storefront pages, customizer, admin dashboard, tests, and documentation were authored directly. Because shell execution was blocked in the authoring session (`run_command: Access is denied`), `npm install`, Prisma database migration/seeding, build compilation, and test execution still need to be run once terminal access is available.

---

## Key Capabilities

- **Editorial Streetwear Storefront (18 Public Routes):** Homepage, Shop, Product Listing, Product Details, Interactive Customizer, Cart, WhatsApp Checkout & Confirmation, Size Guide, How It Works, FAQ, Bulk Orders, About Us, Contact, Order Tracking, Privacy Policy, Terms & Conditions, Refund Policy, and Shipping Policy.
- **Interactive Front & Back T-Shirt Customizer:**
  - Black & White garments, Regular & Oversized fit silhouettes, Sizes `S` through `XXL`.
  - Independent **Front** and **Back** canvas layers: built-in design library, private customer artwork uploads (`PNG`, `JPG`, `WebP`, `SVG`), and custom text layers.
  - Drag-to-move, resize, rotate, numeric physical dimension controls (`cm` / `in`), and print-area guides.
  - Real-time DPI/resolution warnings, pixel alpha transparency checks, garment contrast checks, and mandatory commercial-rights declaration.
- **Roll-Based DTF Production Engine:**
  - Roll width (`dtfRollWidthCm`), roll margins, max platen dimensions, and target DPI are **fully configurable in Admin** (never locked to A3).
  - Customer previews remain separate from original uploads and server-generated transparent RGBA production PNGs.
  - Admin Quality Check (QC) workflow, private file streaming (`/api/admin/files/[id]`), and DTF Roll Gang-Sheet layout estimator.
- **WhatsApp Order Enquiry & 6-Stage Fulfillment:**
  - Persistent cart and orders (`RECEIVED` -> `CONFIRMED` -> `PRINTING` -> `READY` -> `SHIPPED` -> `DELIVERED`).
  - Unique `VYBEX-YYYYMMDD-XXXX` order references and dynamic `wa.me` enquiry summary generation using admin-configured WhatsApp contact number.
- **Configurable Unknowns (No Hardcoded Guesswork):**
  - Fabric GSM, cotton composition %, actual garment measurements, DTF roll width, selling prices, production costs, shipping rates, business contact info, WhatsApp number, and heat-press SOP notes are all marked as configurable placeholders and editable in `/admin/settings` and `/admin/products`.

---

## Local Setup Instructions

1. **Prerequisites:** Node.js `>= 20.0.0` and `npm`.
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Configure environment variables:**
   Copy `.env.example` to `.env` and set a strong `AUTH_SECRET` and seed admin password:
   ```bash
   cp .env.example .env
   ```
4. **Initialize and seed the database:**
   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   npm run db:seed
   ```
5. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` for the storefront and `http://localhost:3000/admin/login` for the Admin Dashboard.

---

## Testing & Verification Commands

```bash
npm run typecheck    # TypeScript static verification
npm run lint         # Next.js / ESLint checks
npm test             # Vitest unit & service tests
npm run test:e2e     # Playwright end-to-end tests (requires dev/prod server)
npm run build        # Production Next.js bundle verification
```

---

## Documentation Index

- [PHASE_PROMPTS.md](./PHASE_PROMPTS.md) — Phase 0–10 execution status and phase notes
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — System design, security boundaries, and stack rationale
- [docs/DATABASE.md](./docs/DATABASE.md) — Prisma schema, entity relationships, migrations, and backups
- [docs/API.md](./docs/API.md) — Storefront, upload, order, tracking, and admin API endpoints
- [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) — Production build, HTTPS reverse proxy, PostgreSQL migration, and backups
- [docs/PROGRESS_REPORT.md](./docs/PROGRESS_REPORT.md) — Detailed implementation log and pending verification items
