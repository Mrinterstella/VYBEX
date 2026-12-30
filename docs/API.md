# VYBEX API Reference

All API endpoints live under `src/app/api/`, validate inputs with Zod, and return structured JSON (`{ ok: boolean, data?: ..., error?: string }`).

## Public Storefront Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check (database connectivity & environment readiness). |
| `GET` | `/api/catalog` | Active products, colors, fits, sizes, size measurements, designs, and public business/production limits. |
| `GET` | `/api/designs` | Search/filter active built-in design library assets. |
| `GET` | `/api/cart` | Read current cookie-backed cart (`vybex_cart_sid`). |
| `POST` | `/api/cart` | Add a customized or standard T-shirt item to cart. |
| `PATCH` | `/api/cart` | Update item quantity (`itemId`, `quantity`). |
| `DELETE` | `/api/cart` | Remove a cart item (`?itemId=...`) or clear cart. |
| `POST` | `/api/uploads/artwork` | Validate and store customer artwork in private storage; returns `uploadId`, image dimensions, alpha/opacity check, and preview URL. |
| `GET` | `/api/uploads/preview/[id]` | Serves uploaded preview strictly to the matching cart session or an authenticated admin. |
| `POST` | `/api/orders` | Validates cart, creates `Order`, `OrderItem`s, `ProductionJob`s, `OrderStatusHistory`, clears cart, and returns unique `reference` + WhatsApp link. |
| `GET` | `/api/orders/track?reference=...&phone=...` | Public order tracking returning status timeline, items, and production QC stage without exposing private internal files. |
| `POST` | `/api/enquiries` | Persists Bulk Order or General Contact enquiries into `CustomerEnquiry`. |

## Admin Authentication & Protected Endpoints

All `/api/admin/*` routes (except `/api/admin/auth/login` and `/api/admin/auth/logout`) require a valid HTTP-only `vybex_admin_session` JWT cookie.

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST` | `/api/admin/auth/login` | Verify email/password with `scrypt`, issue signed HTTP-only JWT cookie. |
| `POST` | `/api/admin/auth/logout` | Clear admin session cookie. |
| `GET` | `/api/admin/auth/me` | Return authenticated admin user profile & role. |
| `GET` | `/api/admin/orders` | Search & filter orders by reference, status, customer, or date. |
| `GET` / `PATCH` | `/api/admin/orders/[id]` | Fetch full order details, update status with audit note, confirm final pricing/shipping/payment status. |
| `GET` / `PATCH` | `/api/admin/enquiries` | List and update customer/bulk enquiries (`NEW`, `IN_REVIEW`, `QUOTED`, `CLOSED`). |
| `GET` / `POST` / `PATCH` | `/api/admin/products` | Manage products, colors, fits, sizes, variant pricing/stock, and `SizeMeasurement` rows. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/admin/designs` | Upload, update, toggle, or archive built-in design library assets. |
| `GET` / `PATCH` | `/api/admin/production` | List PII-minimal DTF production jobs, Kanban cards, stage configs, operators, update QC approval (with no-op guard), and run roll gang-sheet calculations once roll width is configured. |
| `GET` / `PATCH` | `/api/admin/production/kanban` | PII-minimal Kanban board read and drag-drop stage transition update enforcing allowed stage transitions (`409` on invalid moves). |
| `GET` / `PATCH` | `/api/admin/production/stages` | Read and update production stage definitions (label, description, WIP limit, SLA hours, enabled) and `ProductionSetting` roll width/safe margin/heat-press notes. |
| `GET` / `PATCH` | `/api/admin/production/orders/[orderId]` | PII-minimal order production detail view, workflow metadata updates (guards unchanged production method logs and preserves inactive operator assignments unless explicitly changed/cleared), and audit timeline. |
| `POST` | `/api/admin/production/[jobId]/export` | Generate transparent RGBA PNG production artwork at configured target DPI (`sharp`) and verify against `dtfRollWidthCm`. |
| `GET` | `/api/admin/files/[kind]/[id]` | Role-authorized streaming download for private customer uploads (`original`) and generated DTF production PNGs (`production`). |
| `GET` | `/api/admin/reports` | Aggregated revenue/enquiry metrics, status counts, popular fits/colors/sizes, roll usage, and CSV export (`?format=csv`). |
| `GET` / `PATCH` | `/api/admin/settings` | Read and update `BusinessSetting` and `ProductionSetting`. |
