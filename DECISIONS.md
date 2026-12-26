# Architecture Decisions

**Status:** Approved recommendations. The user approved the plan. Follow-up changes require a documented reason.

## ADR-001 — Ethereum Sepolia for staging

- **Status:** Approved
- **Decision:** Use Ethereum Sepolia (`11155111`) for the first end-to-end staging release; keep all transaction paths Sepolia-only.
- **Reason:** The existing app targets Sepolia, and the current official Uniswap Trading API supported-chain list and v4 deployment documentation include Ethereum Sepolia.
- **Alternatives:** Unichain Sepolia or Base Sepolia. Choose one only if product priority changes.
- **Revisit when:** User approves a different network or test environment cannot satisfy liquidity/analytics needs.

## ADR-002 — Uniswap v4 standard pools

- **Status:** Approved
- **Decision:** Use v4 SDK and official v4 deployments for LP lifecycle and analytics, and restrict initial pool selection to pools with no hook.
- **Reason:** PRD includes concentrated liquidity ranges and position management; official SDK docs recommend v4 SDK for new hook/singleton integrations. No product requirement calls for custom hook behavior.
- **Alternatives:** v3 provides a mature position and analytics path but is a distinct protocol; v2 does not provide chosen concentrated-range workflows.
- **Revisit when:** v4 endpoint/index coverage is inadequate, or a hook use case is explicitly approved.

## ADR-003 — Onchain v4 quotes, wallet-submitted swaps

- **Status:** Approved
- **Decision:** Quote a selected standard no-hook v4 pool by calling Uniswap's Sepolia Quoter through the connected wallet's RPC. Submit swaps through the user's wallet after the transaction flow is implemented and guarded. Evaluate the official LP API separately for position operations.
- **Reason:** The user requires the quote to reflect the selected pool's live onchain state. The Quoter simulates the exact pool and input amount without sending a transaction or requiring a hosted quote API key.
- **Alternatives:** The Trading API may find a better multi-pool/aggregated route, but it does not guarantee a quote from the specific pool selected in the UI.
- **Revisit when:** The Quoter deployment, wallet RPC, or selected pool cannot satisfy quote and execution requirements.

## ADR-004 — Existing frontend and typed wallet libraries

- **Status:** Approved with implementation adjustment noted below
- **Decision:** Retain React/Vite/TypeScript. M1 uses a typed EIP-1193/EIP-6963 adapter for injected wallet discovery and read-only balances. Reassess wagmi/viem before transaction milestones.
- **Reason:** `npm install wagmi viem @tanstack/react-query` could not reach `registry.npmjs.org` because DNS resolution failed. The read-only wallet milestone can proceed with the existing runtime and browser wallet standards. Do not build transaction routing or complex calldata validation from scratch if SDK installation remains unavailable.
- **Alternatives:** Add wagmi/viem when registry access is restored. WalletConnect stays deferred until multi-device support is required.

## ADR-005 — Static frontend for onchain quoting

- **Status:** Approved
- **Decision:** Keep the existing GitHub Pages static frontend for wallet and direct Quoter calls. Do not add a quote Worker or API-key secret.
- **Reason:** Direct onchain quote calls work from the browser through the connected wallet's RPC and match the selected pool requirement.
- **Revisit when:** An approved feature needs a credentialed API or indexed data gateway.

## ADR-006 — Analytics provider is a pre-implementation gate

- **Status:** Open implementation verification gate
- **Decision:** First verify the v4 Sepolia indexed data source, schema, lag and cost. Prefer a verified The Graph endpoint. If none exists, present the fallback and its cost/maintenance before selecting it.
- **Reason:** Historical pool series and position cashflows are prerequisites for responsible PnL/IL and range comparisons; stale or incomplete data must not appear authoritative.

## ADR-007 — Mainnet is separate

- **Status:** Approved
- **Decision:** No mainnet support or production deployment in initial scope. Require a separate explicit approval and release checklist.
- **Reason:** Mainnet transactions risk real assets; `AGENT.md` explicitly requires approval before mainnet deployments and says never to use real funds in development.
