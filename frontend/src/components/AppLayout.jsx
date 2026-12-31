import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { Icon } from './Ui.jsx'

const links = [
  { to: '/', label: 'Dashboard', icon: 'home', end: true },
  { to: '/lobby', label: 'Play vs system', icon: 'lobby' },
  { to: '/leaderboard', label: 'Leaderboard', icon: 'ranks' },
  { to: '/history', label: 'Game history', icon: 'history' },
]

function LinkItems({ mobile = false }) {
  return links.map(({ to, label, icon, end }) => (
    <NavLink
      key={label}
      to={to}
      end={end}
      aria-label={label}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
          isActive
            ? 'bg-emerald-50 text-emerald-800'
            : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
        } ${mobile ? 'min-w-0 flex-1 flex-col gap-1 px-1 py-2 text-[10px] sm:text-xs' : ''}`
      }
    >
      <Icon name={icon} size={mobile ? 19 : 18} />
      <span className={mobile ? 'truncate' : ''}>{label}</span>
    </NavLink>
  ))
}

export default function AppLayout() {
  const { username, user, notice, signOut } = useAuth()
  const navigate = useNavigate()

  function leave() {
    signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-[#f6f8f5] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white px-5 py-6 lg:flex">
        <Brand />
        <div className="mt-8 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-semibold leading-5 text-emerald-800">LIVE GAME · 10 POINT BET</div>
        <nav className="mt-7 flex flex-col gap-1"><LinkItems /></nav>
        <div className="mt-auto rounded-2xl bg-slate-950 p-4 text-white">
          <div className="flex items-center gap-3">
            <Avatar name={username} />
            <div className="min-w-0"><p className="truncate text-sm font-semibold">{username}</p><p className="text-xs text-slate-400">Signed-in player</p></div>
          </div>
          <button onClick={leave} className="mt-4 flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white">
            <Icon name="logout" size={16} /> Sign out
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-[#f6f8f5]/95 px-4 backdrop-blur sm:px-7 lg:px-10">
          <div className="lg:hidden"><Brand compact /></div>
          <div className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Signed in
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-right"><p className="text-sm font-semibold">{username}</p><p className="text-[11px] text-slate-500">Wallet · {user?.balance ?? 0} pts</p></div>
            <Avatar name={username} />
            <button onClick={leave} className="grid h-10 w-10 place-items-center rounded-xl text-slate-500 hover:bg-white hover:text-slate-900 lg:hidden" aria-label="Sign out"><Icon name="logout" size={18} /></button>
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] px-4 pb-28 pt-6 sm:px-7 sm:pt-8 lg:px-10 lg:pb-10">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),0.35rem)] pt-1 backdrop-blur lg:hidden" aria-label="Mobile navigation">
        <LinkItems mobile />
      </nav>
      {notice && <div role="status" className="fixed bottom-24 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl bg-slate-950 px-4 py-3 text-center text-sm font-medium text-white shadow-xl lg:bottom-6">{notice}</div>}
    </div>
  )
}

function Brand({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-700 text-lime-200"><Icon name="coin" size={23} /></div>
      <div><p className={`font-extrabold tracking-tight text-slate-950 ${compact ? 'text-base' : 'text-lg'}`}>flip<span className="text-emerald-700">mate</span></p>{!compact && <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">Play fair. Flip smart.</p>}</div>
    </div>
  )
}

function Avatar({ name }) {
  return <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lime-100 text-sm font-bold text-emerald-900">{name?.slice(0, 1).toUpperCase() || '?'}</div>
}
