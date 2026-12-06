import { useCallback, useEffect, useState } from 'react'
import { Layout, allowedPages, type PageId } from '@/components/Layout'
import { setToken, setUnauthorizedHandler } from '@/lib/api'
import type { Role, User } from '@/types'
import { Accounts } from '@/pages/Accounts'
import { Dashboard } from '@/pages/Dashboard'
import { DemoLab } from '@/pages/DemoLab'
import { History } from '@/pages/History'
import { Login } from '@/pages/Login'
import { NewTransaction } from '@/pages/NewTransaction'
import { Reports } from '@/pages/Reports'

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [page, setPage] = useState<PageId>('dashboard')

  const logout = useCallback(() => { setToken(null); setUser(null); setPage('dashboard') }, [])
  useEffect(() => setUnauthorizedHandler(logout), [logout])

  function login(token: string, role: Role, username: string) {
    setToken(token)
    setUser({ username, role })
    setPage('dashboard')
  }

  if (!user) return <Login onLogin={login} />

  // Never render a page the role may not open (the backend enforces this too).
  const current = allowedPages(user.role).includes(page) ? page : 'dashboard'

  return (
    <Layout user={user} page={current} onNavigate={setPage} onLogout={logout}>
      {current === 'dashboard' && <Dashboard />}
      {current === 'new' && <NewTransaction />}
      {current === 'history' && <History />}
      {current === 'demo' && <DemoLab />}
      {current === 'reports' && <Reports role={user.role} />}
      {current === 'accounts' && <Accounts role={user.role} />}
    </Layout>
  )
}
