# Orbit Swap

A small React/Vite frontend for a two-token Sepolia swap. The app can fetch
read-only quotes from Uniswap v4 pool state and supports wallet-confirmed native
Sepolia ETH to USDC swaps through the Sepolia Universal Router. The current
execution path is single-hop and no-hook. USDC input uses exact ERC-20 and
time-limited Permit2 approvals when needed. Pool creation is not included.

## Run locally

```sh
npm install
npm run dev
```

## Build

```sh
npm run lint
npm run build
```

## Test live Sepolia pool quotes locally

Run `npm run dev`, open the localhost URL, connect an injected wallet, and switch it to Sepolia. Enter an amount to request a read-only quote directly from the official Uniswap v4 Quoter using the wallet's RPC connection. No API key or wallet private key is used. The quote probes common standard no-hook fee tiers for the native Sepolia ETH/USDC pair and displays the best available output and minimum received amount.

Quotes and swaps are only available when a matching standard v4 pool is initialized and has enough liquidity. Before opening wallet confirmation, the app refreshes the quote and sets a 0.5% minimum-output tolerance. It simulates the Router call before swap confirmation. USDC input checks token and Permit2 allowances and requests exact-amount approvals with a 30-minute Permit2 expiry when needed. Sepolia liquidity is test liquidity and is not a market price. Local build and unit tests pass, but execution has not yet been verified with a live Sepolia transaction.

## Publish with GitHub Pages

Push this project to a GitHub repository, then open **Settings → Pages** and
select **GitHub Actions** as the build and deployment source. The workflow in
`.github/workflows/pages.yml` builds and publishes the site on pushes to the
default branch. The base URL is derived from the repository name.

The page can connect to an injected browser wallet and switch it to Sepolia.
Publishing this frontend does not deploy pools or seed liquidity.
