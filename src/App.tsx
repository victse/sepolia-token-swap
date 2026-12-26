import { useEffect, useState } from 'react'
import './App.css'
import { formatTokenAmount, parseTokenAmount } from './lib/amounts'
import { discoverWallets, getNativeBalance, getTokenBalance, type DiscoveredWallet } from './lib/wallet'
import { SEPOLIA_CHAIN_ID, TOKENS } from './lib/tokens'
import { formatPoolFee, minimumReceived, quoteV4ExactInput } from './lib/v4Quote'
import { buildNativeEthToTokenV4Swap, buildTokenToNativeEthV4Swap, type V4SwapTransaction } from './lib/v4Swap'
import { buildPermit2Approval, buildTokenApproval, readSwapAllowances, SEPOLIA_PERMIT2 } from './lib/permit2'
import { prepareNativeSwap, submitWalletTransaction, waitForTransactionReceipt } from './lib/swapExecution'

function App() {
  const [reverse, setReverse] = useState(false)
  const [amount, setAmount] = useState('')
  const [account, setAccount] = useState('')
  const [chainId, setChainId] = useState('')
  const [walletError, setWalletError] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [wallets, setWallets] = useState<DiscoveredWallet[]>([])
  const [walletId, setWalletId] = useState('')
  const [activeWallet, setActiveWallet] = useState<DiscoveredWallet | null>(null)
  const [balances, setBalances] = useState<Record<string, bigint>>({})
  const [balanceRefresh, setBalanceRefresh] = useState(0)
  const [quoteResult, setQuoteResult] = useState<{ key: string; status: 'ready' | 'error'; quote?: { amountOut: bigint; fee: number } } | null>(null)
  const [review, setReview] = useState<{
    tx: V4SwapTransaction
    amountOut: bigint
    gasEstimate: bigint
    direction: 'native-to-token' | 'token-to-native'
    approvalsNeeded: number
    tokenApprovalNeeded: boolean
    permit2ApprovalNeeded: boolean
    prepared: boolean
  } | null>(null)
  const [executing, setExecuting] = useState(false)
  const [executionMessage, setExecutionMessage] = useState('')
  const [transactionHash, setTransactionHash] = useState('')
  const payToken = reverse ? TOKENS[1] : TOKENS[0]
  const receiveToken = reverse ? TOKENS[0] : TOKENS[1]
  const hasWallet = wallets.length > 0
  const isSepolia = chainId.toLowerCase() === SEPOLIA_CHAIN_ID
  const inputAmount = parseTokenAmount(amount, payToken.decimals)
  const quoteKey = activeWallet && account && isSepolia && inputAmount !== null && inputAmount > 0n
    ? `${account}:${payToken.address}:${receiveToken.address}:${inputAmount}`
    : ''
  const quote = quoteResult?.key === quoteKey && quoteResult.status === 'ready' ? quoteResult.quote ?? null : null
  const quoteState = !quoteKey ? 'idle' : quoteResult?.key !== quoteKey ? 'loading' : quoteResult.status

  useEffect(() => {
    if (!activeWallet || !account || !isSepolia || inputAmount === null || inputAmount <= 0n) {
      return
    }

    const controller = new AbortController()
    let current = true
    const timeout = window.setTimeout(() => {
      void quoteV4ExactInput(activeWallet.provider, payToken.address, receiveToken.address, inputAmount).then((result) => {
        if (!current) return
        setQuoteResult({
          key: `${account}:${payToken.address}:${receiveToken.address}:${inputAmount}`,
          status: 'ready',
          quote: { amountOut: result.amountOut, fee: result.fee },
        })
      }).catch(() => {
        if (current && !controller.signal.aborted) setQuoteResult({ key: `${account}:${payToken.address}:${receiveToken.address}:${inputAmount}`, status: 'error' })
      })
    }, 350)

    return () => {
      current = false
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [account, activeWallet, inputAmount, isSepolia, payToken.address, receiveToken.address])

  useEffect(() => {
    let cancelled = false
    void discoverWallets().then((found) => {
      if (cancelled) return
      setWallets(found)
      if (found.length === 1) setWalletId(found[0].id)
    })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!activeWallet || !account || !isSepolia) {
      return
    }

    let cancelled = false
    void Promise.all([
      getNativeBalance(activeWallet.provider, account).then((value) => ['ETH', value] as const),
      ...TOKENS.filter((token) => !('isNative' in token && token.isNative)).map((token) => getTokenBalance(activeWallet.provider, token.address, account)
        .then((value) => [token.symbol, value] as const)),
    ]).then((entries) => {
      if (!cancelled) setBalances(Object.fromEntries(entries))
    }).catch((error: unknown) => {
      if (!cancelled) setWalletError(error instanceof Error ? error.message : 'Could not read wallet balances.')
    })

    return () => { cancelled = true }
  }, [activeWallet, account, isSepolia, balanceRefresh])

  useEffect(() => {
    if (!activeWallet) return

    const updateAccounts = (value: unknown) => {
      setAccount(Array.isArray(value) && typeof value[0] === 'string' ? value[0] : '')
    }
    const updateChain = (value: unknown) => {
      setChainId(typeof value === 'string' ? value : '')
    }

    void activeWallet.provider.request({ method: 'eth_accounts' }).then(updateAccounts).catch(() => {})
    void activeWallet.provider.request({ method: 'eth_chainId' }).then(updateChain).catch(() => {})
    activeWallet.provider.on?.('accountsChanged', updateAccounts)
    activeWallet.provider.on?.('chainChanged', updateChain)

    return () => {
      activeWallet.provider.removeListener?.('accountsChanged', updateAccounts)
      activeWallet.provider.removeListener?.('chainChanged', updateChain)
    }
  }, [activeWallet])

  async function connectWallet() {
    const selectedWallet = wallets.find((wallet) => wallet.id === walletId) ?? wallets[0]
    if (!selectedWallet) {
      setWalletError('Install a browser wallet such as MetaMask to connect.')
      return
    }

    setConnecting(true)
    setWalletError('')
    try {
      const accounts = await selectedWallet.provider.request({ method: 'eth_requestAccounts' })
      const chain = await selectedWallet.provider.request({ method: 'eth_chainId' })
      setActiveWallet(selectedWallet)
      setAccount(Array.isArray(accounts) && typeof accounts[0] === 'string' ? accounts[0] : '')
      setChainId(typeof chain === 'string' ? chain : '')
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : 'Wallet connection failed.')
    } finally {
      setConnecting(false)
    }
  }

  async function switchToSepolia() {
    const provider = activeWallet?.provider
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

  function disconnectWallet() {
    setActiveWallet(null)
    setAccount('')
    setChainId('')
    setBalances({})
    setWalletError('')
  }

  async function openSwapReview() {
    if (!activeWallet || !account || !isSepolia || inputAmount === null || inputAmount <= 0n) return
    const inputBalance = balances[payToken.symbol]
    if (inputBalance === undefined || inputAmount > inputBalance || (!reverse && inputAmount === inputBalance) || balances.ETH === undefined || balances.ETH === 0n) {
      setWalletError(`Check your ${payToken.symbol} balance and keep Sepolia ETH available for gas.`)
      return
    }
    setWalletError('')
    setExecutionMessage('Refreshing quote and simulating swap…')
    setTransactionHash('')
    try {
      const freshQuote = await quoteV4ExactInput(activeWallet.provider, payToken.address, receiveToken.address, inputAmount)
      const common = {
        amountIn: inputAmount,
        minimumAmountOut: minimumReceived(freshQuote.amountOut),
        fee: freshQuote.fee,
        tickSpacing: freshQuote.tickSpacing,
        deadline: Math.floor(Date.now() / 1000) + 300,
      }
      if (reverse) {
        const tx = buildTokenToNativeEthV4Swap({ ...common, tokenIn: payToken.address })
        const allowances = await readSwapAllowances(activeWallet.provider, account, payToken.address)
        const now = BigInt(Math.floor(Date.now() / 1000))
        const needsTokenApproval = allowances.tokenAllowance < inputAmount
        const needsPermit2Approval = allowances.permit2Allowance !== inputAmount
          || allowances.permit2Expiration <= now + 60n
          || allowances.permit2Expiration > now + 1860n
        let gasEstimate = 0n
        const prepared = !needsTokenApproval && !needsPermit2Approval
        if (prepared) gasEstimate = (await prepareNativeSwap(activeWallet.provider, account, tx)).gasEstimate
        setReview({
          tx,
          amountOut: freshQuote.amountOut,
          gasEstimate,
          direction: 'token-to-native',
          approvalsNeeded: Number(needsTokenApproval) + Number(needsPermit2Approval),
          tokenApprovalNeeded: needsTokenApproval,
          permit2ApprovalNeeded: needsPermit2Approval,
          prepared,
        })
      } else {
        const tx = buildNativeEthToTokenV4Swap({ ...common, tokenOut: receiveToken.address })
        const prepared = await prepareNativeSwap(activeWallet.provider, account, tx)
        setReview({ tx, amountOut: freshQuote.amountOut, gasEstimate: prepared.gasEstimate, direction: 'native-to-token', approvalsNeeded: 0, tokenApprovalNeeded: false, permit2ApprovalNeeded: false, prepared: true })
      }
      setExecutionMessage('')
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : 'Could not prepare this swap.')
      setExecutionMessage('')
    }
  }

  async function confirmSwap() {
    if (!activeWallet || !account || !review || executing) return
    setExecuting(true)
    setWalletError('')
    setExecutionMessage('Waiting for wallet confirmation…')
    let submittedHash = ''
    try {
      if (review.direction === 'token-to-native' && !review.prepared) {
        const allowances = await readSwapAllowances(activeWallet.provider, account, payToken.address)
        if (allowances.tokenAllowance < review.tx.amountIn) {
          setExecutionMessage('Approve the exact USDC amount for Permit2 in your wallet…')
          const approveToken = await submitWalletTransaction(activeWallet.provider, account, buildTokenApproval(payToken.address, review.tx.amountIn))
          submittedHash = approveToken
          setTransactionHash(approveToken)
          const tokenReceipt = await waitForTransactionReceipt(activeWallet.provider, approveToken)
          if (tokenReceipt.status === 'reverted') throw new Error('USDC approval reverted. No swap was submitted.')
        }
        const updatedAllowances = await readSwapAllowances(activeWallet.provider, account, payToken.address)
        const now = Math.floor(Date.now() / 1000)
        if (updatedAllowances.permit2Allowance !== review.tx.amountIn
          || updatedAllowances.permit2Expiration <= BigInt(now + 60)
          || updatedAllowances.permit2Expiration > BigInt(now + 1860)) {
          setExecutionMessage('Approve the exact USDC amount for the Router in Permit2…')
          const approvePermit2 = await submitWalletTransaction(activeWallet.provider, account,
            buildPermit2Approval(payToken.address, review.tx.amountIn, now + 1800))
          submittedHash = approvePermit2
          setTransactionHash(approvePermit2)
          const permitReceipt = await waitForTransactionReceipt(activeWallet.provider, approvePermit2)
          if (permitReceipt.status === 'reverted') throw new Error('Permit2 approval reverted. No swap was submitted.')
        }
        const prepared = await prepareNativeSwap(activeWallet.provider, account, review.tx)
        setReview({ ...review, approvalsNeeded: 0, tokenApprovalNeeded: false, permit2ApprovalNeeded: false, prepared: true, gasEstimate: prepared.gasEstimate })
        setExecutionMessage('Approvals confirmed. Review the swap and confirm it in your wallet.')
        return
      }

      const hash = await submitWalletTransaction(activeWallet.provider, account, review.tx)
      submittedHash = hash
      setTransactionHash(hash)
      setExecutionMessage('Transaction submitted. Waiting for Sepolia confirmation…')
      const receipt = await waitForTransactionReceipt(activeWallet.provider, hash)
      if (receipt.status === 'reverted') throw new Error('Swap reverted on Sepolia. No output tokens were received.')
      setExecutionMessage('Swap confirmed on Sepolia.')
      setReview(null)
      setAmount('')
      setBalanceRefresh((value) => value + 1)
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : 'Swap execution failed.')
      if (submittedHash) setReview(null)
      else setExecutionMessage('')
    } finally {
      setExecuting(false)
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
          {account ? (
            <>
              <span className="connected-address" title={account}>{account.slice(0, 6)}…{account.slice(-4)}</span>
              <button className="connect-button" type="button" onClick={disconnectWallet}>Disconnect</button>
            </>
          ) : (
            <>
              {wallets.length > 1 && (
                <>
                  <label className="sr-only" htmlFor="wallet-choice">Choose wallet</label>
                  <select id="wallet-choice" className="wallet-choice" value={walletId} onChange={(event) => setWalletId(event.target.value)}>
                    {wallets.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
                  </select>
                </>
              )}
              <button className="connect-button" type="button" onClick={walletAction} disabled={connecting || !walletAction}>
                {walletLabel}
              </button>
            </>
          )}
        </div>
      </header>

      <section className="hero" aria-labelledby="page-title">
        <div className="eyebrow"><span className="eyebrow-dot" /> TESTNET EXCHANGE</div>
        <h1 id="page-title">Swap tokens.<br /><span>Keep it simple.</span></h1>
        <p>A clean, focused place to explore token positions on Sepolia.</p>
      </section>

      <section className="swap-card" id="swap" aria-label="Token swap">
        <div className="card-heading">
          <div>
            <h2>Swap</h2>
            <p>Explore test tokens on Sepolia</p>
          </div>
          <span className={`network-badge ${isSepolia ? 'online' : ''}`}><span /> Sepolia</span>
        </div>

        {account && isSepolia && balances.ETH !== undefined && (
          <div className="wallet-summary">Test ETH for gas <b>{formatTokenAmount(balances.ETH, 18)} ETH</b></div>
        )}

        <div className="amount-panel">
          <div className="amount-label"><span>You pay</span><span className="balance">Balance <b>{isSepolia && balances[payToken.symbol] !== undefined ? formatTokenAmount(balances[payToken.symbol], payToken.decimals) : '—'}</b></span></div>
          <div className="amount-row">
            <input
              aria-label={`Amount of ${payToken.symbol}`}
              inputMode="decimal"
              placeholder="0"
              value={amount}
              onChange={(event) => {
                const next = event.target.value.replace(/[^\d.]/g, '')
                if ((next.match(/\./g) ?? []).length <= 1 && (!next || parseTokenAmount(next, payToken.decimals) !== null)) {
                  setAmount(next)
                }
              }}
            />
            <div className="token-pill">
              <span className={`token-icon ${payToken.color}`}>{payToken.mark}</span>
              <span>{payToken.symbol}</span>
              <span className="token-caret" aria-hidden="true">⌄</span>
            </div>
          </div>
          <div className="amount-subline">{payToken.name}</div>
        </div>

        <button className="flip-button" type="button" aria-label="Reverse token pair" onClick={() => { setReverse((value) => !value); setReview(null) }}>
          <span aria-hidden="true">↕</span>
        </button>

        <div className="amount-panel receive-panel">
          <div className="amount-label"><span>You receive</span><span className="balance">Balance <b>{isSepolia && balances[receiveToken.symbol] !== undefined ? formatTokenAmount(balances[receiveToken.symbol], receiveToken.decimals) : '—'}</b></span></div>
          <div className="amount-row">
            <div className="output-amount">{quote ? formatTokenAmount(BigInt(quote.amountOut), receiveToken.decimals) : '—'}</div>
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
          <p>{quoteState === 'loading'
            ? 'Fetching a Sepolia quote…'
            : quoteState === 'ready' && quote
              ? `Best direct v4 pool · ${formatPoolFee(quote.fee)} fee · Minimum received ${formatTokenAmount(minimumReceived(quote.amountOut), receiveToken.decimals)} ${receiveToken.symbol} · 0.5% slippage`
              : quoteState === 'error'
                ? 'No quote available. This pair may not have a liquid standard v4 pool on Sepolia, or the wallet RPC may have rejected the quote.'
                : 'Enter an amount and connect to Sepolia to request an onchain pool quote.'}</p>
          {quoteState === 'ready' && <p className="quote-disclaimer">Sepolia pool quotes reflect test liquidity and are not market prices.</p>}
        </div>

        {!hasWallet && (
          <div className="wallet-note">
            No browser wallet detected. Install <a href="https://metamask.io/download/" target="_blank" rel="noreferrer">MetaMask</a> to connect.
          </div>
        )}
        {walletError && <p className="wallet-error" role="alert">{walletError}</p>}

        <button className="swap-submit" type="button" onClick={!account ? walletAction : !isSepolia ? switchToSepolia : () => void openSwapReview()} disabled={connecting || executing || (Boolean(account) && isSepolia && (!quote || !inputAmount || inputAmount <= 0n))}>
          {connecting
            ? 'Connecting wallet...'
            : !account
              ? 'Connect wallet'
              : !isSepolia
                ? 'Switch to Sepolia'
                : quote && inputAmount !== null && inputAmount > 0n
                  ? 'Review swap'
                  : 'Enter amount for quote'}
        </button>
        <p className="disclaimer">Swaps use the displayed Sepolia v4 pool. Review the minimum output and confirm in your wallet.</p>
        {executionMessage && <p className="execution-message" role="status">{executionMessage}{transactionHash && <> <a href={`https://sepolia.etherscan.io/tx/${transactionHash}`} target="_blank" rel="noreferrer">View transaction ↗</a></>}</p>}
      </section>

      {review && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !executing) setReview(null) }}>
          <section className="review-modal" role="dialog" aria-modal="true" aria-labelledby="review-title">
            <h2 id="review-title">Review swap</h2>
            <p className="review-pair">{formatTokenAmount(review.tx.amountIn, payToken.decimals)} {payToken.symbol} → {formatTokenAmount(review.amountOut, receiveToken.decimals)} {receiveToken.symbol}</p>
            <div className="review-row"><span>Minimum received</span><b>{formatTokenAmount(review.tx.minimumAmountOut, receiveToken.decimals)} {receiveToken.symbol}</b></div>
            <div className="review-row"><span>Pool fee</span><b>{formatPoolFee(review.tx.poolKey.fee)}</b></div>
            <div className="review-row"><span>Network and route</span><b>Sepolia · v4 · single pool</b></div>
            {review.prepared && <div className="review-row"><span>Estimated gas</span><b>{review.gasEstimate.toString()} units</b></div>}
            {review.direction === 'token-to-native' && <p className="review-warning">{review.prepared
              ? 'USDC permissions are sufficient. Any new Permit2 allowance requested here is limited to this amount and expires in 30 minutes.'
              : `${review.approvalsNeeded} exact approval${review.approvalsNeeded === 1 ? '' : 's'} may be requested first. Each approval and the swap requires a separate wallet confirmation.`}</p>}
            {review.direction === 'token-to-native' && review.tokenApprovalNeeded && <div className="review-row"><span>USDC approval spender</span><b><a href={`https://sepolia.etherscan.io/address/${SEPOLIA_PERMIT2}`} target="_blank" rel="noreferrer">Permit2 · exact amount</a></b></div>}
            {review.direction === 'token-to-native' && review.permit2ApprovalNeeded && <div className="review-row"><span>Permit2 spender</span><b><a href={`https://sepolia.etherscan.io/address/${review.tx.to}`} target="_blank" rel="noreferrer">Router · exact amount · 30 min</a></b></div>}
            <div className="review-row"><span>Router</span><b><a href={`https://sepolia.etherscan.io/address/${review.tx.to}`} target="_blank" rel="noreferrer">{review.tx.to}</a></b></div>
            <p className="review-warning">This is testnet liquidity. Confirm only if the wallet transaction details match this review. The wallet will show network gas fees.</p>
            <div className="review-actions">
              <button className="review-cancel" type="button" disabled={executing} onClick={() => setReview(null)}>Cancel</button>
              <button className="swap-submit" type="button" disabled={executing} onClick={() => void confirmSwap()}>{executing ? 'Waiting…' : review.direction === 'token-to-native' && !review.prepared ? 'Continue to approvals' : 'Confirm swap in wallet'}</button>
            </div>
          </section>
        </div>
      )}

      <footer className="page-footer">
        <span><span className="footer-sparkle">✳</span> Built for Sepolia</span>
        <a href="https://sepolia.etherscan.io" target="_blank" rel="noreferrer">Sepolia Explorer ↗</a>
      </footer>
    </main>
  )
}

export default App
