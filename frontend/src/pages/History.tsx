import { useEffect, useState } from 'react'
import { PageTitle } from '@/components/Layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import { Sheet } from '@/components/ui/sheet'
import { Empty, ErrorText } from '@/components/ui/state'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useLoad } from '@/lib/hooks'
import { dateTime, money } from '@/lib/utils'
import type { TxDetail, TxRow } from '@/types'

export function History() {
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [account, setAccount] = useState('')
  const [applied, setApplied] = useState('/api/transactions?limit=100')
  const { data, error, loading } = useLoad<TxRow[]>(applied)

  const [selected, setSelected] = useState<string | null>(null)
  const [detail, setDetail] = useState<TxDetail | null>(null)
  const [detailError, setDetailError] = useState('')

  useEffect(() => {
    if (!selected) { setDetail(null); return }
    setDetailError(''); setDetail(null)
    api<TxDetail>(`/api/transactions/${encodeURIComponent(selected)}`).then(setDetail).catch((e) => setDetailError(e.message))
  }, [selected])

  function apply() {
    const q = new URLSearchParams({ limit: '100' })
    if (status) q.set('status', status)
    if (type) q.set('type', type)
    if (account.trim()) q.set('account', account.trim())
    setApplied('/api/transactions?' + q.toString())
  }

  return (
    <>
      <PageTitle title="Transaction history" subtitle="Click a row to see its audit trail" />
      <Card><CardContent className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-36"><Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">All statuses</option><option>SUCCESS</option><option>REJECTED</option><option>FAILED</option></Select></div>
          <div className="w-36"><Select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
            <option value="">All types</option><option>DEPOSIT</option><option>WITHDRAWAL</option><option>TRANSFER</option></Select></div>
          <div className="w-44"><Input value={account} onChange={(e) => setAccount(e.target.value)} placeholder="Account number" aria-label="Account" onKeyDown={(e) => e.key === 'Enter' && apply()} /></div>
          <Button onClick={apply}>Apply filters</Button>
          <Button variant="outline" onClick={() => { setStatus(''); setType(''); setAccount(''); setApplied('/api/transactions?limit=100') }}>Clear</Button>
        </div>
      </CardContent></Card>
      <ErrorText message={error} />
      <Card><CardContent className="p-2">
        {loading && !data ? <Empty>Loading…</Empty> : !data || data.length === 0 ? <Empty>No transactions match.</Empty> : (
          <Table>
            <THead><TR><TH>When</TH><TH>ID</TH><TH>Type</TH><TH>From</TH><TH>To</TH><TH className="text-right">Amount</TH><TH>Status</TH></TR></THead>
            <TBody>
              {data.map((t) => (
                <TR key={t.transaction_id} className="cursor-pointer hover:bg-muted" onClick={() => setSelected(t.transaction_id)}>
                  <TD className="text-muted-foreground">{dateTime(t.created_at)}</TD>
                  <TD className="max-w-40 truncate font-mono text-xs">{t.transaction_id}</TD>
                  <TD>{t.type}</TD><TD>{t.source_account ?? '-'}</TD><TD>{t.destination_account ?? '-'}</TD>
                  <TD className="text-right tabular-nums">{money(t.amount)}</TD>
                  <TD><Badge>{t.status}</Badge></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </CardContent></Card>

      <Sheet open={!!selected} onClose={() => setSelected(null)} title="Transaction details">
        <ErrorText message={detailError} />
        {!detail && !detailError && <Empty>Loading…</Empty>}
        {detail && (
          <div className="space-y-5 text-sm">
            <div className="flex items-center gap-2"><Badge>{detail.status}</Badge><span className="font-mono text-xs break-all">{detail.transaction_id}</span></div>
            <dl className="grid grid-cols-3 gap-y-2">
              <dt className="text-muted-foreground">Type</dt><dd className="col-span-2">{detail.type}</dd>
              <dt className="text-muted-foreground">Amount</dt><dd className="col-span-2">{money(detail.amount)}</dd>
              <dt className="text-muted-foreground">From</dt><dd className="col-span-2">{detail.source_account ?? '-'}</dd>
              <dt className="text-muted-foreground">To</dt><dd className="col-span-2">{detail.destination_account ?? '-'}</dd>
              <dt className="text-muted-foreground">Initiated by</dt><dd className="col-span-2">{detail.initiated_by}</dd>
              <dt className="text-muted-foreground">Created</dt><dd className="col-span-2">{dateTime(detail.created_at)}</dd>
              {detail.reason && <><dt className="text-muted-foreground">Reason</dt><dd className="col-span-2">{detail.reason}<div className="text-xs text-muted-foreground">{detail.error_category}</div></dd></>}
            </dl>
            <div>
              <h3 className="mb-2 font-semibold">Audit trail</h3>
              {detail.audit.length === 0 ? <p className="text-muted-foreground">No audit rows.</p> : (
                <ul className="space-y-2">
                  {detail.audit.map((a, i) => (
                    <li key={i} className="rounded-md border border-border p-3">
                      <div className="flex justify-between"><Badge>{a.outcome}</Badge><span className="text-xs text-muted-foreground">{a.duration_ms} ms</span></div>
                      <div className="mt-1 text-xs text-muted-foreground">Thread {a.thread_name} · {dateTime(a.created_at)}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Sheet>
    </>
  )
}
