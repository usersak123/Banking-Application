import { useState, type FormEvent } from 'react'
import { PageTitle } from '@/components/Layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { Empty, ErrorText } from '@/components/ui/state'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { api, post } from '@/lib/api'
import { useLoad } from '@/lib/hooks'
import { dateTime, money } from '@/lib/utils'
import type { AccountRow, Role } from '@/types'

interface Alerts {
  flaggedTransactions: { transaction_id: string; type: string; amount: number; status: string; created_at: string
    source_account: string | null; destination_account: string | null; flag_reason: string | null }[]
  inactiveAccounts: AccountRow[]
}

export function Accounts({ role }: { role: Role }) {
  const accounts = useLoad<AccountRow[]>('/api/accounts?limit=200')
  const alerts = useLoad<Alerts>('/api/alerts')
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [accountNo, setAccountNo] = useState('')

  async function toggle(a: AccountRow) {
    setActionError(''); setMessage('')
    try {
      await api(`/api/accounts/${a.account_no}/status/${a.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'}`, { method: 'PATCH' })
      await Promise.all([accounts.reload(), alerts.reload()])
    } catch (e) { setActionError((e as Error).message) }
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    setActionError(''); setMessage('')
    try {
      await post('/api/accounts', { customerId: Number(customerId), accountNo: accountNo.trim().toUpperCase() })
      setMessage(`Account ${accountNo.toUpperCase()} created with a zero balance.`)
      setAccountNo(''); await accounts.reload()
    } catch (e2) { setActionError((e2 as Error).message) }
  }

  return (
    <>
      <PageTitle title="Accounts & alerts" subtitle="Balances, account status and flagged activity" />
      <ErrorText message={accounts.error || alerts.error || actionError} />
      {message && <p className="text-sm text-emerald-600 dark:text-emerald-400">{message}</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Accounts</CardTitle>
            <CardDescription>{role === 'AUDITOR' ? 'Account numbers are masked for auditors.' : 'Admins can deactivate an account; no money can then move in or out.'}</CardDescription></CardHeader>
          <CardContent className="max-h-96 overflow-y-auto">
            {!accounts.data || accounts.data.length === 0 ? <Empty>No accounts.</Empty> : (
              <Table>
                <THead><TR><TH>Account</TH><TH className="text-right">Balance</TH><TH>Status</TH>{role === 'ADMIN' && <TH />}</TR></THead>
                <TBody>{accounts.data.map((a) => (
                  <TR key={a.account_no}>
                    <TD className="font-mono">{a.account_no}</TD><TD className="text-right tabular-nums">{money(a.balance)}</TD><TD><Badge>{a.status}</Badge></TD>
                    {role === 'ADMIN' && <TD className="text-right"><Button size="sm" variant="outline" onClick={() => toggle(a)}>{a.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</Button></TD>}
                  </TR>
                ))}</TBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {role === 'ADMIN' && (
          <Card>
            <CardHeader><CardTitle>Open an account</CardTitle><CardDescription>Starts with a zero balance.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={create} className="space-y-3">
                <div><Label htmlFor="cust">Customer ID</Label><Input id="cust" type="number" min="1" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required /></div>
                <div><Label htmlFor="acc">Account number</Label><Input id="acc" value={accountNo} onChange={(e) => setAccountNo(e.target.value)} pattern="[A-Za-z0-9]{4,20}" placeholder="ACC3001" required /></div>
                <Button type="submit" className="w-full">Create account</Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader><CardTitle>Flagged transactions</CardTitle><CardDescription>Every rejected or failed request, plus any transaction of ₹1,00,000 or more</CardDescription></CardHeader>
        <CardContent className="max-h-96 overflow-y-auto">
          {!alerts.data || alerts.data.flaggedTransactions.length === 0 ? <Empty>Nothing flagged.</Empty> : (
            <Table>
              <THead><TR><TH>When</TH><TH>ID</TH><TH>Type</TH><TH className="text-right">Amount</TH><TH>Flag</TH><TH>Status</TH></TR></THead>
              <TBody>{alerts.data.flaggedTransactions.map((t) => (
                <TR key={t.transaction_id}>
                  <TD className="text-muted-foreground">{dateTime(t.created_at)}</TD><TD className="max-w-40 truncate font-mono text-xs">{t.transaction_id}</TD>
                  <TD>{t.type}</TD><TD className="text-right tabular-nums">{money(t.amount)}</TD><TD>{t.flag_reason ?? '-'}</TD><TD><Badge>{t.status}</Badge></TD>
                </TR>
              ))}</TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  )
}
