# PL Web: Treasury Policy Layer DApp

Browser app for the Treasury Policy Layer (`tpl-contracts`): on-chain spending rules for a Safe treasury.
Hub chain: Ethereum Sepolia.

## Toolchain

| Item | Version |
|---|---|
| Node | 22 (`.nvmrc`) |
| Next.js | 16.5.1 (App Router) |
| React | 19.3.1 |
| wagmi / viem | 3.7.12 / 2.58.10 |
| TanStack Query | 5.108.7 |
| Tailwind CSS | 4.3.3 |
| @wagmi/cli | 2.10.1 (typed ABIs from Foundry) |
| Vitest | 5.1.2 |

## Run it

```bash
npm ci
cp .env.example .env.local      # optional: your own Sepolia RPC URL
npm run dev                     # http://localhost:3000
```

You need a browser wallet (MetaMask, Rabby…) on **Sepolia**. The page shows the treasury Safe, its USDC balance,
the hard cap per payment, and which roles (OPERATOR / APPROVER / CLEARER) your connected address holds.

## Contracts

`src/contracts/generated.ts` holds typed ABIs and Sepolia addresses. It is generated from a local `tpl-contracts`
checkout and committed:

```bash
# in tpl-contracts
forge build
# here (forge must be on PATH; CONTRACTS_DIR defaults to ../tpl-contracts)
npm run generate
```

## Checks

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (the same as CI).
