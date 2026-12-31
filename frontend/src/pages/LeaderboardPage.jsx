import { useAuth } from '../context/AuthContext.jsx'
import useLeaderboard from '../hooks/useLeaderboard.js'
import { Card, InfoNote, PageTitle } from '../components/Ui.jsx'

export default function LeaderboardPage() {
  const { username } = useAuth()
  const { users, loading, error } = useLeaderboard()

  const ranked = [...users].sort((a, b) => b.balance - a.balance || a.username.localeCompare(b.username))

  return (
    <>
      <PageTitle eyebrow="Friendly competition" title="Leaderboard" description="All five players, ranked by current wallet balance." />
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 sm:p-6">
          <div><h2 className="text-lg font-bold">Crew rankings</h2><p className="mt-1 text-sm text-slate-500">Live wallet balances</p></div><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">{users.length} players</span>
        </div>
        <div className="hidden grid-cols-[0.5fr_2fr_1fr] px-6 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 sm:grid"><span>Rank</span><span>Player</span><span className="text-right">Balance</span></div>
        <div className="divide-y divide-slate-100">
          {ranked.map((person, index) => <div key={person.username} className={`grid grid-cols-[auto_1fr_auto] items-center gap-3 px-5 py-4 sm:grid-cols-[0.5fr_2fr_1fr] sm:px-6 ${person.username === username ? 'bg-emerald-50/50' : ''}`}>
            <span className={`grid h-8 w-8 place-items-center rounded-lg text-xs font-bold ${index === 0 ? 'bg-lime-100 text-emerald-900' : 'bg-slate-100 text-slate-500'}`}>#{index + 1}</span>
            <div className="flex items-center gap-3"><Avatar name={person.username} /><div><p className="text-sm font-semibold">{person.username}{person.username === username && <span className="ml-2 text-[10px] font-bold uppercase text-emerald-700">You</span>}</p><p className="text-xs text-slate-400">{index === 0 ? 'Top of the crew' : 'Crew member'}</p></div></div>
            <p className="text-right text-sm font-bold">{person.balance} <span className="text-xs font-medium text-slate-400">pts</span></p>
          </div>)}
          {loading && !ranked.length && <p className="px-5 py-8 text-center text-sm text-slate-500">Loading players…</p>}
          {!loading && !ranked.length && <p className="px-5 py-8 text-center text-sm text-slate-500">No players are available.</p>}
        </div>
        <div className="border-t border-slate-100 px-5 py-4 sm:px-6"><InfoNote>Wallet balances update live after a game settles.</InfoNote></div>
      </Card>
    </>
  )
}

function Avatar({ name }) {
  return <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lime-100 text-sm font-bold text-emerald-900">{name[0]}</div>
}
