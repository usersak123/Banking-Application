import { useEffect, useState, type ReactNode } from 'react'
import { Banknote, FlaskConical, History, LayoutDashboard, LogOut, Moon, ReceiptText, ShieldAlert, Sun, BarChart3 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { Role, User } from '@/types'

export type PageId = 'dashboard' | 'new' | 'history' | 'demo' | 'reports' | 'accounts'

const NAV: { id: PageId; label: string; icon: typeof Banknote; roles: Role[] }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'TELLER', 'AUDITOR'] },
  { id: 'new', label: 'New transaction', icon: ReceiptText, roles: ['ADMIN', 'TELLER'] },
  { id: 'history', label: 'Transaction history', icon: History, roles: ['ADMIN', 'TELLER', 'AUDITOR'] },
  { id: 'demo', label: 'Demo lab', icon: FlaskConical, roles: ['ADMIN'] },
  { id: 'reports', label: 'Reports & performance', icon: BarChart3, roles: ['ADMIN', 'AUDITOR'] },
  { id: 'accounts', label: 'Accounts & alerts', icon: ShieldAlert, roles: ['ADMIN', 'TELLER', 'AUDITOR'] },
]

export const allowedPages = (role: Role) => NAV.filter((n) => n.roles.includes(role)).map((n) => n.id)

function useDarkMode() {
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('theme') === 'dark' } catch { return false }
  })
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch { /* private window */ }
  }, [dark])
  return [dark, setDark] as const
}

export function Layout({ user, page, onNavigate, onLogout, children }: {
  user: User; page: PageId; onNavigate: (p: PageId) => void; onLogout: () => void; children: ReactNode
}) {
  const [dark, setDark] = useDarkMode()
  const items = NAV.filter((n) => n.roles.includes(user.role))

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-border bg-sidebar md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center gap-2 px-4 py-4">
          <div className="rounded-lg bg-primary p-1.5 text-primary-foreground"><Banknote size={18} /></div>
          <span className="font-semibold">Bank Console</span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
          {items.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => onNavigate(id)}
              className={cn(
                'flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors',
                page === id ? 'bg-accent font-medium text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}>
              <Icon size={16} />{label}
            </button>
          ))}
        </nav>
        <div className="hidden px-4 md:absolute md:bottom-4 md:block md:w-60">
          <div className="mb-2 text-sm"><div className="font-medium">{user.username}</div><Badge tone="PENDING">{user.role}</Badge></div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setDark(!dark)} aria-label="Toggle dark mode">
              {dark ? <Sun size={14} /> : <Moon size={14} />}{dark ? 'Light' : 'Dark'}
            </Button>
            <Button variant="outline" size="sm" onClick={onLogout}><LogOut size={14} />Sign out</Button>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-end gap-2 border-b border-border px-4 py-2 md:hidden">
          <span className="mr-auto text-sm">{user.username} · {user.role}</span>
          <Button variant="outline" size="icon" onClick={() => setDark(!dark)} aria-label="Toggle dark mode">
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </Button>
          <Button variant="outline" size="icon" onClick={onLogout} aria-label="Sign out"><LogOut size={16} /></Button>
        </header>
        <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">{children}</main>
      </div>
    </div>
  )
}

export const PageTitle = ({ title, subtitle }: { title: string; subtitle?: string }) => (
  <div>
    <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
    {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
  </div>
)
