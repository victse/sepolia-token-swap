# Implementation Plan

**Status:** Approved by the user. M1 implementation is underway.  
**Release target:** Sepolia staging. Mainnet production is explicitly outside this plan.

## Goals

Deliver the PRD workflows in safe, reviewable milestones while preserving the current React/Vite application. Keep protocol operations in official Uniswap interfaces/SDKs, keep API credentials server-side, and require a wallet signature for every state-changing approval or position/swap transaction.

## Milestones

### M0 — Confirm scope and external service readiness

**Deliverables:** approved chain/protocol/token scope; verified Sepolia v4 analytics source and schema; cost notes; final dependency and deployment choices; address registry generated from official docs.  
**Acceptance:** The analytics source returns correct v4 pool/position data or an explicitly approved fallback is selected; token pair addresses and decimals are verified from authoritative sources; available pool fee tiers and liquidity are checked; no secrets committed.  
**Gate:** stop if Sepolia liquidity endpoints or data source cannot satisfy workflows; ask only for a material product/cost decision.

### M1 — Application foundation and wallet

**Deliverables:** typed domain models, chain/token registry, EIP-1193/EIP-6963 injected-wallet adapter, network guard, read-only balances, wallet errors, accessible layout and route shell.  
**Acceptance:** connect/disconnect, account changes, chain changes, unsupported-network state and Sepolia switching work; balances match onchain values; no private key is requested or stored; network mismatch disables all transaction actions. Reassess wagmi/viem when registry access is available before transaction milestones.

### M2 — Read-only pools and swap quotes

**Deliverables:** direct read-only quote calls to the Sepolia v4 Quoter for standard no-hook pools, token selection, debounced exact-input quotes, quote summary and slippage controls.  
**Acceptance:** quotes reflect the selected pair's onchain pool state and fee; the UI shows output and minimum received; invalid input, missing/illiquid pools, RPC errors and stale responses fail safely; no transaction is submitted in this milestone.

### M3 — Sepolia swap execution

**Deliverables:** bounded exact-input routes in both directions, ERC-20/Permit2 allowance checks with exact amounts and short expiry, payload validation, explicit transaction review, wallet submission and receipt tracking.  
**Acceptance:** successful test swap can be independently verified in Sepolia explorer; rejected signature, insufficient balance, stale quote, excessive price impact, chain switch, revert and RPC/API timeout are handled; destination and `chainId` are checked before wallet prompt; approval spender and amount are shown; unknown routes/routers fail closed.

### M4 — Liquidity position lifecycle

**Deliverables:** v4 standard-pool discovery, position display, create, increase, decrease and claim-fees flows via LP API.  
**Acceptance:** one test position can be created, read, increased, decreased and fees claimed using the wallet; every transaction is independently verified; range, token amounts, fee tier/tick spacing, approval, gas estimate and out-of-range risk are visible; pools with hooks/unknown token addresses are excluded.

### M5 — Analytics and range scenarios

**Deliverables:** historical pool prices/volume, position history, fees, PnL, HODL comparison, impermanent loss and historical range scenario analysis.  
**Acceptance:** analytics calculations have unit tests and deterministic fixtures; all results show timeframe, data source and freshness; missing history is reported rather than silently treated as zero; PnL separates fees and gas and discloses valuation assumptions; scenario results are historical estimates and are not described as forecasts.

### M6 — Hardening and staging release

**Deliverables:** CI for lint/build/unit/integration/e2e tests, dependency/security review, deployment runbook, staging deployment and smoke test.  
**Acceptance:** clean install/build and automated suites pass; staging has no mainnet transaction route; GitHub Actions permissions are job-scoped and Actions are pinned to reviewed immutable SHAs; no test secret is in git/history; staging workflows pass with Sepolia only; explicit release checklist completed.

### M7 — Mainnet readiness (not part of current approval)

Separate proposal required. Must include a production token policy, threat-model update, independent contract-address verification, mainnet fork and small-value operational tests, monitoring, incident response, budget caps and explicit production/mainnet authorization. No mainnet deployment or real-fund transaction is included in M0–M6.

## Testing strategy

- **Unit:** decimal/base-unit parsing; token and chain validation; v4 Quoter ABI encoding/decoding; fee-tier selection; quote expiry and slippage/min-output logic; router/transaction allowlist; position tick/range calculations; PnL/IL and HODL math; data freshness and missing-history handling.
- **Component:** wallet states, network mismatch, token selection, quotes, approval review, transaction confirmation status and accessible error handling using deterministic API fixtures.
- **Integration:** mocked wallet RPC calls to the v4 Quoter with official calldata fixtures; local EVM for ERC-20 balances/allowances and transaction receipts; v4 SDK calculations cross-checked with official fixtures.
- **End-to-end:** Sepolia connect, quote, approval and swap, then position create/manage/claim using only approved test tokens and test ETH. Verify transaction hashes in explorer and read state again onchain.
- **CI:** lint, TypeScript/build, unit/component, API integration, and browser E2E; separately run a scheduled or manually gated Sepolia smoke test. No test relies on mainnet or user funds.

## Delivery controls

- PRs must include tests for transaction and calculation behavior and update `TASKS.md`/`PROGRESS.md`.
- No contract write is enabled before payload review and domain-specific tests.
- No public staging deployment until the requested staging approval is in place.
- No paid resource or production/mainnet deployment without explicit user approval, per `AGENT.md`.
- Any requirement or protocol change is recorded in `ARCHITECTURE.md`/`DECISIONS.md` before implementation continues.
