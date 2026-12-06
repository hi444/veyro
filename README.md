# Veyro

Digital loyalty cards for barbershops, restaurants and local businesses. Shops sign up, design a stamp card, print a QR poster, and stamp customers' cards from their phone.

## Run it on your computer

Needs Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3100. In development, login codes are shown on screen instead of emailed, and the dashboard has an "Add sample customers" button.

## What's where

| Path | What it is |
|---|---|
| `public/landing.html` | The marketing homepage, served at `/` |
| `app/signup`, `app/login` | Sign up and log in with an emailed 6-digit code |
| `app/onboarding` | Setup wizard: card design, signup page, go live |
| `app/dashboard` | Owner dashboard: Home, Customers, Stamp, Card, Share |
| `app/poster` | Printable counter poster with the shop's QR code |
| `app/c/[slug]` | The page customers land on when they scan the poster |
| `app/card/[code]` | A customer's own stamp card |
| `app/api/*` | The server endpoints the pages call |
| `lib/db.ts` | All database access (Postgres; a local PGlite copy on your computer) |

## Settings

Copy `.env.example` to `.env.local` and fill in what you need:

- `DATABASE_URL`: the Postgres database. Leave it empty on your computer.
- `RESEND_API_KEY` and `EMAIL_FROM`: send login codes by email. **Required in production**, or nobody can sign up.
- `APP_URL`: the public address, e.g. `https://yourdomain.com`.
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID`: billing. See "Billing" below.

## Billing

Shops get 7 days free with no card. After that they subscribe for $25/month through Stripe Checkout.

- Paying (or a failed payment Stripe is still retrying): everything works. The top bar has a Billing button that opens Stripe's page to change card, see invoices or cancel.
- Trial over and not paying: the dashboard shows a Subscribe screen, stamping stops and the join page is paused. Customers and stamps are kept.
- Without `STRIPE_SECRET_KEY`, nobody is locked and Subscribe opens the Payment Link instead.

Stripe setup: add a webhook endpoint `https://yourdomain.com/api/billing/webhook` with the events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`, and turn on the customer portal (Settings → Billing → Customer portal).

## Deploying on Vercel

1. Import this repo in Vercel.
2. Storage → Create Database → Neon (Postgres) → connect it to the project. This sets `DATABASE_URL`.
3. Settings → Environment Variables: add `RESEND_API_KEY`, `EMAIL_FROM` and `APP_URL`.
4. Redeploy. The tables are created automatically on the first request.

## Not built yet

- Apple Wallet and Google Wallet passes (needs an Apple Developer account and a Google Wallet issuer account)
- Automatic win-back, birthday and lock-screen messages
