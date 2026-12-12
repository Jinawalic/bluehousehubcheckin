# Vercel Deployment Guide for Bluehouse Hub Check-in

This project is fully verified and ready to be deployed to [Vercel](https://vercel.com).

---

## 1. Prerequisites
- A Vercel account linked to your GitHub/GitLab repository.
- A PostgreSQL database (e.g., [Neon](https://neon.tech), [Supabase](https://supabase.com), or [Vercel Postgres]).

---

## 2. Environment Variables to Set in Vercel

In your Vercel Project Dashboard (**Settings > Environment Variables**), configure the following:

| Variable | Description | Example / Note |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@ep-xyz.neon.tech/neondb?sslmode=require` |
| `AUTH_SECRET` | 32+ character random secret for signing admin session cookies | e.g. `openssl rand -hex 32` or any long random string |
| `ADMIN_EMAIL` | Initial hub administrator email | e.g. `admin@bluehouse.tech` |
| `ADMIN_PASSWORD` | Initial hub administrator password | Secure password (first login automatically seeds this admin in DB) |
| `ADMIN_NAME` | Initial administrator display name | `Hub Administrator` |
| `NEXT_PUBLIC_API_URL` | Optional API URL | Leave empty or set to your custom domain |

---

## 3. Database Migration / Push

Before or right after your first deployment, push the Prisma schema to your production database:

```bash
# Push schema tables and indexes to your production database
npx prisma db push
```

*(Optional)* Seed default tracks and initial data:
```bash
npx prisma db seed
```

The one-year program adds `isProgramStudent` and a private share-token field to participants. Push the updated schema before enabling program registration or deploying this feature; existing participants default to the standard portal.

After deployment, the super administrator can open **Program dashboard access** from the main dashboard and create a separate Program Administrator account. Program students register at `/program/register`; the new administrator signs in at `/admin/login` and is routed only to `/admin/program-dashboard`. Keep `AUTH_SECRET` configured because it also protects student attendance actions.

The program Friday score equally weights punctual check-in, daily task submission, and checkout by 16:00 Lagos time across the student's scheduled days. The share card shows punctuality and task submission only; the checkout factor is deliberately omitted from the card. Daily task entries remain in attendance history for individual analytics.

---

## 4. Build & Deployment Settings on Vercel

Vercel will automatically detect **Next.js**. The project is already configured with:

- **Framework Preset**: `Next.js`
- **Build Command**: `vercel-build` (Runs `prisma generate && next build`)
- **Install Command**: `npm install` (Runs `postinstall: prisma generate`)
- **Node.js Version**: `18.x` or `20.x` (Recommended: 20.x)

---

## 5. Verification Checklist

- [x] TypeScript compilation (`npx tsc --noEmit`): **0 errors**
- [x] ESLint validation (`npm run lint`): **0 errors, 0 warnings**
- [x] Production build (`npm run build`): **All 14 static & dynamic routes compiled successfully**
- [x] Case-insensitivity verified for Linux filesystems
- [x] Automatic Prisma Client generation configured for Vercel builds (`vercel-build`)

## 6. Progressive Web App

The app includes an installable web app manifest and service worker. Deploy it over
HTTPS (as Vercel does) so supported browsers can offer installation. The service
worker shows a basic offline page when a navigation fails; check-ins, admin pages,
and API requests still require a network connection and are not cached.
