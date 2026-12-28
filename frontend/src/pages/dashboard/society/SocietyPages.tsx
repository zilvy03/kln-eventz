import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, Eye, FilePlus2, GitBranch, Pencil, RotateCcw, Search, Trash2, Undo2 } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { api, venueState, type DayState } from '@/services/api'
import { Badge, Button, Card, Check, Dialog, EmptyState, LinkButton, Notice, PageHeader, SelectField, Stat, StatusBadge, TextArea, TextField } from '@/components/common/ui'
import { DataTable, SocietyLogo, useToast } from '@/components/common/misc'
import { ProgressBar, Timeline } from '@/components/approvals/Timeline'
import { MonthGrid } from '@/components/calendar/MonthGrid'
import { downloadPermissionRecord } from '@/pages/dashboard/shared'
import { currentStageLabel, wantsPublicPost } from '@/utils/workflow'
import { formatDate, formatDateTime, parts, relativeTime, todayColombo, toIso, daysInMonth, formatTime, monthName } from '@/utils/date'
import { cn } from '@/utils/cn'
import { compress } from '@/utils/image'
import type { EventRequest, ListingCopy, MerchandiseQuestion } from '@/types'
import { STATUS_META } from '@/data/constants'

const EDIT_QUESTION_TYPES = [['short', '✏️ Short answer'], ['paragraph', '📝 Paragraph'], ['multiple', '🔘 Multiple choice'], ['checkboxes', '☑️ Checkboxes'], ['dropdown', '🔽 Dropdown'], ['file', '📎 File upload'], ['scale', '🎚️ Linear scale'], ['rating', '⭐ Rating'], ['date', '📅 Date'], ['time', '🕒 Time']] as const

