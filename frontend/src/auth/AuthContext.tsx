import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchCurrentUser, getStaffToken, login as loginRequest, logout as logoutRequest } from '../api/client'
import type { StaffUser } from '../api/types'
/* eslint-disable react-refresh/only-export-components */

interface AuthState { user: StaffUser | null; ready: boolean; signIn: (username: string, password: string) => Promise<void>; signOut: () => Promise<void>; refresh: () => Promise<void> }
const AuthContext = createContext<AuthState | null>(null)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null)
  const [ready, setReady] = useState(false)
  const refresh = useCallback(async () => {
    if (!getStaffToken()) { setUser(null); setReady(true); return }
    try { setUser((await fetchCurrentUser()).user) } catch { setUser(null) } finally { setReady(true) }
  }, [])
  useEffect(() => {
    void Promise.resolve().then(() => refresh())
    const expired = () => { setUser(null); setReady(true) }
    window.addEventListener('condo-auth-expired', expired)
    return () => window.removeEventListener('condo-auth-expired', expired)
  }, [refresh])
  const signIn = useCallback(async (username: string, password: string) => {
    const result = await loginRequest(username, password)
    window.sessionStorage.setItem('condo_staff_token', result.token)
    setUser(result.user)
  }, [])
  const signOut = useCallback(async () => {
    try { if (getStaffToken()) await logoutRequest() } finally { window.sessionStorage.removeItem('condo_staff_token'); setUser(null) }
  }, [])
  const value = useMemo(() => ({ user, ready, signIn, signOut, refresh }), [user, ready, signIn, signOut, refresh])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('useAuth requires AuthProvider'); return value }
