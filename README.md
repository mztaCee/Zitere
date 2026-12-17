<p align="center">
  <img src="docs/brand/zitere-logo.svg" alt="Zitere" height="64">
</p>

<p align="center">
  <b>A simple Nigerian bridge from naira (via OPay) into a dollar-pegged stablecoin held on Fiber Network.</b><br>
  Built for the <i>Show Me the Use Case: Fiber Network Product Hackathon</i> (4–18 December 2026).
</p>

<p align="center">
  <a href="https://mztacee.github.io/Zitere/"><b>Live demo</b></a> ·
  <a href="https://zitere-api.fly.dev/api/health">API health</a> ·
  <a href="docs/Zitere-Status-Report.pdf">Status report (PDF)</a>
</p>

## The problem
Nigerian traders and freelancers earn in naira, but the naira keeps losing value. Holding dollars today
means domiciliary accounts with high minimums, informal P2P dealers, or crypto apps full of seed
phrases, gas fees and jargon. Paying or getting paid across borders is slow and expensive.

## The solution
Zitere feels like a normal fintech app. Under the hood, the dollars move on Fiber Network.

1. **Sign in with your email:** real emailed code, no wallet, no seed phrase. You get a
   **Fiber identity**, a short Zitere ID (`ztr_…`) and an **@username** that anyone can pay.
2. **Add naira from OPay:** Zitere converts it to a dollar balance at a clear live rate.
3. **Hold dollars:** a dollar-pegged stablecoin (SUSD on testnet) held in Fiber payment channels.
4. **Send and receive dollars instantly:** Fiber payments settle in seconds for near-zero fees, to other
   Zitere users (`ztr_` or `@username`), merchants, and anyone on Fiber.
5. **Vaults, escrow, batch pay:** lock savings, hold funds for a seller, or pay a roster in one run.
6. **Cash out to naira** when you need it.

```
OPay (naira) ──▶ Zitere ──▶ dollar stablecoin on Fiber ──▶ send / receive / pay merchants
                   ▲                                              │
                   └──────────── cash out to naira ◀──────────────┘
```

## What works today: real vs mocked

