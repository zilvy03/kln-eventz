import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, Check, Download, Plus, Trash2, X } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services/api'
import { facultyScoped, wantsPublicPost } from '@/utils/workflow'
import { Badge, Button, Card, Dialog, EmptyState, LinkButton, Notice, PageHeader, SelectField, Stat, Tabs, TextArea, TextField } from '@/components/common/ui'
import { DataTable, SocietyLogo, useToast } from '@/components/common/misc'
import { CATEGORIES, FACULTIES } from '@/data/constants'
import { formatDate, formatDateTime, relativeTime, formatTime, todayColombo } from '@/utils/date'
import { downloadCsv, uid } from '@/utils/cn'
import type { Society, Venue, WorkflowStageDef, WorkflowTemplate, OfficerRoleId } from '@/types'

const run = async (toast: (m: string, t?: 'ok' | 'err') => void, fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast(ok) } catch (e) { toast((e as Error).message, 'err') } }

export function AdminOverview() {
  const { db } = useAuth()
  const pendingSoc = db.societies.filter((s) => s.status === 'PENDING' || s.status === 'INFO_REQUESTED').length
  const toPublish = db.requests.filter((r) => r.status === 'APPROVED' && wantsPublicPost(r.form)).length
  const repl = db.societies.flatMap((s) => s.representatives).filter((r) => r.status === 'REPLACEMENT_REQUESTED').length
  const todo = [
    pendingSoc && { t: `${pendingSoc} society registration${pendingSoc > 1 ? 's' : ''} awaiting verification`, to: '/dashboard/admin/societies?status=pending' },
    repl && { t: `${repl} representative replacement request${repl > 1 ? 's' : ''}`, to: '/dashboard/admin/representatives' },
    toPublish && { t: `${toPublish} approved event${toPublish > 1 ? 's' : ''} ready to publish`, to: '/dashboard/admin/events' },
    db.requests.some((r) => r.cancelRequested) && { t: 'Cancellation requests need processing', to: '/dashboard/admin/events' },
  ].filter(Boolean) as { t: string; to: string }[]
  return (
    <div className="space-y-8"><PageHeader title="Administration" subtitle="Platform overview and tasks that need you." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Verified societies" value={db.societies.filter((s) => s.status === 'VERIFIED').length} icon="Tag" /><Stat label="Pending registrations" value={pendingSoc} icon="Hourglass" tone={pendingSoc ? 'warn' : undefined} /><Stat label="Ready to publish" value={toPublish} icon="Globe" /><Stat label="Active users" value={db.users.filter((u) => u.status === 'active').length} icon="CircleCheck" /></div>
      <Card title="Needs your attention">{todo.length ? <ul className="divide-y divide-line">{todo.map((t) => <li key={t.t}><Link to={t.to} className="flex items-center justify-between py-3 text-sm hover:text-maroon"><span>{t.t}</span><span className="font-medium">Open →</span></Link></li>)}</ul> : <p className="text-sm text-ink-2">Nothing is waiting on you.</p>}</Card>
      <Card title="Latest audit entries" action={<Link to="/dashboard/admin/audit" className="text-sm font-medium text-maroon hover:underline">Full log</Link>}><ul className="divide-y divide-line">{db.audit.slice(0, 6).map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm"><span>{a.action} <span className="text-ink-2">· {a.target}</span></span><span className="text-ink-2">{a.actor} · {relativeTime(a.at)}</span></li>)}</ul></Card></div>
  )
}

export function AdminSocieties() {
  const { user, db } = useAuth(); const toast = useToast()
  const [params, setParams] = useSearchParams()
  const status = params.get('status')
  const tab = status === 'verified' || status === 'rejected' ? status : 'pending'
  const setTab = (next: 'pending' | 'verified' | 'rejected') => setParams({ status: next })
  const [open, setOpen] = useState<Society | null>(null); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  if (!user) return null
  const groups = { pending: db.societies.filter((s) => s.status === 'PENDING' || s.status === 'INFO_REQUESTED'), verified: db.societies.filter((s) => s.status === 'VERIFIED' || s.status === 'INACTIVE'), rejected: db.societies.filter((s) => s.status === 'REJECTED') }
  const cur = open ? db.societies.find((s) => s.id === open.id)! : null
  const act = async (a: 'approve' | 'reject' | 'info' | 'activate' | 'deactivate', ok: string) => { setBusy(true); await run(toast, async () => { await api.societies.review(user.id, cur!.id, a, msg); setMsg(''); if (a !== 'info') setOpen(null) }, ok); setBusy(false) }
  return (
    <div><PageHeader title="Society management" subtitle="Register societies and manage their verification status." actions={<LinkButton to="/dashboard/admin/societies/new" variant="maroon">Register society</LinkButton>} />
      <Tabs label="Society status" value={tab} onChange={setTab} items={[{ id: 'pending', label: 'Pending registrations', count: groups.pending.length }, { id: 'verified', label: 'Verified', count: groups.verified.length }, { id: 'rejected', label: 'Rejected', count: groups.rejected.length }]} />
      <div className="mt-6"><DataTable caption="Societies" rows={groups[tab]} rowKey={(s) => s.id} empty={<EmptyState icon="Inbox" title="Nothing in this list" />}
        cols={[{ key: 'n', header: 'Society', primary: true, render: (s) => <div className="flex items-center gap-3"><SocietyLogo text={s.logoText} tone={s.coverTone} size="sm" /><div><b>{s.name}</b><span className="block text-xs text-ink-2">{s.faculty}</span></div></div> },
          { key: 'c', header: 'Category', render: (s) => s.category }, { key: 'd', header: 'Submitted', render: (s) => formatDate(s.submittedAt.slice(0, 10), { short: true }) },
          { key: 's', header: 'Status', render: (s) => <Badge tone={s.status === 'VERIFIED' ? 'ok' : s.status === 'REJECTED' ? 'err' : s.status === 'INACTIVE' ? 'neutral' : 'warn'}>{s.status === 'INFO_REQUESTED' ? 'Info requested' : s.status.toLowerCase()}</Badge> },
          { key: 'a', header: '', render: (s) => <Button size="sm" variant="light" onClick={() => setOpen(s)}>Review</Button> }]} /></div>
      <Dialog wide open={!!cur} onClose={() => setOpen(null)} title={cur?.name ?? ''} footer={cur && <div className="flex w-full flex-wrap justify-end gap-2">
        {(cur.status === 'PENDING' || cur.status === 'INFO_REQUESTED') && <><Button variant="light" loading={busy} onClick={() => act('info', 'Information requested.')}>Request additional info</Button><Button variant="danger" loading={busy} onClick={() => act('reject', 'Registration rejected.')}>Reject</Button><Button variant="maroon" loading={busy} onClick={() => act('approve', 'Society verified. Representatives can now activate their accounts.')}><Check className="size-4" />Approve registration</Button></>}
        {cur.status === 'VERIFIED' && <Button variant="danger" loading={busy} onClick={() => act('deactivate', 'Society deactivated.')}>Deactivate society</Button>}
        {(cur.status === 'INACTIVE' || cur.status === 'REJECTED') && <Button variant="maroon" loading={busy} onClick={() => act('activate', 'Society activated.')}>Activate society</Button>}</div>}>
        {cur && <div className="space-y-5 text-sm"><p className="text-ink-2">{cur.description}</p>
          <dl className="grid gap-3 sm:grid-cols-2"><div><dt className="eyebrow">Faculty</dt><dd>{cur.faculty}</dd></div><div><dt className="eyebrow">Official email</dt><dd>{cur.email}</dd></div></dl>
          <div><p className="eyebrow mb-1">Supporting documents</p><ul className="list-disc pl-5">{cur.documents.map((d) => <li key={d}>{d}</li>)}</ul></div>
          <div><p className="eyebrow mb-1">Representatives</p><ul className="divide-y divide-line rounded-md border border-line">{cur.representatives.map((r) => <li key={r.id} className="p-3"><b>{r.fullName}</b> · {r.position}<span className="block text-ink-2">{r.regNo} · {r.email}</span></li>)}</ul></div>
          {(cur.status === 'PENDING' || cur.status === 'INFO_REQUESTED') && <TextArea label="Message to applicant (required to reject or request info)" value={msg} onChange={(e) => setMsg(e.target.value)} />}
          {cur.adminNote && <Notice tone="info" title="Last note sent">{cur.adminNote}</Notice>}</div>}</Dialog>
    </div>
  )
}

export function AdminRepresentatives() {
  const { user, db } = useAuth(); const toast = useToast()
  const [rep, setRep] = useState<{ s: Society; id: string } | null>(null); const [n, setN] = useState({ fullName: '', regNo: '', email: '', phone: '' })
  if (!user) return null
  const [appoint, setAppoint] = useState(false)
  const rows = db.societies.flatMap((s) => s.representatives.map((r) => ({ s, r })))
  return (
    <div><PageHeader title="Representative management" subtitle="Appoint representatives for the year and manage replacements." actions={<Button variant="maroon" onClick={() => setAppoint(true)}>Appoint representative</Button>} />
      <Dialog open={appoint} onClose={() => setAppoint(false)} title="Annual representative appointment">
        <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const value = (key: string) => String(data.get(key) ?? '').trim()
          void run(toast, async () => {
            await api.societies.appointRepresentative(user.id, value('society'), {
              fullName: value('name'), regNo: value('reg'), phone: value('phone'), email: value('email'), position: value('position'),
            }, value('year'))
            setAppoint(false)
          }, 'Representative appointed. Login details are in the demo email outbox.')
        }}>
          <SelectField name="society" label="Verified society">{db.societies.filter((s) => s.status === 'VERIFIED').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SelectField>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField name="position" label="Position">{db.positions.map((position) => <option key={position}>{position}</option>)}</SelectField>
            <TextField name="year" label="Appointment year" defaultValue={todayColombo().slice(0, 4)} />
          </div>
          <TextField name="name" label="Full name" />
          <TextField name="email" label="Demo email / login username" type="email" />
          <TextField name="reg" label="Registration number" />
          <TextField name="phone" label="Phone" />
          <p className="text-sm text-ink-2">This replaces the current representative in the selected position.</p>
          <Button type="submit" variant="maroon">Save appointment</Button>
        </form>
      </Dialog>
      <DataTable caption="Representatives" rows={rows} rowKey={({ r }) => r.id} cols={[
        { key: 'n', header: 'Representative', primary: true, render: ({ r }) => <div><b>{r.fullName}</b><span className="block text-xs text-ink-2">{r.regNo} · {r.email}</span></div> },
        { key: 's', header: 'Society', render: ({ s }) => s.name }, { key: 'p', header: 'Position', render: ({ r }) => r.position },
        { key: 'year', header: 'Year', render: ({ r }) => db.users.find((u) => u.id === r.userId)?.appointmentYear ?? '—' },
        { key: 'st', header: 'Status', render: ({ r }) => <Badge tone={r.status === 'VERIFIED' ? 'ok' : r.status === 'REJECTED' ? 'err' : 'warn'}>{r.status === 'REPLACEMENT_REQUESTED' ? 'Replacement requested' : r.status.toLowerCase()}</Badge> },
        { key: 'a', header: '', render: ({ s, r }) => <div className="flex flex-wrap gap-1.5">
          {r.status === 'PENDING' && <><Button size="sm" variant="maroon" onClick={() => run(toast, () => api.societies.verifyRep(user.id, s.id, r.id, 'verify'), 'Representative verified.')}>Verify</Button><Button size="sm" variant="light" onClick={() => run(toast, () => api.societies.verifyRep(user.id, s.id, r.id, 'reject'), 'Representative rejected.')}>Reject</Button></>}
          {r.status === 'REPLACEMENT_REQUESTED' && <><Button size="sm" variant="maroon" onClick={() => setRep({ s, id: r.id })}>Replace</Button><Button size="sm" variant="light" onClick={() => run(toast, () => api.societies.resolveReplacement(user.id, s.id, r.id, false), 'Request declined.')}>Decline</Button></>}</div> }]} />
      <Dialog open={!!rep} onClose={() => setRep(null)} title="Assign replacement representative" footer={<><Button variant="ghost" onClick={() => setRep(null)}>Cancel</Button><Button variant="maroon" onClick={() => run(toast, async () => { await api.societies.resolveReplacement(user.id, rep!.s.id, rep!.id, true, n); setRep(null); setN({ fullName: '', regNo: '', email: '', phone: '' }) }, 'Representative replaced. The previous account was suspended.')}>Confirm replacement</Button></>}>
        <div className="space-y-4"><TextField label="Full name" value={n.fullName} onChange={(e) => setN({ ...n, fullName: e.target.value })} /><TextField label="Registration number" value={n.regNo} onChange={(e) => setN({ ...n, regNo: e.target.value })} /><TextField label="University email" type="email" value={n.email} onChange={(e) => setN({ ...n, email: e.target.value })} /><TextField label="Contact number" value={n.phone} onChange={(e) => setN({ ...n, phone: e.target.value })} /></div></Dialog>
    </div>
  )
}

