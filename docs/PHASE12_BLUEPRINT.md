# VYBEX — Phase 12 Architecture & Redesign Blueprint

**Phase:** Phase 12 — Master Visual & Interaction Redesign  
**Repository:** `Mrinterstella/VYBEX` (`main`)  
**Previous Verified Checkpoint (Phase 11):** `e501c759741c56cf6c338e1f880e370ec98c73fc`  
**Status:** Active Implementation Blueprint (Pre-Final Master Acceptance Audit)

---

## 1. Complete Application Inventory

### 1.1 Customer-Facing Routes (`src/app/**`)
| Route | File | Purpose & Core Controls | Connected APIs / Stores |
|---|---|---|---|
| `/` | `src/app/page.tsx` | Editorial / Cinematic homepage driven by Website Design Studio published sections (`StudioSectionRenderer`), hero CTA, featured garments, craftsmanship & process | `getPublishedWebsiteConfig`, catalog |
| `/shop` | `src/app/shop/page.tsx` | Full catalog grid, category/fit filters, fixed standard tees notice, bulk 10-shirt minimum guidance | `/api/catalog` |
| `/products` | `src/app/products/page.tsx` | Product directory | `/api/catalog` |
| `/products/[slug]` | `src/app/products/[slug]/page.tsx` | Product detail view, colour/fit/size selectors, add-to-bag, verified reviews (`ProductReviewsSection`) | `/api/catalog`, `/api/products/[slug]/reviews`, `/api/reviews/[reviewId]/*` |
| `/collections` | `src/app/collections/page.tsx` | Curated collections showcase with horizontal track | `/api/catalog` |
| `/preset-designs` | `src/app/preset-designs/page.tsx` | Preset streetwear gallery (`PresetDesignsClient`), StarBorder actions (`#FF9FFC` restricted) | `/api/presets/[slug]`, `/api/designs` |
| `/customizer` | `src/app/customizer/page.tsx` | Flagship 3D Studio (`CustomizerCanvas`, `Continuous3DStudioGarment`, `FontMenu`, `ThicknessControl`) — front/back workflow, upload, stickers, text, layers, undo/redo, DPI checks | `/api/catalog`, `/api/designs`, `/api/designs/saved`, `/api/uploads/artwork`, `/api/cart` |
| `/my-closet` | `src/app/my-closet/page.tsx` | Personal Closet workbench (`PersonalClosetWorkbench`), liked presets, drafts & completed designs | `/api/designs/saved`, `closetStore` |
| `/my-designs` | `src/app/my-designs/page.tsx` | Saved designs archive | `/api/designs/saved` |
| `/compare` | `src/app/compare/page.tsx` | Side-by-side design comparison (`CompareDesignsClient`) | `/api/designs/saved` |
| `/showroom` | `src/app/showroom/page.tsx` | Interactive 3D showroom | `RealisticTeeStudio`, `ThreeTShirtViewer` |
| `/bulk-orders` | `src/app/bulk-orders/page.tsx` | Smart Bulk Quote Calculator (`BulkQuoteCalculator`, min 10 shirts total, mixed colours/fits) | `/api/bulk-quotes/config`, `/availability`, `/calculate`, `/submit` |
| `/cart` | `src/app/cart/page.tsx` | Shopping bag with front/back print badges, quantity steppers, 3D carousel (`Cart3DCarousel`) | `/api/cart`, `CartProvider` |
| `/checkout` | `src/app/checkout/page.tsx` | Order submission & WhatsApp manual confirmation handoff (no payment gateway) | `/api/orders` |
| `/review-order` | `src/app/review-order/page.tsx` | Pre-submit order review & print confirmation | `/api/orders` |
| `/track-order` | `src/app/track-order/page.tsx` | Live Order Journey status lookup | `/api/orders/track` |
| `/share/[token]` | `src/app/share/[token]/page.tsx` | Shared read-only 3D garment preview (`SharedPreviewClient`) | `/api/designs/share/[token]` |
| `/account` | `src/app/account/page.tsx` | Customer sign-in/profile/orders/saved designs (`CustomerAccountClient`, `MemberAvatar`) | `/api/customer/auth/*`, `/api/customer/dashboard`, `/api/customer/profile` |
| `/support` | `src/app/support/page.tsx` | Support centre & ticket creation (`SupportCentreClient`) | `/api/support` |
| `/about`, `/contact`, `/faq`, `/size-guide` | `src/app/*/page.tsx` | Brand narrative, enquiry form (`EnquiryForm`), FAQs (10-shirt min), fit measurement tables | `/api/enquiries` |
| `/privacy-policy`, `/terms`, `/shipping-policy`, `/refund-policy` | `src/app/*/page.tsx` | Legal & fulfillment policies | Static content |
| Error boundaries | `src/app/error.tsx`, `src/app/not-found.tsx` | Recovery & 404 navigation | Client router |

