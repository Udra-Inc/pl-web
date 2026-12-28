#!/usr/bin/env bash
# Local stack for the Playwright test (W4): Anvil with Glamsterdam rules, the hub deployed by tpl-contracts' own
# scripts (same as Sepolia), the time-locked members executed, the cross-chain rollout (C71: it replaces the registry
# and the escrow, so the app must run against those), and the API (pl-backend: signatures, and invoice
# documents since B2, escrow decisions since B3) on top.
# Needs: Foundry >= 1.9.0 (D63), jq, Node 22, a Postgres for the API (DATABASE_URL), and two checkouts:
#   CONTRACTS_DIR (default: tpl-contracts next to tpl-web, built: `forge build`) and BACKEND_DIR (default: pl-backend
#   next to tpl-web, built:
#   `npm ci && npm run build`). Stays in the foreground until stopped; Playwright starts and stops it.
set -euo pipefail

WEB_DIR="$(cd "$(dirname "$0")/.." && pwd)" # apps/app
REPO_DIR="$(cd "$WEB_DIR/../.." && pwd)"   # tpl-web
CONTRACTS_DIR="$(cd "${CONTRACTS_DIR:-$REPO_DIR/../tpl-contracts}" && pwd)"
BACKEND_DIR="$(cd "${BACKEND_DIR:-$REPO_DIR/../pl-backend}" && pwd)"
RPC=http://127.0.0.1:8545
API_PORT=3001
CHANGE_DELAY=600 # [seconds] DeployHub's CHANGE_DELAY (05b §1.9)
: "${DATABASE_URL:?set DATABASE_URL to an empty Postgres database for the API}"

anvil --hardfork amsterdam --gas-limit 60000000 --port 8545 --silent &
PIDS=($!)
trap 'kill "${PIDS[@]}" 2> /dev/null || true' EXIT
for _ in $(seq 1 50); do cast chain-id --rpc-url "$RPC" > /dev/null 2>&1 && break; sleep 0.2; done

cd "$CONTRACTS_DIR"
export FOUNDRY_HARDFORK=amsterdam
run_script() { forge script "script/$1.s.sol" --rpc-url "$RPC" --broadcast --slow > /dev/null; }
execute_after_delay() {
  cast rpc evm_increaseTime "$CHANGE_DELAY" --rpc-url "$RPC" > /dev/null
  cast rpc evm_mine --rpc-url "$RPC" > /dev/null
  run_script ExecuteChanges
}
# Same scripts, same order as tpl-contracts' script/deploy-check.sh: the addresses in generated.ts come from there.
run_script DeployHub
execute_after_delay
run_script DeployHubCcip
execute_after_delay
run_script DeploySpoke
run_script QueueLanes
execute_after_delay

# The web app has the local addresses built in (packages/shared/src/generated.ts): stop early if this deploy moved them.
DEPLOYMENT="$CONTRACTS_DIR/deployments/31337.json"
node "$WEB_DIR/e2e/check-addresses.mjs" "$DEPLOYMENT" "$REPO_DIR/packages/shared/src/generated.ts"

cd "$BACKEND_DIR"
# NODE_ENV=test, not production: documents (B2) use the in-memory store here, which production refuses (D70).
NODE_ENV=test PORT=$API_PORT MIGRATE_ON_START=true RPC_URL="$RPC" CHAIN_ID=31337 \
  PAYMENT_MODULE="$(jq -r .paymentModule "$DEPLOYMENT")" POLICY_ENGINE="$(jq -r .engine "$DEPLOYMENT")" \
  TREASURY_SAFE="$(jq -r .safe "$DEPLOYMENT")" INVOICE_REGISTRY="$(jq -r .registry "$DEPLOYMENT")" \
  ESCROW="$(jq -r .escrow "$DEPLOYMENT")" \
  DOCUMENT_STORE=memory CORS_ORIGINS=http://localhost:3100,http://localhost:3102 \
  node dist/main.js &
PIDS+=($!)
# Stop (and fail Playwright's wait) as soon as Anvil or the API exits. A loop, not `wait -n`: macOS ships bash 3.2.
while kill -0 "${PIDS[0]}" 2> /dev/null && kill -0 "${PIDS[1]}" 2> /dev/null; do sleep 1; done