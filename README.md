# TPL Web: Treasury Policy Layer DApp

Browser app for the Treasury Policy Layer (`tpl-contracts`): on-chain spending rules for a Safe treasury.
Hub chain: Ethereum Sepolia.

## Toolchain

| Item | Version |
|---|---|
| Node | 22 (`.nvmrc`) |
| Next.js | 16.5.1 (App Router) |
| React | 19.3.1 |
| wagmi / viem | 3.7.12 / 2.58.10 |
| Reown AppKit | 2.0.0 (`@reown/appkit` + `@reown/appkit-adapter-wagmi`, D65) |
| TanStack Query | 5.108.7 |
| Tailwind CSS | 4.3.3 |
| @wagmi/cli | 2.10.1 (typed ABIs from Foundry) |
| Vitest | 5.1.2 |

## Run it

```bash
npm ci
cp .env.example .env.local      # Reown project ID (required to connect), optional Sepolia RPC URL and API URL
npm run dev                     # http://localhost:3000
```

The site is hosted on vercel https://pl-web-xi.vercel.app. Connect with a browser wallet (MetaMask, Rabby…) or any WalletConnect wallet, including custodian apps, on
**Sepolia**. The page shows the treasury Safe, its USDC balance,
the hard cap per payment, and which roles (OPERATOR / APPROVER / CLEARER) your connected address holds; below it
a read-only dashboard: limits per role, budgets left (token buckets), the prices the engine uses, pauses and payees.

**Payments** (`/payments`): an OPERATOR proposes a payment (signs an EIP-712 Proposal and submits it); the package is
shared through the signature service (`pl-backend`, B1). APPROVERs pick it under **Open proposals**, check the payment
in plain words and sign an Approval, which is saved there too; then anyone opens it and executes. The service can't
move money (the contracts check every signature again) and the app treats it as untrusted: a picked package is
checked exactly like a pasted one. Without `NEXT_PUBLIC_API_URL`, or when the service is down, packages move by copy
and paste.

## Local chain and end-to-end test (W4)

The same app runs against a local Anvil with the real contracts, deployed by `tpl-contracts`' own scripts. Addresses
are deterministic, so both chains' addresses live in `src/contracts/generated.ts`.

```bash
# once, and after the contracts change: in tpl-contracts
forge build && script/deploy-check.sh   # writes deployments/31337.json (Foundry >= 1.9.0)
# here
npm run generate                        # Sepolia + local addresses
```

**End-to-end test** (Playwright, `e2e/`): starts Anvil, deploys the hub, executes the time-locked members, starts the
signature API (`pl-backend`, built) and this app built for the local chain, then runs the whole payment flow in three
browser profiles: propose → shared → two approvals from Open proposals → execute → the payee is paid; plus a tampered
approval and a second execute being stopped (W3a).

```bash
npx playwright install chromium         # once
CONTRACTS_DIR=../tpl-contracts BACKEND_DIR=../pl-backend \
DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/e2e npm run e2e
```

The test wallet is wagmi's `mock` connector (`?as=0x…` in the URL; Anvil holds the keys of its default accounts).
It exists only in a build with `NEXT_PUBLIC_HUB_CHAIN=anvil` and `NEXT_PUBLIC_E2E_WALLET=1`; the Sepolia build never
has it. CI runs the same test (`.github/workflows/e2e.yml`).

## Contracts

`src/contracts/generated.ts` holds typed ABIs and Sepolia addresses. It is generated from a local `tpl-contracts`
checkout and committed:

```bash
# in tpl-contracts
forge build
# here (forge must be on PATH; CONTRACTS_DIR defaults to ../tpl-contracts)
npm run generate
```

## Demo deployment (W5, D66)

The demo runs at one public URL: **https://pl-web-xi.vercel.app**. Testnet only: the contracts, not the
website, enforce the limits, roles and approvals.

Hosting settings (environment variables, all public by design, built into the browser bundle):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_REOWN_PROJECT_ID` | the Reown project ID; add the demo domain to its allowed domains |
| `NEXT_PUBLIC_SEPOLIA_RPC_URL` | optional: a Sepolia RPC URL with a browser key restricted to the demo domain |
| `NEXT_PUBLIC_API_URL` | the signature service: `https://pl-backend-828618143163.asia-southeast1.run.app` (its `CORS_ORIGINS` lists the demo URL) |

Every response carries security headers (`src/lib/securityHeaders.ts`): no framing (clickjacking), no MIME
sniffing, a strict referrer policy, HTTPS only. A full Content-Security-Policy comes with the production split into
`app.` and `pay.` subdomains (D66).

## Checks

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (the same as CI). CI also runs `npm audit` as a
report-only step (see D65: a zod advisory inside AppKit with no fix on zod 3).
