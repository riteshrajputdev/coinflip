import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BET_AMOUNT } from '../constants/game.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useSocket } from '../context/SocketContext.jsx'
import api from '../services/api.js'
import useLeaderboard from '../hooks/useLeaderboard.js'
import { Button, Card, Icon, PageTitle } from '../components/Ui.jsx'

export default function DashboardPage() {
  const { username, user } = useAuth()
  const socket = useSocket()
  const { users: leaderboard, loading: leaderboardLoading, error: leaderboardError } = useLeaderboard()
  const navigate = useNavigate()
  const [games, setGames] = useState([])
  const [gamesError, setGamesError] = useState('')
  const gameRevision = useRef(0)

  useEffect(() => {
    let active = true
    const revisionAtRequest = gameRevision.current
    api.get('/games/mine')
      .then(({ data }) => {
        if (active && revisionAtRequest === gameRevision.current) setGames(data)
      })
      .catch((requestError) => {
        if (active) setGamesError(requestError.response?.data?.message || 'Could not load your game history.')
      })

    if (!socket) return () => { active = false }
    const addGame = (game) => {
      gameRevision.current += 1
      setGames((current) => [game, ...current.filter((item) => item.id !== game.id)])
    }
    socket.on('system:game:result', addGame)
    return () => {
      active = false
      socket.off('system:game:result', addGame)
    }
  }, [socket])

  const wins = games.filter((game) => game.playerWon).length
  const ranked = [...leaderboard].sort((a, b) => b.balance - a.balance || a.username.localeCompare(b.username))

  return (
    <>
      <PageTitle
        eyebrow={`Play vs system · ${BET_AMOUNT}-point bet`}
        title={`Hi, ${username}.`}
        description="Flip against the system. Pick heads or tails and the server decides the result."
        action={<Button onClick={() => navigate('/lobby')}><Icon name="plus" size={18} /> Play now</Button>}
      />
      {(gamesError || leaderboardError) && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{gamesError || leaderboardError}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="Wallet balance" value={user?.balance ?? 0} suffix="pts" icon="coin" accent />
        <Metric label="Games played" value={games.length} suffix="games" icon="room" />
        <Metric label="Wins" value={wins} suffix="games" icon="ranks" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <div className="mb-5 flex items-center justify-between gap-3">
            <div><h2 className="text-lg font-bold text-slate-900">Your latest flips</h2><p className="mt-1 text-sm text-slate-500">Results against the system.</p></div>
            <Link to="/history" className="whitespace-nowrap text-sm font-semibold text-emerald-700">Full history →</Link>
          </div>
          {games.slice(0, 5).length ? <div className="divide-y divide-slate-100">{games.slice(0, 5).map((game) => <GameRow key={game.id} game={game} />)}</div>
            : <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">{gamesError || 'No flips yet. Start your first game.'}</p>}
        </Card>

        <Card>
          <div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-bold text-slate-900">Leaderboard</h2><p className="mt-1 text-sm text-slate-500">Players ranked by wallet balance.</p></div><Link to="/leaderboard" className="text-sm font-semibold text-emerald-700">View all →</Link></div>
          <div className="space-y-1">
            {ranked.slice(0, 5).map((person, index) => <div key={person.username} className="flex items-center gap-3 rounded-xl px-2 py-2.5">
              <span className="w-5 text-xs font-bold text-slate-400">{index + 1}</span><Avatar name={person.username} /><span className="flex-1 text-sm font-semibold">{person.username}{person.username === username && <span className="ml-2 text-[10px] font-medium text-emerald-700">YOU</span>}</span><span className="text-sm font-bold">{person.balance}<span className="ml-1 text-xs font-medium text-slate-400">pts</span></span>
            </div>)}
            {!ranked.length && <p className="px-2 py-5 text-center text-sm text-slate-500">{leaderboardLoading ? 'Loading live rankings…' : 'No players are available.'}</p>}
          </div>
        </Card>
      </div>
    </>
  )
}

function GameRow({ game }) {
  return <div className="flex items-center gap-3 py-3">
    <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold ${game.playerWon ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-800'}`}>{game.result?.[0] || '?'}</div>
    <div className="min-w-0 flex-1"><p className="text-sm font-semibold">vs. System <span className="ml-1 text-xs font-medium text-slate-400">{game.playerSide}</span></p><p className="mt-1 text-xs text-slate-400">{game.completedAt ? new Date(game.completedAt).toLocaleString() : ''}</p></div>
    <div className="text-right"><p className={`text-xs font-bold ${game.playerWon ? 'text-emerald-700' : 'text-rose-700'}`}>{game.playerWon ? 'WIN +10' : 'LOSS −10'}</p><p className="mt-1 text-xs font-semibold text-slate-500">{game.playerBalanceAfter} pts</p></div>
  </div>
}

function Metric({ label, value, suffix, icon, accent }) {
  return <Card className={accent ? 'border-emerald-200 bg-emerald-50/70' : ''}>
    <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-500">{label}</p><p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">{value}<span className="ml-2 text-xs font-semibold text-slate-400">{suffix}</span></p></div><div className={`grid h-10 w-10 place-items-center rounded-xl ${accent ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}><Icon name={icon} /></div></div>
  </Card>
}

function Avatar({ name }) {
  return <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lime-100 text-sm font-bold text-emerald-900">{name?.[0] || '?'}</div>
}
