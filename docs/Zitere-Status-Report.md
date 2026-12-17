# Zitere — Project status report

**17 December 2026 · branch `main`**  
Show Me the Use Case: Fiber Network Product Hackathon (deadline Fri 18 Dec 2026, 23:59 UTC)

**Live demo:** [mztacee.github.io/Zitere](https://mztacee.github.io/Zitere/) · **API:** [zitere-api.fly.dev](https://zitere-api.fly.dev/api/health)

## 1. Summary
- Consumer **dollar wallet for Nigeria**: email sign-in, live NGN/USD rate, hold and move dollars on Fiber testnet, fintech UI (no seed phrases).
- Own Fiber node (`fnn` v0.10.1) on Fly.io; real **SUSD** channels; merchant node powers “Get test dollars”.
- Product layers: **@usernames**, merchant till, vaults, escrow, batch pay (≤20), invites, dark mode.
- Honest mocks: OPay add-money and bank cash-out simulated; vaults/escrow/batch are Zitere ledger (not on-chain).

## 2. Real vs mocked

| Feature | Status | Notes |
|---------|--------|-------|
| Email OTP + sessions | Real | Message Central; Bearer after verify |
| @username + profile | Real | Send to @user or ztr_ |
| Fiber node + channels | Real (testnet) | Fly.io; SUSD; ~1–3 s, 0 fee |
| Fiber identity / invoices | Real (testnet) | Paid invoice → credit |
| Send / receive / till | Real (testnet) | App wired to Fiber |
| Test dollars faucet | Real (testnet) | Merchant pays Fiber invoice |
| SUSD | Real (testnet) | No real value |
| NGN/USD rate | Real | ExchangeRate-API + backup |
| OPay add money | Simulated | Live rate only |
| Cash out | Simulated | Balance only |
| Vaults / escrow / batch | Ledger | SQLite |
| Invite bonus | Simulated | $0.50 × first 5 |
| Dark mode | Real | Settings + header toggle |

## 3. Demo script for judges
1. Open the live app on phone or laptop.
2. Sign in with email → set name + @username.
3. **Get test dollars** (real Fiber payment on testnet).
4. Send / receive; optional vault, escrow, batch pay, dark mode.

## 4. Why it fits
- Clear audience: Nigerian earners vs naira depreciation.
- Fiber for a reason: payable identity + instant near-free dollar transfers.
- Working public demo; mocks labelled.
- UX: email onboarding, Grey/Chipper-inspired shell — not a crypto wallet.

## 5. Post-hackathon
Real OPay/bank rails; optional on-chain locks; fiber-js identity; mainnet + KYC.

## 6. Run locally
```bash
npm install
cp backend/.env.example backend/.env.local
npm run dev
npm run typecheck
```

Repo: https://github.com/mztaCee/Zitere
