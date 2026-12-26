# Tasks

**Status:** M3 bidirectional ETH/USDC execution and bounded Permit2 approvals implemented locally; live-provider verification remains open.  
Task IDs map to milestones in `PLANS.md`.

## M0 — Scope and readiness

- [x] T0.1 Confirm Sepolia staging, v4 standard pools, exact-input swap first, and mainnet exclusion.
- [x] T0.2 Confirm initial test pair, chain ID, addresses, decimals and explorer links from authoritative sources. Current UI pair is native Sepolia ETH/USDC.
- [ ] T0.3 Verify whether LP API access is needed for v4 create/manage/fees operations; record key handling if selected.
- [ ] T0.4 Verify LP API Sepolia support for v4 create/manage/fees operations.
- [ ] T0.5 Verify current The Graph v4 Sepolia index/schema/lag/cost; choose approved fallback if unavailable.
- [ ] T0.6 Confirm staging host and budget ceiling; no paid provisioning until approved.
- [x] T0.7 Record accepted decisions and update `DECISIONS.md`.

## M1 — Foundation and wallet

- [x] T1.1 Add typed chain and token registry for the initial Sepolia native ETH/USDC pair.
- [x] T1.2 Add typed EIP-1193/EIP-6963 injected wallet discovery. Reassess wagmi/viem before transaction work because registry access failed.
- [x] T1.3 Implement connect/local disconnect, account/chain subscriptions, chain switching and error states.
- [x] T1.4 Read native/token balances and format amounts using integer-safe math.
- [x] T1.5 Add typed wallet/token modules with loading, empty, and error states.
- [x] T1.6 Add unit tests for exact amount parsing and read-only balance calls. Full browser-wallet interaction tests remain for M6 E2E coverage.

## M2 — Onchain v4 quotes

- [x] T2.1 Call the official Sepolia v4 Quoter from the wallet using read-only `eth_call`.
- [x] T2.2 Encode standard no-hook pool quote parameters and probe common v4 fee tiers.
- [x] T2.3 Display best available output, pool fee tier and slippage-adjusted minimum received.
- [x] T2.4 Debounce quote requests and prevent stale responses from replacing current input results.
- [ ] T2.5 Display price impact, execution gas estimate and quote age where they can be derived safely.
- [ ] T2.6 Verify quote against a live Sepolia pool and perform browser-wallet smoke test. The current environment cannot reach npm registry or GitHub, so no live provider/browser check has been completed.

## M3 — Swap transactions

- [x] T3.1 Add ERC-20 and Permit2 allowance reads, exact amount approvals and 30-minute Permit2 expiry for USDC input.
- [x] T3.2 Add bounded exact-input v4 transaction construction in both directions with amountOutMinimum and short swap deadline.
- [x] T3.3 Add transaction detail confirmation and wallet signature prompt.
- [x] T3.4 Submit via wallet/RPC, track pending/success/revert, refresh balances.
- [ ] T3.5 Test signature rejection, insufficient funds, chain change, stale quote, failed receipt and timeout.
- [ ] T3.6 Complete Sepolia swap smoke test and record explorer evidence.

## M4 — Liquidity

- [ ] T4.1 Add standard v4 pool discovery and hook/token allowlists.
- [ ] T4.2 Add current position enumeration and details using verified chain/index data.
- [ ] T4.3 Add LP approval/Permit2 validation and visible spender/amount.
- [ ] T4.4 Implement create and range display with max-amount and out-of-range warnings.
- [ ] T4.5 Implement increase, decrease and fee claim; validate all returned transactions.
- [ ] T4.6 Verify each operation on Sepolia and cover revert/rejection cases.

## M5 — Analytics

- [ ] T5.1 Implement data adapter with source, block/time, completeness and freshness metadata.
- [ ] T5.2 Add price and volume history chart/table with gap/staleness messaging.
- [ ] T5.3 Implement position cashflow and valuation ledger; label assumptions and exclude/identify gas clearly.
- [ ] T5.4 Implement PnL and same-period HODL benchmark with precision-safe math.
- [ ] T5.5 Implement impermanent-loss comparison for the same initial token amounts.
- [ ] T5.6 Implement historical range replay with documented fee, rebalancing and data assumptions.
- [ ] T5.7 Add property/boundary tests for math, missing data and timezones.

## M6 — CI and staging

- [ ] T6.1 Add lint, build, unit, component, Worker integration and browser test jobs.
- [ ] T6.2 Scope GitHub Actions permissions per job; pin third-party Actions to reviewed full commit SHAs.
- [x] T6.3 Add staging deployment workflow; do not target mainnet.
- [ ] T6.4 Add smoke test, rollback, monitoring, API quota and key-rotation runbook.
- [ ] T6.5 Review dependency licenses/vulnerabilities, accessibility, CSP/security headers and error logging.
- [x] T6.6 Obtain staging publish approval and deploy only after the approved review. GitHub Pages workflow run 51893847766 succeeded.

## Deferred

- [ ] D1 Mainnet support and deployment — separate approval and release plan required.
- [ ] D2 UniswapX and cross-chain routing — not available on Sepolia per current official support list; scope and chain support required.
- [ ] D3 Hook-enabled pools — requires hook security review and explicit product need.
- [ ] D4 WalletConnect — add only if the user needs non-injected/mobile wallet support.
- [ ] D5 Automated LP rebalancing, custody, vaults, custom router or strategy contracts — out of scope.
