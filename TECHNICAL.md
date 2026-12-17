# Zitere – Technical Overview

**Status:** public testnet demo for the Fiber Network Product Hackathon (December 2026).

## Architecture
- **Frontend:** `frontend/` — React 19 + Vite + Tailwind CSS 4 + TypeScript
- **Backend:** `backend/` — Express 5 + TypeScript (`src/routes.ts`)
- **Shared types:** `shared/` (`@zitere/shared`) — request/response contracts for every endpoint
- **Fiber node:** `fiber-node/` — `fnn` v0.10.1 on Fly.io (CKB testnet); client in `backend/src/fiber/`
- **Data:** SQLite `backend/data.sqlite` (users, sessions, invoices, history, vaults, escrows). Balances in integer cents.

## User flow
1. Email → OTP (Message Central email flow, or console fallback)
2. Bearer session token
3. Profile setup: full name + unique `@username`
4. Fiber identity `ztr_…` stored; invoices and pay links issued by Zitere's node
5. Wallet: balance, live NGN/USD rate, get test dollars, send / receive / till
6. Product layers: vaults, escrow, batch pay, invite links
7. Appearance: light / dark / system (header toggle + Settings)

## Real vs mocked

| Feature | Status | Notes |
|---------|--------|-------|
| Email + OTP + sessions | Real | Bearer after verify |
| @username | Real | Unique; resolvable as send recipient |
| Fiber node + SUSD channels | Real (testnet) | Fly.io; `/api/fiber/status` |
| Fiber identity / invoices | Real (testnet) | Node issues invoices; paid → credit user |
| Send / receive / merchant till | Real (testnet) | App wired to Fiber + internal ledger |
| Test dollars faucet | Real (testnet) | Merchant node pays Fiber invoice |
| NGN/USD rate | Real | ExchangeRate-API + backup; 30 min refresh |
| OPay add money | Simulated | Live rate, no real naira |
| Cash out | Simulated | Balance only |
| Vaults / batch pay / escrow | Internal ledger | SQLite; not on-chain locks |
| Invite bonus | Simulated | Ledger credit, first 5 invites |
| Dark mode | Real | CSS `dark` class + `zitere.theme` |

## Notable API routes
- Auth: `POST /api/send-otp`, `POST /api/verify-otp`
- Profile: `POST /api/profile`, `GET /api/username/:username`
- Wallet: `GET /api/me`, send / receive / cash-out / add-money
- Fiber: invoices, pay, status, faucet
- Product: `/api/vaults*`, `/api/escrow*`, `/api/batch-send`, `/api/referral`

## How to run
See [README.md](README.md).
