import { useState } from 'react'
import { Copy, Swords } from 'lucide-react'
import { PageTitle } from '@/components/Layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorText } from '@/components/ui/state'
import { api, post } from '@/lib/api'
import { money } from '@/lib/utils'
import type { AccountRow, TxDetail, TxResult } from '@/types'
import { newTxId } from './NewTransaction'

// Demo accounts are created under the first seeded customer.
const DEMO_CUSTOMER_ID = 1

async function freshAccount(funds: number) {
  const accountNo = 'DEMO' + Date.now().toString(36).toUpperCase().slice(-8)
  await post('/api/accounts', { customerId: DEMO_CUSTOMER_ID, accountNo })
  if (funds > 0) {
    await post<TxResult>('/api/transactions', {
      transactionId: newTxId('SETUP'), type: 'DEPOSIT', destinationAccount: accountNo, amount: funds,
    })
  }
  return accountNo
}
const balanceOf = (no: string) => api<AccountRow>(`/api/accounts/${no}`).then((a) => Number(a.balance))

interface Attempt { label: string; res: TxResult; detail: TxDetail | null }

export function DemoLab() {
  const [raceBusy, setRaceBusy] = useState(false)
  const [race, setRace] = useState<{ account: string; start: number; end: number; attempts: Attempt[]; ms: number } | null>(null)
  const [raceError, setRaceError] = useState('')

  const [dupBusy, setDupBusy] = useState(false)
  const [dup, setDup] = useState<{ account: string; id: string; first: TxResult; second: TxResult; start: number; end: number } | null>(null)
  const [dupError, setDupError] = useState('')

  async function runRace() {
    setRaceBusy(true); setRaceError(''); setRace(null)
    try {
      const account = await freshAccount(10000)
      const start = await balanceOf(account)
      const t0 = performance.now()
      // Both requests leave the browser at the same moment.
      const sends = [7000, 5000].map((amount) => {
        const id = newTxId('RACE')
        return post<TxResult>('/api/transactions', { transactionId: id, type: 'WITHDRAWAL', sourceAccount: account, amount })
          .then(async (res) => ({
            label: `Withdraw ${money(amount)}`, res,
            detail: await api<TxDetail>(`/api/transactions/${id}`).catch(() => null),
          }))
      })
      const attempts = await Promise.all(sends)
      const ms = Math.round(performance.now() - t0)
      setRace({ account, start, end: await balanceOf(account), attempts, ms })
    } catch (e) { setRaceError((e as Error).message) }
    finally { setRaceBusy(false) }
  }

  async function runDuplicate() {
    setDupBusy(true); setDupError(''); setDup(null)
    try {
      const account = await freshAccount(1000)
      const start = await balanceOf(account)
      const id = newTxId('DUP')
      const body = { transactionId: id, type: 'DEPOSIT', destinationAccount: account, amount: 500 }
      const first = await post<TxResult>('/api/transactions', body)
      const second = await post<TxResult>('/api/transactions', body) // exactly the same request again
      setDup({ account, id, first, second, start, end: await balanceOf(account) })
    } catch (e) { setDupError((e as Error).message) }
    finally { setDupBusy(false) }
  }

  const winners = race?.attempts.filter((a) => a.res.status === 'SUCCESS').length ?? 0

  return (
    <>
      <PageTitle title="Demo lab" subtitle="The two hardest requirements, proven in seconds. Each run creates its own fresh demo account." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Swords size={16} />Concurrency race</CardTitle>
            <CardDescription>An account holds ₹10,000. Two withdrawals, ₹7,000 and ₹5,000, arrive at the same instant. Only one can win.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={runRace} disabled={raceBusy}>{raceBusy ? 'Racing…' : 'Run the race'}</Button>
            <ErrorText message={raceError} />
            {race && (
              <div className="space-y-3 text-sm">
                {race.attempts.map((a) => (
                  <div key={a.res.transactionId} className="flex items-center justify-between rounded-md border border-border p-3">
                    <div><div className="font-medium">{a.label}</div>
                      {a.res.status !== 'SUCCESS' && <div className="text-xs text-muted-foreground">{a.detail?.reason ?? 'Rejected'}</div>}</div>
                    <Badge>{a.res.status}</Badge>
                  </div>
                ))}
                <p>Balance: {money(race.start)} → <b>{money(race.end)}</b> <span className="text-muted-foreground">({race.ms} ms)</span></p>
                <p className={winners === 1 && race.end >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600'}>
                  {winners === 1 && race.end >= 0 ? '✓ Exactly one withdrawal won. The balance never went negative.' : '✗ Unexpected result. Check the backend.'}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Copy size={16} />Duplicate request</CardTitle>
            <CardDescription>The same deposit of ₹500, with the same transaction ID, is sent twice. Money must move only once.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={runDuplicate} disabled={dupBusy}>{dupBusy ? 'Sending…' : 'Send a duplicate'}</Button>
            <ErrorText message={dupError} />
            {dup && (
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-md border border-border p-3"><span>1st request</span><Badge>{dup.first.status}</Badge></div>
                <div className="flex items-center justify-between rounded-md border border-border p-3">
                  <span>2nd request (same ID)</span>
                  <span className="flex items-center gap-2">{dup.second.duplicate && <span className="text-xs text-amber-600 dark:text-amber-400">duplicate detected</span>}<Badge>{dup.second.status}</Badge></span>
                </div>
                <p>Balance: {money(dup.start)} → <b>{money(dup.end)}</b></p>
                <p className={dup.end - dup.start === 500 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600'}>
                  {dup.end - dup.start === 500 ? '✓ Charged once, not twice.' : '✗ Unexpected result. Check the backend.'}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
