import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext.jsx'
import api, { API_BASE_URL } from '../services/api.js'

const SocketContext = createContext(null)
const socketUrl = API_BASE_URL.replace(/\/api\/?$/, '')

export function SocketProvider({ children }) {
  const { token, notify, updateBalance } = useAuth()
  const [socket, setSocket] = useState(null)
  const notifyRef = useRef(notify)
  const updateBalanceRef = useRef(updateBalance)

  useEffect(() => {
    notifyRef.current = notify
    updateBalanceRef.current = updateBalance
  }, [notify, updateBalance])

  useEffect(() => {
    if (!token) {
      setSocket(null)
      return undefined
    }

    const connection = io(socketUrl, { auth: { token } })
    let walletRevision = 0
    async function refreshWallet() {
      const requestedRevision = walletRevision
      try {
        const { data } = await api.get('/games/wallet')
        if (requestedRevision === walletRevision) updateBalanceRef.current(data.balance)
      } catch {
        notifyRef.current('Could not refresh your wallet.')
      }
    }
    function updateWallet({ balance }) {
      walletRevision += 1
      updateBalanceRef.current(balance)
    }

    setSocket(connection)
    connection.on('connect', refreshWallet)
    connection.on('connect_error', () => {
      notifyRef.current('Live updates are disconnected. Check that the backend is running.')
    })
    connection.on('wallet:updated', updateWallet)

    return () => {
      connection.disconnect()
      setSocket(null)
    }
  }, [token])

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>
}

export function useSocket() {
  return useContext(SocketContext)
}