### 1.2 Admin Routes (`src/app/admin/**`)
All admin pages (except `/admin/login`) are wrapped in `AdminChrome` and enforce server-side session/RBAC verification.
- `/admin/login` — Authenticated staff sign-in (`/api/admin/auth/login`)
- `/admin` — Admin entry / redirect
- `/admin/orders` & `/admin/orders/[id]` — Order workflow & WhatsApp confirmation (`/api/admin/orders/*`)
- `/admin/inventory` — Stock levels, movements & purchases (`/api/admin/inventory/*`)
- `/admin/quotes` — Bulk quote pipeline (`/api/admin/quotes`)
- `/admin/customers` — Customer profiles, review moderation & support tickets (`/api/admin/customers`, `/reviews`, `/support`)
- `/admin/enquiries` — General & bulk enquiries (`/api/admin/enquiries`)
- `/admin/products` — Product catalog, variants & sizing (`/api/admin/products`)
- `/admin/designs` — Design library & saved assets (`/api/admin/designs/*`)
- `/admin/production` & `/admin/production/[orderId]` — 7-stage DTF Kanban board & roll batch export (`/api/admin/production/*`)
- `/admin/reports` — Business Intelligence charts & revenue metrics (`/api/admin/analytics`, `/reports`)
- `/admin/ai-agent` — Admin-only AI operational assistant (`/api/admin/ai/*`)
- `/admin/website-studio` — Website Design Studio draft/publish/restore (`/api/admin/website-studio/*`)
- `/admin/settings` — Store, currency, WhatsApp & DTF roll configuration (`/api/admin/settings`)

### 1.3 Key Interactive Components Audited
- **Navigation & Chrome:** `Navbar.tsx`, `Footer.tsx`, `AdminChrome.tsx`, `CartBagDrawer.tsx`, `StudioAnnouncementBar.tsx`.
- **Theme System:** `ThemeProvider.tsx`, `AnimatedThemeToggler.tsx` → upgraded with **`HangingLampThemeToggle.tsx`** (`Light` / `Dark` / `System`).
- **3D Studio & Viewers:** `CustomizerCanvas.tsx`, `Continuous3DStudioGarment.tsx`, `Continuous3DStudioStage.tsx`, `ThreeTShirtViewer.tsx`, `TShirtModel.ts`, `RealisticTeeStudio.tsx`.
- **Closet & Discovery:** `VybexCloset.tsx`, `PersonalClosetWorkbench.tsx`, `ProductCard.tsx`, `ProductDetailClient.tsx`, `PresetDesignsClient.tsx`, `VybexDesignGallery.tsx`, `HomeHero3D.tsx`, `Showroom3DSection.tsx`.
- **Interactive Primitives:** `StarBorder.jsx`, `StarBorder.css`, `GlobalStarBorderEffect.tsx`, `GlideSelect.jsx`, `GlideSelect.css`, `FontMenu.tsx`, `ThicknessControl.tsx`, `JellyRadio.jsx`.

---

## 2. Root-Cause Findings Resolved in Phase 12

