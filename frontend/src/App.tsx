import { useCallback, useEffect, useRef, useState } from 'react'
import { notify, statusToast } from './notify'
import { captureReferral } from './referral'
import { currentPath, isRoute, routeFromUrl, setUrl } from './routes'
import type { FaucetInfo, FiberAsset, MeResponse, OtpSession, Screen, Tx, User, Vault, Escrow } from './types'
import { BASE, claimFaucet, getToken, logout, me } from './api'
import EmailScreen from './components/EmailScreen'
import OtpScreen from './components/OtpScreen'
import WalletScreen from './components/WalletScreen'
import AddMoneyScreen from './components/AddMoneyScreen'
import CashOutScreen from './components/CashOutScreen'
import ReceiveScreen from './components/ReceiveScreen'
import SendScreen from './components/SendScreen'
import TillScreen from './components/TillScreen'
import VaultsScreen from './components/VaultsScreen'
import BatchPayScreen from './components/BatchPayScreen'
import EscrowScreen from './components/EscrowScreen'
import InviteScreen from './components/InviteScreen'
import ProfileSetupScreen from './components/ProfileSetupScreen'
import SettingsScreen from './components/SettingsScreen'
import PayPage from './components/PayPage'
import DashboardLayout from './components/DashboardLayout'
import AuthShell from './components/AuthShell'
import { TxList } from './components/TxList'

captureReferral()

/** <base>pay/<ztr_ID> is the public page for paying a Zitere user. */
const payMatch = /^pay\/(ztr_[a-z0-9-]+)$/i.exec(currentPath())