| Feature | Status | Notes |
|---|---|---|
| Email sign-in with one-time code | ✅ Real | Message Central VerifyNow (email flow); codes print in the log when it is not configured |
| Sessions | ✅ Real | Bearer token after OTP; required on protected routes |
| Profile + @username | ✅ Real | Unique handle; send to `@username` or `ztr_…` |
| Zitere Fiber node | ✅ Real (testnet) | `fnn` v0.10.1 on Fly.io, reached by the backend over authenticated JSON-RPC |
| Fiber channels and payments | ✅ Real (testnet) | SUSD channels; payments settle in ~1–3 s with 0 fee ([details](fiber-node/README.md)) |
| Fiber identity per user | ✅ Real (testnet) | Each `ztr_` ID gets real Fiber invoices from Zitere's node; when Fiber reports one paid, that user is credited |
| Send / receive in the app | ✅ Real (testnet) | Receive: invoice + pay link + QR. Send: Fiber invoice from Zitere's node, or another `ztr_` / `@username` inside Zitere |
| Merchant till | ✅ Real (testnet) | Type an amount, show a QR / pay link, get paid on Fiber |
| Dollar stablecoin | ✅ Real (testnet) | [SUSD (Sapa USD)](https://susd.truthixify.dev) — community testnet dollar (no real value); RUSD faucet remains broken ([fiber#1826](https://github.com/nervosnetwork/fiber/issues/1826)) |
| Test dollars (faucet) | ✅ Real (testnet) | "Get test dollars": merchant node pays a real Fiber invoice to the user's `ztr_` ID ($1 per claim, $3 per user). Not real money |
| NGN / USD rate | ✅ Real | Live rate from ExchangeRate-API, backup fawazahmed0/exchange-api, every 30 min; fixed ₦1,600 fallback only if both fail |
| Add money via OPay | 🟡 Simulated | Converted at the live rate; no real naira moves |
| Cash out to naira | 🟡 Simulated | Balance updates; no real bank payout yet |
| Savings vaults | ✅ Works (Zitere ledger) | Optional unlock date enforced by the API; not locked on-chain |
| Batch pay | ✅ Works (Zitere ledger) | Up to 20 `ztr_` IDs in one run; Fiber invoices not supported in a batch |
| Escrow | ✅ Works (Zitere ledger) | Payer locks dollars for a seller, then releases or refunds; no dispute process |
| Invite bonus | 🟡 Simulated | $0.50 each side for the first 5 invites; ledger credit only |
| Dark mode | ✅ Works | Light / Dark / System in Settings; sun/moon toggle in the top bar |
| Balances / users | ✅ SQLite | `backend/data.sqlite` on the API host (Fly volume in production) |

## Tech stack
- **Frontend:** React 19 + Vite + Tailwind CSS 4 + TypeScript (`frontend/`)
- **Backend:** Node.js + Express 5 + TypeScript (`backend/`)
- **Shared API types:** `shared/` (`@zitere/shared`)
- **Payments:** [Fiber Network](https://www.fiber.world/) node on CKB testnet, hosted on Fly.io (`fiber-node/`)
- **Email codes:** [Message Central VerifyNow](https://www.messagecentral.com/product/verify-now/api)

## Project structure
```
frontend/          React app (Vite + Tailwind)
  src/components/  one component per screen + ThemeToggle, ui
  src/api.ts       typed API client
backend/           Express API
  src/routes.ts    /api endpoints
  src/otp/         email sign-in codes
  src/fiber/       Fiber node RPC client
  data.sqlite      local SQLite (git-ignored)
shared/            API types shared by both sides
fiber-node/        Fiber node Docker + Fly config
docs/              status report PDF, brand assets
```

## Live demo (testnet)

- **App:** https://mztacee.github.io/Zitere/ (GitHub Pages, from `main` via `.github/workflows/pages.yml`)
- **API:** https://zitere-api.fly.dev (Fly.io `zitere-api`, SQLite on a Fly volume)

**Quick try:** sign in with email → **Get test dollars** → send / receive, open a vault, try escrow or batch pay, toggle dark mode.

Deploy the API: `fly deploy --ha=false` from the repo root (one machine: SQLite is a single file).

## Run locally
```bash
npm install                                  # all workspaces
cp backend/.env.example backend/.env.local   # fill in values below
npm run dev                                  # API :3000 + app http://localhost:5173
```

| Variable (`backend/.env.local`) | Needed for | Without it |
|---|---|---|
| `MESSAGE_CENTRAL_CUSTOMER_ID`, `MESSAGE_CENTRAL_PASSWORD` | Emailing sign-in codes | Codes print in the backend terminal |
| `FIBER_RPC_URL`, `FIBER_RPC_TOKEN` | Zitere's Fiber node | Fiber features are off (never commit the token) |

Restart `npm run dev` after editing `.env.local`.

```bash
npm run typecheck              # frontend + backend
npm run build && npm start     # Express serves frontend/dist on :3000
```

## Fiber node
Zitere's node: **https://zitere-fiber-testnet.fly.dev** (testnet, token required).
Setup, deploy, funding, channels: [fiber-node/README.md](fiber-node/README.md).

## Roadmap (post-hackathon)
1. ~~Real Fiber identity, send/receive, SUSD, live rate, public demo~~ — done for the hackathon
2. OPay merchant collection for real naira in; bank / OPay payout for cash out
3. Hosted database if we outgrow single-node SQLite
4. Each user's Fiber node key in the browser (fiber-js), Zitere as channel provider
5. Mainnet stablecoin (e.g. USDI) and KYC limits

More detail: [TECHNICAL.md](TECHNICAL.md) · [docs/Zitere-Status-Report.pdf](docs/Zitere-Status-Report.pdf)
