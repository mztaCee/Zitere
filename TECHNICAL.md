# Zitere – Technical Overview

## Current status
Working local demo with the full user flow, plus a live Fiber Network node on testnet (Fly.io) that the backend reaches over authenticated JSON-RPC. Real Fiber channels and payments are tested; the app's money screens are not yet wired to Fiber.

## Architecture
- **Frontend**: `frontend/` – React + Vite + Tailwind + TypeScript (mobile-first card UI)
- **Backend**: `backend/` – Express + TypeScript (`src/routes.ts` has every endpoint)
- **Shared types**: `shared/` – request/response interfaces for every endpoint, used by both sides
- **Fiber node**: `fiber-node/` – `fnn` v0.10.1 on Fly.io (testnet); backend client in `backend/src/fiber/`, `GET /api/fiber/status`
- **Data**: SQLite file `backend/data.sqlite` (users, sessions, invoices, history). A leftover `backend/data.json` is imported once. Balances are integer cents.

## User flow (as implemented)
1. User enters their email address
2. Backend emails a 4-digit code via Message Central VerifyNow (email flow; 5 attempts, 60s resend cooldown); without Message Central keys the code is printed in the backend terminal
3. User is created in SQLite if new
4. Fiber identity (`ztr_xxxxx`) is generated and stored
5. Wallet screen shows balance + Fiber ID
6. Add money → mock OPay flow → balance increases
7. Cash out → mock flow → balance decreases

## What is real vs mocked
| Feature              | Status     | Notes |
|----------------------|------------|-------|
| Email + OTP          | Real       | Emailed by Message Central once `backend/.env.local` is set; console fallback otherwise |
| Balance persistence  | Real       | Saved in SQLite (`backend/data.sqlite`) |
| Fiber node           | Real (testnet) | Live on Fly.io; status via `/api/fiber/status` |
| Fiber identity       | Demo       | Per-user `ztr_` ID generated locally |
| NGN / USD rate       | Real       | `backend/src/rate.ts`: ExchangeRate-API open access, fawazahmed0 currency-api as backup, every 30 min; fixed 1,600 fallback |
| OPay payment         | Mocked     | Simulated delay + success, at the live rate |
| Fiber channels       | Real (testnet) | SUSD channels with our merchant node and the public SUSD hub, used by Send, Receive and test dollars; older CKB + cWBTC channels with `bottle` |
| Vaults, batch pay, escrow | Real (internal ledger) | SQLite balances only, not settled on Fiber |
| Invite bonus         | Mocked     | $0.50 to each side, first 5 invites per user; ledger credit with no funds behind it |
| Cash out             | Mocked     | Balance saved via `/api/cash-out`; no real bank payout |

## How to run
See README.md.
