# Hearth & Quill — Next.js

Bookshop app migrated to **Next.js 15 (App Router)** with real server-side auth and MongoDB Atlas.

## Status

| Feature | Status |
|---------|--------|
| Home page | ✅ |
| Register / Login / Logout (httpOnly cookies) | ✅ |
| MongoDB Atlas connection | ✅ (configured in `.env.local`) |
| Session (server-side) | ✅ |
| Vercel-ready | ✅ |

## Quick start

```bash
# 1. Install
npm install

# 2. Environment is already set
#    .env.local points at your MongoDB Atlas cluster
#    (do not commit .env.local)

# 3. Run
npm run dev
```

Open http://localhost:3000

- Home page works
- Register / Login / Logout work with real cookies
- Data is stored in MongoDB Atlas

### Atlas network access (important)

In the [MongoDB Atlas dashboard](https://cloud.mongodb.com/) → **Network Access**:

- For local development, add your current IP **or** temporarily allow `0.0.0.0/0` (Anywhere).
- For Vercel, allow `0.0.0.0/0` (or Atlas’s recommended serverless setup).

Without network access you will see connection timeout / selection errors.

Optional connectivity check:

```bash
npx tsx --env-file=.env.local scripts/test-mongo.ts
```

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGODB_URI` | Yes | Atlas connection string (includes database name) |
| `SESSION_SECRET` | Yes | Long random string for signing session cookies |
| `STRIPE_*` / `EASYPAISA_*` | No | Payment providers (optional) |

`.env.local` is already filled with your Atlas credentials and a generated session secret.

`.env.example` shows the expected format (no secrets).

## How auth works (Next.js)

| Old (TanStack) | New (Next.js) |
|----------------|---------------|
| `createServerFn` | `"use server"` Server Actions |
| `@tanstack/react-start/server` | `cookies()` from `next/headers` |
| `AuthProvider` + `useServerFn` | Call server actions + `router.refresh()` |

Main file: `src/lib/auth/actions.ts`

- `loginUser`, `registerUser`, `logoutUser`, `getCurrentUser`, `requireUser`
- Cookies are `httpOnly` + `secure` in production

## Deploying to Vercel

1. Push this folder to GitHub (`.env.local` is gitignored — secrets stay local)
2. Import the project in Vercel
3. Add environment variables in the Vercel dashboard:
   - `MONGODB_URI` — same Atlas string as in `.env.local`
   - `SESSION_SECRET` — same value or a new long random string
4. Deploy

No special Next.js config is required.

## What still needs porting (from the old TanStack project)

These UI pieces and routes still live in the old zip. Copy components and rewire them to the new auth actions:

- Shop, book detail, categories, search
- Cart + checkout
- Account pages (profile, orders, addresses, security)
- Admin panel
- About, contact, FAQ, policies, wishlist
- Existing `src/components/*` UI (mostly reusable)

### Suggested order

1. Copy `src/components/ui/*` and shared components from the old project
2. Port `/shop` and book detail pages
3. Port cart (client-side + server actions for checkout)
4. Port account + admin (`requireUser(["admin"])` in server components / actions)
5. Replace any remaining TanStack Router `Link` / `useNavigate` with Next.js `Link` / `useRouter`

## Project structure

```
src/
  app/                 ← Next.js App Router pages
    layout.tsx
    page.tsx           ← Home
    login/page.tsx
    register/page.tsx
    api/auth/logout/
  lib/
    auth/
      actions.ts       ← Server Actions (auth)
      session.ts
      password.ts
    models/
    mongodb.ts
    utils.ts
  components/          ← Copy UI from old project here
```

## Troubleshooting

**Hydration mismatch with `bis_skin_checked` / `bis_register`**  
Caused by browser extensions (password managers, form fillers). Test in Incognito or disable the extension. Not a bug in the app.

**`MongooseServerSelectionError` / connection refused**  
- Confirm `MONGODB_URI` in `.env.local` is the Atlas `mongodb+srv://...` string  
- In Atlas → Network Access, allow your IP or `0.0.0.0/0`  
- Restart `npm run dev` after changing env

**Register works but you still see the Lovable logo**  
You are running the old TanStack project. This Next.js project has no Lovable code.

## Need help?

When you port a specific page (e.g. shop or cart), ask and we can convert that route next.
