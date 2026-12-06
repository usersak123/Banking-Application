import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageTitle } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Empty, ErrorText } from '@/components/ui/state'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useLoad } from '@/lib/hooks'
import { dateTime, money } from '@/lib/utils'
import type { Role } from '@/types'

type Row = Record<string, any>

function ReportCard({ title, description, path, columns }: {
  title: string; description: string; path: string
  columns: { key: string; label: string; money?: boolean; right?: boolean }[]
}) {
  const { data, error, loading } = useLoad<Row[]>(path)
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader>
      <CardContent className="max-h-80 overflow-y-auto">
        <ErrorText message={error} />
        {loading && !data ? <Empty>Loading…</Empty> : data && data.length === 0 ? <Empty>No rows.</Empty> : data && (
          <Table>
            <THead><TR>{columns.map((c) => <TH key={c.key} className={c.right ? 'text-right' : ''}>{c.label}</TH>)}</TR></THead>
            <TBody>{data.map((r, i) => (
              <TR key={i}>{columns.map((c) => (
                <TD key={c.key} className={c.right ? 'text-right tabular-nums' : ''}>{c.money ? money(r[c.key]) : String(r[c.key] ?? '-')}</TD>
              ))}</TR>
            ))}</TBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

interface Run { workers: number; tps: number; seconds: number; p95: number; ok: boolean }

export function Reports({ role }: { role: Role }) {
  const [customerId, setCustomerId] = useState('1')
  const [history, setHistory] = useState<Row[] | null>(null)
  const [histError, setHistError] = useState('')

  const [count, setCount] = useState('5000')
  const [runs, setRuns] = useState<Run[]>([])
  const [running, setRunning] = useState<number | null>(null)
  const [perfError, setPerfError] = useState('')

  async function loadHistory() {
    setHistError('')
    try { setHistory(await api<Row[]>(`/api/reports/customers/${encodeURIComponent(customerId)}/history?limit=200`)) }
    catch (e) { setHistError((e as Error).message) }
  }

  async function benchmark() {
    setPerfError(''); setRuns([])
    try {
      for (const w of [1, 5, 10, 20]) {
        setRunning(w)
        const r = await api<any>(`/api/simulator/run?workers=${w}&count=${Number(count)}`, { method: 'POST' })
        setRuns((prev) => [...prev, { workers: w, tps: r.tps, seconds: r.seconds, p95: r.latencyMs.p95, ok: r.reconciliation.ok }])
      }
    } catch (e) { setPerfError((e as Error).message + ' (the simulator must be enabled in application.properties)') }
    finally { setRunning(null) }
  }

  return (
    <>
      <PageTitle title="Reports & performance" subtitle="The five required reports and the worker-count benchmark" />
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title="1. Top 10 accounts" description="Most successful transactions" path="/api/reports/top-accounts"
          columns={[{ key: 'account_no', label: 'Account' }, { key: 'txn_count', label: 'Count', right: true }, { key: 'total_amount', label: 'Total', money: true, right: true }]} />
        <ReportCard title="2. Failures by reason" description="Rejected and failed requests" path="/api/reports/failures"
          columns={[{ key: 'error_category', label: 'Category' }, { key: 'reason', label: 'Reason' }, { key: 'txn_count', label: 'Count', right: true }]} />
        <ReportCard title="3. Daily amounts" description="Successful money per day and type, last 30 days" path="/api/reports/daily-amounts?days=30"
          columns={[{ key: 'day', label: 'Day' }, { key: 'type', label: 'Type' }, { key: 'txn_count', label: 'Count', right: true }, { key: 'total_amount', label: 'Amount', money: true, right: true }]} />
        <ReportCard title="4. Busy accounts" description="Accounts in more than 5 requests" path="/api/reports/busy-accounts?min=5"
          columns={[{ key: 'account_no', label: 'Account' }, { key: 'txn_count', label: 'Requests', right: true }]} />
      </div>

      <Card>
        <CardHeader><CardTitle>5. Customer history</CardTitle><CardDescription>Every request touching a customer's accounts</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-end gap-2">
            <div className="w-32"><Label htmlFor="cid">Customer ID</Label><Input id="cid" type="number" min="1" value={customerId} onChange={(e) => setCustomerId(e.target.value)} /></div>
            <Button onClick={loadHistory}>Load</Button>
          </div>
          <ErrorText message={histError} />
          {history && (history.length === 0 ? <Empty>No history.</Empty> : (
            <div className="max-h-72 overflow-y-auto"><Table>
              <THead><TR><TH>When</TH><TH>ID</TH><TH>Type</TH><TH className="text-right">Amount</TH><TH>Status</TH></TR></THead>
              <TBody>{history.map((h) => (
                <TR key={h.transaction_id}><TD>{dateTime(h.created_at)}</TD><TD className="font-mono text-xs">{h.transaction_id}</TD><TD>{h.type}</TD>
                  <TD className="text-right tabular-nums">{money(h.amount)}</TD><TD><Badge>{h.status}</Badge></TD></TR>
              ))}</TBody>
            </Table></div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Throughput by worker count</CardTitle>
          <CardDescription>Runs the simulator at 1, 5, 10 and 20 workers and compares transactions per second.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          {role === 'ADMIN' ? (
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-40"><Label htmlFor="cnt">Requests per run</Label><Input id="cnt" type="number" min="100" max="200000" value={count} onChange={(e) => setCount(e.target.value)} /></div>
              <Button onClick={benchmark} disabled={running !== null}>{running ? `Running ${running} workers…` : 'Run benchmark'}</Button>
              <span className="text-xs text-muted-foreground">Use 50000 for the official numbers. It takes longer.</span>
            </div>
          ) : <p className="text-sm text-muted-foreground">Only an administrator can run the benchmark.</p>}
          <ErrorText message={perfError} />
          {runs.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={runs.map((r) => ({ ...r, name: `${r.workers} workers` }))}>
                    <CartesianGrid stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                    <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                    <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8 }} cursor={{ fill: 'var(--muted)' }} />
                    <Bar dataKey="tps" name="TPS" fill="var(--primary)" radius={[4, 4, 0, 0]}><LabelList dataKey="tps" position="top" fill="var(--foreground)" fontSize={12} /></Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <Table>
                <THead><TR><TH>Workers</TH><TH className="text-right">TPS</TH><TH className="text-right">Seconds</TH><TH className="text-right">p95 ms</TH><TH>Balances</TH></TR></THead>
                <TBody>{runs.map((r) => (
                  <TR key={r.workers}><TD>{r.workers}</TD><TD className="text-right tabular-nums">{r.tps}</TD><TD className="text-right tabular-nums">{r.seconds}</TD>
                    <TD className="text-right tabular-nums">{r.p95}</TD><TD>{r.ok ? '✓ reconciled' : '✗ mismatch'}</TD></TR>
                ))}</TBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}
