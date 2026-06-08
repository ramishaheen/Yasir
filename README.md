# Yaser — Buy Now, Pay Later (Bank al Etihad, Jordan)

A full-stack prototype of **Yaser**, a Buy-Now-Pay-Later platform for **Bank al Etihad (Jordan)**.
It spans **three portals** plus an **AI assistant**, built front-to-back: React UI + Express/Prisma
API with real persistence (SQLite). Currency is the **Jordanian Dinar (JOD)**.

> Brand palette is pulled from the live [bankaletihad.com](https://www.bankaletihad.com/en/) —
> Ink `#282D3C`, Orange `#FA6428` / `#F98232`, Petrol Teal `#055563`, off-white `#F9F9FB`, Manrope
> (a GT Walsheim substitute). The Yaser logo shares the bank's orange.

One Vite app serves all three portals, selected by URL hash:

| Portal | URL | Demo login |
|---|---|---|
| **Customer** (mobile, phone-framed) | `/` | `ahmed@example.jo` / `password123` (or register) |
| **Merchant / Business** (desktop) | `/#merchant` | `merchant@atimar.jo` / `merchant123` |
| **Admin / Operations** (desktop) | `/#admin` | `admin@yaser.jo` / `admin123` |

## Features

**A. Customer app** — Splash → onboarding → register → OTP → KYC (Jordan National Number + a
round **selfie liveness** scan) → **CRIF eligibility** (consent, KYC, 3-month salary, DBR) →
approved limit → shop → amount + installments (3/6/9/12) with a payment-schedule timeline and
**repayment method** → review → **payment confirmation with a QR code**. Plus a bottom-tab app
(Home / Stores / Scan / Payments / Profile), **My Plans** with *Pay Now* + history, **Spending
Limit** + increase request, **1% cashback rewards**, a **Payments-due** view, notifications, and a
**30-day inactivity expiry** that forces re-consent.

**B. Merchant portal** — login, dashboard (today's sales, orders, next settlement), orders,
**create payment link + QR**, settlements, and analytics.

**C. Admin dashboard** — overview, customer management (detail, freeze, limit increase), merchant
management (approve/suspend), payment monitoring, a **risk engine** (DBR/utilization scoring),
**AI-assisted KYC review**, disputes, and audit logs.

**✨ Yaser Assistant** — a floating button on the customer app opens a chat where a plain
instruction ("pay my next installment", "buy 500 from Atimar over 6 months", "increase my limit")
is turned into **real, executed actions**. It's a Claude tool-use agent (`@anthropic-ai/sdk`,
`claude-opus-4-8`) that calls the same backend actions the UI uses; if no API key is configured it
falls back to a deterministic keyword parser.

## Run it

Requires Node 18+.

```bash
cd yassir-bnpl
cp server/.env.example server/.env   # then optionally add your ANTHROPIC_API_KEY for the AI assistant
npm install                          # installs root + server + client (postinstall)
npm run setup                        # generate Prisma client, create SQLite DB, seed demo data
npm run dev                          # API (:4000) + web (:5173) together
```

Open **http://localhost:5173** (customer app), **/#merchant**, or **/#admin**.

| Command | What it does |
|---|---|
| `npm run dev` | Run API + web concurrently |
| `npm run server` | API only (`:4000`) |
| `npm run client` | Web only (`:5173`, proxies `/api` → `:4000`) |
| `npm run seed` | Reset demo data |

The UI is **full-bleed on phones** and a device mockup on desktop. To open on a phone, expose the
dev server on your LAN (already enabled via `server.host`) and visit `http://<your-ip>:5173`.

## Architecture

```
server/   Express + Prisma (SQLite)
  prisma/schema.prisma   User, CrifConsent, EligibilityCheck, CreditFacility, LimitChangeEvent,
                         Notification, Vendor, Transaction, Installment, Merchant, PaymentLink,
                         Settlement, Admin, AuditLog, Dispute
  src/lib/eligibility.ts CRIF score, limit sizing, DBR rules, repayment math, QR payload, cashback
  src/lib/auth.ts        scrypt password hashing, HMAC bearer tokens, OTP, getCurrentUser/Merchant/Admin
  src/lib/facility.ts    facility resolution, 30-day expiry, limit-increase events
  src/routes.ts          customer REST API        src/merchantRoutes.ts / adminRoutes.ts  portal APIs
  src/assistant.ts       Claude tool-use agent + deterministic fallback
client/   Vite + React + TS + Tailwind
  src/screens/*          customer screens          src/portals/*  MerchantApp / AdminApp (desktop)
  src/components/*        PhoneFrame, BottomNav, SelfieCapture, Assistant, DesktopShell, UI, icons
  src/lib/{api,portalApi,types,store,format}
tests/k6/                smoke / load / stress
```

### Eligibility model
Approved when **all** hold: CRIF consent, KYC up to date, salary transferred ≥ 3 consecutive
months, and DBR < 50% (CBJ ceiling). The limit is sized from DBR headroom × salary, scaled by the
CRIF score.

> **Disclosure — modelled vs. real.** The CRIF score, KYC bank-data lookup, OTP delivery (shown
> on-screen, no SMS gateway), the AI KYC recommendation, and device-camera selfies are **modelled**
> (they'd come from CRIF Jordan, Bank al Etihad core systems, or an SMS/biometric provider in
> production). Everything else — registration, auth (hashed passwords + signed tokens), consent,
> decisions, approvals, the 30-day window, transactions, repayment schedules, QR payloads,
> settlements, disputes, audit logs, and notifications — is **real and persisted** in SQLite.

### Auth
Prototype-grade but real: scrypt-hashed passwords, HMAC-signed bearer tokens, OTP with expiry.
Per-portal tokens (`yaser_token` / `yaser_merchant_token` / `yaser_admin_token`). The customer API
falls back to the seeded demo user when no token is present.

## AI Assistant config
Set `ANTHROPIC_API_KEY` in `server/.env` to enable live planning with Claude. Optionally set
`ASSISTANT_MODEL` (default `claude-opus-4-8`). Without a key, the assistant uses a deterministic
keyword parser so the feature still works.

## Load testing (k6)

```bash
k6 run tests/k6/smoke.js      # 1 VU / 30s sanity
k6 run tests/k6/load.js       # ramp to 20 VUs (use -e HOLD=5m for a full soak)
k6 run tests/k6/stress.js     # push to 100 VUs (optional)
```
Thresholds: `http_req_failed < 1%`, `p(95) < 500ms`.

---

*Prototype for demonstration. Not affiliated with or endorsed by Bank al Etihad; brand colors and
name are used illustratively.*
