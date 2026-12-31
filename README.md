# Udra Treasury Layer: web app

Browser app for the Udra Treasury Layer (`tpl-contracts`): on-chain spending rules for a Safe treasury.
Hub chain: Ethereum Sepolia.

## Layout (W6, D66)

One repo, two apps, two shared packages (npm workspaces):

| Folder | What | Deployed as |
|---|---|---|
| `apps/app` | The internal app: dashboard, payments (operators, approvers, owners) | Vercel project `pl-web` → https://pl-web-xi.vercel.app |
| `apps/pay` | The payer app: invoice pay pages (W8), its own wallet setup (Reown AppKit, separate from the internal app's) | Its own Vercel project (Root Directory `apps/pay`) |
| `packages/shared` | `@tpl/shared`: generated ABIs + addresses, chain and engine config, tokens, formatting, amounts, security headers (+ their tests) | — |
| `packages/ui` | `@tpl/ui`: how both apps look (D90). `theme.css`, `atoms/` (one small piece: the cat, a paw), `molecules/` (a few atoms doing one job: paws, messages, an address link). No wallet, chain or API code | — |

`apps → packages/ui → packages/shared`, never the other way. **The apps never import each other**
(`scripts/check-boundaries.mjs`, run by `npm run lint`): code both need goes in `packages/shared`, or `packages/ui` for looks. In production the two apps live on separate origins (`app.` and `pay.`), so a bug on a payer page
can't run where approvers sign (D66).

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
npm ci                                         # all workspaces, one lockfile
cp apps/app/.env.example apps/app/.env.local   # Reown project ID (required to connect), optional RPC URL and API URL
cp apps/pay/.env.example apps/pay/.env.local   # the same for the pay app
npm run dev                                    # internal app, http://localhost:3000
npm run dev:pay                                # pay app, http://localhost:3002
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

**Payments to Base** (`/payments`, W11c): choosing a payee on Base Sepolia sends USDC or CCIP-BnM there through the
`CcipAdapter`. The proposal then holds two linked calls (approve exactly the amount, then `sendPayout`), shown and
checked as one payment; an approve on its own, or one that doesn't match its payout, is refused. The Safe pays the CCIP
fee in ETH: the proposal allows twice the fee quoted when it was made, and the unused part returns to the Safe. Executing is
off while the lane is paused, the fee is above that maximum, the Safe lacks the ETH, or either chain can't be read.
**Payments to Base Sepolia** follows each payout for a day from both chains' events, by CCIP message id: Sent → In
transit (its Sepolia block is final) → Delivered, or Held on Base with the reason.

**Invoices** (`/invoices`, W7): an OPERATOR bills a payer (amount, token, due date, optional PDF/PNG/JPEG). Only the
document's keccak256 goes on-chain; the file goes to the API (B2), which keeps it only if it matches that hash. The
form then shows the **pay link** to send: `https://<pay app>/invoice/<id>#doc=<secret>`. The secret sits after `#`,
so browsers never send it to a server or in a Referer header. The list shows every invoice with the money paid
against it (CLEARED, FLAGGED, AWAITING_VERDICT…); the issuer can cancel an unpaid one.

**Escrow** (`/escrow`, W9): payments the escrow held for a person (FLAGGED, AWAITING_VERDICT) are decided by two
APPROVERs (maker-checker, D57). One signs a clear or reject decision (EIP-712, with a reason code for a reject), shared
through the API (B3); a second sees it under the payment, and this browser checks it again (the checker's signature,
expiry, the payment's state, who may decide) before offering to submit it to the Escrow. The checker can't submit their
own decision, and an invoice's issuer can't decide on its payments. Cleared payments then move to the Safe with one
`settle`. Assigning unmatched transfers comes later.

**Refunds** (`apps/pay`, `/refunds`, W10): money the approvers rejected stays in the Escrow until its payer takes it
back (`claimRefund`, pull-based). The connected payer sees their rejected payments with a **Claim** button (also next
to the payment on the invoice page); frozen ones say why they can't be claimed. Money paid from Base is sent back there
from the internal `/escrow` page (**Send back to Base Sepolia**, `refundCrossChain`, W11b): anyone may press it, pays the
CCIP fee, and the money can only go to the recorded payer. That page also lists what is still waiting to be claimed.

**Pay page** (`apps/pay`, `/invoice/<id>`, W8): the payer sees the invoice as it stands on-chain, downloads the
document only after the browser has checked it against the on-chain hash (the API is untrusted), connects a wallet and
pays: approve exactly the amount, then `payInvoice` into the Escrow. The page refuses what would only get money stuck
(another wallet than the billed one, more than is left, a cancelled invoice) and warns about what will be held for
review (late, open invoices, compliance checks).

**Paying from Base** (W11b): an invoice whose payer pays from Base Sepolia is paid there, through the SpokeGateway, in USDC
or CCIP-BnM. The page shows the CCIP fee first (paid in ETH on Base). The payment reaches the hub only when the message
arrives, so the page reads both chains' events (`InvoicePaymentSent` minus `PaymentReceived`, by message id) and counts
what is still travelling as paid: from any browser, and once more just before sending, it refuses to pay twice. It looks
back about 5 hours; a message stuck for longer needs CCIP's manual execution. If the check can't be made, paying is off.

## Look and roles (W12, D89)

The product name is **Udra Treasury Layer**. Both apps share `packages/ui/src/theme.css`: one dark look, with colour
names that match shadcn/ui's, so one of its components can be copied in later. No UI package is installed. The font (Sora,
SIL Open Font License) is served by each app from `public/fonts`.

- The calico means something: a paw is one approver's signature, and the cat opens its eyes when a person is needed.
- "Rules checked" explains the engine's answer from reads the app makes anyway (`apps/app/src/lib/rules.ts`). The engine's
  own decision always wins.
- While a request runs, its form is locked, its button shows a spinner, and one message follows it from the wallet to the
  chain. Forms empty themselves after success.
- The name inside wallet signatures stays `TreasuryPolicy` (EIP-712): the deployed contracts check it.

What a wallet sees in the internal app depends on its roles in the engine (`apps/app/src/lib/access.ts`):

| Role | Pages | Actions offered |
|---|---|---|
| Operator | all | propose payments, create invoices, cancel their own invoices, execute |
| Approver | all | approve payments, sign or submit escrow decisions, execute |
| Clearer, Agent | all | execute (an agent that is also an approver still can't approve, C36) |
| No role, or not connected | Dashboard | none |

"Execute" includes moving cleared money to the Safe and sending refunds to Base. **This is convenience, not security:**
chain data is public, and the contracts check every role and signature again on every call.

## Local chain and end-to-end test (W4)

The same app runs against a local Anvil with the real contracts, deployed by `tpl-contracts`' own scripts. Addresses
are deterministic, so both chains' addresses live in `packages/shared/src/generated.ts`.

```bash
# once, and after the contracts change: in tpl-contracts
forge build && script/deploy-check.sh   # writes deployments/31337.json (Foundry >= 1.9.0)
# here
npm run generate                        # Sepolia + local addresses
```

**End-to-end test** (Playwright, `e2e/`): starts Anvil, deploys the hub and the cross-chain rollout (C71) with
their time-locked changes, starts the API (`pl-backend`, built; documents in memory) and both apps built for the local
chain (the pay app on its own port, a separate origin), then runs: the payment flow in three browser profiles (propose → shared → two approvals → execute
→ the payee is paid; a tampered approval and a second execute stopped, W3a); invoices (paid → CLEARED, wrong payer →
FLAGGED, cancel, W7); and the pay page (link with a document → verified → approve + pay → CLEARED; another wallet
refused; a swapped or made-up document link never offered, W8); and payments from Base (fee, pay, CLEARED; a stuck message
never paid twice; a rejected payment sent back, W11b); and payouts to Base (proposed, approved, delivered; stuck, held and
too expensive ones, W11c).

```bash
npx playwright install chromium         # once
# CONTRACTS_DIR / BACKEND_DIR default to tpl-contracts and pl-backend next to this repo
DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/e2e npm run e2e
```

The test wallet is wagmi's `mock` connector (`?as=0x…` in the URL; Anvil holds the keys of its default accounts).
It exists only in a build with `NEXT_PUBLIC_HUB_CHAIN=anvil` and `NEXT_PUBLIC_E2E_WALLET=1`; the Sepolia build never
has it. CI runs the same test (`.github/workflows/e2e.yml`).

## Contracts

`packages/shared/src/generated.ts` holds typed ABIs and Sepolia + local addresses. It is generated from a local `tpl-contracts`
checkout and committed:

```bash
# in tpl-contracts
forge build
# here (forge must be on PATH; CONTRACTS_DIR defaults to tpl-contracts next to this repo)
npm run generate
```

## Demo deployment (W5, D66)

The demo runs at one public URL: **https://pl-web-xi.vercel.app**. Testnet only: the contracts, not the
website, enforce the limits, roles and approvals.

**Vercel project settings:** Root Directory = `apps/app` (W6), framework Next.js; Vercel installs from the
repository root (npm workspaces) and builds only that app.

Hosting settings (environment variables, all public by design, built into the browser bundle):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_REOWN_PROJECT_ID` | the Reown project ID; add the demo domain to its allowed domains |
| `NEXT_PUBLIC_SEPOLIA_RPC_URL` | optional: a Sepolia RPC URL with a browser key restricted to the demo domain |
| `NEXT_PUBLIC_API_URL` | the signature service: `https://pl-backend-828618143163.asia-southeast1.run.app` (its `CORS_ORIGINS` lists the demo URL) |
| `NEXT_PUBLIC_BASE_SEPOLIA_RPC_URL` | both apps, recommended: a Base Sepolia RPC URL with the same browser-key restriction (W11b, W11c) |
| `NEXT_PUBLIC_PAY_URL` | internal app only: the pay app's URL, for the pay links the invoice form shows |

**The pay app** is a second Vercel project from the same repository: Root Directory = `apps/pay`, the same three
`NEXT_PUBLIC_` values as above (its domain also goes on the Reown allowed domains, the RPC key's allowed origins and
the API's `CORS_ORIGINS`).

Every response of both apps carries security headers (`packages/shared/src/securityHeaders.ts`): no framing (clickjacking), no MIME
sniffing, a strict referrer policy, HTTPS only. A full Content-Security-Policy comes with the production split into
`app.` and `pay.` subdomains (D66).

## Checks

`npm run lint` (with the app-boundary check), `npm run typecheck`, `npm test`, `npm run build`, at the root: each runs
in every workspace (the same as CI). CI also runs `npm audit` as a
report-only step (see D65: a zod advisory inside AppKit with no fix on zod 3).
