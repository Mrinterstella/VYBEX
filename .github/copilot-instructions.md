# GitHub Copilot Instructions — VYBEX

VYBEX is a Next.js 15 App Router + TypeScript + Prisma + Tailwind CSS + Three.js e-commerce and custom DTF T-shirt design studio.

## Stack & Key Commands
- Framework: Next.js `15.1.6` (App Router, `src/` directory), React `19`
- Database: Prisma (`prisma/schema.prisma`) with SQLite (`prisma/dev.db`) for local development
- 3D Studio: Three.js (`src/components/three/Continuous3DStudioGarment.tsx`) with 2D/SVG fallback (`src/components/garment/RealisticTeeStudio.tsx`)
- Verification commands:
  - Typecheck: `npm run typecheck`
  - Unit tests (Vitest): `npm test`
  - Lint: `npm run lint`
  - Production build: `npm run build`

## Project Conventions & Guardrails
- Never invent or hardcode real prices, fabric GSM specs, garment measurements, WhatsApp numbers, DTF roll dimensions, or heat-press settings — read them from `BusinessSetting` / `ProductionSetting` configured in Admin.
- Never commit `.env`, `.env.local`, database files (`prisma/*.db`), or `storage/private/` uploads.
- Keep `wood-*` / wardrobe brown colors strictly limited to the wardrobe components (`WoodenWardrobeEntrance.tsx`, `VybexCloset.tsx`, `PersonalClosetWorkbench.tsx`); use the site Tailwind palette (`obsidian`, `charcoal`, `graphite`, `pearl`, `off-white`, `bone`, `platinum`, `chrome`, `steel`, `ash`, `acid-lime`, `border-light`, `border-dark`) everywhere else.
- Keep Edge middleware (`src/middleware.ts`) free of Node built-ins (`node:crypto`) and `@prisma/client`; keep Edge-safe JWT verification in `src/lib/jwt.ts`.
