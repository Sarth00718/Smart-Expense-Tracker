import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api, { clearSession } from '../services/api'
import toast from 'react-hot-toast'
const Auth = createContext(null)
export const useAuth = () => useContext(Auth)
export const googleReady =
  !!import.meta.env.VITE_FIREBASE_API_KEY && !!import.meta.env.VITE_FIREBASE_PROJECT_ID
function stored() {
  try {
    return localStorage.token ? JSON.parse(localStorage.user) : null
  } catch {
    return null
  }
}
export function AuthProvider({ children }) {
  const [user, setUser] = useState(stored)
  const save = useCallback((profile) => {
    localStorage.user = JSON.stringify(profile)
    setUser(profile)
  }, [])
  const accept = useCallback(
    (result, method) => {
      localStorage.token = result.data.data.token
      localStorage.authMethod = method
      save(result.data.data.user)
    },
    [save],
  )
  const provider = useCallback(
    async (redirect = false) => {
      const { firebaseAuth } = await import('../config/firebase')
      const result = redirect
        ? await firebaseAuth.handleRedirectResult()
        : await firebaseAuth.loginWithGoogle()
      if (result) accept(await api.post('/auth/firebase-sync', { idToken: result.token }), 'firebase')
    },
    [accept],
  )
  useEffect(() => {
    function leave(e) {
      setUser(null)
      toast.dismiss()
      if (e.detail) toast.error('Session expired. Please sign in again.')
    }
    function other(e) {
      if (!e.key || e.key === 'token' || e.key === 'user') setUser(stored())
    }
    window.addEventListener('auth:unauthorized', leave)
    window.addEventListener('storage', other)
    if (!stored() && googleReady && sessionStorage.google) {
      delete sessionStorage.google
      provider(true).catch(() => toast.error('Google sign-in could not be verified'))
    }
    return () => {
      window.removeEventListener('auth:unauthorized', leave)
      window.removeEventListener('storage', other)
    }
  }, [provider])
  async function login(path, data) {
    if (path === 'firebase') {
      const { firebaseAuth } = await import('../config/firebase')
      const result = await firebaseAuth.login(data.email, data.password)
      return accept(await api.post('/auth/firebase-sync', { idToken: result.token }), 'firebase')
    }
    if (path === 'google') {
      sessionStorage.google = '1'
      return provider()
    }
    accept(await api.post('/auth/' + path, data), 'backend')
  }
  function logout() {
    const providerSession = localStorage.authMethod === 'firebase'
    clearSession()
    if (providerSession)
      import('../config/firebase')
        .then((m) => m.firebaseAuth.logout())
        .catch(() => toast.error('Sign out of Google on this device too'))
  }
  return <Auth.Provider value={{ user, save, login, logout }}>{children}</Auth.Provider>
}
