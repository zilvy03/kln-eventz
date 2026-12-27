import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAuth } from '@/hooks/useAuth'
import { Card, EmptyState, PageHeader, Stat, StatusBadge, LinkButton } from '@/components/common/ui'
import { DataTable } from '@/components/common/misc'
import { PendingTable } from '@/pages/dashboard/officer/OfficerPages'
import { isAssignedTo } from '@/utils/workflow'
import { formatDate, relativeTime, todayColombo } from '@/utils/date'
import { reportData } from '@/pages/dashboard/Reports'
import type { EventRequest } from '@/types'

export function DirectorOverview() {
  const { user, db } = useAuth()
  if (!user) return null
  const queue = db.requests.filter((r) => isAssignedTo(user, r, undefined))
  const approved = db.requests.filter((r) => r.status === 'APPROVED' || r.status === 'PUBLISHED')
  const rejected = db.requests.filter((r) => r.status === 'REJECTED')
  const today = todayColombo()
  const upcoming = db.events.filter((e) => e.published && !e.merchandise && (!e.date || e.date >= today)).length
  const d = reportData(db, db.requests.filter((r) => r.status !== 'DRAFT'))
  const recent = db.requests.flatMap((r) => r.history.map((h) => ({ ...h, r }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6)
  const avgFinal = (() => { const v = approved.filter((r) => r.submittedAt && r.finalApprovedAt).map((r) => (new Date(r.finalApprovedAt!).getTime() - new Date(r.submittedAt!).getTime()) / 3600000); return v.length ? `${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} h` : '—' })()
  return (
    <div className="space-y-8">
      <PageHeader title="Director’s overview" subtitle="Final approval authority — Director of Student Welfare." actions={<LinkButton to="/dashboard/director/queue" variant="maroon">Open approval queue ({queue.length})</LinkButton>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Awaiting final approval" value={queue.length} tone={queue.length ? 'warn' : undefined} icon="Hourglass" /><Stat label="Approved events" value={approved.length} tone="ok" icon="CircleCheck" /><Stat label="Rejected" value={rejected.length} icon="CircleX" /><Stat label="Upcoming university events" value={upcoming} icon="Clock" /></div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Events by faculty" className="lg:col-span-2"><div className="h-64" role="img" aria-label={`Requests by faculty: ${d.faculty.map((x) => `${x.name} ${x.n}`).join(', ')}`}><ResponsiveContainer width="100%" height="100%"><BarChart data={d.faculty} margin={{ left: -15 }}><CartesianGrid vertical={false} stroke="#dad8d2" /><XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} /><Tooltip cursor={{ fill: '#e7e5df' }} /><Bar dataKey="n" fill="#711c32" radius={[4, 4, 0, 0]} barSize={36} /></BarChart></ResponsiveContainer></div></Card>
        <Card title="Processing statistics"><dl className="space-y-5"><div><dt className="eyebrow">Avg. submission → final approval</dt><dd className="mt-1 font-display text-3xl font-semibold">{avgFinal}</dd></div><div><dt className="eyebrow">Applications in review</dt><dd className="mt-1 font-display text-3xl font-semibold">{db.requests.filter((r) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW').length}</dd></div><div><dt className="eyebrow">Returned for corrections</dt><dd className="mt-1 font-display text-3xl font-semibold">{db.requests.filter((r) => r.status === 'CHANGES_REQUESTED').length}</dd></div></dl></Card>
      </div>
      <Card title="Recent activity"><ul className="divide-y divide-line">{recent.map((h, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span><Link className="font-medium hover:underline" to={`/dashboard/director/requests/${h.r.id}`}>{h.r.form.title}</Link> — {h.action}</span><span className="text-ink-2">{h.actor} · {relativeTime(h.at)}</span></li>)}</ul></Card>
    </div>
  )
}

export function DirectorQueue() {
  const { user, db } = useAuth()
  if (!user) return null
  return <div><PageHeader title="Final approval queue" subtitle="Applications that have cleared every preceding stage." /><PendingTable rows={db.requests.filter((r) => isAssignedTo(user, r, undefined))} base="/dashboard/director/requests" /></div>
}

export function DirectorList({ mode }: { mode: 'all' | 'approved' | 'rejected' }) {
  const { db } = useAuth()
  const filt = (r: EventRequest) => r.status !== 'DRAFT' && (mode === 'all' || (mode === 'approved' ? r.status === 'APPROVED' || r.status === 'PUBLISHED' : r.status === 'REJECTED'))
  const rows = db.requests.filter(filt)
  const T = { all: 'All event requests', approved: 'Approved events', rejected: 'Rejected events' }[mode]
  return (
    <div><PageHeader title={T} />
      <DataTable caption={T} rows={rows} rowKey={(r) => r.id} empty={<EmptyState icon="Inbox" title="Nothing here yet" />}
        cols={[
          { key: 'e', header: 'Event', primary: true, render: (r) => <div><b>{r.form.title}</b><span className="block text-xs text-ink-2">{r.id}</span></div> },
          { key: 's', header: 'Society', render: (r) => db.societies.find((s) => s.id === r.societyId)?.name },
          { key: 'd', header: 'Event date', render: (r) => formatDate(r.form.date, { short: true }) },
          { key: 'st', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'a', header: '', render: (r) => <Link className="text-sm font-medium text-maroon hover:underline" to={`/dashboard/director/requests/${r.id}`}>Open</Link> },
        ]} /></div>
  )
}