function useMine() {
  const { user, society, db } = useAuth()
  const reqs = useMemo(() => db.requests.filter((r) => r.societyId === society?.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [db, society?.id])
  return { user, society, db, reqs }
}

export function SocietyOverview() {
  const { user, society, db, reqs } = useMine()
  if (!user || !society) return null
  const c = (f: (r: EventRequest) => boolean) => reqs.filter(f).length
  const pending = reqs.filter((r) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW')
  const today = todayColombo()
  const reservations = db.reservations.filter((x) => x.requestId && reqs.some((r) => r.id === x.requestId) && x.date >= today)
  const chart = (['DRAFT', 'UNDER_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'PUBLISHED', 'REJECTED'] as const).map((s) => ({ name: STATUS_META[s].label, n: reqs.filter((r) => (s === 'UNDER_REVIEW' ? r.status === 'UNDER_REVIEW' || r.status === 'SUBMITTED' : r.status === s)).length }))
  const upcoming = c((r) => (r.status === 'APPROVED' || r.status === 'PUBLISHED') && r.form.date >= today)
  const first = user.name.replace(/\s*\(.*\)/, '').split(' ').slice(-1)[0]
  const mine = db.notifications.filter((n) => n.userId === user.id).slice(0, 4)
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-5"><SocietyLogo text={society.logoText} tone={society.coverTone} /><div><p className="eyebrow">{society.name}</p><h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Hello, {first}.</h1></div></div>
        <LinkButton to="/dashboard/society/requests/new" variant="maroon" size="lg"><FilePlus2 className="size-4" />Create New Event</LinkButton>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total requests" value={reqs.length} icon="Tag" /><Stat label="Drafts" value={c((r) => r.status === 'DRAFT')} icon="FilePen" />
        <Stat label="Pending approvals" value={pending.length} icon="Hourglass" /><Stat label="Corrections required" value={c((r) => r.status === 'CHANGES_REQUESTED')} tone={c((r) => r.status === 'CHANGES_REQUESTED') ? 'warn' : undefined} icon="MessageSquareWarning" />
        <Stat label="Approved" value={c((r) => r.status === 'APPROVED' || r.status === 'PUBLISHED')} tone="ok" icon="CircleCheck" /><Stat label="Rejected" value={c((r) => r.status === 'REJECTED')} icon="CircleX" />
        <Stat label="Upcoming events" value={upcoming} icon="Clock" /><Stat label="Reservations" value={reservations.length} icon="Frame" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Approval progress" className="lg:col-span-2">
          {pending.length ? <ul className="space-y-5">{pending.map((r) => <li key={r.id}><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><Link className="font-medium hover:underline" to={`/dashboard/society/requests/${r.id}/tracking`}>{r.form.title}</Link><span className="text-sm text-ink-2">With {currentStageLabel(r)}</span></div><ProgressBar req={r} /></li>)}</ul> : <p className="text-sm text-ink-2">No applications are in review right now.</p>}
        </Card>
        <Card title="Requests by status"><div className="h-52" role="img" aria-label={`Bar chart of requests by status: ${chart.map((x) => `${x.name} ${x.n}`).join(', ')}`}><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} layout="vertical" margin={{ left: 20, right: 10 }}><CartesianGrid horizontal={false} stroke="#dad8d2" /><XAxis type="number" allowDecimals={false} hide /><YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} /><Tooltip cursor={{ fill: '#e7e5df' }} /><Bar dataKey="n" fill="#711c32" radius={[0, 4, 4, 0]} barSize={14} /></BarChart></ResponsiveContainer></div></Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Recent activity" action={<Link className="text-sm font-medium text-maroon hover:underline" to="/dashboard/society/notifications">All notifications</Link>}>
          {mine.length ? <ul className="divide-y divide-line">{mine.map((n) => <li key={n.id} className="py-3"><Link to={n.link ?? '#'} className="block"><p className="text-sm font-medium">{n.title}</p><p className="text-sm text-ink-2">{n.body}</p><p className="text-xs text-ink-2/70">{relativeTime(n.at)}</p></Link></li>)}</ul> : <p className="text-sm text-ink-2">No activity yet.</p>}
        </Card>
        <Card title="Upcoming venue reservations">
          {reservations.length ? <ul className="divide-y divide-line">{reservations.map((x) => <li key={x.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span><b className="block">{x.title}</b><span className="text-ink-2">{db.venues.find((v) => v.id === x.venueId)?.name} · {formatDate(x.date, { short: true })} · {formatTime(x.start)}</span></span><Badge tone={x.status === 'CONFIRMED' ? 'ok' : 'warn'}>{x.status === 'CONFIRMED' ? 'Confirmed' : 'Pending request'}</Badge></li>)}</ul> : <p className="text-sm text-ink-2">No upcoming reservations.</p>}
        </Card>
      </div>
    </div>
  )
}

export function MyRequests() {
  const { user, society, db, reqs } = useMine()
  const toast = useToast()
  const [q, setQ] = useState(''); const [st, setSt] = useState('')
  const [confirm, setConfirm] = useState<EventRequest | null>(null)
  const [busy, setBusy] = useState(false)
  if (!user || !society) return null
  const list = reqs.filter((r) => (!st || r.status === st) && (!q.trim() || (r.form.title + r.id).toLowerCase().includes(q.toLowerCase())))
  const withdraw = async () => { if (!confirm) return; setBusy(true); try { await api.requests.withdraw(user.id, confirm.id); toast(confirm.status === 'DRAFT' ? 'Draft deleted.' : confirm.status === 'APPROVED' || confirm.status === 'PUBLISHED' ? 'Cancellation requested. An administrator will process it.' : 'Request withdrawn.') } catch (e) { toast((e as Error).message, 'err') } setBusy(false); setConfirm(null) }
  const A = ({ to, icon: I, label, onClick }: { to?: string; icon: typeof Eye; label: string; onClick?: () => void }) => to ? <Link to={to} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium hover:border-ink"><I className="size-3.5" />{label}</Link> : <button onClick={onClick} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium hover:border-ink"><I className="size-3.5" />{label}</button>
  return (
    <div>
      <PageHeader title="My event requests" subtitle={`Applications for ${society.name}.`} actions={<LinkButton to="/dashboard/society/requests/new" variant="maroon"><FilePlus2 className="size-4" />New request</LinkButton>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_220px]">
        <div className="relative"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-2" /><label className="sr-only" htmlFor="rq">Search requests</label><input id="rq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or ID" className="h-11 w-full rounded-md border border-line bg-white pl-10 pr-3 text-sm focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20" /></div>
        <select aria-label="Status" value={st} onChange={(e) => setSt(e.target.value)} className="h-11 rounded-md border border-line bg-white px-3 text-sm"><option value="">All statuses</option>{Object.entries(STATUS_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}</select>
      </div>
      <DataTable caption="Event requests" rows={list} rowKey={(r) => r.id} empty={<EmptyState icon="FilePen" title="No requests found" body="Create your first event request to start the approval process." action={<LinkButton to="/dashboard/society/requests/new">Create event request</LinkButton>} />}
        cols={[
          { key: 'n', header: 'Event', primary: true, render: (r) => <div><b>{r.form.title || 'Untitled'}</b><span className="block text-xs text-ink-2">Version {r.version}</span></div> },
          { key: 'id', header: 'Request ID', render: (r) => r.id },
          { key: 'd', header: 'Requested date', render: (r) => (r.form.date ? formatDate(r.form.date, { short: true }) : '—') },
          { key: 'v', header: 'Venue', render: (r) => db.venues.find((v) => v.id === r.form.venueId)?.name ?? '—' },
          { key: 's', header: 'Approval stage', render: (r) => currentStageLabel(r) },
          { key: 'st', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'u', header: 'Updated', render: (r) => relativeTime(r.updatedAt) },
          { key: 'a', header: 'Actions', className: 'min-w-[220px]', render: (r) => (
            <div className="flex flex-wrap justify-end gap-1.5 md:justify-start">
              {r.status === 'DRAFT' && <><A to={`/dashboard/society/requests/${r.id}/edit`} icon={Pencil} label="Edit draft" /><A icon={Trash2} label="Delete" onClick={() => setConfirm(r)} /></>}
              {r.status === 'CHANGES_REQUESTED' && <A to={`/dashboard/society/requests/${r.id}/edit`} icon={RotateCcw} label="Correct & resubmit" />}
              {r.status !== 'DRAFT' && <A to={`/dashboard/society/requests/${r.id}/tracking`} icon={r.status === 'REJECTED' || r.status === 'CANCELLED' ? Eye : GitBranch} label={r.status === 'REJECTED' || r.status === 'CANCELLED' ? 'View' : 'Track approval'} />}
              {(r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW' || r.status === 'CHANGES_REQUESTED') && <A icon={Undo2} label="Withdraw" onClick={() => setConfirm(r)} />}
              {(r.status === 'APPROVED' || r.status === 'PUBLISHED') && <><A icon={Download} label="Permission record" onClick={() => downloadPermissionRecord(r, db)} />{!r.cancelRequested ? <A icon={Undo2} label="Request cancellation" onClick={() => setConfirm(r)} /> : <Badge tone="warn">Cancellation requested</Badge>}</>}
            </div>) },
        ]} />
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title={confirm?.status === 'DRAFT' ? 'Delete this draft?' : confirm?.status === 'APPROVED' || confirm?.status === 'PUBLISHED' ? 'Request cancellation?' : 'Withdraw this request?'} footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Keep</Button><Button variant="danger" loading={busy} onClick={withdraw}>Confirm</Button></>}>
        <p className="text-sm text-ink-2">{confirm?.form.title || 'This request'} — {confirm?.status === 'DRAFT' ? 'the draft will be permanently removed.' : confirm?.status === 'APPROVED' || confirm?.status === 'PUBLISHED' ? 'an administrator must process the cancellation of an approved event.' : 'approval will stop and any pending venue hold is released.'}</p>
      </Dialog>
    </div>
  )
}

export function TrackingIndex() {
  const { reqs } = useMine()
  const list = reqs.filter((r) => r.status !== 'DRAFT')
  return (
    <div><PageHeader title="Approval tracking" subtitle="See where each submitted application currently sits." />
      {list.length ? <div className="grid gap-4 md:grid-cols-2">{list.map((r) => <Link key={r.id} to={`/dashboard/society/requests/${r.id}/tracking`} className="block rounded-lg border border-line bg-white p-5 transition-colors hover:border-ink"><div className="flex items-start justify-between gap-3"><div><p className="font-display text-lg font-semibold">{r.form.title}</p><p className="text-xs text-ink-2">{r.id}</p></div><StatusBadge status={r.status} /></div><p className="mt-4 text-sm text-ink-2">Currently: <b className="text-ink">{currentStageLabel(r)}</b></p><div className="mt-3"><ProgressBar req={r} /></div></Link>)}</div> : <EmptyState icon="GitBranch" title="Nothing to track yet" body="Submit an application to follow its progress here." />}</div>
  )
}

export function TrackingDetail() {
  const { id } = useParams()
  const { society, db } = useAuth()
  const r = db.requests.find((x) => x.id === id)
  if (!r || r.societyId !== society?.id) return <EmptyState icon="" title="Application not found" body="It doesn’t exist or belongs to another society." action={<LinkButton to="/dashboard/society/requests">Back to requests</LinkButton>} />
  const stage = r.stages[r.currentStage]
  const corr = r.status === 'CHANGES_REQUESTED' ? r.stages[r.correctionFromStage ?? r.currentStage] : null
  return (
    <div className="max-w-3xl">
      <PageHeader title={r.form.title} subtitle={`${r.id} · Version ${r.version}`} actions={<StatusBadge status={r.status} />} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-white p-4"><p className="eyebrow">Currently with</p><p className="mt-1 font-medium">{r.status === 'DRAFT' ? 'Not submitted' : currentStageLabel(r)}</p></div>
        <div className="rounded-lg border border-line bg-white p-4"><p className="eyebrow">Venue reservation</p><p className="mt-1 font-medium capitalize">{r.reservation.toLowerCase().replace('none', 'not applicable')}</p></div>
        <div className="rounded-lg border border-line bg-white p-4"><p className="eyebrow">Publication</p><p className="mt-1 font-medium capitalize">{wantsPublicPost(r.form) ? r.publication.toLowerCase().replace(/_/g, ' ') : 'Private event'}</p></div>
      </div>
      {corr && <div className="mb-6"><Notice tone="warn" title={`${corr.label} requested corrections`}><p>{corr.comment}</p><LinkButton to={`/dashboard/society/requests/${r.id}/edit`} variant="maroon" size="sm" className="mt-3"><RotateCcw className="size-3.5" />Correct Application</LinkButton></Notice></div>}
      {r.status === 'REJECTED' && <div className="mb-6"><Notice tone="err" title="Request rejected">The workflow stopped at {stage?.label}.{stage?.comment ? ` “${stage.comment}”` : ''}</Notice></div>}
      {r.status === 'CANCELLED' && <div className="mb-6"><Notice tone="warn" title="Cancelled">{r.cancelledReason ?? 'Withdrawn by the society.'}</Notice></div>}
      <Card title="Approval timeline"><Timeline req={r} /></Card>{r.academicSupervisor && <Card title="Academic staff assignment" className="mt-6"><p>{r.academicSupervisor.name} · {r.academicSupervisor.mobile}</p></Card>}
      <Card title="Activity" className="mt-6"><ul className="space-y-2 text-sm">{[...r.history].reverse().map((h, i) => <li key={i} className="flex justify-between gap-4"><span>{h.action}</span><span className="shrink-0 text-xs text-ink-2">{formatDateTime(h.at)}</span></li>)}</ul></Card>
    </div>
  )
}

const DAY_STYLE: Record<DayState, string> = { AVAILABLE: 'bg-white', PENDING: 'bg-[#f6ecd8]', CONFIRMED: 'bg-[#f0d7dc]', UNAVAILABLE: 'bg-bg-2', MAINTENANCE: 'bg-[#dfe3ea]' }
const DAY_LABEL: Record<DayState, string> = { AVAILABLE: 'Available', PENDING: 'Pending request', CONFIRMED: 'Confirmed reservation', UNAVAILABLE: 'Unavailable', MAINTENANCE: 'Maintenance' }

export function VenueAvailability({ admin }: { admin?: boolean }) {
  const { db } = useAuth()
  const [vid, setVid] = useState(db.venues[0].id)
  const t = parts(todayColombo())
  const [ym, setYm] = useState({ y: t.y, m: t.m })
  const [sel, setSel] = useState<string | null>(null)
  const [s, setS] = useState('09:00'); const [e, setE] = useState('12:00')
  const v = db.venues.find((x) => x.id === vid)!
  const nav = (dm: number) => setYm(({ y, m }) => { const k = y * 12 + (m - 1) + dm; return { y: Math.floor(k / 12), m: (k % 12) + 1 } })
  const days = Array.from({ length: daysInMonth(ym.y, ym.m) }, (_, i) => toIso(ym.y, ym.m, i + 1))
  const state = (d: string): DayState => venueState(db, vid, d).state
  const check = sel ? venueState(db, vid, sel, s, e) : null
  void admin
  return (
    <div>
      <PageHeader title="Venue availability" subtitle="Check venues and existing reservations before you apply." />
      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        <ul className="space-y-3">{db.venues.map((x) => <li key={x.id}><button onClick={() => { setVid(x.id); setSel(null) }} aria-pressed={vid === x.id} className={cn('w-full rounded-lg border bg-white p-4 text-left transition-colors', vid === x.id ? 'border-maroon ring-1 ring-maroon' : 'border-line hover:border-ink')}>
          <div className="flex items-start justify-between gap-2"><p className="font-display font-semibold leading-tight">{x.name}</p><Badge tone={x.managed ? 'neutral' : 'info'}>{x.managed ? 'University' : 'External'}</Badge></div>
          <p className="mt-1 text-xs text-ink-2">{x.location} · Capacity: {x.capacity ?? 'to be verified'}</p></button></li>)}</ul>
        <div className="space-y-6">
          <Card title={v.name}>
            {v.inventory && <p className="mb-4 text-sm">{v.inventory.seats} seats · {v.inventory.tables} tables · {v.inventory.projectors} projectors {v.inventory.other && `· ${v.inventory.other}`}</p>}<dl className="grid gap-4 text-sm sm:grid-cols-3"><div><dt className="eyebrow">Location</dt><dd className="mt-1">{v.location}</dd></div><div><dt className="eyebrow">Capacity</dt><dd className="mt-1">{v.capacity ?? 'To be verified'}</dd></div><div><dt className="eyebrow">Facilities</dt><dd className="mt-1">{v.facilities.length ? v.facilities.join(', ') : 'Provided by the venue'}</dd></div></dl>
            <p className="mt-4 text-sm text-ink-2"><b className="text-ink">Booking rules:</b> {v.rules}</p>
          </Card>
          {v.managed ? (<Card title="Availability calendar">
            <ul className="mb-4 flex flex-wrap gap-3 text-xs">{(Object.keys(DAY_LABEL) as DayState[]).map((k) => <li key={k} className="flex items-center gap-1.5"><span className={cn('size-3.5 rounded border border-line', DAY_STYLE[k])} />{DAY_LABEL[k]}</li>)}</ul>
            <div className="mb-3 flex items-center justify-between"><h3 className="font-display text-lg font-semibold">{monthName(ym.m)} {ym.y}</h3><div className="flex gap-1"><Button size="sm" variant="light" onClick={() => nav(-1)} aria-label="Previous month">‹</Button><Button size="sm" variant="light" onClick={() => nav(1)} aria-label="Next month">›</Button></div></div>
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">{['S','M','T','W','T','F','S'].map((d, i) => <span key={i} className="text-center text-xs text-ink-2">{d}</span>)}
              {Array.from({ length: new Date(Date.UTC(ym.y, ym.m - 1, 1)).getUTCDay() }).map((_, i) => <span key={`b${i}`} />)}
              {days.map((d) => { const k = state(d); return <button key={d} onClick={() => setSel(d)} aria-pressed={sel === d} aria-label={`${formatDate(d)}: ${DAY_LABEL[k]}`} className={cn('aspect-square rounded-md border text-sm transition-all hover:scale-[1.04]', DAY_STYLE[k], sel === d ? 'border-maroon ring-2 ring-maroon/40' : 'border-line', d < todayColombo() && 'opacity-50')}>{parts(d).d}{k !== 'AVAILABLE' && <span className="sr-only"> {DAY_LABEL[k]}</span>}</button> })}</div>
            {sel && (<div className="mt-6 space-y-4 border-t border-line pt-5" aria-live="polite"><h3 className="font-display text-lg font-semibold">{formatDate(sel, { weekday: true })}</h3>
              <div className="grid max-w-md grid-cols-2 gap-4"><TextField label="Start" type="time" value={s} onChange={(x) => setS(x.target.value)} /><TextField label="End" type="time" value={e} onChange={(x) => setE(x.target.value)} /></div>
              {check && <Notice tone={check.state === 'AVAILABLE' ? 'ok' : check.state === 'PENDING' ? 'warn' : 'err'} title={DAY_LABEL[check.state]}>{check.state === 'AVAILABLE' ? 'This slot is free. Confirmation happens after final approval and a final availability check.' : check.note ?? check.conflicts.map((c) => `${c.title} (${formatTime(c.start)}–${formatTime(c.end)}, ${c.status.toLowerCase()})`).join('; ')}</Notice>}
              <ul className="text-sm text-ink-2">{db.reservations.filter((r) => r.venueId === vid && r.date === sel).map((r) => <li key={r.id}>• {r.title} · {formatTime(r.start)}–{formatTime(r.end)} · {r.status === 'CONFIRMED' ? 'Confirmed' : 'Pending request'}</li>)}</ul></div>)}
          </Card>) : <Notice tone="info" title="External venue">This venue is not managed by the university, so no availability is tracked. Provide the venue name in your application.</Notice>}
        </div>
      </div>
    </div>
  )
}

export function PublishedEvents() {
  const { user, society, db, reqs } = useMine()
  const toast = useToast()
  if (!user) return null
  const pub = db.events.filter((e) => e.societyId === society?.id && e.published)
  const waiting = reqs.filter((r) => r.status === 'APPROVED')
  return (
    <div><PageHeader title="Approved & published" subtitle="Publish and manage your events and merchandise." />
      {waiting.length > 0 && <Card title="Approved applications" className="mb-6">
        <ul className="divide-y divide-line">{waiting.map((request) => <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div><p className="font-semibold">{(wantsPublicPost(request.form) && request.form.publicTitle) || request.form.title}</p><p className="text-sm text-ink-2">{request.form.merchandise ? 'Merchandise' : 'Event'} · {request.id}</p></div>
          {request.publication === 'UNPUBLISHED_BY_ADMIN' ? <Badge>Unpublished by admin</Badge> : request.cancelRequested ? <Badge>Cancellation requested</Badge> :
            wantsPublicPost(request.form) ? <LinkButton size="sm" variant="maroon" to={`/dashboard/society/published/${request.id}`}>Edit & publish</LinkButton> : <Badge>Private event</Badge>}
        </li>)}</ul>
      </Card>}
      {pub.length ? <ul className="grid gap-4 md:grid-cols-2">{pub.map((event) => {
        const request = reqs.find((entry) => entry.id === event.requestId && entry.status === 'PUBLISHED' && !entry.cancelRequested)
        return <li key={event.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-white p-4">
          <Link to={request ? `/dashboard/society/published/${request.id}` : (event.merchandise ? '/shop' : `/events/${event.id}`)} className="flex min-w-0 items-center gap-4 hover:text-maroon">
            <img src={event.poster} alt="" className="size-20 shrink-0 rounded bg-bg-2 object-contain" />
            <div><p className="font-display font-semibold">{event.title}</p><p className="text-sm text-ink-2">{event.date ? formatDate(event.date) : event.dateNote}</p><Badge tone="maroon" icon="Globe" className="mt-2">Published</Badge></div>
          </Link>
          {request && <LinkButton size="sm" variant="light" to={`/dashboard/society/published/${request.id}`}><Pencil className="size-4" />Manage post</LinkButton>}
        </li>
      })}</ul> : <EmptyState icon="Globe" title="Nothing published yet" body="After the Director approves your listing, use Edit & publish to make it public." />}
    </div>
  )
}

export function PublishedPostDetail() {
  const { id = '' } = useParams()
  const { user, db, reqs } = useMine()
  const request = reqs.find((item) => item.id === id)
  const event = db.events.find((item) => item.requestId === id)
  if (!user || !request || !event) return <EmptyState title="Published post not found" action={<LinkButton to="/dashboard/society/published">Back to published posts</LinkButton>} />
  return <div><PageHeader title={event.title} subtitle={request.form.merchandise ? 'Merchandise sale management' : 'Published event management'} />
    <nav className="mb-6 flex gap-2 border-b border-line pb-3"><LinkButton variant="maroon" to={`/dashboard/society/published/${id}`}>Overview</LinkButton><LinkButton variant="light" to={`/dashboard/society/published/${id}/edit`}>Edit published post</LinkButton>{request.form.merchandise && <LinkButton variant="light" to={`/dashboard/society/published/${id}/responses`}>Customer responses</LinkButton>}</nav>
    <Card title="Published details"><img src={event.poster} alt={event.title} className="mb-4 max-h-64 rounded object-contain" /><p className="font-semibold">{event.title}</p><p className="mt-2 whitespace-pre-wrap text-ink-2">{event.description}</p>{event.merchandise && <div className="mt-4 space-y-1 text-sm"><p>Price: LKR {event.merchandise.price}</p><p>Stock: {event.merchandise.stock}</p><p>Sale ends: {event.merchandise.saleEndsAt ? new Date(event.merchandise.saleEndsAt).toLocaleString() : 'No deadline'}</p><p>Customer response deadline: {event.merchandise.responsesEndAt ? new Date(event.merchandise.responsesEndAt).toLocaleString() : 'No deadline'}</p></div>}</Card>
  </div>
}

export function PublishedPostEdit() {
  const { id = '' } = useParams()
  const { user, db, reqs } = useMine()
  const request = reqs.find((item) => item.id === id)
  const event = db.events.find((item) => item.requestId === id)
  if (!user || !request || !event) return <EmptyState title="Published post not found" action={<LinkButton to="/dashboard/society/published">Back to published posts</LinkButton>} />
  return <div><PageHeader title="Edit published post" subtitle={event.title} /><PublishedPostNav id={id} merchandise={!!event.merchandise} active="edit" /><EditPostForm request={request} questions={event.merchandise?.questions} userId={user.id} /></div>
}

export function PublishedPostResponses() {
  const { id = '' } = useParams()
  const { user, db, reqs } = useMine()
  const request = reqs.find((item) => item.id === id)
  const event = db.events.find((item) => item.requestId === id)
  if (!user || !request || !event?.merchandise) return <EmptyState title="Merchandise responses not found" action={<LinkButton to="/dashboard/society/published">Back to published posts</LinkButton>} />
  const orders = (db.orders ?? []).filter((order) => order.listingId === event.id)
  const toast = useToast()
  const [message, setMessage] = useState(event.merchandise.buyerEmailMessage ?? '')
  const [sending, setSending] = useState(false)
  return <div><PageHeader title="Customer responses" subtitle={event.title} /><PublishedPostNav id={id} merchandise active="responses" /><Card title={`Responses · ${orders.length} orders`}><p>Response deadline: {event.merchandise.responsesEndAt ? new Date(event.merchandise.responsesEndAt).toLocaleString() : 'No deadline'}</p><div className="my-4 border-y border-line py-4"><TextArea label="Email message to all buyers" value={message} onChange={(e) => setMessage(e.target.value)} /><Button className="mt-3" variant="maroon" loading={sending} onClick={async () => { setSending(true); try { const count = await api.checkout.notifyBuyers(user.id, event.id, message); toast(`Buyer notification queued for ${count} customer(s).`) } catch (error) { toast((error as Error).message, 'err') } finally { setSending(false) } }}>Notify all buyers by email</Button><p className="mt-2 text-xs text-ink-2">Demo mode adds messages to the email outbox; it does not deliver real email.</p></div><div className="space-y-4">{orders.map((order) => <div key={order.id} className="rounded-md border border-line p-4"><p className="font-medium">{order.buyerEmail || 'Buyer email not provided'} · {order.quantity} item(s)</p>{event.merchandise?.questions?.map((question) => <p key={question.id} className="mt-2 text-sm"><b>{question.label}:</b> {String(order.answers?.[question.id] ?? '—')}</p>)}</div>)}</div></Card></div>
}

function PublishedPostNav({ id, merchandise, active }: { id: string; merchandise: boolean; active: 'overview' | 'edit' | 'responses' }) {
  return <nav className="mb-6 flex flex-wrap gap-2 border-b border-line pb-3"><LinkButton variant={active === 'overview' ? 'maroon' : 'light'} to={`/dashboard/society/published/${id}`}>Overview</LinkButton><LinkButton variant={active === 'edit' ? 'maroon' : 'light'} to={`/dashboard/society/published/${id}/edit`}>Edit published post</LinkButton>{merchandise && <LinkButton variant={active === 'responses' ? 'maroon' : 'light'} to={`/dashboard/society/published/${id}/responses`}>Responses</LinkButton>}</nav>
}

function EditPostForm({ request, questions, userId }: { request: EventRequest; questions?: MerchandiseQuestion[]; userId: string }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [poster, setPoster] = useState(request.form.poster)
  const [reading, setReading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editQuestions, setEditQuestions] = useState<MerchandiseQuestion[]>(questions ?? request.form.merchandise?.questions ?? [])
  const live = request.status === 'PUBLISHED'
  const changeQuestion = (index: number, change: Partial<MerchandiseQuestion>) => setEditQuestions((all) => all.map((question, i) => i === index ? { ...question, ...change } : question))

  return <Card title={live ? 'Edit published post' : 'Edit & publish post'}>
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault()
      if (saving || reading) return
      const data = new FormData(event.currentTarget)
      const copy: ListingCopy = {
        publicTitle: String(data.get('title') ?? ''),
        publicDescription: String(data.get('description') ?? ''),
        publicContact: String(data.get('contact') ?? ''),
        poster,
        merchandiseQuestions: request.form.merchandise ? editQuestions : undefined,
        afterPurchaseDescription: request.form.merchandise ? String(data.get('afterPurchaseDescription') ?? '') : undefined,
        afterPurchaseUrl: request.form.merchandise ? String(data.get('afterPurchaseUrl') ?? '') : undefined,
        saleEndsAt: request.form.merchandise ? String(data.get('saleEndsAt') ?? '') : undefined,
        responsesEndAt: request.form.merchandise ? String(data.get('responsesEndAt') ?? '') : undefined,
        buyerEmailMessage: request.form.merchandise ? String(data.get('buyerEmailMessage') ?? '') : undefined,
      }
      setSaving(true)
      setError('')
      try {
        if (live) await api.events.updatePost(userId, request.id, copy)
        else await api.events.publish(userId, request.id, copy)
        toast(live ? 'Published post updated.' : 'Listing published.')
        navigate(`/dashboard/society/published/${request.id}`)
      } catch (failure) {
        setError((failure as Error).message)
      } finally { setSaving(false) }
    }}>
      <TextField name="title" label="Public title" defaultValue={request.form.publicTitle || request.form.title} />
      <TextArea name="description" label="Public description" rows={4} defaultValue={request.form.publicDescription} />
      <TextField name="contact" label="Public contact" defaultValue={request.form.publicContact} />
      {request.form.merchandise && <section className="space-y-3 rounded-lg border border-line p-4">
        <div><h3 className="font-display text-lg font-semibold">Shop questions</h3><p className="text-sm text-ink-2">Update what buyers answer before payment.</p></div>
        {editQuestions.map((question, index) => <div key={question.id} className="space-y-2 rounded-md border border-line p-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_220px_auto]"><TextField label={`Question ${index + 1}`} value={question.label} onChange={(event) => changeQuestion(index, { label: event.target.value })} /><SelectField label="Answer type" value={question.type} onChange={(event) => changeQuestion(index, { type: event.target.value as MerchandiseQuestion['type'], options: ['multiple', 'checkboxes', 'dropdown'].includes(event.target.value) ? question.options ?? [''] : undefined })}>{EDIT_QUESTION_TYPES.map(([type, label]) => <option key={type} value={type}>{label}</option>)}</SelectField><Button type="button" variant="light" className="self-end" onClick={() => setEditQuestions((all) => all.filter((_, i) => i !== index))}>Remove</Button></div>
          {['multiple', 'checkboxes', 'dropdown'].includes(question.type) && <div className="space-y-2"><p className="text-sm font-medium">Options</p>{(question.options ?? []).map((option, optionIndex) => <div key={`${question.id}-${optionIndex}`} className="flex gap-2"><TextField label={`Option ${optionIndex + 1}`} value={option} onChange={(event) => { const options = [...(question.options ?? [])]; options[optionIndex] = event.target.value; changeQuestion(index, { options }) }} /><Button type="button" variant="light" onClick={() => changeQuestion(index, { options: (question.options ?? []).filter((_, i) => i !== optionIndex) })}>Remove</Button></div>)}<Button type="button" variant="light" onClick={() => changeQuestion(index, { options: [...(question.options ?? []), ''] })}>Add option</Button></div>}
          <Check checked={question.required} onChange={(event) => changeQuestion(index, { required: event.target.checked })} label="Required" />
        </div>)}
        <Button type="button" variant="light" onClick={() => setEditQuestions((all) => [...all, { id: `q-${Date.now()}`, label: '', type: 'short', required: true }])}>Add question</Button>
        <div className="border-t border-line pt-3"><h3 className="font-display text-lg font-semibold">Deadlines</h3><TextField name="saleEndsAt" label="Sale ends at" type="datetime-local" defaultValue={request.form.merchandise.saleEndsAt?.slice(0, 16)} /><TextField name="responsesEndAt" label="Customer response deadline" type="datetime-local" defaultValue={request.form.merchandise.responsesEndAt?.slice(0, 16)} /></div>
        <div className="border-t border-line pt-3"><h3 className="font-display text-lg font-semibold">Notify customers</h3><TextArea name="buyerEmailMessage" label="Email message to buyers" defaultValue={request.form.merchandise.buyerEmailMessage} /></div>
        <div className="border-t border-line pt-3"><h3 className="font-display text-lg font-semibold">After-purchase message</h3><p className="mb-3 text-sm text-ink-2">Shown to the buyer after checkout completes.</p><TextArea name="afterPurchaseDescription" label="Description" defaultValue={request.form.merchandise.afterPurchaseDescription} /><TextField name="afterPurchaseUrl" label="Link URL" type="url" placeholder="https://..." defaultValue={request.form.merchandise.afterPurchaseUrl} /></div>
      </section>}
      {poster && <img src={poster.dataUrl} alt="Current post image" className="max-h-40 rounded-md bg-bg-2 object-contain" />}
      <TextField label={poster ? 'Replace post image' : 'Upload post image'} type="file" accept="image/*" disabled={reading || saving} onChange={async (event) => {
        const file = event.target.files?.[0]
        if (!file) return
        event.target.value = ''
        setReading(true)
        setError('')
        try { setPoster({ name: file.name, ...await compress(file, 1000) }) }
        catch (failure) { setError((failure as Error).message) }
        finally { setReading(false) }
      }} />
      {error && <Notice tone="err">{error}</Notice>}
      <div className="flex justify-end gap-3">
        <LinkButton to={`/dashboard/society/published/${request.id}`} variant="ghost" className={saving || reading ? 'pointer-events-none opacity-50' : undefined}>Cancel</LinkButton>
        <Button type="submit" variant="maroon" loading={saving} disabled={reading}>{live ? 'Save changes' : 'Save & publish'}</Button>
      </div>
    </form>
  </Card>
}

export function SocietyProfile() {
  const { user, society } = useAuth()
  const toast = useToast()
  const [payoutAccount, setPayoutAccount] = useState(society?.payoutAccount ?? '')
  const [desc, setDesc] = useState(society?.description ?? ''); const [contact, setContact] = useState(society?.contact ?? '')
  if (!user || !society) return null
  return (
    <div className="max-w-3xl"><PageHeader title="Society profile" subtitle="Name, faculty and category are verified details — contact the administrator to change them." />
      <Card><div className="mb-6 flex items-center gap-4"><SocietyLogo text={society.logoText} tone={society.coverTone} size="md" /><div><p className="font-display text-xl font-semibold">{society.name}</p><p className="text-sm text-ink-2">{society.faculty} · {society.category}</p></div></div>
        <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); try { await api.societies.updateProfile(user.id, { description: desc, contact, payoutAccount }); toast('Profile updated.') } catch (error) { toast((error as Error).message, 'err') } }}>
          <TextField label="Official email (verified)" value={society.email} disabled readOnly /><TextField label="Public contact" value={contact} onChange={(e) => setContact(e.target.value)} hint="Shown on your public profile." /><TextField label="Demo payout account reference" value={payoutAccount} onChange={(e) => setPayoutAccount(e.target.value)} hint="Use a fictional account reference. It applies to newly published listings." /><TextArea label="Public description" value={desc} onChange={(e) => setDesc(e.target.value)} /><Button type="submit">Save changes</Button></form></Card></div>
  )
}