export function AdminUsers({ officersOnly }: { officersOnly?: boolean }) {
  const { db, user } = useAuth(); const toast = useToast()
  const [add, setAdd] = useState(false); const [f, setF] = useState({ name: '', email: '', officerRole: 'ASSISTANT_ADVISOR' as OfficerRoleId, faculty: FACULTIES[0], venueId: '', appointmentYear: todayColombo().slice(0, 4) })
  const rows = db.users.filter((u) => (officersOnly ? u.role === 'officer' || u.role === 'director' : true))
  return (
    <div><PageHeader title={officersOnly ? 'Approval officers' : 'User management'} subtitle={officersOnly ? 'Register one or more Assistant Student Advisors per faculty and Venue Officers per managed venue.' : 'All accounts. Suspending an account blocks sign-in.'} actions={officersOnly && <Button variant="maroon" onClick={() => setAdd(true)}><Plus className="size-4" />Register staff</Button>} />
      <DataTable caption="Users" rows={rows} rowKey={(u) => u.id} cols={[
        { key: 'n', header: 'Name', primary: true, render: (u) => <div><b>{u.name}</b><span className="block text-xs text-ink-2">{u.email}</span></div> },
        { key: 'r', header: 'Role', render: (u) => (u.officerRole ? db.officerRoles.find((r) => r.id === u.officerRole)?.label : u.role === 'society' ? `Representative · ${u.position}` : u.role) },
        { key: 'f', header: 'Scope', render: (u) => u.faculty?.replace('Faculty of ', '') ?? (u.venueId ? db.venues.find((v) => v.id === u.venueId)?.name : u.societyId ? db.societies.find((s) => s.id === u.societyId)?.name : 'All') },
        { key: 'year', header: 'Year', render: (u) => u.appointmentYear ?? '—' },
        { key: 's', header: 'Status', render: (u) => <Badge tone={u.status === 'active' ? 'ok' : u.status === 'pending' ? 'warn' : 'err'}>{u.status}</Badge> },
        { key: 'a', header: '', render: (u) => u.role === 'admin' ? null : u.status === 'suspended' ? <Button size="sm" variant="light" onClick={() => run(toast, () => api.admin.setUserStatus(u.id, 'active'), 'Account reactivated.')}>Reactivate</Button> : <Button size="sm" variant="light" onClick={() => run(toast, () => api.admin.setUserStatus(u.id, 'suspended'), 'Account suspended.')}>Suspend</Button> }]} />
      <Dialog open={add} onClose={() => setAdd(false)} title="Annual staff registration" footer={<><Button variant="ghost" onClick={() => setAdd(false)}>Cancel</Button><Button variant="maroon" disabled={!f.name || !f.email} onClick={() => run(toast, async () => { if (!user) return; await api.admin.registerStaff(user.id, { id: uid('o'), name: f.name, email: f.email, role: f.officerRole === 'DIRECTOR' ? 'director' : 'officer', officerRole: f.officerRole, faculty: facultyScoped(f.officerRole) ? f.faculty : undefined, venueId: f.officerRole === 'VENUE_OFFICER' ? f.venueId || db.venues.find((venue) => venue.managed)?.id : undefined, appointmentYear: f.appointmentYear, status: 'active' }); setF({ ...f, name: '', email: '' }); setAdd(false) }, 'Staff registration saved.')}>Add</Button></>}>
        <div className="space-y-4"><TextField label="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /><TextField label="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <SelectField label="Approval role" value={f.officerRole} onChange={(e) => setF({ ...f, officerRole: e.target.value as OfficerRoleId })}>{db.officerRoles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</SelectField>
          {facultyScoped(f.officerRole) && <SelectField label="Faculty" value={f.faculty} onChange={(e) => setF({ ...f, faculty: e.target.value })}>{FACULTIES.map((x) => <option key={x}>{x}</option>)}</SelectField>}
          {f.officerRole === 'VENUE_OFFICER' && <SelectField label="Assigned venue" value={f.venueId} onChange={(e) => setF({ ...f, venueId: e.target.value })}>{db.venues.filter((venue) => venue.managed).map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}</SelectField>}
          <TextField label="Appointment year" value={f.appointmentYear} onChange={(e) => setF({ ...f, appointmentYear: e.target.value })} />
        </div></Dialog>
    </div>
  )
}

export function AdminWorkflow() {
  const { db } = useAuth(); const toast = useToast()
  const [tpl, setTpl] = useState<WorkflowTemplate>(() => structuredClone(db.workflow))
  const dirty = JSON.stringify(tpl) !== JSON.stringify(db.workflow)
  const set = (i: number, p: Partial<WorkflowStageDef>) => setTpl((t) => ({ ...t, stages: t.stages.map((s, j) => (j === i ? { ...s, ...p } : s)) }))
  const move = (i: number, d: number) => setTpl((t) => { const s = [...t.stages]; const j = i + d; if (j < 0 || j >= s.length - 1 || s[i].locked || s[j].locked) return t; [s[i], s[j]] = [s[j], s[i]]; return { ...t, stages: s } })
  const addStage = () => setTpl((t) => { const s = [...t.stages]; s.splice(s.length - 1, 0, { id: uid('st'), roleId: 'ASSISTANT_ADVISOR', label: 'New stage', condition: { type: 'ALWAYS' } }); return { ...t, stages: s } })
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])
  return (
    <div><PageHeader title="Approval workflow" subtitle="A strictly sequential template. The Director remains the final approval authority." actions={<Button variant="maroon" disabled={!dirty} onClick={() => run(toast, () => api.admin.saveWorkflow(tpl), 'Workflow saved. It applies to new submissions only.')}>Save workflow</Button>} />
      <div className="mb-6 space-y-3"><Notice tone="info">Applications already submitted keep the workflow snapshot they were submitted with — template changes never alter them.</Notice><Notice tone="warn">The intermediate order and conditional authorities are proposed defaults and must be confirmed against the official university form.</Notice></div>
      <div className="mb-6 grid max-w-3xl gap-4 sm:grid-cols-2"><TextField label="Template name" value={tpl.name} onChange={(e) => setTpl({ ...tpl, name: e.target.value })} /><label className="flex items-end gap-3 pb-2.5 text-sm"><input type="checkbox" className="size-5 accent-maroon" checked={tpl.active} onChange={(e) => setTpl({ ...tpl, active: e.target.checked })} />Template active</label></div>
      <ol className="space-y-3">
        {tpl.stages.map((s, i) => (
          <li key={s.id} className="rounded-lg border border-line bg-white p-4"><div className="flex flex-wrap items-start gap-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink font-display text-sm font-semibold text-bg">{i + 1}</span>
            <div className="grid min-w-0 flex-1 gap-4 md:grid-cols-3">
              <TextField label="Stage label" value={s.label} onChange={(e) => set(i, { label: e.target.value })} />
              <SelectField label="Officer role" value={s.roleId} disabled={s.locked} onChange={(e) => set(i, { roleId: e.target.value as OfficerRoleId })}>{db.officerRoles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</SelectField>
              <SelectField label="Applies when" value={s.condition.type} disabled={s.locked} onChange={(e) => { const t = e.target.value; set(i, { condition: t === 'CATEGORY' ? { type: 'CATEGORY', categories: [] } : t === 'FACULTY' ? { type: 'FACULTY', faculties: [] } : ({ type: t } as WorkflowStageDef['condition']) }) }}><option value="ALWAYS">Always</option><option value="CATEGORY">Event category matches</option><option value="VENUE_MANAGED">University-managed venue</option><option value="FACULTY">Specific faculties</option></SelectField></div>
            <div className="flex gap-1">{s.locked ? <Badge tone="maroon">Final · locked</Badge> : <><button aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="grid size-9 place-items-center rounded-full border border-line hover:bg-bg-2 disabled:opacity-30"><ArrowUp className="size-4" /></button><button aria-label="Move down" disabled={i >= tpl.stages.length - 2} onClick={() => move(i, 1)} className="grid size-9 place-items-center rounded-full border border-line hover:bg-bg-2 disabled:opacity-30"><ArrowDown className="size-4" /></button><button aria-label="Remove stage" onClick={() => setTpl((t) => ({ ...t, stages: t.stages.filter((_, j) => j !== i) }))} className="grid size-9 place-items-center rounded-full border border-line text-err hover:bg-bg-2"><Trash2 className="size-4" /></button></>}</div></div>
            {s.condition.type === 'CATEGORY' && <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">{[...CATEGORIES.map((c) => c.id), 'Concert / Musical show', 'Cultural festival', 'Fashion show', 'Sports meet'].map((c) => { const cond = s.condition as { type: 'CATEGORY'; categories: string[] }; const on = cond.categories.includes(c); return <button key={c} aria-pressed={on} onClick={() => set(i, { condition: { type: 'CATEGORY', categories: toggle(cond.categories, c) } })} className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-maroon bg-maroon text-white' : 'border-line hover:border-ink'}`}>{c}</button> })}</div>}
            {s.condition.type === 'FACULTY' && <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">{FACULTIES.map((c) => { const cond = s.condition as { type: 'FACULTY'; faculties: string[] }; const on = cond.faculties.includes(c); return <button key={c} aria-pressed={on} onClick={() => set(i, { condition: { type: 'FACULTY', faculties: toggle(cond.faculties, c) } })} className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-maroon bg-maroon text-white' : 'border-line hover:border-ink'}`}>{c.replace('Faculty of ', '')}</button> })}</div>}
          </li>))}
      </ol>
      <Button className="mt-4" variant="light" onClick={addStage}><Plus className="size-4" />Add stage</Button>
      <Card title="Required documents" className="mt-8 max-w-3xl"><ul className="space-y-2">{tpl.requiredDocuments.map((d, i) => <li key={i} className="flex gap-2"><input aria-label="Document name" className="h-10 flex-1 rounded-md border border-line px-3 text-sm" value={d} onChange={(e) => setTpl({ ...tpl, requiredDocuments: tpl.requiredDocuments.map((x, j) => (j === i ? e.target.value : x)) })} /><button aria-label="Remove" onClick={() => setTpl({ ...tpl, requiredDocuments: tpl.requiredDocuments.filter((_, j) => j !== i) })} className="grid size-10 place-items-center rounded-full hover:bg-bg-2"><X className="size-4" /></button></li>)}</ul><Button className="mt-3" size="sm" variant="light" onClick={() => setTpl({ ...tpl, requiredDocuments: [...tpl.requiredDocuments, ''] })}><Plus className="size-4" />Add document</Button></Card>
    </div>
  )
}

export function AdminVenues() {
  const { db } = useAuth(); const toast = useToast()
  const [edit, setEdit] = useState<Venue | null>(null); const [blk, setBlk] = useState<{ v: Venue; date: string; reason: 'MAINTENANCE' | 'UNAVAILABLE'; note: string } | null>(null); const [res, setRes] = useState<string | null>(null)
  const blank: Venue = { id: uid('v'), name: '', kind: 'UNIVERSITY', location: '', capacity: null, facilities: [], rules: '', managed: true, blockedDates: [] }
  return (
    <div><PageHeader title="Venue management" subtitle="University venues are reservable; external venues are listed for reference only." actions={<Button variant="maroon" onClick={() => setEdit(blank)}><Plus className="size-4" />Create venue</Button>} />
      <div className="grid gap-4 md:grid-cols-2">{db.venues.map((v) => (
        <Card key={v.id}><div className="flex items-start justify-between gap-3"><div><p className="font-display text-lg font-semibold">{v.name}</p><p className="text-sm text-ink-2">{v.location} · Capacity {v.capacity ?? 'to be verified'}</p></div><Badge tone={v.managed ? 'neutral' : 'info'}>{v.managed ? 'University' : 'External'}</Badge></div>
          <p className="mt-3 text-sm text-ink-2">{v.facilities.join(', ') || 'No facilities listed'}</p><p className="mt-1 text-xs text-ink-2">Rules: {v.rules}</p>
          {v.blockedDates.length > 0 && <ul className="mt-3 space-y-1 text-xs">{v.blockedDates.map((b) => <li key={b.date} className="flex items-center justify-between rounded bg-bg-2 px-2 py-1"><span>{formatDate(b.date, { short: true })} · {b.reason.toLowerCase()} {b.note && `— ${b.note}`}</span><button className="text-maroon" onClick={() => run(toast, () => api.venues.unblock(v.id, b.date), 'Date unblocked.')}>Remove</button></li>)}</ul>}
          <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="light" onClick={() => setEdit(v)}>Edit</Button>{v.managed && <><Button size="sm" variant="light" onClick={() => setBlk({ v, date: '', reason: 'MAINTENANCE', note: '' })}>Block date</Button><Button size="sm" variant="ghost" onClick={() => setRes(v.id)}>Reservations ({db.reservations.filter((r) => r.venueId === v.id).length})</Button></>}</div></Card>))}</div>
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit && db.venues.some((v) => v.id === edit.id) ? 'Edit venue' : 'Create venue'} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button variant="maroon" disabled={!edit?.name} onClick={() => run(toast, async () => { await api.venues.upsert(edit!); setEdit(null) }, 'Venue saved.')}>Save</Button></>}>
        {edit && <div className="space-y-4"><TextField label="Venue name" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /><TextField label="Location" value={edit.location} onChange={(e) => setEdit({ ...edit, location: e.target.value })} />
          <div className="grid grid-cols-2 gap-4"><SelectField label="Type" value={edit.managed ? 'U' : 'E'} onChange={(e) => setEdit({ ...edit, managed: e.target.value === 'U', kind: e.target.value === 'U' ? 'UNIVERSITY' : 'EXTERNAL' })}><option value="U">University-managed</option><option value="E">External</option></SelectField><TextField label="Verified capacity" type="number" value={edit.capacity ?? ''} onChange={(e) => setEdit({ ...edit, capacity: e.target.value ? Number(e.target.value) : null })} hint="Leave empty if not verified" /></div>
          <TextField label="Facilities (comma separated)" value={edit.facilities.join(', ')} onChange={(e) => setEdit({ ...edit, facilities: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /><TextArea label="Booking rules" value={edit.rules} onChange={(e) => setEdit({ ...edit, rules: e.target.value })} rows={3} /></div>}</Dialog>
      <Dialog open={!!blk} onClose={() => setBlk(null)} title={`Block a date — ${blk?.v.name ?? ''}`} footer={<><Button variant="ghost" onClick={() => setBlk(null)}>Cancel</Button><Button variant="maroon" disabled={!blk?.date} onClick={() => run(toast, async () => { await api.venues.block(blk!.v.id, blk!.date, blk!.reason, blk!.note); setBlk(null) }, 'Date blocked.')}>Block date</Button></>}>
        {blk && <div className="space-y-4"><TextField label="Date" type="date" value={blk.date} onChange={(e) => setBlk({ ...blk, date: e.target.value })} /><SelectField label="Reason" value={blk.reason} onChange={(e) => setBlk({ ...blk, reason: e.target.value as 'MAINTENANCE' | 'UNAVAILABLE' })}><option value="MAINTENANCE">Maintenance</option><option value="UNAVAILABLE">Unavailable</option></SelectField><TextField label="Note" value={blk.note} onChange={(e) => setBlk({ ...blk, note: e.target.value })} /></div>}</Dialog>
      <Dialog wide open={!!res} onClose={() => setRes(null)} title="Reservations">
        <ul className="divide-y divide-line text-sm">{db.reservations.filter((r) => r.venueId === res).sort((a, b) => a.date.localeCompare(b.date)).map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2.5"><span><b>{r.title}</b> · {formatDate(r.date, { short: true })} {formatTime(r.start)}–{formatTime(r.end)}</span><Badge tone={r.status === 'CONFIRMED' ? 'ok' : 'warn'}>{r.status === 'CONFIRMED' ? 'Confirmed' : 'Pending request'}</Badge></li>)}</ul></Dialog>
    </div>
  )
}

export function AdminEvents() {
  const { user, db } = useAuth(); const toast = useToast()
  const [tab, setTab] = useState<'ready' | 'published' | 'cancel' | 'archive'>('ready')
  const [cancel, setCancel] = useState<string | null>(null); const [reason, setReason] = useState('')
  if (!user) return null
  const ready = db.requests.filter((r) => r.status === 'APPROVED' && wantsPublicPost(r.form))
  const published = db.events.filter((e) => e.published)
  const cancels = db.requests.filter((r) => r.cancelRequested)
  const archive = [...db.events.filter((e) => !e.published), ...[]]
  const missing = (r: typeof ready[number]) => [!r.form.publicTitle && 'title', !r.form.publicDescription && 'description', !r.form.publicCategory && 'category', !r.form.poster && 'poster'].filter(Boolean).join(', ')
  return (
    <div><PageHeader title="Event and merchandise management" subtitle="Review public content and manage approved listings." />
      <Tabs label="Event lists" value={tab} onChange={setTab} items={[{ id: 'ready', label: 'Approved · ready to publish', count: ready.length }, { id: 'published', label: 'Published', count: published.length }, { id: 'cancel', label: 'Cancellations', count: cancels.length }, { id: 'archive', label: 'Archived / unpublished', count: archive.length }]} />
      <div className="mt-6">
        {tab === 'ready' && <DataTable caption="Ready to publish" rows={ready} rowKey={(r) => r.id} empty={<EmptyState icon="CircleCheck" title="Nothing waiting" body="Events appear here after the Director’s final approval." />} cols={[
          { key: 'e', header: 'Event', primary: true, render: (r) => <div className="flex items-center gap-3">{r.form.poster ? <img src={r.form.poster.dataUrl} alt="" className="size-12 rounded bg-bg-2 object-contain" /> : <span className="grid size-12 place-items-center rounded bg-bg-2 text-[10px] text-ink-2">No poster</span>}<div><b>{r.form.publicTitle || r.form.title}</b><span className="block text-xs text-ink-2">{r.id}</span></div></div> },
          { key: 'd', header: 'Date', render: (r) => formatDate(r.form.date, { short: true }) }, { key: 'v', header: 'Reservation', render: (r) => <Badge tone={r.reservation === 'CONFIRMED' ? 'ok' : 'neutral'}>{r.reservation.toLowerCase()}</Badge> },
          { key: 'c', header: 'Public content', render: (r) => missing(r) ? <Badge tone="err">Missing: {missing(r)}</Badge> : <Badge tone="ok">Complete</Badge> },
          { key: 'a', header: 'Publication', render: (r) => r.publication === 'UNPUBLISHED_BY_ADMIN' ? 'Unpublished by admin' : 'Awaiting society representative' }]} />}
        {tab === 'published' && <DataTable caption="Published" rows={published} rowKey={(e) => e.id} cols={[
          { key: 'e', header: 'Event', primary: true, render: (e) => <div className="flex items-center gap-3"><img src={e.poster} alt="" className="size-12 rounded bg-bg-2 object-contain" /><div><b>{e.title}</b><span className="block text-xs text-ink-2">{e.organizerName}</span></div></div> },
          { key: 'd', header: 'Date', render: (e) => (e.date ? formatDate(e.date, { short: true }) : 'TBC') }, { key: 'k', header: 'Source', render: (e) => (e.requestId ? 'Workflow' : <Badge>Demo</Badge>) },
          { key: 'a', header: '', render: (e) => <div className="flex gap-1.5"><LinkButton to={e.merchandise ? '/shop' : `/events/${e.id}`} size="sm" variant="light">View</LinkButton><Button size="sm" variant="light" onClick={() => run(toast, () => api.events.unpublish(user.id, e.id), 'Listing unpublished.')}>Unpublish</Button>{e.requestId && <Button size="sm" variant="ghost" onClick={() => setCancel(e.requestId!)}>Cancel listing</Button>}</div> }]} />}
        {tab === 'cancel' && <DataTable caption="Cancellation requests" rows={cancels} rowKey={(r) => r.id} empty={<EmptyState icon="Inbox" title="No cancellation requests" />} cols={[{ key: 'e', header: 'Event', primary: true, render: (r) => r.form.title }, { key: 's', header: 'Society', render: (r) => db.societies.find((s) => s.id === r.societyId)?.name }, { key: 'a', header: '', render: (r) => <Button size="sm" variant="danger" onClick={() => setCancel(r.id)}>Process cancellation</Button> }]} />}
        {tab === 'archive' && <DataTable caption="Archived" rows={archive} rowKey={(e) => e.id} empty={<EmptyState icon="Inbox" title="No unpublished events" />} cols={[{ key: 'e', header: 'Event', primary: true, render: (e) => e.title }, { key: 'd', header: 'Date', render: (e) => (e.date ? formatDate(e.date, { short: true }) : 'TBC') }, { key: 'a', header: '', render: (e) => !e.requestId ? <Button size="sm" variant="light" onClick={() => run(toast, () => api.events.republishSeed(user.id, e.id), 'Event republished.')}>Republish</Button> : <span className="text-xs text-ink-2">Unpublished by admin</span> }]} />}
      </div>
      <Dialog open={!!cancel} onClose={() => setCancel(null)} title="Cancel this event?" footer={<><Button variant="ghost" onClick={() => setCancel(null)}>Keep event</Button><Button variant="danger" disabled={!reason.trim()} onClick={() => run(toast, async () => { await api.events.cancel(user.id, cancel!, reason); setCancel(null); setReason('') }, 'Event cancelled and society notified.')}>Cancel event</Button></>}>
        <p className="mb-3 text-sm text-ink-2">The event is unpublished, the venue reservation released and the society notified.</p><TextArea label="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} /></Dialog>
    </div>
  )
}

export function AdminCategories() {
  const { db } = useAuth(); const toast = useToast(); const [name, setName] = useState('')
  return (
    <div className="max-w-2xl"><PageHeader title="Event categories" subtitle="Categories available for public listings." />
      <ul className="divide-y divide-line rounded-lg border border-line bg-white">{db.categories.map((c) => { const used = db.events.filter((e) => e.category === c.id).length; return <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm"><span>{c.label} <span className="text-ink-2">· {used} event{used === 1 ? '' : 's'}</span></span><button aria-label={`Remove ${c.label}`} disabled={used > 0} title={used ? 'In use' : 'Remove'} onClick={() => run(toast, () => api.admin.saveCategories(db.categories.filter((x) => x.id !== c.id)), 'Category removed.')} className="grid size-8 place-items-center rounded-full hover:bg-bg-2 disabled:opacity-30"><Trash2 className="size-4" /></button></li> })}</ul>
      <form className="mt-4 flex gap-3" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; run(toast, () => api.admin.saveCategories([...db.categories, { id: name.trim(), label: name.trim(), icon: 'Tag' }]), 'Category added.'); setName('') }}><div className="flex-1"><TextField label="New category" value={name} onChange={(e) => setName(e.target.value)} /></div><Button type="submit" className="mt-[26px]" variant="maroon"><Plus className="size-4" />Add</Button></form></div>
  )
}

export function AdminAudit() {
  const { db } = useAuth(); const [q, setQ] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('')
  const rows = useMemo(() => db.audit.filter((a) => (!q || `${a.actor} ${a.action} ${a.target}`.toLowerCase().includes(q.toLowerCase())) && (!from || a.at.slice(0, 10) >= from) && (!to || a.at.slice(0, 10) <= to)), [db, q, from, to])
  return (
    <div><PageHeader title="Audit logs" subtitle="Every significant action, newest first." actions={<Button variant="light" onClick={() => downloadCsv('audit-log.csv', [['Time', 'Actor', 'Action', 'Target'], ...rows.map((a) => [a.at, a.actor, a.action, a.target])])}><Download className="size-4" />Export CSV</Button>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_auto_auto]"><input aria-label="Search audit log" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search actor, action or target" className="h-11 rounded-md border border-line bg-white px-4 text-sm" /><input aria-label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-11 rounded-md border border-line bg-white px-3 text-sm" /><input aria-label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-11 rounded-md border border-line bg-white px-3 text-sm" /></div>
      <DataTable caption="Audit log" rows={rows} rowKey={(a) => a.id} empty={<EmptyState icon="Inbox" title="No matching entries" />} cols={[{ key: 't', header: 'Time', render: (a) => formatDateTime(a.at) }, { key: 'a', header: 'Actor', primary: true, render: (a) => a.actor }, { key: 'x', header: 'Action', render: (a) => a.action }, { key: 'g', header: 'Target', render: (a) => a.target }]} /></div>
  )
}

export function AdminSettings() {
  const { db, user } = useAuth(); const toast = useToast()
  const [commission, setCommission] = useState(db.paymentSettings?.commissionRate ?? 0)
  const [account, setAccount] = useState(db.paymentSettings?.adminAccount ?? '')
  const [lead, setLead] = useState(db.workflow.minLeadDays)
  return (
    <div className="max-w-2xl"><PageHeader title="System settings" subtitle="Platform-wide configuration." />
      <Card title="Submission rules"><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(toast, () => api.admin.saveWorkflow({ ...db.workflow, minLeadDays: lead }), 'Settings saved.') }}><TextField label="Minimum days between submission and event" type="number" min={0} value={lead} onChange={(e) => setLead(Number(e.target.value))} hint="Placeholder policy value — confirm with the university." /><Button type="submit" variant="maroon">Save</Button></form></Card>
      <Card title="Representative positions" className="mt-6"><p className="text-sm text-ink-2">{db.positions.join(' · ')} — each society has up to three active representatives.</p></Card>
      <Card title="Demo payment settings" className="mt-6">
        <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault()
          if (user) void run(toast, () => api.admin.savePaymentSettings(user.id, { adminAccount: account, commissionRate: commission }), 'Demo payment settings saved.')
        }}>
          <TextField label="Admin commission (%)" type="number" min={0} max={100} value={commission} onChange={(event) => setCommission(Number(event.target.value))} />
          <TextField label="Demo admin payout account reference" value={account} onChange={(event) => setAccount(event.target.value)} hint="Use a fictional reference. Applies to newly published listings." />
          <Button type="submit">Save payment settings</Button>
        </form>
      </Card>
      <Card title="Demo email outbox" className="mt-6">
        <p className="mb-4 text-sm text-ink-2">Preview messages generated in this browser.</p>
        {db.emailOutbox?.length ? <ul className="divide-y divide-line">{db.emailOutbox.map((message) => <li key={message.id} className="py-3">
          <details><summary className="cursor-pointer font-medium">{message.subject}</summary><p className="mt-2 break-all text-sm text-ink-2">To {message.to} · {formatDateTime(message.at)}</p><p className="mt-2 text-sm">{message.body}</p></details>
        </li>)}</ul> : <p className="text-sm text-ink-2">No demo emails yet.</p>}
      </Card>
      <Card title="Time zone" className="mt-6"><p className="text-sm text-ink-2">All “today” logic uses Asia/Colombo.</p></Card>
    </div>
  )
}

