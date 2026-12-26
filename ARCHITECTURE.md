# Architecture

**Status:** Approved plan; implementation is underway.  
**Scope:** Sepolia staging application described by `PRD.md`. Mainnet is a later, separately approved environment.

## 1. Recommendation

Keep the existing React/Vite/TypeScript application. Use Ethereum Sepolia (chain ID `11155111`) for the first end-to-end deployment. Use Uniswap v4 standard pools without hooks. Swap quotes come from the official v4 Quoter through the connected wallet's RPC, using the actual pool state. No Trading API key or quote proxy is required for this single-pool quote flow. The wallet signs and submits all state-changing user transactions.

The static app can perform read-only quotes directly through the wallet RPC. Use a read-only analytics source (prefer a verified v4 subgraph through The Graph where Sepolia coverage is confirmed); gate analytics implementation on confirming that data source and its cost. If there is no usable Sepolia v4 index, choose a small event-indexing service or narrow the first analytics release before implementation rather than silently showing incomplete data. Any future credentialed service must remain server-side.

Do not write custom swap, pool, router, vault, hook, or position contracts. Use official deployed Uniswap v4 contracts and Quoter. For test assets, prefer issuer-published Sepolia tokens after address/decimals verification. If there is no suitable pair, a minimal test-only ERC-20 may be used only after that fallback is approved; it must be clearly marked as valueless test currency and unavailable in production configuration.

## 2. Protocol and network evaluation

| Option | Fit | Decision |
| --- | --- | --- |
| Ethereum Sepolia | Matches the current interface and standard Ethereum wallet workflows; Uniswap Trading API lists chain `11155111` as a supported testnet. Official v4 deployment docs list Sepolia PoolManager, PositionManager, Quoter, StateView, and Universal Router addresses. | **Recommend for staging.** |
| Unichain Sepolia | Official v4 test deployment and API support; useful if Unichain itself is part of the product direction. It adds chain-specific UX and deployment assumptions without a stated product need. | Defer unless user selects Unichain. |
| Ethereum mainnet | Real assets, production liquidity, and realistic market data. | Exclude from this approval and from initial implementation. Separate explicit approval required. |
| Uniswap v2 | Simple full-range constant-product positions, but does not satisfy configurable concentrated ranges or current v4 integration direction as well. | Do not target initially. |
| Uniswap v3 | Mature concentrated-liquidity model and SDK; official subgraph has rich historical data. Still a separate contract/position model from v4. | Reasonable fallback if v4 data/API coverage blocks the requested workflows. |
| Uniswap v4 | Current official SDK recommendation for new integrations; concentrated positions plus hooks and singleton PoolManager. Hook power adds risk, so the app should initially allow only standard pools with no hooks. | **Recommend, standard no-hook pools only.** |

Do not hard-code a router address copied from a single chain or assume contract addresses match between chains. Resolve/verify the chain-specific address against Uniswap’s official deployment page and the API’s supported-chain data; check returned transaction `chainId` and `to` before presenting a signature request.

## 3. Application boundaries

```text
Browser (React + TypeScript)
  ├─ Wallet adapter (typed EIP-1193/EIP-6963 injected wallets)
  ├─ Domain services (swap, liquidity, portfolio analytics)
  ├─ Token registry (chain, address, decimals, symbol, trust label)
  └─ wallet RPC `eth_call` ── Sepolia Uniswap v4 Quoter
                               └─ simulates exact-input quote for standard pool fee tiers

Wallet signs and broadcasts user transactions ──> Sepolia
Quote simulation is a read-only call and sends no transaction.
```

No application database is required for the first version if wallet positions and history can be reconstructed from chain/indexed data. Do not persist addresses or user analytics server-side by default. Add a database only if the approved analytics source requires a small ingestion/cache layer.

### Frontend modules and interfaces

