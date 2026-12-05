# Olustella's Kitchen by Complanet Technologies

A CMS-powered website for a food vendor: online menu and ordering, WhatsApp checkout, culinary-training and catering bookings, and an admin dashboard the vendor runs from her phone.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · shadcn/ui-style components · Prisma + PostgreSQL · Auth.js v5 · Zustand · built-in photo uploads (Cloudinary optional) · email alerts over SMTP · Paystack / Flutterwave / Stripe.

## How it works

1. A customer adds dishes to the basket (portion size, extras, notes) and checks out.
2. The order is saved to the database with a reference such as `ORD-2026-8492`. Prices and the delivery fee are recalculated on the server.
3. The customer lands on a confirmation page and WhatsApp opens with the whole order typed out, addressed to the vendor's number. They press send.
4. The vendor sees the order in `/admin/orders`, confirms payment, and moves it through *Pending → Confirmed/Paid → Preparing → Completed*. A button on every order opens that customer's WhatsApp chat.

Training and catering requests work the same way, with `BKG-…` references.

## Folder tree

```
prisma/
  schema.prisma                 Data model
  seed.ts                       Sample menu, packages, settings + the admin user
  migrations/                   SQL applied by `prisma migrate deploy`
src/
  auth.ts, auth.config.ts       Auth.js (Credentials) — split so middleware stays edge-safe
  middleware.ts                 Protects /admin/*
  actions/
    orders.ts                   createOrder, attachReceipt        (public)
    bookings.ts                 createBooking                     (public)
    admin.ts                    Every CMS mutation                (admin only)
    auth.ts                     login / logout
  app/
    (site)/                     Customer-facing pages
      page.tsx                  Home
      menu/                     Menu with filters and search
      checkout/                 Checkout
      order/[id]/               Order confirmation + WhatsApp hand-off
      services/                 Training courses + catering request form
      booking/[id]/             Booking confirmation + WhatsApp hand-off
    admin/                      Dashboard, orders, bookings, dishes, services, content, reports, settings, account
    login/                      Sign-in
    forgot-password/            Request a password-reset email
    reset-password/             Choose a new password from the emailed link
    media/[id]/                 Serves uploaded photos (receipts: staff only)
    api/
      auth/[...nextauth]/       Auth.js routes
      upload/                   Stores an uploaded photo in the database
      upload/sign/              Signs direct-to-Cloudinary uploads (when configured)
      admin/pulse/              Polled by the admin for new-order alerts
      admin/export/             CSV downloads for Reports
      payments/initialize/      Starts a card payment
      webhooks/[provider]/      Paystack / Flutterwave / Stripe webhooks
  components/
    ui/                         Button, Input, Sheet, Switch, Slider, Badge, Card, Label
    site/                       Header, footer, cart, dish card, checkout and booking forms
    admin/                      Nav, forms, one-tap controls, order and booking cards
  lib/                          db, settings, money, whatsapp, payments, cloudinary, email, notify, reports, queries
  store/cart.ts                 Zustand basket, persisted to localStorage
```

## Run it locally

