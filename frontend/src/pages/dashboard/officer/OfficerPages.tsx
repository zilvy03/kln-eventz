import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { Badge, Card, EmptyState, LinkButton, PageHeader, Stat, StageBadge, StatusBadge } from '@/components/common/ui'
import { DataTable } from '@/components/common/misc'
import { isAssignedTo } from '@/utils/workflow'
import { formatDate, formatDateTime, waitingDuration } from '@/utils/date'
import type { DB, EventRequest, User } from '@/types'

export function officerData(db: DB, user: User) {
  const assigned = db.requests.filter((r) => isAssignedTo(user, r, db.societies.find((s) => s.id === r.societyId)))
  const decisions = db.requests.flatMap((r) => r.stages.filter((s) => s.decidedBy === user.id && s.decidedAt).map((s) => ({ r, s })))
  return { assigned, decisions }
}
const stageEntered = (r: EventRequest) => {
  const prev = r.stages.slice(0, r.currentStage).reverse().find((s) => s.decidedAt)
  return prev?.decidedAt ?? r.submittedAt
}

export function PendingTable({ rows, base }: { rows: EventRequest[]; base: string }) {
  const { db } = useAuth()
  return (
    <DataTable caption="Pending requests" rows={rows} rowKey={(r) => r.id}
      empty={<EmptyState icon="CircleCheck" title="You’re all caught up" body="No applications are currently assigned to you." />}
      cols={[
        { key: 'e', header: 'Event', primary: true, render: (r) => <div><b>{r.form.title}</b><span className="block text-xs text-ink-2">{r.id}</span></div> },
        { key: 's', header: 'Society', render: (r) => db.societies.find((s) => s.id === r.societyId)?.name },
        { key: 'f', header: 'Faculty', render: (r) => (r.form.faculty || db.societies.find((s) => s.id === r.societyId)?.faculty)?.replace('Faculty of ', '') },
        { key: 'd', header: 'Event date', render: (r) => formatDate(r.form.date, { short: true }) },
        { key: 'v', header: 'Venue', render: (r) => db.venues.find((v) => v.id === r.form.venueId)?.name },
        { key: 'sub', header: 'Submitted', render: (r) => formatDate((r.submittedAt ?? '').slice(0, 10), { short: true }) },
        { key: 'w', header: 'Waiting', render: (r) => <Badge tone="warn">{waitingDuration(stageEntered(r))}</Badge> },
        { key: 'a', header: '', render: (r) => <LinkButton to={`${base}/${r.id}`} size="sm" variant="maroon">Review<ArrowRight className="size-3.5" /></LinkButton> },
      ]} />
  )
}

export function OfficerOverview() {
  const { user, db } = useAuth()
  if (!user) return null
  const { assigned, decisions } = officerData(db, user)
  const c = (k: string) => decisions.filter((d) => d.s.status === k).length
  return (
    <div className="space-y-8">
      <PageHeader title={`Welcome, ${user.name.replace(/\s*\(.*\)/, '')}`} subtitle={`Approval workspace — ${user.officerRole?.replace(/_/g, ' ').toLowerCase()}${user.faculty ? ` · ${user.faculty}` : ''}.`} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Pending requests" value={assigned.length} icon="Hourglass" tone={assigned.length ? 'warn' : undefined} /><Stat label="Recommendations" value={c('RECOMMENDED')} tone="ok" icon="ThumbsUp" /><Stat label="Rejected" value={c('REJECTED')} icon="CircleX" /><Stat label="Corrections requested" value={c('CHANGES_REQUESTED')} icon="MessageSquareWarning" /></div>
      <Card title="Recently assigned applications" action={<Link to="/dashboard/officer/pending" className="text-sm font-medium text-maroon hover:underline">View all</Link>}><PendingTable rows={assigned.slice(0, 5)} base="/dashboard/officer/requests" /></Card>
    </div>
  )
}
export function OfficerPending() {
  const { user, db } = useAuth(); const { assigned } = useMemo(() => (user ? officerData(db, user) : { assigned: [] }), [db, user])
  return <div><PageHeader title="Pending requests" subtitle="Applications currently assigned to you, oldest first." /><PendingTable rows={[...assigned].sort((a, b) => (a.submittedAt ?? '').localeCompare(b.submittedAt ?? ''))} base="/dashboard/officer/requests" /></div>
}
export function OfficerReviewed({ history }: { history?: boolean }) {
  const { user, db } = useAuth()
  if (!user) return null
  const { decisions } = officerData(db, user)
  const rows = [...decisions].sort((a, b) => (b.s.decidedAt ?? '').localeCompare(a.s.decidedAt ?? ''))
  return (
    <div><PageHeader title={history ? 'Approval history' : 'Reviewed requests'} subtitle={history ? 'Every decision you have recorded.' : 'Applications you have already decided on, with their current status.'} />
      <DataTable caption="Reviewed" rows={rows} rowKey={({ r, s }) => r.id + s.id}
        empty={<EmptyState icon="History" title="No decisions yet" body="Decisions you record will appear here." />}
        cols={[
          { key: 'e', header: 'Event', primary: true, render: ({ r }) => <div><b>{r.form.title}</b><span className="block text-xs text-ink-2">{r.id} · v{r.version}</span></div> },
          { key: 'd', header: 'Your decision', render: ({ s }) => <StageBadge status={s.status} /> },
          { key: 'c', header: 'Comment', render: ({ s }) => s.comment ?? '—' },
          { key: 't', header: 'Decided', render: ({ s }) => formatDateTime(s.decidedAt) },
          { key: 's', header: 'Request status', render: ({ r }) => <StatusBadge status={r.status} /> },
          { key: 'a', header: '', render: ({ r }) => <Link className="text-sm font-medium text-maroon hover:underline" to={`/dashboard/officer/requests/${r.id}`}>View</Link> },
        ]} /></div>
  )
}
