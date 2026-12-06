import { useState, type FormEvent } from 'react'
import { CheckCircle2, Copy, XCircle } from 'lucide-react'
import { PageTitle } from '@/components/Layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label, Select } from '@/components/ui/input'
import { ErrorText } from '@/components/ui/state'
import { api, post } from '@/lib/api'
import { money } from '@/lib/utils'
import type { TxDetail, TxResult } from '@/types'

export const newTxId = (prefix = 'UI') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.toUpperCase()

export function NewTransaction() {
  const [type, setType] = useState<'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'>('TRANSFER')
  const [source, setSource] = useState('')
  const [dest, setDest] = useState('')
  const [amount, setAmount] = useState('')
  const [txId, setTxId] = useState(newTxId())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ res: TxResult; detail: TxDetail | null } | null>(null)

  const needSource = type !== 'DEPOSIT'
  const needDest = type !== 'WITHDRAWAL'

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setResult(null)
    try {
      const res = await post<TxResult>('/api/transactions', {
        transactionId: txId, type,
        sourceAccount: needSource ? source.trim().toUpperCase() : null,
        destinationAccount: needDest ? dest.trim().toUpperCase() : null,
        amount: Number(amount),
      })
      // The reason for a rejection is stored by the backend, so fetch the full record.
      let detail: TxDetail | null = null
      try { detail = await api<TxDetail>(`/api/transactions/${encodeURIComponent(res.transactionId)}`) } catch { /* optional */ }
      setResult({ res, detail })
      setTxId(newTxId())
    } catch (err) { setError((err as Error).message) }
    finally { setBusy(false) }
  }

  const ok = result?.res.status === 'SUCCESS'

  return (
    <>
      <PageTitle title="New transaction" subtitle="Deposit, withdraw or transfer. Every request gets its own ID, so a retry can never charge twice." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-3">
              <div><Label htmlFor="type">Type</Label>
                <Select id="type" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
                  <option value="TRANSFER">Transfer</option><option value="DEPOSIT">Deposit</option><option value="WITHDRAWAL">Withdrawal</option>
                </Select></div>
              {needSource && <div><Label htmlFor="src">From account</Label><Input id="src" value={source} onChange={(e) => setSource(e.target.value)} placeholder="ACC1001" required /></div>}
              {needDest && <div><Label htmlFor="dst">To account</Label><Input id="dst" value={dest} onChange={(e) => setDest(e.target.value)} placeholder="ACC2004" required /></div>}
              <div><Label htmlFor="amt">Amount (₹)</Label><Input id="amt" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
              <div><Label htmlFor="tid">Transaction ID</Label>
                <div className="flex gap-2">
                  <Input id="tid" value={txId} onChange={(e) => setTxId(e.target.value)} pattern="[A-Za-z0-9\-]{1,40}" required />
                  <Button type="button" variant="outline" size="icon" aria-label="New ID" onClick={() => setTxId(newTxId())}><Copy size={14} /></Button>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Send the same ID twice to see duplicate protection.</p>
              </div>
              <ErrorText message={error} />
              <Button type="submit" disabled={busy} className="w-full">{busy ? 'Processing…' : 'Submit'}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Result</CardTitle></CardHeader>
          <CardContent>
            {!result ? <p className="py-10 text-center text-sm text-muted-foreground">Submit a transaction to see the outcome here.</p> : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-lg font-semibold">
                  {ok ? <CheckCircle2 className="text-emerald-500" /> : <XCircle className="text-red-500" />}
                  {ok ? 'Completed' : result.res.status === 'REJECTED' ? 'Rejected' : 'Failed'}
                  <Badge>{result.res.status}</Badge>
                </div>
                {result.res.duplicate && (
                  <p className="rounded-md bg-amber-500/15 p-3 text-sm text-amber-800 dark:text-amber-300">
                    This ID was already processed. Nothing new happened; this is the original result.
                  </p>
                )}
                {!ok && <p className="text-sm"><span className="text-muted-foreground">Reason: </span>{result.detail?.reason ?? 'See the history screen'}</p>}
                <dl className="grid grid-cols-3 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">ID</dt><dd className="col-span-2 break-all font-mono text-xs">{result.res.transactionId}</dd>
                  {result.detail && <>
                    <dt className="text-muted-foreground">Amount</dt><dd className="col-span-2">{money(result.detail.amount)}</dd>
                    <dt className="text-muted-foreground">From</dt><dd className="col-span-2">{result.detail.source_account ?? '-'}</dd>
                    <dt className="text-muted-foreground">To</dt><dd className="col-span-2">{result.detail.destination_account ?? '-'}</dd>
                  </>}
                </dl>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