export function Representatives() {
  const { user, society } = useAuth()
  const toast = useToast()
  const [rep, setRep] = useState<string | null>(null); const [reason, setReason] = useState('')
  if (!user || !society) return null
  return (
    <div><PageHeader title="Representatives" subtitle="Each society has up to three authorized representatives. Changes require administrator verification." />
      <div className="grid gap-4 md:grid-cols-3">{society.representatives.map((r) => (
        <Card key={r.id}><Badge tone={r.status === 'VERIFIED' ? 'ok' : r.status === 'REPLACEMENT_REQUESTED' ? 'warn' : 'neutral'}>{r.status === 'REPLACEMENT_REQUESTED' ? 'Replacement requested' : r.status.toLowerCase()}</Badge>
          <p className="mt-3 font-display text-xl font-semibold">{r.fullName}</p><p className="text-sm text-ink-2">{r.position}</p><p className="mt-3 text-sm">{r.email}</p><p className="text-sm text-ink-2">{r.regNo}</p>
          <Button className="mt-4" size="sm" variant="light" disabled={r.status === 'REPLACEMENT_REQUESTED'} onClick={() => setRep(r.id)}>Request replacement</Button></Card>))}</div>
      <Dialog open={!!rep} onClose={() => setRep(null)} title="Request representative replacement" footer={<><Button variant="ghost" onClick={() => setRep(null)}>Cancel</Button><Button disabled={reason.trim().length < 5} onClick={async () => { try { await api.societies.requestReplacement(user.id, rep!, reason); toast('Replacement request sent to the administrator.'); setRep(null); setReason('') } catch (error) { toast((error as Error).message, 'err') } }}>Send request</Button></>}>
        <TextArea label="Reason for replacement" value={reason} onChange={(e) => setReason(e.target.value)} hint="The administrator verifies the new representative before any change takes effect." /></Dialog>
    </div>
  )
}


