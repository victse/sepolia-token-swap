import { useEffect, useState } from 'react'
import './App.css'

const SEPOLIA_CHAIN_ID = '0xaa36a7'

type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>
  on?: (event: string, handler: (...args: unknown[]) => void) => void
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void
}

declare global {
  interface Window {
    ethereum?: EthereumProvider
  }
}

const tokens = [
  { symbol: 'dWETH', name: 'Demo Wrapped Ether', mark: 'Ξ', color: 'violet' },
  { symbol: 'dUSD', name: 'Demo Dollar', mark: '$', color: 'green' },
] as const

function App() {
  const [reverse, setReverse] = useState(false)
  const [amount, setAmount] = useState('')
  const [account, setAccount] = useState('')
  const [chainId, setChainId] = useState('')
  const [walletError, setWalletError] = useState('')
  const [connecting, setConnecting] = useState(false)
  const payToken = reverse ? tokens[1] : tokens[0]
  const receiveToken = reverse ? tokens[0] : tokens[1]
  const hasWallet = typeof window !== 'undefined' && Boolean(window.ethereum)
  const isSepolia = chainId.toLowerCase() === SEPOLIA_CHAIN_ID

  useEffect(() => {
    const provider = window.ethereum
    if (!provider) return

    const updateAccounts = (value: unknown) => {
      setAccount(Array.isArray(value) && typeof value[0] === 'string' ? value[0] : '')
    }
    const updateChain = (value: unknown) => {
      setChainId(typeof value === 'string' ? value : '')
    }

    void provider.request({ method: 'eth_accounts' }).then(updateAccounts).catch(() => {})
    void provider.request({ method: 'eth_chainId' }).then(updateChain).catch(() => {})
    provider.on?.('accountsChanged', updateAccounts)
    provider.on?.('chainChanged', updateChain)

    return () => {
      provider.removeListener?.('accountsChanged', updateAccounts)
      provider.removeListener?.('chainChanged', updateChain)
    }
  }, [])

  async function connectWallet() {
    const provider = window.ethereum
    if (!provider) {
      setWalletError('Install a browser wallet such as MetaMask to connect.')
      return
    }

    setConnecting(true)
    setWalletError('')
    try {
      const accounts = await provider.request({ method: 'eth_requestAccounts' })
      const chain = await provider.request({ method: 'eth_chainId' })
      setAccount(Array.isArray(accounts) && typeof accounts[0] === 'string' ? accounts[0] : '')
      setChainId(typeof chain === 'string' ? chain : '')
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : 'Wallet connection failed.')
    } finally {
      setConnecting(false)
    }
  }

  async function switchToSepolia() {
    const provider = window.ethereum
    if (!provider) return

    setWalletError('')
    try {
      await provider.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: SEPOLIA_CHAIN_ID }],
      })
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error
        ? error.code
        : undefined
      if (code !== 4902) {
        setWalletError(error instanceof Error ? error.message : 'Could not switch to Sepolia.')
        return
      }

      try {
        await provider.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: SEPOLIA_CHAIN_ID,
            chainName: 'Sepolia',
            nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
            rpcUrls: ['https://rpc.sepolia.org'],
            blockExplorerUrls: ['https://sepolia.etherscan.io'],
          }],
        })
      } catch (addError) {
        setWalletError(addError instanceof Error ? addError.message : 'Could not add Sepolia.')
      }
    }
  }

  const walletAction = !account
    ? connectWallet
    : isSepolia
      ? undefined
      : switchToSepolia
  const walletLabel = connecting
    ? 'Connecting...'
    : !account
      ? 'Connect wallet'
      : isSepolia
        ? `${account.slice(0, 6)}...${account.slice(-4)}`
        : 'Switch to Sepolia'

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Orbit home">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span>orbit</span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-link active" href="#swap">Swap</a>
          <span className="nav-link muted" aria-disabled="true">Explore</span>
          <span className="nav-link muted" aria-disabled="true">Pool</span>
        </nav>
        <div className="top-actions">
          <button className={`network-chip ${isSepolia ? 'connected' : ''}`} type="button" onClick={account && !isSepolia ? switchToSepolia : undefined}>
            <span className="network-dot" />
            Sepolia
          </button>
          <button className="connect-button" type="button" onClick={walletAction} disabled={connecting || !walletAction}>
            {walletLabel}
          </button>
        </div>
      </header>

      <section className="hero" aria-labelledby="page-title">
        <div className="eyebrow"><span className="eyebrow-dot" /> TESTNET EXCHANGE</div>
        <h1 id="page-title">Swap tokens.<br /><span>Keep it simple.</span></h1>
        <p>A clean, focused place to exchange demo assets on Sepolia.</p>
      </section>

      <section className="swap-card" id="swap" aria-label="Token swap">
        <div className="card-heading">
          <div>
            <h2>Swap</h2>
            <p>Trade demo tokens on Sepolia</p>
          </div>
          <span className={`network-badge ${isSepolia ? 'online' : ''}`}><span /> Sepolia</span>
        </div>

        <div className="amount-panel">
          <div className="amount-label"><span>You pay</span><span className="balance">Balance <b>—</b></span></div>
          <div className="amount-row">
            <input
              aria-label={`Amount of ${payToken.symbol}`}
              inputMode="decimal"
              placeholder="0"
              value={amount}
              onChange={(event) => setAmount(event.target.value.replace(/[^\d.]/g, ''))}
            />
            <div className="token-pill">
              <span className={`token-icon ${payToken.color}`}>{payToken.mark}</span>
              <span>{payToken.symbol}</span>
              <span className="token-caret" aria-hidden="true">⌄</span>
            </div>
          </div>
          <div className="amount-subline">{payToken.name}</div>
        </div>

        <button className="flip-button" type="button" aria-label="Reverse token pair" onClick={() => setReverse((value) => !value)}>
          <span aria-hidden="true">↕</span>
        </button>

        <div className="amount-panel receive-panel">
          <div className="amount-label"><span>You receive</span><span className="balance">Balance <b>—</b></span></div>
          <div className="amount-row">
            <div className="output-amount">—</div>
            <div className="token-pill">
              <span className={`token-icon ${receiveToken.color}`}>{receiveToken.mark}</span>
              <span>{receiveToken.symbol}</span>
              <span className="token-caret" aria-hidden="true">⌄</span>
            </div>
          </div>
          <div className="amount-subline">{receiveToken.name}</div>
        </div>

        <div className="quote-status">
          <span className="status-icon" aria-hidden="true">i</span>
          <p>Live quotes are unavailable until the Sepolia pool is deployed and configured.</p>
        </div>

        {!hasWallet && (
          <div className="wallet-note">
            No browser wallet detected. Install <a href="https://metamask.io/download/" target="_blank" rel="noreferrer">MetaMask</a> to connect.
          </div>
        )}
        {walletError && <p className="wallet-error" role="alert">{walletError}</p>}

        <button className="swap-submit" type="button" onClick={walletAction} disabled={connecting || (Boolean(account) && isSepolia)}>
          {connecting
            ? 'Connecting wallet...'
            : !account
              ? 'Connect wallet'
              : !isSepolia
                ? 'Switch to Sepolia'
                : 'Pool not deployed yet'}
        </button>
        <p className="disclaimer">No transactions are sent by this preview. Swapping will be enabled after the pool contracts are deployed.</p>
      </section>

      <footer className="page-footer">
        <span><span className="footer-sparkle">✳</span> Built for Sepolia</span>
        <a href="https://sepolia.etherscan.io" target="_blank" rel="noreferrer">Sepolia Explorer ↗</a>
      </footer>
    </main>
  )
}

export default App
