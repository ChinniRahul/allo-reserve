# Allo Reserve

Concurrency-safe inventory reservations for the Allo Engineering take-home exercise. The app holds stock during checkout, confirms it after payment, and releases it on cancellation or expiry.

## What is included

- Next.js App Router application with TypeScript.
- PostgreSQL data model for products, warehouses, stock levels, reservations, and idempotency keys.
- API endpoints requested in the brief:
  - `GET /api/products`
  - `GET /api/warehouses`
  - `POST /api/reservations`
  - `POST /api/reservations/:id/confirm`
  - `POST /api/reservations/:id/release`
- Frontend product listing, warehouse stock display, checkout countdown, confirm, cancel, and visible 409/410 errors.
- Optional idempotency support for reserve and confirm through the `Idempotency-Key` header.

## Local setup

Use a hosted Postgres database for final review. Supabase, Neon, Railway, or any managed Postgres instance works.

1. Copy the environment file:

```bash
cp .env.example .env
```

2. Set the variables:

```bash
DATABASE_URL="postgres://USER:PASSWORD@HOST:5432/allo_reserve?sslmode=require"
RESERVATION_TTL_SECONDS="600"
NEXT_PUBLIC_FIREBASE_API_KEY=""
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=""
NEXT_PUBLIC_FIREBASE_PROJECT_ID=""
NEXT_PUBLIC_FIREBASE_APP_ID=""
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=""
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=""
```

3. Install dependencies:

```bash
npm install
```

4. Run migrations and seed data:

```bash
npm run db:migrate
npm run db:seed
```

5. Start the app:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Authentication

The login page supports demo email/password login and Firebase Google authentication.

Demo credentials:

```text
Email: admin@allo.reserve
Password: allo1234
```

To enable Google sign-in:

1. Create or open a Firebase project.
2. Add a Web app in Firebase project settings.
3. Enable Authentication > Sign-in method > Google.
4. Add your local and deployed domains to Firebase Authentication authorized domains.
5. Copy the Web app config into the `NEXT_PUBLIC_FIREBASE_*` variables.

The Google button uses Firebase Web Auth with `GoogleAuthProvider` and `signInWithPopup`, following the Firebase modular SDK docs.
If Firebase environment variables are not present, the local app falls back to a demo Google user so reviewers can still complete the flow without setup.

## Concurrency approach

Reservations are guarded by PostgreSQL row-level locks. `POST /api/reservations` starts a transaction and locks the matching `stock_levels` row with `SELECT ... FOR UPDATE`. It releases any expired pending reservations for that same stock row, recalculates availability, and only then increments `reserved_units` and creates the pending reservation.

Because every competing reservation for a product/warehouse must acquire the same stock row lock, two simultaneous requests for the last unit are serialized by Postgres. The first request that updates `reserved_units` succeeds; the next request observes the updated availability and receives `409 insufficient_stock`.

Confirmation and release use the same stock row lock. Confirming a pending reservation decrements both `total_units` and `reserved_units`. Releasing a pending reservation decrements only `reserved_units`.

## Expiry mechanism

The production setup uses both lazy cleanup and a cron endpoint:

- Lazy cleanup runs on product reads, reservation reads, and reservation creation. This keeps the user-facing stock view fresh even if a scheduled job is delayed.
- `GET /api/cron/release-expired` releases all expired pending reservations in grouped transactions.
- `vercel.json` schedules that endpoint once daily on Vercel Hobby. Lazy cleanup keeps user-facing stock accurate between cron runs.

If `CRON_SECRET` is set, the cron endpoint requires `Authorization: Bearer <CRON_SECRET>`.

## Idempotency

`POST /api/reservations` and `POST /api/reservations/:id/confirm` accept an `Idempotency-Key` header. The server stores the request hash and original response. A retry with the same key and same body returns the stored response without repeating the side effect. Reusing the same key with a different body returns `409 idempotency_key_conflict`.

## Deployment

Recommended deployment:

1. Create a hosted Postgres database.
2. Deploy this repository to Vercel.
3. Add `DATABASE_URL`, `RESERVATION_TTL_SECONDS`, and optional `CRON_SECRET` in Vercel environment variables.
4. Run:

```bash
npm run db:migrate
npm run db:seed
```

For Vercel, run those commands locally against the hosted database before or after the first deployment.

## Trade-offs

- I used direct SQL with `pg` rather than Prisma to keep the concurrency-critical path explicit and easy to inspect.
- Expiry is handled with lazy cleanup plus cron. A dedicated worker would be better at very high scale, but this design is reliable for the take-home scope and works well on serverless hosting.
- Idempotency is implemented for reserve and confirm, which are the side-effecting operations most likely to be retried during checkout.
