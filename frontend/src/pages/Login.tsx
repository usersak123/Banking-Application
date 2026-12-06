import { useState, type FormEvent } from 'react'
import { Banknote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { post } from '@/lib/api'
import type { Role } from '@/types'

export function Login({ onLogin }: { onLogin: (token: string, role: Role, username: string) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const r = await post<{ token: string; role: Role }>('/api/auth/login', { username, password })
      onLogin(r.token, r.role, username)
    } catch {
      setError('Sign-in failed. Check the username and password. Five wrong tries lock the account for 15 minutes.')
    } finally { setBusy(false) }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardContent className="space-y-4 p-6">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-primary p-2 text-primary-foreground"><Banknote size={20} /></div>
            <div><div className="font-semibold">Bank Console</div><div className="text-xs text-muted-foreground">Sign in to continue</div></div>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div><Label htmlFor="u">Username</Label><Input id="u" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required /></div>
            <div><Label htmlFor="p">Password</Label><Input id="p" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
          </form>
          <p className="text-xs text-muted-foreground">Demo users: admin, teller, auditor.</p>
        </CardContent>
      </Card>
    </div>
  )
}