1. **Missing Hanging Lamp & Pull-Cord Toggle:** Built `HangingLampThemeToggle.tsx` with physical pendant lamp SVG, damped spring pull-cord interaction, keyboard accessibility, and **Light / Dark / System** mode switcher persisted in `localStorage` (`vybex_theme_mode` + synced `vybex_theme`) with live `prefers-color-scheme` listening. Mounted on both storefront (`Navbar.tsx`) and admin (`AdminChrome.tsx` via `AnimatedThemeToggler.tsx` delegation so zero regression tests break).
2. **Legacy Theme Leaks (`bg-obsidian`, `bg-acid-lime`, `#C8FF00`, `Space Grotesk`, `Sparkles`):** Systematic migration of storefront, closet, home, cart, checkout, policy, error, and admin pages to semantic Atelier tokens (`vx-*`) supporting both **Premium Editorial Atelier** (Light) and **Cinematic Digital Atelier** (Dark).
3. **StarBorder Glow Alignment & Sizing:**
   - Updated `StarBorder.jsx` to measure the exact border-box dimensions via `getBoundingClientRect()` (instead of integer `clientWidth`/`clientHeight` which excluded borders) and align canvas stroke cleanly inside the radius.
   - Updated `GlobalStarBorderEffect.tsx` to skip `role="tab"`, `.no-pill`, `[data-no-star-border="true"]`, and small swatch buttons (`< 34px` / `< 26px`), read accurate border-radius, and render cleanly without distorting tabs or hovering garment slots.
4. **Rectangular Selection Lighting on Garments:**
   - In `VybexCloset.tsx`, each hanging T-shirt slot is a `<button>` — `GlobalStarBorderEffect` previously drew a rectangular shining pink frame around the entire slot. Added `data-no-star-border="true"` and replaced it with a subtle contour `drop-shadow` following the actual SVG T-shirt silhouette.
   - In `Continuous3DStudioGarment.tsx`, tightened the sticker drag/gizmo overlays with crisp theme-aware accents (removed raw `#7FD1C2` mismatch).
5. **Sticker Flickering in 3D Customizer:**
   - Increased `TEE_PRINT_Z_OFFSET` (`0.008` → `0.016`) and decal `polygonOffset` (`-2` → `-4`) in `TShirtModel.ts` and `Continuous3DStudioGarment.tsx` to eliminate grazing-angle z-fighting shimmer.
   - Replaced fallback font `"Space Grotesk"` with `"DM Sans"` and replaced neon `#C8FF00` print guides with Atelier champagne gold (`rgba(212, 180, 117, 0.85)`).
6. **Font Dropdown & Color Popover Clipping:**
   - Converted `GlideSelect.jsx` menu from inline `position: absolute` (which got clipped by `overflow-y: auto` in `CustomizerCanvas.tsx`'s right panel) to a `createPortal(..., document.body)` with `position: fixed`, viewport-clamped left/top coordinates, auto-flip above/below, and resize/scroll repositioning.
   - Updated `FontMenu.tsx` to use semantic Atelier theme colors instead of hardcoded `#16161b`/`#2c2c35`.
   - Upgraded `CustomizerCanvas.tsx` color popover positioning to clamp cleanly against real measured popover height and viewport bounds.
7. **Editor Tabs & Removed Controls Hygiene:**
   - Ensured `CustomizerCanvas.tsx` editor tabs strictly carry sharp non-pill geometry and Atelier tokens with zero `Sparkles` icon.
   - Removed stale `L SLEEVE` / `R SLEEVE` badges from `/cart` view so only the active Front / Back print workflow is presented.

---

## 3. Protected Invariants Verified

- **Black T-shirt stage:** `#FFFFED` background / `#E4E4C7` border (`vx-stage-black`).
- **White T-shirt stage:** `#0F1E3D` background / `#1E3A6D` border (`vx-stage-white`).
- **Wooden Closet:** `"The Wooden Closet"` heading `#FF0000`, selection graphic `#3B82F6`.
- **StarBorder:** `#FF9FFC` strictly restricted to `StarBorder.jsx`, `StarBorder.css`, `GlobalStarBorderEffect.tsx`, and `PresetDesignsClient.tsx` props.
- **Navbar:** Zero Sign Up button (and zero `"sign up"` text in `Navbar.tsx`).
- **Rejected green/Pistachio `#DDEBB0`:** Zero occurrence in `src/app/globals.css`.
- **Business Rules:** `CUSTOM_BULK_MIN_SHIRTS = 10` total across mixed colours/sizes; standard tees fixed/non-customizable; manual WhatsApp confirmation (no payment gateway).
- **Security & RBAC:** Zero backend API contract, DB schema, or auth/RBAC loosening.
