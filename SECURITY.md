# Security Requirements and Threat Model

**Status:** Design baseline for Sepolia staging; update before any real-fund/mainnet use.

## Assets and trust boundaries

- User assets and wallet signing authority (highest impact).
- Wallet addresses, balances and publicly observable position history (privacy-sensitive in context).
- RPC providers and any future analytics credentials.
- Quotes, approval messages, calldata and transaction status from external providers or chains (untrusted input).
- UI token metadata and any pool/token supplied by an indexer (untrusted display/input).
- CI credentials and staging/production deployment authority.

Trust boundaries: browser ↔ wallet extension; browser ↔ RPC provider; CI ↔ hosting provider; app ↔ public blockchain/indexer.

## Mandatory controls

### Wallet and transaction safety

- Never request, receive, store, transmit or log private keys, seed phrases, raw wallet credentials or signed payloads beyond the necessary immediate broadcast operation.
- Ask for wallet connection only after user action. Request only account access needed by the feature. Do not persist addresses server-side by default.
- Keep all transaction flows Sepolia-only until a separate mainnet authorization. Fail closed when chain ID is unknown, stale or changed between quote and signature.
- Validate API transaction `chainId`, `from`, destination, calldata, value, recipient, deadline/expiry and relevant gas fields against the user’s intended operation. Reject unknown router/PositionManager/Permit2 destinations and unknown routing types.
- Show the exact token, amount, spender/recipient, chain, route, minimum output, price impact, gas estimate, quote age and maximum slippage before signature. Never sign or submit automatically.
- Prefer exact-needed approvals or supported Permit2 typed-data flow; disclose spender and expiry/value. Never silently request unlimited approvals. Validate Permit2 domain, chain, verifying contract and typed message before signature.
- Enforce an app maximum slippage and configurable user limit; reject malformed/negative/zero/overflow input. Quotes are indicative and can change before inclusion.
- Use integer/base-unit math and token decimals from verified contract data; do not use JS floating point for token amounts or PnL.
- Treat user tokens as untrusted contracts: initially restrict to an allowlist; display address and chain; account for fee-on-transfer/rebasing/non-standard ERC-20 behavior by excluding unsupported types.
- Require transaction receipt and refreshed onchain state before reporting success. Handle wallet rejection, wrong chain, insufficient balance/allowance, simulation/revert, replacement, dropped transaction, RPC outage and indexer lag.

### Read-only quote calls

- The quote path calls the verified Sepolia v4 Quoter through the connected wallet's RPC using `eth_call`. It does not need an API key, private key, backend signer, or write permission.
- Quote only allowlisted token pairs and standard no-hook fee tiers. Validate returned ABI data, reject zero output, debounce requests, and discard stale results.
- Quote calls are estimates from current pool state. Before native ETH to USDC execution, refresh the quote, enforce 0.5% minimum received and set a five-minute deadline. Live liquidity can still change, so simulation can fail and execution can revert.
- USDC input uses two checked approval layers. ERC-20 approval to Permit2 is exact to the current input amount. Permit2 approval to the Router is exact to that amount and expires after 30 minutes. The UI names both spenders and each wallet action is separately confirmed.
- The wallet RPC provider can observe network requests and wallet address context. Do not send seed phrases or private keys to the RPC. Avoid logging full wallet requests or transaction data.
- Use HTTPS for public deployments. Set CSP/security headers and avoid unsafe inline script.

### Protocol and analytics

- Verify chain-specific contracts and token addresses at implementation and release time against official Uniswap deployment documentation. Never infer addresses from a different chain.
- Initially reject v4 hooks and pools with unreviewed hook addresses. Hook code can change pool behavior and has distinct trust/security properties.
- Do not treat a subgraph/API as execution truth. Cross-check current balance/position and transaction result via RPC/onchain receipt. Mark indexing delay and missing periods.
- PnL, impermanent loss and simulated ranges are estimates. Disclose valuation source, timeframe, fees, deposits/withdrawals, excluded gas, price source, and data gaps. Do not promise returns or present scenarios as forecasts.
- Warn that concentrated positions can go out of range, become one-sided, stop earning fees, incur loss versus holding, and remain exposed to token/contract risks.
- Never suggest Sepolia test assets are valuable or use testnet results as representative of mainnet economics.

### CI and deployment

- Use job-scoped least-privilege GitHub Actions permissions. Build job needs read-only repository access; deployment job alone receives Pages/OIDC permissions. Pin actions to reviewed immutable full commit SHAs and review updates.
- Protect staging secrets from fork PRs and untrusted workflows. No production secrets or mainnet RPC credentials in staging.
- Do not commit secret files; scan diffs and artifacts for credentials. Keep dependency lockfile and review supply-chain changes.
- Mainnet build/config requires a distinct chain allowlist and explicit human release approval. Tests must not use real funds.
- External staging publishing, paid resources and mainnet/production deployments require user approval as specified in `AGENT.md`.

## Threats and mitigations

| Threat | Impact | Mitigation |
| --- | --- | --- |
| Stale or manipulated pool state / RPC response | Wrong quote or failed/lossy swap | Read through the chain's Quoter; label quote as indicative; validate chain and token pair; enforce minimum output; wallet simulation/confirmation and receipt checks before reporting a completed swap. |
| Phishing token/pool metadata or fake symbol | User approves/sends to wrong asset | Address+chain identity, curated allowlist, verified decimals, no symbol-only selection. |
| Unlimited/incorrect approval | Long-lived token spending exposure | Exact bounded approvals/Permit2; disclose spender, value, expiration; verify domains; allow revoke link/instructions. |
| Excessive slippage/MEV/price movement | Bad execution or loss | Fixed 0.5% minimum-output tolerance; refreshed quote; five-minute deadline; failed simulation blocks review. |
| Chain mismatch | Transaction to wrong network/contracts | Sepolia-only guard in client and Quoter; validate wallet chain immediately before signing. |
| Malicious RPC provider or response | Incorrect displayed quote or privacy exposure | Use the connected wallet RPC for the user's selected chain; keep quote read-only; re-simulate against current chain state before any future transaction. |
| XSS/dependency compromise | Wallet-draining scripts | CSP, dependency review, locked installs, immutable Actions pins, no unsafe HTML, least-privilege CI. |
| Analytics/indexer gaps/manipulated pricing | Misleading PnL/IL | Show source/age/completeness; use historical same-time comparisons; independent onchain checks; no guarantees. |
| Hook or custom contract risk | Pool behavior can differ; exploit surface | No hooks/custom production contracts in initial scope. Any later hook requires independent review and explicit approval. |

## Incident response

For suspicious quote data, compare the pool key and Quoter result against an independent trusted RPC before enabling transaction actions. For suspected wallet loss, direct users to their wallet provider/security resources; the app cannot recover keys.

## Security acceptance checklist

- [ ] No secret appears in source, browser bundle, HTML, logs or PR artifacts.
- [ ] Quote calls reject unsupported chains/tokens/fee tiers and malformed ABI responses.
- [ ] Transaction and Permit2 guards have positive and negative tests.
- [ ] Wallet UI shows approval and swap/LP details before each signature.
- [ ] Staging cannot target mainnet and has no mainnet transactions enabled.
- [ ] Dependency/CI supply-chain and security-header reviews pass.
- [ ] Analytics communicates data source, freshness, uncertainty and assumptions.