- `wallet`: `connect()`, `disconnect()`, `getAccount()`, `getChainId()`, `switchChain(chainId)`, `watchAccount()`, and read-only native/ERC-20 balances. The M1 adapter uses EIP-1193/EIP-6963 because the npm registry could not be reached from this environment. Reassess wagmi/viem before adding transaction construction or validation.
- `tokenRegistry`: `listTokens(chainId)`, `getToken(chainId, address)`. Returns verified token metadata; symbols are display labels, addresses plus chain IDs are identity. Reject unknown tokens in the initial allowlist flow.
- `swapService`: `getQuote(input)`, `getApproval(input)`, `buildSwap(input)`, `submit(tx)`, `watchReceipt(hash)`. Quote values are raw integer strings plus explicit token decimals. Quote freshness, allowed chain, selected tokens, route, expiry, slippage, and minimum output are verified before enabling confirmation.
- `liquidityService`: `listPools()`, `listPositions(owner)`, `getPosition(tokenId)`, `checkApproval(action)`, `createPosition(input)`, `increasePosition(input)`, `decreasePosition(input)`, `claimFees(input)`. Inputs include chain, protocol `V4`, token addresses, fee/tick or price range, amounts, and user wallet. Returned transactions are treated as untrusted until validated.
- `analyticsService`: `getPoolHistory(poolKey, interval)`, `getPositionSnapshot(owner, tokenId)`, `calculatePnl(position, events, prices)`, `calculateImpermanentLoss(position, entry, current)`, `simulateRanges(poolHistory, assumptions, candidateRanges)`. Every value carries `asOfBlock`/timestamp, source, and completeness metadata.
- `transactionGuard`: validates chain ID, `from`, destination allowlist, calldata presence, value, spender, allowance amount, gas fields, quote expiry, and user-selected maximum slippage. The UI displays the resulting transaction summary before wallet confirmation.

## 4. Data flows

### Swap

1. User connects wallet; app reads chain/account and token balances from the wallet/RPC. No connection prompt on page load.
2. User selects allowlisted tokens and exact-input amount. Client parses decimal text into integer base units without floating-point arithmetic.
3. Debounced exact-input quote calls the official Sepolia v4 Quoter for the standard no-hook fee tiers through wallet RPC `eth_call`.
4. UI shows the highest available direct-pool output, fee tier and minimum received at the configured slippage. A missing or illiquid pool fails closed.
5. Before signature, transaction data is checked against the user’s request and chain-specific Universal Router/Permit2 allowlists. Approval UI names spender and exact/max amount; never request an unlimited approval silently.
6. Wallet presents every approval/swap for explicit confirmation. App submits through wallet/RPC, tracks pending/confirmed/reverted, and refreshes balances and position state.

`src/lib/v4Swap.ts` builds single-hop native ETH-to-USDC and USDC-to-native-ETH payloads for the official Sepolia Universal Router, with a short deadline and minimum output. `src/lib/permit2.ts` checks the USDC-to-Permit2 and Permit2-to-Router allowance layers and constructs exact-amount approval calls. `src/lib/swapExecution.ts` simulates and estimates the Router call, checks the selected account and Sepolia chain before wallet submission, and tracks receipts. Every approval and swap is separately confirmed by the wallet.

On Sepolia, exclude UniswapX routes unless official support and user requirements change; current official chain support does not list Sepolia for UniswapX. Use a classic AMM route and fail closed on unknown routing types.

### Liquidity

1. Discover only allowlisted standard v4 pools (no hooks); show current pool key, fee/tick spacing, price, and data freshness.
2. User selects price range and deposit amounts. Display token amounts, estimated gas, and the risk that out-of-range positions stop earning fees and can become one-sided.
3. Call LP API approval check; validate spender/transaction or permit domain and values. Show approval details.
4. Call LP API create/increase/decrease/claim route; validate transaction chain, recipient/from, PositionManager destination, value and calldata. Display summary, range and maximum token amounts before wallet signing.
5. Track transaction and position NFT changes. Never infer success from API success alone; require on-chain receipt and refreshed position state.

### Analytics

