# VYBEX System Architecture

## 1. Technology Stack & Rationale

| Layer | Selection | Why Selected |
| :--- | :--- | :--- |
| **Framework** | Next.js 15 (App Router, TypeScript) | Unified full-stack React SSR/SSG storefront, API routes, middleware auth, dynamic SEO metadata, and zero separate CORS microservice overhead. |
| **Styling** | Tailwind CSS + Custom Design Tokens | Enforces the Obsidian Black (`#0A0A0A`), Off-White (`#F5F4F0`), and restrained Acid Lime (`#C8FF00`) editorial streetwear aesthetic consistently across all 18 public pages and `/admin`. |
| **Database & ORM** | Prisma ORM + SQLite (dev) / PostgreSQL (prod) | Type-safe queries, transactional order creation (`$transaction`), declarative schema migrations, and zero Windows C++ native build friction (unlike `better-sqlite3`). |
| **Image & DTF Processing** | Sharp (`0.33.x`) + HTML5 Canvas | Prebuilt Windows/Linux binaries. Client Canvas gives 60fps interactive drag/scale/rotate + pixel contrast/alpha checks; server Sharp verifies headers, preserves originals, and renders exact transparent 300-DPI RGBA production PNGs. |
| **Validation** | Zod (`3.24.x`) | Strict schema validation at every API boundary (cart, checkout, uploads, admin CRUD, settings). |
| **Auth & Security** | Node `crypto.scrypt` + `jose` JWT (HTTP-only cookies) | Zero native C++ dependency password hashing (`scrypt` + `timingSafeEqual`), WebCrypto HS256 signed cookies, RBAC middleware, private non-`public/` file streaming. |

---

## 2. Security & File Separation Model

1. **Public vs. Private Storage:**
   - Public built-in designs live in `/public/designs/` or are served via public catalog metadata.
   - **Customer uploaded artwork** (`storage/private/uploads/`) and **DTF production print files** (`storage/private/production/`) are **never** stored inside `/public`.
   - Private files are served **only** through authenticated `/api/admin/files/[fileId]` (or owner-scoped session preview `/api/uploads/preview/[fileId]` matching the uploader's HTTP-only cart session cookie) with `path.resolve` directory confinement and `X-Content-Type-Options: nosniff`.
2. **Upload Sanitization & Verification:**
   - Validates actual file magic bytes (`PNG`, `JPEG`, `WebP`, `SVG`), enforces max size (`MAX_UPLOAD_MB`), strips/blocks active `<script>`/`on*=` attributes in uploaded SVGs, and logs rejections.
3. **Admin Authorization:**
   - `/admin/*` (except `/admin/login`) and `/api/admin/*` validate the `vybex_admin_session` HTTP-only cookie and enforce role checks (`SUPER_ADMIN`, `ADMIN`, `PRODUCTION_MANAGER`).
4. **Secrets Management:**
   - No hardcoded passwords or API keys in source code. All secrets reside in `.env` (documented in `.env.example`).

---

## 3. Customizer & DTF Roll Pipeline

```
Customer Upload / Library Selection
   │
   ├──► Original Upload preserved untouched (storage/private/uploads/<uuid>.<ext>)
   ├──► Customer Preview Snapshot (lightweight display preview stored separately)
   └──► CartItem -> OrderItem -> ProductionJob
           │
           ├──► QC Metrics (Effective DPI, Alpha Check, Contrast, Rights Declared)
           ├──► Admin Artwork Review (PENDING_REVIEW -> APPROVED / NEEDS_REVISION)
           └──► Server Sharp Export -> Transparent RGBA PNG @ targetDpi
                   (Sized to physicalWidthInches * targetDpi x physicalHeightInches * targetDpi)
                   Validated against configurable dtfRollWidthCm (not hardcoded to A3)
```
