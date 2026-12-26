# Deployment Plan and Runbook

**Status:** Sepolia staging is published on GitHub Pages. The deployment workflow completed successfully for commit `d612eeaa7a6f4a3158d8164909c0b8bd8854a2bb`. The published asset was verified to include bidirectional swap and USDC approval flow. No mainnet deployment is included.

## Environments

| Environment | Network | Purpose | Secrets | Deployment gate |
| --- | --- | --- | --- | --- |
| Local | Ethereum Sepolia read-only quotes and automated fixtures | Development and tests | No application secrets; never wallet keys | No external publication |
| Staging | Ethereum Sepolia (`11155111`) | Approved workflow validation with valueless test assets | No quote secret. Optional analytics credentials remain server-side if a future source requires them. | User authorized staging publish |
| Production (future) | Not selected | Real-user deployment | Separate production secrets | Separate explicit approval and release plan; mainnet disabled in this plan |

## Infrastructure recommendation

- **Frontend:** Existing GitHub Pages workflow, building the existing Vite app to static assets.
- **Quote path:** Direct read-only calls to the official Sepolia v4 Quoter through the connected wallet RPC. No quote API key or server is needed.
- **CI:** GitHub Actions for lint/build/test and protected staging deployment. Use job-scoped permissions and immutable action SHAs.
- **Analytics:** verified The Graph v4 Sepolia subgraph or another approved index provider, accessed via a server-side route if credentials are required. Do not select a public community endpoint without validation.
- **RPC:** wallet RPC for wallet-submitted transactions plus one approved read RPC provider for consistent indexed/current reads if needed. No backend signer.

This keeps the app simple and avoids an always-on server, custom database and custom protocol contracts. The static GitHub Pages workflow has no additional app server cost. A user's wallet RPC connection provides read-only quotes. Any future indexed analytics provider or paid infrastructure requires a separate cost check and approval.

## CI workflow

The repository currently has `.github/workflows/pages.yml`, which publishes the Vite `dist` directory to GitHub Pages on a push to `main` or `master`. Since quotes use wallet RPC `eth_call`, no function route or server secret is needed. For local quote testing, follow `README.md` and connect a Sepolia wallet.

1. On pull request: checkout, install locked dependencies with `npm ci`, lint, type-check/build, quote/unit/component tests, and browser tests. No deployment secrets are exposed to fork/untrusted PR workflows.
2. On merge to the approved staging branch: rerun checks, build with staging chain configuration, publish a reviewable artifact/preview, and require environment protection approval before staging publish.
3. Run a smoke flow with a dedicated Sepolia test wallet and approved test funds only; store transaction hashes as evidence, not keys or seed phrases.
4. Production workflow is absent/disabled until separately approved. A future workflow must use separate protected environment, secrets, chain config and human approval.

## Local setup (proposed)

Requirements: supported Node LTS version matching CI, npm, and a local EVM tool if transaction integration tests use one.

```sh
npm ci
npm run lint
npm run build
npm run dev
```

Use an injected browser wallet connected to Sepolia for local quote testing. The app does not need a Uniswap API key for read-only quotes.

## Staging configuration checklist

- [x] Confirm app origin and preview origin. Published origin is `https://victse.github.io/sepolia-token-swap/`.
- [ ] Set `APP_ENV=staging`, `CHAIN_ID=11155111` and Sepolia-only token/pool allowlist.
- [x] Confirm quote path uses a read-only onchain Quoter call and no server-side signing or quote key.
- [x] Confirm the quote path requires no client or server API secret.
- [ ] Verify chain-specific v4 contract addresses with the official deployment list and record the source/date.
- [ ] Verify quote output against a live Sepolia pool before enabling any transaction path.
- [ ] Set CSP and other security headers; configure SPA fallback and correct base path.
- [x] Build and inspect generated assets for test-only admin material and unexpected mainnet configuration. The site returned HTTP 200 and the published JavaScript bundle contained the reverse-swap approval flow.
- [ ] Exercise connect, quote, approval review, swap, position create/manage, analytics and explorer links on Sepolia.
- [ ] Confirm transaction receipt and final onchain state for each workflow.
- [x] Obtain staging publish approval before public staging deployment.

## Rollback

1. Keep transaction actions disabled or roll back Pages to the last known-good deployment.
2. If a future service credential is exposed, rotate/revoke it and verify new usage.
3. Revert token/contract allowlist changes until independently checked.
4. Keep transaction hashes and redacted request IDs for incident diagnosis. Never roll back by asking a user to re-sign an unknown transaction.
5. Confirm UI is read-only or transaction actions disabled while recovering.

## Mainnet release gate (future, not authorized)

Requires a separate written approval after code, tests, audits/reviews, operations and exact token/network configuration are complete. Require production budget, monitoring, incident contacts, domain/security configuration, contract address verification, real-fund risk disclosures, and staged limited-value validation. User approval must be the final gate before production publish or first mainnet transaction.

## Reference pricing and platform docs

- [Uniswap v4 deployments](https://developers.uniswap.org/docs/protocols/v4/deployments)
- [Uniswap v4 quoting guide](https://developers.uniswap.org/docs/sdks/v4/guides/swapping/quoting)
