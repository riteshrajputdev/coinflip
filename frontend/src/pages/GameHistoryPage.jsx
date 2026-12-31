import { useEffect, useState } from 'react'
import { useSocket } from '../context/SocketContext.jsx'
import api from '../services/api.js'
import { Card, InfoNote, PageTitle } from '../components/Ui.jsx'

function toHistoryRow(game) {
  return {
    id: game.id,
    opponent: 'System',
    bet: game.bet,
    side: game.playerSide,
    result: game.result,
    outcome: game.playerWon ? 'WIN' : 'LOSS',
    date: game.completedAt ? new Date(game.completedAt).toLocaleString() : '',
    balance: game.playerBalanceAfter,
  }
}

export default function GameHistoryPage() {
  const socket = useSocket()
  const [games, setGames] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/games/mine')
      .then(({ data }) => {
        if (active) setGames(data.map(toHistoryRow))
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Could not load game history.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!socket) return undefined
    const addGame = (game) => setGames((current) => [
      toHistoryRow(game),
      ...current.filter((item) => item.id !== game.id),
    ])
    socket.on('system:game:result', addGame)
    return () => socket.off('system:game:result', addGame)
  }, [socket])

  return (
    <>
      <PageTitle eyebrow="Every flip tells a story" title="Game history" description="Review your results against the system and balance after each game." />
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 sm:p-6">
          <div><h2 className="text-lg font-bold">Recent games</h2><p className="mt-1 text-sm text-slate-500">Completed games from your account.</p></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{games.length} games</span>
        </div>
        {loading && <p className="p-8 text-center text-sm text-slate-500">Loading game history…</p>}
        {!loading && games.length === 0 && <p className="p-8 text-center text-sm text-slate-500">Your completed games will appear here.</p>}
        {!!games.length && <>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-400"><tr><th className="px-6 py-3">Opponent / date</th><th className="px-4 py-3">Bet</th><th className="px-4 py-3">Your side</th><th className="px-4 py-3">Result</th><th className="px-4 py-3">Status</th><th className="px-6 py-3 text-right">Balance</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{games.map((game) => <tr key={game.id}><td className="px-6 py-4"><p className="text-sm font-semibold">vs. {game.opponent}</p><p className="mt-1 text-xs text-slate-400">{game.date} · {game.id}</p></td><td className="px-4 py-4 text-sm font-semibold">{game.bet} pts</td><td className="px-4 py-4 text-xs font-bold">{game.side}</td><td className="px-4 py-4 text-xs font-bold">{game.result}</td><td className="px-4 py-4"><Outcome outcome={game.outcome} /></td><td className="px-6 py-4 text-right text-sm font-bold">{game.balance} pts</td></tr>)}</tbody>
            </table>
          </div>
          <div className="space-y-3 p-4 sm:hidden">{games.map((game) => <article key={game.id} className="rounded-xl border border-slate-100 p-4">
            <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">vs. {game.opponent}</p><p className="mt-1 text-xs text-slate-400">{game.date} · {game.id}</p></div><Outcome outcome={game.outcome} /></div>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3"><SmallStat label="Bet" value={`${game.bet} pts`} /><SmallStat label="Flip" value={`${game.side} / ${game.result}`} /><SmallStat label="Balance" value={`${game.balance} pts`} /></div>
          </article>)}</div>
        </>}
        <div className="border-t border-slate-100 px-5 py-4 sm:px-6"><InfoNote>History is private to your signed-in account.</InfoNote></div>
      </Card>
    </>
  )
}

function Outcome({ outcome }) {
  const won = outcome === 'WIN'
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${won ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{outcome}</span>
}

function SmallStat({ label, value }) {
  return <div><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 text-xs font-bold text-slate-700">{value}</p></div>
}
