This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Environment setup

Copy `.env.example` to `.env.local` and set `DATABASE_URL` to the connection string from your Neon PostgreSQL project. The app and Prisma commands use `.env.local` first, then `.env`. Keep the `sslmode=require` option enabled for Neon. Set `SESSION_SECRET` to a private random value of at least 32 characters.

Set `DUFFEL_ACCESS_TOKEN` and `DUFFEL_API_URL` for live Duffel flight searches. Keep the access token server-side; it is never sent to the browser. Complete route-and-date searches use Duffel offers, while general browsing continues to use PostgreSQL/demo inventory. Duffel offers are search-only in this integration and cannot be booked through the existing Stripe checkout.

Never commit `.env.local` or put server secrets in client-side configuration. Email/password accounts and their roles are stored in PostgreSQL. New accounts default to the passenger role; agent accounts can be requested during registration, while operator, support, and admin roles cannot be self-assigned. Signed sessions use an HttpOnly cookie and are revalidated against the current database account on each restore.

Apply the database migrations with `npm run db:migrate` before using authentication. `SESSION_SECRET` must be a private random value of at least 32 characters. Google sign-in additionally requires a valid Firebase Admin configuration.

The login page's sample role buttons only fill the role account email; passwords are not shipped to the browser. To enable those accounts, set `DEMO_PASSENGER_PASSWORD`, `DEMO_AGENT_PASSWORD`, `DEMO_OPERATOR_PASSWORD`, `DEMO_SUPPORT_PASSWORD`, and `DEMO_ADMIN_PASSWORD` to different private passwords of at least 16 characters, then run `npm run auth:bootstrap-demos` against the target database. Keep these values private and never add them to `NEXT_PUBLIC_*` variables. You can instead register a passenger or agent account using the registration page.

Set `IMGBB_API_KEY` in `.env.local` to enable passenger profile photo uploads. The key is used only by the server and is not exposed to the browser.

Passenger and staff dashboards read and update their booking, loyalty, support, refund, notification, flight, and governance data through authenticated REST endpoints backed by PostgreSQL. Public contact inquiries and route-alert subscriptions are persisted there as well. Apply pending migrations with `npm run db:migrate` before using the latest forms and dashboard actions.

## Flight booking inventory

The flight search and booking flow uses PostgreSQL schedule, aircraft, airport, seat-lock, and booking tables. Apply the migrations and seed the sample schedule before using local inventory or seat selection:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

The inventory seed adds fictional demo flights and related sample records. Duffel live offers remain search-only and cannot be booked through the PostgreSQL/Stripe checkout.

The app also includes 20 fictional flight ticket offers stored as JSONB in PostgreSQL and accessed with Prisma ORM. Run `npm run db:seed` to seed both the flight inventory and these ticket offers. Open `/tickets` to browse the JSON offers; they are samples, not real tickets or confirmed bookings. Prisma migrations use optional `DIRECT_URL` when provided; for Neon pooled URLs, the direct endpoint is derived automatically. The ticket seed can be rerun safely and updates the same 20 records without deleting other tickets.

## Stripe payments

Set `STRIPE_SECRET_KEY` to a Stripe test secret key and `STRIPE_WEBHOOK_SECRET` to the signing secret from Stripe CLI. Set `APP_URL` to the exact origin users open in their browser (including scheme, hostname, and port) so the secure session cookie is available after Stripe redirects back. For local testing, run `stripe listen --forward-to localhost:3000/api/payments/webhook` and copy its webhook signing secret into `.env.local`. Stripe Checkout collects card data directly; use `4242 4242 4242 4242` with a future expiry and any CVC in test mode. Never expose the secret or webhook key in client-side code.
