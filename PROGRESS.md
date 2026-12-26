# Progress

## Current status

**Phase:** M3 Sepolia swap execution.  
**Implementation:** Wallet foundation, direct Quoter calls and bidirectional ETH/USDC execution are implemented locally. Live pool/browser verification remains open.  
**Approval:** User approved Sepolia staging and clarified quotes must reflect the pool's current coin/liquidity state. Mainnet remains outside approval. GitHub Pages staging has been published successfully.

## Completed

- Read `AGENT.md` and `PRD.md`.
- Reviewed the React/Vite application and existing GitHub Pages workflow.
- Researched official Uniswap v4 deployments and Quoter guidance.
- Drafted architecture, milestones, task backlog, security controls and deployment runbook.
- Verified the original UI's Sepolia WETH/USDC token addresses against authoritative sources.
- Implemented injected wallet discovery, local disconnect, chain switching, read-only Sepolia ETH/WETH/USDC balances, and integer-safe amount handling.
- Added wallet and amount unit tests.
- Implemented direct read-only `eth_call` requests to the official Sepolia v4 Quoter. The app probes common standard no-hook fee tiers, selects the best output, applies a 0.5% minimum-received calculation, and ignores stale responses.
- Added a calldata golden-vector test matching the official Uniswap SDK v4 Quoter test fixture.
- Removed the hosted quote API proxy path and API-key instructions because they did not match the user's selected-pool quote requirement.
- Latest local checks passed: 17 tests, lint and production build.

## Evidence and scope notes

- The quote uses v4 Quoter simulation against live pool state. Both swap directions execute through the Sepolia Universal Router with refreshed quote, 0.5% minimum output, five-minute deadline, simulation, explicit wallet confirmation and receipt tracking. USDC input checks ERC-20 and Permit2 allowances and requests exact amount approvals, with a 30-minute Permit2 expiry, when needed.
- Changed the first quote pair to native Sepolia ETH/USDC after the user showed available test ETH. Native ETH is represented by the zero address in the v4 PoolKey. Quotes probe standard fee tiers with no hooks. This pair's actual Sepolia v4 pool availability and liquidity have not been verified from this environment.
- If no quote appears, the pair may lack a matching initialized/liquid standard pool, or the connected wallet's RPC may reject the call. Creating/seeding liquidity is still unimplemented.
- No live Sepolia transaction was submitted or verified in this session.
- Published staging at `https://victse.github.io/sepolia-token-swap/`. GitHub Actions run `51893847766` completed successfully for commit `d612eeaa7a6f4a3158d8164909c0b8bd8854a2bb`. The site returned HTTP 200 and the deployed JavaScript bundle was checked for the reverse swap flow.
- The quote UI currently shows output, pool fee and minimum received. Price impact, transaction gas and quote-age display remain open.
- npm registry DNS still fails with `ENOTFOUND`. The transaction path uses no added dependencies. Local checks pass, but live Router simulation and wallet transaction verification remain outstanding.
- Browser-wallet live quote verification is not available in this environment. The manual verification can be performed in the user's local browser with the connected Sepolia wallet.
- A live Sepolia smoke test remains outstanding. The app does not submit any transactions automatically.
- The Graph v4 Sepolia indexing freshness still needs a live query before analytics implementation.

## Open gates

1. Verify a live native ETH/USDC standard v4 pool and compare a wallet quote to the Quoter result, then complete a small-value test swap.
2. Complete quote-age, price-impact and gas-estimate UX with accurate derivations.
3. Add integration coverage for approval and swap sequencing, including wallet rejection and receipt timeouts.
4. Verify the Sepolia v4 data source before analytics implementation.
5. Mainnet remains outside the approved scope.

## Next action

Run `npm run dev`, connect a Sepolia wallet, and verify both directions with a small test amount when a matching standard no-hook pool returns a quote. Confirm approval spenders and each receipt in Sepolia Etherscan. The current execution code has not yet been live-tested.
