import axios from 'axios'

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const storedSession = window.sessionStorage.getItem('coinflip-app-session')
  if (storedSession) {
    try {
      const { token } = JSON.parse(storedSession)
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    } catch {
      window.sessionStorage.removeItem('coinflip-app-session')
    }
  }
  return config
})

export default api
