#!/usr/bin/env bash
# Local stack for the Playwright test (W4): Anvil with Glamsterdam rules, the hub deployed by tpl-contracts' own
# scripts (same as Sepolia), the time-locked members executed, and the signature API (pl-backend) on top.
# Needs: Foundry >= 1.9.0 (D63), jq, Node 22, a Postgres for the API (DATABASE_URL), and two checkouts:
#   CONTRACTS_DIR (default ../tpl-contracts, built: `forge build`) and BACKEND_DIR (default ../pl-backend, built:
#   `npm ci && npm run build`). Stays in the foreground until stopped; Playwright starts and stops it.
set -euo pipefail

CONTRACTS_DIR="$(cd "${CONTRACTS_DIR:-../tpl-contracts}" && pwd)"
BACKEND_DIR="$(cd "${BACKEND_DIR:-../pl-backend}" && pwd)"
WEB_DIR="$(cd "$(dirname "$0")/.." && pwd)"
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
forge script script/DeployHub.s.sol --rpc-url "$RPC" --broadcast --slow > /dev/null
cast rpc evm_increaseTime "$CHANGE_DELAY" --rpc-url "$RPC" > /dev/null
cast rpc evm_mine --rpc-url "$RPC" > /dev/null
forge script script/ExecuteChanges.s.sol --rpc-url "$RPC" --broadcast --slow > /dev/null

# The web app has the local addresses built in (src/contracts/generated.ts): stop early if this deploy moved them.
DEPLOYMENT="$CONTRACTS_DIR/deployments/31337.json"
node "$WEB_DIR/e2e/check-addresses.mjs" "$DEPLOYMENT" "$WEB_DIR/src/contracts/generated.ts"

cd "$BACKEND_DIR"
NODE_ENV=production PORT=$API_PORT MIGRATE_ON_START=true RPC_URL="$RPC" CHAIN_ID=31337 \
  PAYMENT_MODULE="$(jq -r .paymentModule "$DEPLOYMENT")" POLICY_ENGINE="$(jq -r .engine "$DEPLOYMENT")" \
  TREASURY_SAFE="$(jq -r .safe "$DEPLOYMENT")" CORS_ORIGINS=http://localhost:3100 \
  node dist/main.js &
PIDS+=($!)
# Stop (and fail Playwright's wait) as soon as Anvil or the API exits. A loop, not `wait -n`: macOS ships bash 3.2.
while kill -0 "${PIDS[0]}" 2> /dev/null && kill -0 "${PIDS[1]}" 2> /dev/null; do sleep 1; done