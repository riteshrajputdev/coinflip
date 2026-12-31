import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { Button, Icon } from '../components/Ui.jsx'
import { PREDEFINED_USERNAMES } from '../constants/game.js'
import api from '../services/api.js'

export default function LoginPage() {
  const [username, setUsername] = useState(PREDEFINED_USERNAMES[0])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [quickLogin, setQuickLogin] = useState(false)
  const [checkingLoginMode, setCheckingLoginMode] = useState(true)
  const [password, setPassword] = useState('')
  const { setAuthenticated } = useAuth()

  useEffect(() => {
    api.get('/auth/options')
      .then(({ data }) => setQuickLogin(data.quickLogin))
      .catch(() => setQuickLogin(false))
      .finally(() => setCheckingLoginMode(false))
  }, [])

  async function handleLogin(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = quickLogin
        ? await api.post('/auth/quick-login', { username })
        : await api.post('/auth/login', { username, password })
      setAuthenticated(data.user, data.token)
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Could not reach the backend. Make sure it is running on port 5001.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f2f6f1] px-4 py-8">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-emerald-950/5 sm:p-9">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-700 text-lime-200"><Icon name="coin" size={27} /></div>
          <div><p className="text-xl font-extrabold tracking-tight text-slate-950">Coin Flip</p><p className="text-xs text-slate-500">Play heads or tails vs system</p></div>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Welcome back</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">{quickLogin ? 'Choose a seeded account to continue without a password on this local app.' : 'Choose your seeded account and enter its password.'}</p>

        <form className="mt-7 space-y-4" onSubmit={handleLogin}>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Player</span>
            <select value={username} onChange={(event) => setUsername(event.target.value)} className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10">
              {PREDEFINED_USERNAMES.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          {!quickLogin && <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Password</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required placeholder="Enter your seeded password" className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10" />
          </label>}
          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
          <Button type="submit" disabled={loading || checkingLoginMode} className="w-full">{loading || checkingLoginMode ? 'Please wait…' : quickLogin ? 'Continue as player' : 'Sign in'} <Icon name="arrow" size={17} /></Button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">{quickLogin ? 'Quick access is restricted to this local computer.' : 'Use the password configured for the seeded account.'}</p>
      </section>
    </main>
  )
}
