# Orbit Swap

A small React/Vite frontend for a two-token Sepolia swap. This deployment is
frontend-only: it does not send transactions or display fabricated quotes.
Swap execution stays disabled until the token and pool contracts have been
deployed and the frontend is connected to their verified interfaces.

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

## Publish with GitHub Pages

Push this project to a GitHub repository, then open **Settings → Pages** and
select **GitHub Actions** as the build and deployment source. The workflow in
`.github/workflows/pages.yml` builds and publishes the site on pushes to the
default branch. The base URL is derived from the repository name.

The page can connect to an injected browser wallet and switch it to Sepolia.
It intentionally reports that no pool is configured; publishing this frontend
does not deploy contracts, seed liquidity, or enable swaps.
