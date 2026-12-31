import { useState } from 'react'
import { BET_AMOUNT, STARTING_BALANCE } from '../constants/game.js'
import { useAuth } from '../context/AuthContext.jsx'
import api from '../services/api.js'
import { Button, Card, PageTitle } from '../components/Ui.jsx'

export default function GameLobbyPage() {
  const { user, updateBalance, notify } = useAuth()
  const [side, setSide] = useState('HEADS')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const [error, setError] = useState('')
  const balance = user?.balance ?? 0

  function speakResult(game) {
    if (!voiceEnabled || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return
    window.speechSynthesis.cancel()
    const announcement = new window.SpeechSynthesisUtterance(
      `${game.result}. ${game.playerWon ? 'You won 10 points.' : 'The system won 10 points.'} Your balance is ${game.playerBalanceAfter} points.`,
    )
    window.speechSynthesis.speak(announcement)
  }

  async function flipCoin() {
    setBusy(true)
    setError('')
    setResult(null)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    try {
      const request = api.post('/games/system', { side })
        .then((response) => ({ response }), (requestError) => ({ requestError }))
      const [outcome] = await Promise.all([
        request,
        new Promise((resolve) => window.setTimeout(resolve, 950)),
      ])
      if (outcome.requestError) throw outcome.requestError
      const { data } = outcome.response
      setResult(data)
      updateBalance(data.playerBalanceAfter)
      speakResult(data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not play against the system.')
      if (requestError.response?.status === 409) {
        try {
          const { data } = await api.get('/games/wallet')
          updateBalance(data.balance)
        } catch {
          notify('Could not refresh your wallet. Please try again.')
        }
      }
    } finally {
      setBusy(false)
    }
  }

  async function refill() {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post('/games/wallet/refill')
      updateBalance(data.balance)
      setResult(null)
      notify(`Wallet refilled to ${STARTING_BALANCE} points.`)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not refill your wallet.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageTitle
        eyebrow="10-point bet · server-generated flip"
        title="Play against the system"
        description="Choose heads or tails. The system has unlimited coins, and the server decides the flip."
      />
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}

      <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1fr_0.85fr]">
        <Card>
          <div className="flex items-start justify-between gap-4">
            <div><p className="text-sm font-medium text-slate-500">Your wallet</p><p className="mt-1 text-3xl font-extrabold">{balance} <span className="text-sm font-semibold text-slate-400">points</span></p></div>
            <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">Bet: {BET_AMOUNT}</span>
          </div>

          {balance < BET_AMOUNT ? (
            <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center">
              <h2 className="font-bold text-amber-950">Not enough points to play</h2>
              <p className="mt-2 text-sm leading-6 text-amber-900">Your wallet is below the 10-point bet. Refill it to {STARTING_BALANCE} points for free to continue.</p>
              <Button className="mt-4 w-full" disabled={busy} onClick={refill}>{busy ? 'Please wait…' : `Refill wallet to ${STARTING_BALANCE}`}</Button>
            </div>
          ) : (
            <>
              <div className="mt-8">
                <h2 className="text-sm font-bold text-slate-800">Choose your side</h2>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {['HEADS', 'TAILS'].map((choice) => <button
                    key={choice}
                    type="button"
                    aria-pressed={side === choice}
                    onClick={() => setSide(choice)}
                    className={`min-h-14 rounded-xl border-2 text-sm font-extrabold transition ${side === choice ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}
                  >{choice}</button>)}
                </div>
              </div>
              <Button className="mt-5 w-full" disabled={busy || balance < BET_AMOUNT} onClick={flipCoin}>
                {busy ? 'Flipping…' : `Flip for ${BET_AMOUNT} points`}
              </Button>
              <p className="mt-3 text-center text-xs leading-5 text-slate-400">Win: +10 points · Loss: −10 points. The system does not appear on the leaderboard.</p>
              {typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window && <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-500">
                <input type="checkbox" checked={voiceEnabled} onChange={(event) => setVoiceEnabled(event.target.checked)} />
                Speak the result
              </label>}
            </>
          )}
        </Card>

        <Card className="flex min-h-72 flex-col items-center justify-center text-center">
          <Coin result={result?.result} flipping={busy} />
          {result ? (
            <div className={`mt-5 rounded-xl px-5 py-4 ${result.playerWon ? 'bg-emerald-50' : 'bg-rose-50'}`}>
              <p className={`text-lg font-extrabold ${result.playerWon ? 'text-emerald-900' : 'text-rose-900'}`}>{result.playerWon ? 'You won this flip!' : 'System won this flip.'}</p>
              <p className="mt-1 text-sm text-slate-600">Your balance is now {result.playerBalanceAfter} points.</p>
            </div>
          ) : <p className="mt-5 text-sm text-slate-500">Your flip result will appear here.</p>}
        </Card>
      </div>
    </>
  )
}

function Coin({ result, flipping }) {
  return <div aria-label={flipping ? 'Coin is flipping' : result ? `Coin landed ${result}` : 'Coin ready to flip'} className={`grid h-36 w-36 place-items-center rounded-full border-[6px] border-amber-300 bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-600 shadow-[0_12px_30px_rgba(180,120,20,0.28)] sm:h-40 sm:w-40 ${flipping ? 'coin-is-flipping' : ''}`}>
    <div className="grid h-[82%] w-[82%] place-items-center rounded-full border-2 border-amber-900/20 bg-gradient-to-br from-yellow-100/60 to-amber-400/40">
      <span className="text-4xl font-black text-amber-950">{result?.[0] || '?'}</span>
    </div>
  </div>
}