function Card({
  children,
  compact,
  tone = 'app',
}: {
  children: React.ReactNode
  compact?: boolean
  tone?: 'app' | 'auth'
}) {
  if (tone === 'auth') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-200 dark:bg-slate-700 p-4 font-sans [background-image:radial-gradient(900px_420px_at_50%_-8%,#94a3b8_0%,#e2e8f0_42%,#f8fafc_100%)] sm:p-6">
        <div className="w-full max-w-sm overflow-hidden rounded-[28px] bg-white dark:bg-slate-900 shadow-[0_24px_70px_rgba(15,23,42,0.22)]">
          <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-6 pb-7 pt-6 text-white">
            <div className="flex items-center gap-3">
              <img src={`${BASE}favicon.svg`} alt="" className="h-11 w-11 rounded-2xl bg-white dark:bg-slate-900 p-1" />
              <div>
                <p className="text-lg font-semibold leading-tight tracking-tight">Zitere</p>
                <p className="text-xs text-slate-400 dark:text-slate-500">Dollar wallet for Nigeria</p>
              </div>
            </div>
            <p className="mt-6 text-[28px] font-semibold leading-none tracking-tight">Hold dollars.</p>
            <p className="mt-2 text-sm text-slate-300">Add from OPay. Send on Fiber. Cash out to naira.</p>
          </div>
          <div className="px-6 py-6">{children}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 font-sans sm:p-5">
      <div
        className={`w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 shadow-[0_8px_30px_rgba(15,23,42,0.06)] ${
          compact ? 'px-5 py-6' : 'p-8'
        }`}
      >
        <div className={`flex items-center gap-2 ${compact ? 'mb-4' : 'mb-2'}`}>
          <img src={`${BASE}favicon.svg`} alt="" className="h-8 w-8" />
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">Zitere</h1>
        </div>
        {children}
      </div>
    </div>
  )
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(getToken() ? 'loading' : 'email')
  const [otpSession, setOtpSession] = useState<OtpSession | null>(null)
  const [balanceUSD, setBalanceUSD] = useState(0)
  const [fiberId, setFiberId] = useState('')
  const [email, setEmail] = useState('')
  const [user, setUser] = useState<User | null>(null)
  const [history, setHistory] = useState<Tx[]>([])
  const [asset, setAsset] = useState<FiberAsset | null>(null)
  const [ngnPerUsd, setNgnPerUsd] = useState(1600)
  const [rateIsDemo, setRateIsDemo] = useState(true)
  const [faucet, setFaucet] = useState<FaucetInfo | null>(null)
  const [vaults, setVaults] = useState<Vault[]>([])
  const [escrows, setEscrows] = useState<Escrow[]>([])
  const [claiming, setClaiming] = useState(false)
  const setStatus = statusToast
  /** Receive txs already seen, so only new ones pop a toast. null until the first load. */
  const seen = useRef<Set<string> | null>(null)
  /** Newest payment that arrived while the app was open; the Receive card flips to show it. */
  const [latestIncoming, setLatestIncoming] = useState<Tx | null>(null)

  /** Opens a screen. Dashboard screens also get their URL, so refresh, back and forward work. */
  function go(next: Screen) {
    notify.clear()
    if (isRoute(next)) {
      setUrl(next)
      window.scrollTo(0, 0)
    }
    setScreen(next)
  }

  const apply = useCallback((data: MeResponse) => {
    if (!data.success) {
      setScreen('email')
      return false
    }
    setBalanceUSD(data.user.balanceUSD)
    setFiberId(data.user.fiberId ?? '')
    setEmail(data.user.email)
    setUser(data.user)
    setHistory(data.history)
    setVaults(data.vaults ?? [])
    setEscrows(data.escrows ?? [])
    const incoming = data.history.filter((tx) => tx.type === 'receive' && tx.status === 'success')
    if (seen.current) {
      const fresh = incoming.filter((t) => !seen.current!.has(t.id))
      for (const tx of [...fresh].reverse()) notify.received(tx.amountUSD, tx.counterparty)
      if (fresh[0]) setLatestIncoming(fresh[0])
    }
    seen.current = new Set(incoming.map((tx) => tx.id))
    setAsset(data.asset)
    setNgnPerUsd(data.ngnPerUsd ?? 1600)
    setRateIsDemo(data.rateIsDemo ?? true)
    setFaucet(data.faucet ?? null)
    return true
  }, [])

  /** Reloads the account in the background. A failed request keeps what is on screen. */
  const refresh = useCallback(
    () =>
      me()
        .catch(() => null)
        .then((data) => {
          if (data) apply(data)
        }),
    [apply],
  )

  /** Loads the account, then opens the screen in the URL, or the profile setup if the user has no name yet. */
  const enter = useCallback(
    () =>
      me()
        .catch(() => null)
        .then((data) => {
          if (!data) {
            setScreen('offline')
            return
          }
          if (!apply(data) || !data.success) return
          notify.clear()
          if (!data.user.fullName || !data.user.username) {
            setScreen('setup')
            return
          }
          const route = routeFromUrl()
          setUrl(route, { replace: true }) // tidies unknown paths
          setScreen(route)
        }),
    [apply],
  )

  useEffect(() => {
    if (payMatch || !getToken()) return
    void enter()
  }, [enter])

  // Pick up payments that arrive while the dashboard is open.
  const signedIn = isRoute(screen)
  // Poll faster while a screen is waiting for money to arrive.
  const watching = screen === 'receive' || screen === 'till'
  useEffect(() => {
    if (!signedIn || payMatch) return
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, watching ? 4_000 : 15_000)
    return () => clearInterval(id)
  }, [signedIn, watching, refresh])

  // Browser back / forward.
  useEffect(() => {
    if (!signedIn || payMatch) return
    const onPop = () => {
      notify.clear()
      setScreen(routeFromUrl())
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [signedIn])

  async function getTestDollars() {
    setClaiming(true)
    setStatus('Sending test dollars over Fiber Network...')
    try {
      const data = await claimFaucet()
      if (data.success) {
        setBalanceUSD(data.balanceUSD)
        setFaucet(data.faucet)
        notify.clear()
        void refresh()
      } else {
        setStatus(data.message)
      }
    } catch {
      setStatus('Could not reach server')
    } finally {
      setClaiming(false)
    }
  }

  function backToWallet() {
    void refresh()
    go('wallet')
  }

  if (payMatch)
    return (
      <Card>
        <PayPage fiberId={payMatch[1]} />
      </Card>
    )

  async function signOut() {
    await logout()
    setUser(null)
    setUrl('wallet', { replace: true })
    go('email')
  }

  if (screen === 'loading')
    return (
      <Card>
        <p className="text-slate-500 dark:text-slate-400">Loading...</p>
      </Card>
    )

  if (screen === 'offline')
    return (
      <Card>
        <p className="font-semibold text-slate-900 dark:text-slate-50">Could not reach Zitere</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">You are still signed in. Check your connection and try again.</p>
        <button
          type="button"
          onClick={() => {
            setScreen('loading')
            void enter()
          }}
          className="mt-4 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Try again
        </button>
      </Card>
    )

  if (!isRoute(screen))
    return (
      <AuthShell step={screen === 'email' ? 0 : screen === 'otp' ? 1 : 2}>
        {screen === 'email' && (
          <EmailScreen
            setStatus={setStatus}
            onSent={(session) => {
              setOtpSession(session)
              go('otp')
            }}
          />
        )}
        {screen === 'otp' && otpSession && (
          <OtpScreen
            session={otpSession}
            onResent={setOtpSession}
            onChangeEmail={() => go('email')}
            setStatus={setStatus}
            onVerified={() => void enter()}
          />
        )}
        {screen === 'setup' && (
          <ProfileSetupScreen
            user={user}
            email={email}
            setStatus={setStatus}
            onSignOut={() => void signOut()}
            onDone={(saved) => {
              setUser(saved)
              go(routeFromUrl())
              notify.success(`Welcome, ${saved.fullName?.split(' ')[0] ?? ''}`, `You're @${saved.username} on Zitere`)
            }}
          />
        )}
      </AuthShell>
    )

  const vaultedUSD = vaults.reduce((sum, v) => sum + v.balanceUSD, 0)

  return (
    <DashboardLayout
      screen={screen}
      email={email}
      user={user}
      fiberId={fiberId}
      ngnPerUsd={ngnPerUsd}
      rateIsDemo={rateIsDemo}
      onNavigate={(next) => (next === 'wallet' ? backToWallet() : go(next))}
      onSignOut={() => void signOut()}
    >
      {screen === 'wallet' && (
        <WalletScreen
          balanceUSD={balanceUSD}
          fiberId={fiberId}
          history={history}
          asset={asset}
          ngnPerUsd={ngnPerUsd}
          rateIsDemo={rateIsDemo}
          faucet={faucet}
          claiming={claiming}
          onGetTestDollars={getTestDollars}
          setStatus={setStatus}
          onAddMoney={() => go('add-money')}
          onCashOut={() => go('cash-out')}
          onReceive={() => go('receive')}
          onSend={() => go('send')}
          onTill={() => go('till')}
          onVaults={() => go('vaults')}
          onEscrow={() => go('escrow')}
          onBatchPay={() => go('batch-pay')}
          vaultedUSD={vaultedUSD}
          onViewAll={() => go('transactions')}
        />
      )}
      {screen === 'transactions' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <TxList history={history} />
        </div>
      )}
      {screen === 'add-money' && (
          <AddMoneyScreen
            ngnPerUsd={ngnPerUsd}
            rateIsDemo={rateIsDemo}
            setStatus={setStatus}
            onDone={backToWallet}
            onBack={() => go('wallet')}
          />
      )}
      {screen === 'cash-out' && (
          <CashOutScreen
            balanceUSD={balanceUSD}
            ngnPerUsd={ngnPerUsd}
            rateIsDemo={rateIsDemo}
            setStatus={setStatus}
            onDone={backToWallet}
            onBack={() => go('wallet')}
          />
      )}
      {screen === 'receive' && (
          <ReceiveScreen
            fiberId={fiberId}
            incoming={latestIncoming}
            ngnPerUsd={ngnPerUsd}
            rateIsDemo={rateIsDemo}
            setStatus={setStatus}
            onPaid={() => void refresh()}
            onBack={backToWallet}
          />
      )}
      {screen === 'send' && (
          <SendScreen
            balanceUSD={balanceUSD}
            fiberId={fiberId}
            history={history}
            ngnPerUsd={ngnPerUsd}
            rateIsDemo={rateIsDemo}
            setStatus={setStatus}
            onDone={backToWallet}
            onBack={() => go('wallet')}
          />
      )}
      {screen === 'till' && (
          <TillScreen
            fiberId={fiberId}
            setStatus={setStatus}
            onPaid={() => void refresh()}
            onBack={backToWallet}
          />
      )}
      {screen === 'vaults' && (
        <VaultsScreen
          balanceUSD={balanceUSD}
          vaults={vaults}
          ngnPerUsd={ngnPerUsd}
          onChanged={(nextBalance, nextVaults) => {
            setBalanceUSD(nextBalance)
            setVaults(nextVaults)
            void refresh()
          }}
          onBack={backToWallet}
          setStatus={setStatus}
        />
      )}
      {screen === 'batch-pay' && (
        <BatchPayScreen
          balanceUSD={balanceUSD}
          fiberId={fiberId}
          ngnPerUsd={ngnPerUsd}
          rateIsDemo={rateIsDemo}
          setStatus={setStatus}
          onDone={(next) => {
            if (next !== null) setBalanceUSD(next)
            void refresh()
          }}
          onBack={backToWallet}
        />
      )}
      {screen === 'escrow' && (
        <EscrowScreen
          balanceUSD={balanceUSD}
          fiberId={fiberId}
          escrows={escrows}
          ngnPerUsd={ngnPerUsd}
          rateIsDemo={rateIsDemo}
          setStatus={setStatus}
          onChanged={(nextBalance, nextEscrows) => {
            setBalanceUSD(nextBalance)
            setEscrows(nextEscrows)
            void refresh()
          }}
          onBack={backToWallet}
        />
      )}
      {screen === 'invite' && (
        <InviteScreen
          setStatus={setStatus}
          onBack={backToWallet}
        />
      )}
      {screen === 'settings' && (
        <SettingsScreen
          user={user}
          email={email}
          fiberId={fiberId}
          asset={asset}
          ngnPerUsd={ngnPerUsd}
          rateIsDemo={rateIsDemo}
          setStatus={setStatus}
          onSaved={setUser}
          onSignOut={() => void signOut()}
          onBack={backToWallet}
        />
      )}
    </DashboardLayout>
  )
}
