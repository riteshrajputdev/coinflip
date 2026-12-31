import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout.jsx'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import { SocketProvider } from './context/SocketContext.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import GameHistoryPage from './pages/GameHistoryPage.jsx'
import GameLobbyPage from './pages/GameLobbyPage.jsx'
import LeaderboardPage from './pages/LeaderboardPage.jsx'
import LoginPage from './pages/LoginPage.jsx'

function AppRoutes() {
  const { username } = useAuth()

  return (
    <Routes>
      <Route
        path="/login"
        element={username ? <Navigate to="/" replace /> : <LoginPage />}
      />
      <Route
        element={username ? <AppLayout /> : <Navigate to="/login" replace />}
      >
        <Route index element={<DashboardPage />} />
        <Route path="lobby" element={<GameLobbyPage />} />
        <Route path="room/:gameId" element={<Navigate to="/lobby" replace />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="history" element={<GameHistoryPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  )
}

export default App
