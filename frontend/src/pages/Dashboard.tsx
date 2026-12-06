import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageTitle } from '@/components/Layout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select } from '@/components/ui/input'
import { ErrorText } from '@/components/ui/state'
import { useLoad } from '@/lib/hooks'
import { money } from '@/lib/utils'

interface Summary {
  total: number; success: number; rejected: number; failed: number; success_amount: number
  accounts: number; active_accounts: number; total_balance: number
  daily: { day: string; success_count: number; failed_count: number; success_amount: number }[]
}

const COLORS = { success: '#10b981', rejected: '#f59e0b', failed: '#ef4444' }
const tick = { fill: 'var(--muted-foreground)', fontSize: 12 }
const tooltipStyle = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--foreground)' }

export function Dashboard() {
  const [days, setDays] = useState('14')
  const { data, error } = useLoad<Summary>(`/api/stats/summary?days=${days}`)

  const rate = data && data.total > 0 ? ((data.success / data.total) * 100).toFixed(1) + '%' : '-'
  const pie = data ? [
    { name: 'Success', value: data.success, color: COLORS.success },
    { name: 'Rejected', value: data.rejected, color: COLORS.rejected },
    { name: 'Failed', value: data.failed, color: COLORS.failed },
  ].filter((p) => p.value > 0) : []

  const tiles = data ? [
    ['Total transactions', data.total.toLocaleString('en-IN')],
    ['Success rate', rate],
    ['Money moved (successful)', money(data.success_amount)],
    ['Total balance', money(data.total_balance)],
  ] : []

  return (
    <>
      <PageTitle title="Dashboard" subtitle="How the system is doing right now" />
      <ErrorText message={error} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, value]) => (
          <Card key={label}><CardContent className="p-5">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
          </CardContent></Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Success vs failure</CardTitle><CardDescription>All time</CardDescription></CardHeader>
          <CardContent className="h-64">
            {pie.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">No transactions yet</p> : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} stroke="none">
                    {pie.map((p) => <Cell key={p.name} fill={p.color} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div><CardTitle>Daily volume</CardTitle><CardDescription>Transactions per day (UTC)</CardDescription></div>
            <Select className="w-32" value={days} onChange={(e) => setDays(e.target.value)} aria-label="Days">
              <option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="30">Last 30 days</option>
            </Select>
          </CardHeader>
          <CardContent className="h-64">
            {!data || data.daily.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">No data in this period</p> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.daily}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="day" tick={tick} tickFormatter={(d: string) => d.slice(5)} />
                  <YAxis tick={tick} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--muted)' }} />
                  <Legend />
                  <Bar dataKey="success_count" name="Success" stackId="a" fill={COLORS.success} />
                  <Bar dataKey="failed_count" name="Rejected / failed" stackId="a" fill={COLORS.failed} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
