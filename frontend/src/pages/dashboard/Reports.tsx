import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts'
import { Download } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { Button, Card, PageHeader } from '@/components/common/ui'
import { downloadCsv } from '@/utils/cn'
import type { DB, EventRequest } from '@/types'

const PAL = ['#711c32', '#b69a60', '#202020', '#6b6b65', '#287a50', '#1d3a5f', '#b7791f', '#9aa0a6', '#561224', '#dad8d2']

export function reportData(db: DB, reqs: EventRequest[]) {
  const soc = (id: string) => db.societies.find((s) => s.id === id)
  const by = <T extends string>(f: (r: EventRequest) => T) => { const m = new Map<string, number>(); reqs.forEach((r) => m.set(f(r), (m.get(f(r)) ?? 0) + 1)); return [...m].map(([name, n]) => ({ name, n })) }
  const faculty = by((r) => (soc(r.societyId)?.faculty.replace('Faculty of ', '') ?? 'Unknown') as string)
  const society = by((r) => soc(r.societyId)?.name ?? 'Unknown')
  const category = by((r) => r.form.publicCategory || 'Uncategorised')
  const outcome = [{ name: 'Approved / published', n: reqs.filter((r) => r.status === 'APPROVED' || r.status === 'PUBLISHED').length }, { name: 'Rejected', n: reqs.filter((r) => r.status === 'REJECTED').length }, { name: 'In review', n: reqs.filter((r) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW').length }, { name: 'Corrections', n: reqs.filter((r) => r.status === 'CHANGES_REQUESTED').length }].filter((x) => x.n)
  // processing time per stage (hours between consecutive decisions)
  const acc = new Map<string, number[]>()
  reqs.forEach((r) => { let prev = r.submittedAt; r.stages.forEach((s) => { if (s.decidedAt && prev) { const h = (new Date(s.decidedAt).getTime() - new Date(prev).getTime()) / 3600000; acc.set(s.label, [...(acc.get(s.label) ?? []), h]); prev = s.decidedAt } }) })
  const processing = [...acc].map(([name, v]) => ({ name, hours: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) }))
  const util = db.venues.filter((v) => v.managed).map((v) => ({ name: v.name.replace(' (demo venue)', ''), n: db.reservations.filter((r) => r.venueId === v.id && r.status === 'CONFIRMED').length }))
  return { faculty, society, category, outcome, processing, util }
}

function Chart({ title, data, k = 'n', unit, onCsv, pie }: { title: string; data: { name: string }[]; k?: string; unit?: string; onCsv: () => void; pie?: boolean }) {
  const desc = (data as Record<string, any>[]).map((d) => `${d.name} ${d[k]}`).join(', ')
  return (
    <Card title={title} action={<Button size="sm" variant="ghost" onClick={onCsv}><Download className="size-3.5" />CSV</Button>}>
      {data.length ? (<div className="h-64" role="img" aria-label={`${title}: ${desc}`}><ResponsiveContainer width="100%" height="100%">
        {pie ? <PieChart><Pie data={data} dataKey={k} nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>{data.map((_, i) => <Cell key={i} fill={PAL[i % PAL.length]} />)}</Pie><Tooltip /><Legend iconType="circle" /></PieChart>
          : <BarChart data={data} margin={{ left: -10 }}><CartesianGrid vertical={false} stroke="#dad8d2" /><XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 11 }} tickFormatter={(v: string) => (v.length > 14 ? v.slice(0, 13) + '…' : v)} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} unit={unit} /><Tooltip cursor={{ fill: '#e7e5df' }} /><Bar dataKey={k} fill="#711c32" radius={[4, 4, 0, 0]} maxBarSize={48} /></BarChart>}
      </ResponsiveContainer></div>) : <p className="py-10 text-center text-sm text-ink-2">No data for this range.</p>}
    </Card>
  )
}

export function ReportsPage({ title = 'Reports' }: { title?: string }) {
  const { db } = useAuth()
  const [from, setFrom] = useState(''); const [to, setTo] = useState('')
  const reqs = useMemo(() => db.requests.filter((r) => r.status !== 'DRAFT' && (!from || r.form.date >= from) && (!to || r.form.date <= to)), [db, from, to])
  const d = useMemo(() => reportData(db, reqs), [db, reqs])
  const csv = (name: string, data: Record<string, any>[], k = 'n') => downloadCsv(`${name}.csv`, [['Name', k === 'n' ? 'Count' : 'Value'], ...data.map((x) => [x.name, x[k]])])
  return (
    <div><PageHeader title={title} subtitle="Based on submitted applications (event date within the selected range)." />
      <div className="mb-6 flex flex-wrap items-end gap-4"><label className="text-xs font-medium text-ink-2">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 block h-10 rounded-md border border-line bg-white px-3 text-sm" /></label><label className="text-xs font-medium text-ink-2">To<input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="mt-1 block h-10 rounded-md border border-line bg-white px-3 text-sm" /></label>{(from || to) && <Button variant="ghost" size="sm" onClick={() => { setFrom(''); setTo('') }}>Clear</Button>}
        <Button variant="light" className="ml-auto" onClick={() => downloadCsv('event-requests.csv', [['ID', 'Title', 'Society', 'Faculty', 'Event date', 'Status', 'Version'], ...reqs.map((r) => [r.id, r.form.title, db.societies.find((s) => s.id === r.societyId)?.name ?? '', db.societies.find((s) => s.id === r.societyId)?.faculty ?? '', r.form.date, r.status, r.version])])}><Download className="size-4" />Export all requests (CSV)</Button></div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart title="Event requests by faculty" data={d.faculty} onCsv={() => csv('by-faculty', d.faculty)} />
        <Chart title="Event requests by society" data={d.society} onCsv={() => csv('by-society', d.society)} />
        <Chart title="Approved vs rejected" data={d.outcome} pie onCsv={() => csv('outcomes', d.outcome)} />
        <Chart title="Average approval processing time (hours per stage)" data={d.processing} k="hours" onCsv={() => csv('processing-time', d.processing, 'hours')} />
        <Chart title="Venue utilisation (confirmed reservations)" data={d.util} onCsv={() => csv('venue-utilisation', d.util)} />
        <Chart title="Event category distribution" data={d.category} pie onCsv={() => csv('categories', d.category)} />
      </div></div>
  )
}
