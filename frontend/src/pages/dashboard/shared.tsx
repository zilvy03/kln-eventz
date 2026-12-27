import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services/api'
import { Badge, Button, Card, EmptyState, PageHeader, Tabs, TextField, Notice } from '@/components/common/ui'
import { formatDate, formatDateTime, relativeTime } from '@/utils/date'
import { cn } from '@/utils/cn'
import type { EventRequest, DB } from '@/types'
import { useToast } from '@/components/common/misc'

export function NotificationsPage() {
  const { user, db } = useAuth()
  const toast = useToast()
  const showWriteError = (error: Error) => toast(error.message, 'err')
  const nav = useNavigate()
  const [tab, setTab] = useState<'all' | 'unread'>('all')
  if (!user) return null
  const mine = db.notifications.filter((n) => n.userId === user.id)
  const list = tab === 'unread' ? mine.filter((n) => !n.read) : mine
  return (
    <div>
      <PageHeader title="Notifications" subtitle="Your notification history, newest first." actions={<Button variant="light" onClick={() => api.notifications.readAll(user.id).catch(showWriteError)} disabled={!mine.some((n) => !n.read)}><CheckCheck className="size-4" />Mark all as read</Button>} />
      <Tabs label="Filter" value={tab} onChange={setTab} items={[{ id: 'all', label: 'All', count: mine.length }, { id: 'unread', label: 'Unread', count: mine.filter((n) => !n.read).length }]} />
      <div className="mt-6">
        {list.length ? <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">{list.map((n) => (
          <li key={n.id} className={cn('flex items-start gap-4 p-4', !n.read && 'bg-[#faf5f6]')}>
            <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-bg-2"><Bell className="size-4" /></span>
            <div className="min-w-0 flex-1"><p className="font-medium">{n.title} {!n.read && <Badge tone="maroon" className="ml-1">New</Badge>}</p><p className="text-sm text-ink-2">{n.body}</p><p className="mt-1 text-xs text-ink-2/80">{relativeTime(n.at)} · {formatDateTime(n.at)}</p></div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
              {n.link && <Button size="sm" variant="light" onClick={() => { void api.notifications.read(n.id).catch(showWriteError); nav(n.link!) }}>Open</Button>}
              {!n.read && <Button size="sm" variant="ghost" onClick={() => api.notifications.read(n.id).catch(showWriteError)}>Mark read</Button>}
            </div>
          </li>))}</ul> : <EmptyState icon="Inbox" title={tab === 'unread' ? 'You’re all caught up' : 'No notifications yet'} body="New activity on your applications will appear here." />}
      </div>
    </div>
  )
}

export function ProfilePage() {
  const { user, society } = useAuth()
  const toast = useToast()
  if (!user) return null
  return (
    <div className="max-w-2xl">
      <PageHeader title="Profile" subtitle="Your account details. Roles are assigned by the university and can’t be changed here." />
      <Card><dl className="divide-y divide-line text-sm">{[['Name', user.name], ['Email', user.email], ['Role', user.officerRole ? user.officerRole.replace(/_/g, ' ').toLowerCase() : user.role], ['Faculty', user.faculty ?? '—'], ['Society', society?.name ?? '—'], ['Status', user.status]].map(([k, v]) => <div key={k} className="grid grid-cols-[120px_1fr] gap-4 py-3"><dt className="text-ink-2">{k}</dt><dd className="capitalize">{v}</dd></div>)}</dl></Card>
      <div className="mt-6"><Button variant="light" onClick={() => toast('Profile edits are handled by the administrator in this prototype.')}>Request profile change</Button></div>
    </div>
  )
}

export function SettingsPage() {
  const [email, setEmail] = useState(true)
  const [digest, setDigest] = useState(false)
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" subtitle="Account and notification preferences." />
      <Card title="Notifications"><div className="space-y-4">
        <label className="flex items-center justify-between gap-4 text-sm"><span>Email me when an application needs my attention</span><input type="checkbox" className="size-5 accent-maroon" checked={email} onChange={(e) => setEmail(e.target.checked)} /></label>
        <label className="flex items-center justify-between gap-4 text-sm"><span>Weekly summary email</span><input type="checkbox" className="size-5 accent-maroon" checked={digest} onChange={(e) => setDigest(e.target.checked)} /></label></div></Card>
      <ChangePasswordCard />
    </div>
  )
}

export function ChangePasswordCard() {
  const { user } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  if (!user) return null
  return <Card title="Change password" className="mt-6">
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault()
      const form = event.currentTarget
      const data = new FormData(form)
      setBusy(true)
      try {
        await api.auth.changePassword(user.id, String(data.get('current')), String(data.get('next')))
        form.reset()
        toast('Demo password updated.')
      } catch (error) { toast((error as Error).message, 'err') }
      finally { setBusy(false) }
    }}>
      <Notice>Use a fictional password for this browser demo.</Notice>
      <TextField name="current" label="Current password" type="password" autoComplete="current-password" />
      <TextField name="next" label="New password" type="password" autoComplete="new-password" />
      <Button type="submit" loading={busy}>Update password</Button>
    </form>
  </Card>
}

export function downloadPermissionRecord(r: EventRequest, db: DB) {
  const soc = db.societies.find((s) => s.id === r.societyId)
  const f = r.form
  const venue = db.venues.find((v) => v.id === f.venueId)
  const esc = (s: string | number) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!))
  const html = `<!doctype html><meta charset="utf-8"><title>Permission record ${r.id}</title><style>body{font:15px/1.5 Inter,Arial,sans-serif;max-width:760px;margin:40px auto;color:#202020}h1{font-size:26px}td,th{padding:6px 10px;border-bottom:1px solid #dad8d2;text-align:left;vertical-align:top}th{width:200px;color:#6b6b65;font-weight:500}.b{border:2px solid #711c32;padding:8px 14px;display:inline-block;color:#711c32;font-weight:700}</style>
<p class="b">DEMONSTRATION RECORD — NOT AN OFFICIAL UNIVERSITY DOCUMENT</p><h1>Event permission record — ${esc(r.id)}</h1>
<table><tr><th>Society</th><td>${esc(soc?.name ?? '')}</td></tr><tr><th>Event</th><td>${esc(f.title)}</td></tr><tr><th>Date</th><td>${esc(formatDate(f.date))} ${esc(f.start)}–${esc(f.end)}</td></tr><tr><th>Venue</th><td>${esc(venue?.name ?? '')}</td></tr><tr><th>Status</th><td>${esc(r.status)}</td></tr><tr><th>Final approval</th><td>${esc(r.finalApprovedAt ? formatDateTime(r.finalApprovedAt) : '—')}</td></tr></table>
<h2>Approval history</h2><table>${r.stages.filter((s) => s.applicable).map((s) => `<tr><th>${esc(s.label)}</th><td>${esc(s.status)} ${s.decidedAt ? '· ' + esc(formatDateTime(s.decidedAt)) + ' · ' + esc(s.decidedByName ?? '') : ''}${s.comment ? '<br><i>' + esc(s.comment) + '</i>' : ''}</td></tr>`).join('')}</table>`
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
  const a = document.createElement('a'); a.href = url; a.download = `permission-record-${r.id}.html`; a.click(); URL.revokeObjectURL(url)
}

