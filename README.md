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
cp .env.example .env.local      # Reown project ID (required to connect), optional Sepolia RPC URL
npm run dev                     # http://localhost:3000
```

Get a free project ID at https://dashboard.reown.com and add `localhost` (and your deploy domain) to its allowed
domains. Connect with a browser wallet (MetaMask, Rabby…) or any WalletConnect wallet, including custodian apps, on
**Sepolia**. The page shows the treasury Safe, its USDC balance,
the hard cap per payment, and which roles (OPERATOR / APPROVER / CLEARER) your connected address holds; below it
a read-only dashboard: limits per role, budgets left (token buckets), the prices the engine uses, pauses and payees.

**Payments** (`/payments`): an OPERATOR proposes a payment (signs an EIP-712 Proposal and submits it), APPROVERs
paste the proposal package, check the payment in plain words and sign an Approval, then anyone pastes the packages
and executes. Until the signature service (B1) exists, packages move by copy and paste.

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

The demo runs at one public URL: **(link added after the first deploy)**. Testnet only: the contracts, not the
website, enforce the limits, roles and approvals.

Hosting settings (environment variables, all public by design, built into the browser bundle):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_REOWN_PROJECT_ID` | the Reown project ID; add the demo domain to its allowed domains |
| `NEXT_PUBLIC_SEPOLIA_RPC_URL` | optional: a Sepolia RPC URL with a browser key restricted to the demo domain |

Every response carries security headers (`src/lib/securityHeaders.ts`): no framing (clickjacking), no MIME
sniffing, a strict referrer policy, HTTPS only. A full Content-Security-Policy comes with the production split into
`app.` and `pay.` subdomains (D66).

## Checks

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (the same as CI). CI also runs `npm audit` as a
report-only step (see D65: a zod advisory inside AppKit with no fix on zod 3).