Use v4 pool ID/PoolKey semantics (pool IDs are hashes; not pool contract addresses). Historical price, volume, swaps, position activity, and fees come from a verified indexed source. Use RPC reads for current state and to cross-check critical fields. Show source, block/time, freshness, gaps, and uncertainty. Compute PnL from deposits/withdrawals/current position value/claimed and unclaimed fees with explicit valuation assumptions; calculate HODL benchmark from the same entry amounts and same time interval. Report gas separately unless the user explicitly selects net-of-gas PnL. Range analysis is a historical replay/scenario, not a return forecast or investment recommendation.

## 5. Framework and dependency choices

- Keep React, Vite and TypeScript already in the repository.
- The initial wallet milestone uses a small typed EIP-1193/EIP-6963 adapter for injected wallets. The npm registry returned DNS `ENOTFOUND`, so wagmi/viem could not be installed. Reassess those established libraries before implementing transaction submission and validation. Add WalletConnect only if multi-device support is approved.
- Prefer `@uniswap/sdk-core` and `@uniswap/v4-sdk` for pool and position work when package access is available. The current app uses a small ABI encoder for standard no-hook Router payloads because npm registry access failed. It has unit coverage for both directions and approval calls. This encoder performs no swap math. Before adding routes or hooks, migrate transaction encoding to the official SDK or add an independent official-SDK calldata fixture.
- Use an established chart library only after an analytics view is accepted; first choose a maintained library with accessible tables/labels and no unnecessary charting backend.
- Add Vitest/Testing Library for domain/UI tests, MSW for API fixtures, and Playwright for browser flows. Use Anvil/Foundry or an approved local EVM fixture for transaction integration tests; no real funds.

## 6. Data-source gate

The official v4 subgraph documentation establishes supported schema and mainnet examples, but availability of a maintained Sepolia v4 subgraph must be verified before building the analytics screens. Milestone 0 must confirm the endpoint, schema, indexing lag, and cost. Preferred order: (1) verified The Graph v4 Sepolia subgraph; (2) approved provider with suitable v4 indexing; (3) a narrowly scoped D1/event ingestion worker for the project’s known test pools, if the cost/maintenance is approved. Do not use a random public endpoint as a production dependency.

## 7. Proposed architecture decisions

| ID | Proposed decision | Reason / revisit trigger |
| --- | --- | --- |
| ADR-001 | Ethereum Sepolia staging only | Existing UI target; official API and v4 deployments exist. Revisit only if product chooses another ecosystem. |
| ADR-002 | v4 standard pools, no hooks | New integration direction and LP features; exclude custom hook risk. Revisit if hook support is a product requirement. |
| ADR-003 | Direct v4 Quoter for selected-pool quotes; evaluate official LP API for positions | User requires quote to reflect a pool's live state. A direct Quoter call avoids unrelated aggregator routes and quote API credentials. |
| ADR-004 | React/Vite + EIP-1193/EIP-6963 for M1, reassess wagmi/viem before transaction milestones | Preserves the current app and enables read-only wallet integration without new packages. |
| ADR-005 | Existing GitHub Pages static frontend | Direct Quoter calls use wallet RPC and require no quote proxy. |
| ADR-006 | Verify analytics source before implementation | Historical data quality/cost materially affects PnL and range features. |
| ADR-007 | Mainnet disabled until separate explicit approval | Prevent accidental real-funds use; separate environment and release gate. |

## 8. Official references

- [Uniswap SDK overview](https://developers.uniswap.org/docs/sdks/overview)
- [Uniswap v4 deployments](https://developers.uniswap.org/docs/protocols/v4/deployments)
- [Uniswap v4 quoting guide](https://developers.uniswap.org/docs/sdks/v4/guides/swapping/quoting)
- [Liquidity Provisioning API guide](https://developers.uniswap.org/docs/liquidity/liquidity-provisioning-api/integration-guide)
- [v4 subgraph queries](https://developers.uniswap.org/docs/ecosystem/subgraphs/concepts/v4/queries)