You need Node 20+ and a PostgreSQL database. The quickest free option is [Neon](https://neon.tech): create a project and copy both connection strings (pooled and direct).

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
#    then edit .env:
#    DATABASE_URL    pooled connection string
#    DIRECT_URL      direct (unpooled) connection string
#    AUTH_SECRET     run: npx auth secret
#    ADMIN_EMAIL / ADMIN_PASSWORD   your admin login (password: 10+ characters)

# 3. Create the tables and load the sample content
npx prisma migrate deploy
npm run db:seed

# 4. Start
npm run dev
```

Open <http://localhost:3000>. The admin is at <http://localhost:3000/admin>.

**No Postgres to hand?** Prisma ships a local one: run `npx prisma dev -d -n olustella`, copy the URL it prints into both `DATABASE_URL` and `DIRECT_URL`, and add `&connection_limit=1&pgbouncer=true` to the end of `DATABASE_URL` only. It is for development, not production.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. In Vercel: **Add New → Project** and import the repository. The framework is detected automatically.
3. Add a database: **Storage → Create Database → Neon (Postgres)**. Vercel adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the project.
4. In **Settings → Environment Variables** add:

   | Variable | Value |
   | --- | --- |
   | `DIRECT_URL` | not needed with Vercel's Neon database — the build uses `DATABASE_URL_UNPOOLED` automatically. Set it only for another database provider. |
   | `AUTH_SECRET` | output of `npx auth secret` |
   | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the vendor's login |
   | `NEXT_PUBLIC_WHATSAPP_NUMBER` | e.g. `2348031234567` |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | recommended — new-order emails and password-reset links |
   | `NEXT_PUBLIC_SITE_URL` | your live address, e.g. `https://olustellakitchen.com.ng` (used in email links) |
   | `CLOUDINARY_URL` | optional — serve photos from Cloudinary instead of the database |

5. Deploy. The `vercel-build` script runs `prisma migrate deploy` and then `next build`, so the tables are created for you.
6. Seed the production database once, from your computer: put the production `DATABASE_URL` and `DIRECT_URL` (and the `ADMIN_EMAIL` / `ADMIN_PASSWORD` you want) in your local `.env`, run `npm run db:seed`, then change the URLs back if you use a separate development database. Do not keep production URLs in a file named `.env.production.local`: Next.js loads that name automatically for local production builds.

7. Sign in at `https://your-domain/admin`, then open **Settings** and replace the placeholders: WhatsApp number, bank details, story, photos.

## Before going live

The seed is sample content. Replace these in the admin:

- **Settings → WhatsApp number and bank details** (bank details are seeded as `0000000000`).
- **Settings → badges.** Only keep quality or hygiene claims that are true for the business.
- **Content → testimonials.** The three seeded ones are labelled "Sample review".
- **Photos.** All seeded photos are stock images from Unsplash; several dishes have none.
- **Delivery areas and fees**, prices, and course dates.

## Team, alerts and reports

**Photo uploads** work straight away. A photo chosen in the admin is shrunk in the browser (longest side 1600px) and stored in the database; customers can upload a payment receipt the same way, and receipts are visible to signed-in staff only. Uploads are capped at 4 MB after shrinking.

**Team accounts.** Admin → Account lets an owner add people, switch them between Owner and Staff, set a new password for them, or remove them (they are signed out at once). Staff can manage orders, bookings, the menu, services and content. Only owners can open Settings, Reports and the team list. Everyone can change their own password there.

**Forgotten password.** With email set up, "Forgot your password?" on the sign-in page emails a link that works once, for one hour. Without email, an owner resets it in Admin → Account. If the only owner is locked out, run `npm run admin:reset` from your computer with the production database URLs in `.env`; it prints a temporary password.

**New-order alerts.**
- *Email:* add the SMTP variables, then enter one or more addresses under Settings → New-order alerts. Every new order and booking is emailed with the details and a link.
- *On screen:* while the admin is open in a browser tab, it checks for new orders every 30 seconds and shows a message, plays a chime and (if allowed under Account → Alerts on this device) raises a browser notification. This only works while a tab is open — it is not a push notification to a closed phone. Email covers that case.

**Reports** (owners). Pick a period to see revenue, order count, average order, money received versus still to collect, revenue by day or month, best sellers, and splits by status, payment method and delivery area. Three CSV downloads — orders, items sold, bookings — open in Excel or Google Sheets. "Revenue" counts orders you have confirmed or that are marked paid; pending and cancelled orders are excluded. Days are counted in Nigerian time.

## Optional features

**Cloudinary.** Not needed. If you upload many photos and want them served from a CDN, create a free Cloudinary account, copy the "API environment variable" (`cloudinary://key:secret@cloud`) into `CLOUDINARY_URL`, and redeploy; new uploads then go there instead of the database. This path has not been run against a live Cloudinary account.

**Card payments.** Add the provider's secret key (`PAYSTACK_SECRET_KEY`, `FLUTTERWAVE_SECRET_KEY` + `FLUTTERWAVE_WEBHOOK_HASH`, or `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`), choose the provider and switch on "Online card payment" in **Settings**, and register the webhook URL with the provider: `https://your-domain/api/webhooks/paystack` (or `/flutterwave`, `/stripe`). A verified webhook marks the order paid and confirmed. This code has not been run against live gateway accounts — make a test payment in the provider's test mode before relying on it.

**Currency.** Settings → Currency switches between ₦, $ and £. It changes the symbol only; prices are not converted.

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm run db:migrate` | Create a migration after editing `schema.prisma` |
| `npm run db:deploy` | Apply migrations |
| `npm run db:seed` | Load sample content; also resets the admin password to `ADMIN_PASSWORD` |
| `npm run db:studio` | Browse the database |
| `npm run admin:reset` | Emergency: print a temporary password for the owner (or `-- email` for another account) |

## Notes

- Money is stored as integers in minor units (kobo, cents, pence).
- Order and booking confirmation pages use an unguessable ID in the URL, not the short reference, so customer details cannot be found by guessing order numbers.
- Re-running the seed never overwrites settings, dishes or packages that already exist.
- More shadcn/ui components can be added with `npx shadcn@latest add <component>`; `components.json` is already set up.
