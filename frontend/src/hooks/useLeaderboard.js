import { useEffect, useState } from 'react'
import { useSocket } from '../context/SocketContext.jsx'
import api from '../services/api.js'

export default function useLeaderboard() {
  const socket = useSocket()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let revision = 0
    let latestRequest = 0

    async function refresh() {
      const request = ++latestRequest
      const requestedRevision = revision
      try {
        const { data } = await api.get('/leaderboard')
        if (active && request === latestRequest && requestedRevision === revision) {
          setUsers(data)
          setError('')
        }
      } catch (requestError) {
        if (active && request === latestRequest && requestedRevision === revision) {
          setError(requestError.response?.data?.message || 'Could not load leaderboard.')
        }
      } finally {
        if (active && request === latestRequest) setLoading(false)
      }
    }

    function updateFromSocket(rows) {
      revision += 1
      latestRequest += 1
      setUsers(rows)
      setError('')
      setLoading(false)
    }

    if (socket) {
      socket.on('leaderboard:updated', updateFromSocket)
      socket.on('connect', refresh)
    }
    refresh()

    return () => {
      active = false
      if (socket) {
        socket.off('leaderboard:updated', updateFromSocket)
        socket.off('connect', refresh)
      }
    }
  }, [socket])

  return { users, loading, error }
}
