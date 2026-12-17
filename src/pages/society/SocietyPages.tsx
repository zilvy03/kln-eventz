import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, Eye, FilePlus2, GitBranch, Pencil, RotateCcw, Search, Trash2, Undo2 } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { api, venueState, type DayState } from '@/services/api'
import { Badge, Button, Card, Dialog, EmptyState, LinkButton, Notice, PageHeader, Stat, StatusBadge, TextArea, TextField } from '@/components/common/ui'
import { DataTable, SocietyLogo, useToast } from '@/components/common/misc'
import { ProgressBar, Timeline } from '@/components/approvals/Timeline'
import { MonthGrid } from '@/components/calendar/MonthGrid'
import { downloadPermissionRecord } from '@/components/dashboard/shared'
import { currentStageLabel, wantsPublicPost } from '@/utils/workflow'
import { formatDate, formatDateTime, parts, relativeTime, todayColombo, toIso, daysInMonth, formatTime, monthName } from '@/utils/date'
import { cn } from '@/utils/cn'
import { compress } from '@/utils/image'
import type { EventRequest, ListingCopy } from '@/types'
import { STATUS_META } from '@/data/constants'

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
  const [busy, setBusy] = useState<string>()
  const [editing, setEditing] = useState<EventRequest>()
  if (!user) return null
  const act = async (id: string, action: () => Promise<unknown>, message: string) => {
    setBusy(id)
    try { await action(); toast(message) }
    catch (error) { toast((error as Error).message, 'err') }
    finally { setBusy(undefined) }
  }
  const pub = db.events.filter((e) => e.societyId === society?.id && e.published)
  const waiting = reqs.filter((r) => r.status === 'APPROVED')
  const orders = (db.orders ?? []).flatMap((order) => {
    const listing = db.events.find((event) => event.id === order.listingId && event.societyId === society?.id && event.merchandise)
    return listing ? [{ order, listing }] : []
  })
  return (
    <div><PageHeader title="Approved & published" subtitle="Publish approved events and merchandise, and manage pickup for your orders." />
      {waiting.length > 0 && <Card title="Approved applications" className="mb-6">
        <ul className="divide-y divide-line">{waiting.map((request) => <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div><p className="font-semibold">{(wantsPublicPost(request.form) && request.form.publicTitle) || request.form.title}</p><p className="text-sm text-ink-2">{request.form.merchandise ? 'Merchandise' : 'Event'} · {request.id}</p></div>
          {request.publication === 'UNPUBLISHED_BY_ADMIN' ? <Badge>Unpublished by admin</Badge> : request.cancelRequested ? <Badge>Cancellation requested</Badge> :
            wantsPublicPost(request.form) ? <Button size="sm" variant="maroon" disabled={!!busy} onClick={() => setEditing(request)}>Edit & publish</Button> : <Badge>Private event</Badge>}
        </li>)}</ul>
      </Card>}
      {orders.length > 0 && <Card title="Merchandise pickups" className="mb-6">
        <ul className="divide-y divide-line">{orders.map(({ order, listing }) => <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div><p className="font-semibold">{order.quantity} × {listing.title}</p><p className="text-sm text-ink-2">{order.id}{order.buyerEmail && ` · ${order.buyerEmail}`}</p></div>
          {order.pickupReadyAt ? <Badge tone="ok">Ready for pickup</Badge> :
            <Button size="sm" variant="light" loading={busy === order.id} disabled={!!busy} onClick={() => act(order.id, () => api.checkout.markPickupReady(user.id, order.id), 'Pickup marked ready. Demo email created.')}>Mark ready for pickup</Button>}
        </li>)}</ul>
      </Card>}
      {pub.length ? <ul className="grid gap-4 md:grid-cols-2">{pub.map((event) => {
        const request = reqs.find((entry) => entry.id === event.requestId && entry.status === 'PUBLISHED' && !entry.cancelRequested)
        return <li key={event.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-white p-4">
          <Link to={event.merchandise ? '/shop' : `/events/${event.id}`} className="flex min-w-0 items-center gap-4 hover:text-maroon">
            <img src={event.poster} alt="" className="size-20 shrink-0 rounded bg-bg-2 object-contain" />
            <div><p className="font-display font-semibold">{event.title}</p><p className="text-sm text-ink-2">{event.date ? formatDate(event.date) : event.dateNote}</p><Badge tone="maroon" icon="Globe" className="mt-2">Published</Badge></div>
          </Link>
          {request && <Button size="sm" variant="light" onClick={() => setEditing(request)}><Pencil className="size-4" />Edit post</Button>}
        </li>
      })}</ul> : <EmptyState icon="Globe" title="Nothing published yet" body="After the Director approves your listing, use Edit & publish to make it public." />}
      {editing && <EditPostDialog request={editing} userId={user.id} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

function EditPostDialog({ request, userId, onClose }: { request: EventRequest; userId: string; onClose: () => void }) {
  const toast = useToast()
  const [poster, setPoster] = useState(request.form.poster)
  const [reading, setReading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const live = request.status === 'PUBLISHED'

  return <Dialog open wide title={live ? 'Edit published post' : 'Edit & publish post'} onClose={() => { if (!saving && !reading) onClose() }}>
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault()
      if (saving || reading) return
      const data = new FormData(event.currentTarget)
      const copy: ListingCopy = {
        publicTitle: String(data.get('title') ?? ''),
        publicDescription: String(data.get('description') ?? ''),
        publicContact: String(data.get('contact') ?? ''),
        poster,
      }
      setSaving(true)
      setError('')
      try {
        if (live) await api.events.updatePost(userId, request.id, copy)
        else await api.events.publish(userId, request.id, copy)
        toast(live ? 'Published post updated.' : 'Listing published.')
        onClose()
      } catch (failure) {
        setError((failure as Error).message)
      } finally { setSaving(false) }
    }}>
      <TextField name="title" label="Public title" defaultValue={request.form.publicTitle || request.form.title} />
      <TextArea name="description" label="Public description" rows={4} defaultValue={request.form.publicDescription} />
      <TextField name="contact" label="Public contact" defaultValue={request.form.publicContact} />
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
        <Button variant="ghost" disabled={saving || reading} onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="maroon" loading={saving} disabled={reading}>{live ? 'Save changes' : 'Save & publish'}</Button>
      </div>
    </form>
  </Dialog>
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


