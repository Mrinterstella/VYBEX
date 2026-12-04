# VYBEX Deployment & Hosting Preparation

> **Note:** Do not publish publicly or modify DNS without explicit business owner approval.

## 1. Pre-Deployment Checklist

1. Confirm all placeholder values in `/admin/settings` and `/admin/products` have been replaced with verified business data:
   - WhatsApp business number (`E.164` digits without `+`, e.g., `91XXXXXXXXXX`)
   - Legal business entity, support email, return address, and tax/GST details
   - Final garment GSM, cotton composition, measurements, selling prices, production costs, and shipping rates
   - Exact DTF roll width (`dtfRollWidthCm`), roll margins, and target DPI
2. Set production environment variables:
   - `NODE_ENV="production"`
   - `NEXT_PUBLIC_SITE_URL="https://yourdomain.com"`
   - `DATABASE_URL` pointing to managed PostgreSQL (recommended for multi-worker or cloud deployment)
   - `AUTH_SECRET` >= 48 random hex bytes
   - `PRIVATE_STORAGE_DIR` mounted on persistent disk / encrypted volume outside webroot

## 2. Build & Run

```bash
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
npm run start
```

## 3. Reverse Proxy & HTTPS (Nginx Example)

Terminate TLS 1.2/1.3 at Nginx or Caddy with Let's Encrypt / Cloudflare SSL in front of Node (`127.0.0.1:3000`):

```nginx
server {
    listen 443 ssl http2;
    server_name vybex.example.com;

    ssl_certificate     /etc/letsencrypt/live/vybex.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/vybex.example.com/privkey.pem;

    client_max_body_size 30M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 4. Core Web Vitals & Performance Practices Included

- `next/font/google` preloads display/body/mono fonts with `display: swap`.
- AVIF/WebP image format optimization and security headers in `next.config.ts`.
- Server Components render catalog, editorial, FAQ, policy, and SEO pages without bloated client bundles.
- Interactive customizer loads dynamically only on `/customizer`.
- Automated `sitemap.xml`, `robots.txt`, and `manifest.webmanifest`.
