import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, MessageSquareWarning, ShieldCheck, ThumbsUp, XCircle, AlertTriangle } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { api, venueState } from '@/services/api'
import { correctionReviewer, isAssignedTo, wantsPublicPost } from '@/utils/workflow'
import { Button, Card, Dialog, EmptyState, LinkButton, Notice, StatusBadge, TextArea } from '@/components/common/ui'
import { ApplicationTabs } from './RequestSummary'
import { Timeline } from './Timeline'
import { useToast } from '@/components/common/misc'
import { formatDate, formatDateTime } from '@/utils/date'

type Decision = 'APPROVE' | 'REJECT' | 'CHANGES'

/** Shared review screen for officers and the Director. */
export function ReviewWorkspace({ backTo }: { backTo: string }) {
  const { id } = useParams()
  const { user, db } = useAuth()
  const toast = useToast()
  const [dec, setDec] = useState<Decision | null>(null)
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const req = db.requests.find((r) => r.id === id)
  if (!user) return null
  if (!req || req.status === 'DRAFT') return <EmptyState icon="" title="Application not found" action={<LinkButton to={backTo}>Back</LinkButton>} />
  const society = db.societies.find((s) => s.id === req.societyId)
  const assigned = isAssignedTo(user, req, society)
  if (user.officerRole === 'ASSISTANT_ADVISOR' && !assigned && req.stages.some((stage) => {
    const reviewer = correctionReviewer(stage)
    return reviewer && reviewer !== user.id
  })) return <EmptyState icon="" title="Application not found" action={<LinkButton to={backTo}>Back</LinkButton>} />
  const isDirector = user.role === 'director'
  const stage = req.stages[req.currentStage]
  const outstanding = req.stages.filter((s) => s.applicable && s.roleId !== 'DIRECTOR' && s.status !== 'RECOMMENDED')
  const venue = db.venues.find((v) => v.id === req.form.venueId)
  const vs = venue?.managed ? venueState(db, venue.id, req.form.date, req.form.start, req.form.end, req.id) : null
  const canApprove = assigned && (!isDirector || (outstanding.length === 0 && !(vs && ['CONFIRMED', 'MAINTENANCE', 'UNAVAILABLE'].includes(vs.state))))

  const submit = async () => {
    if (dec !== 'APPROVE' && !comment.trim()) { setErr('A comment is required.'); return }
    setBusy(true); setErr('')
    try { await api.requests.decide(user.id, req.id, dec!, comment); toast(dec === 'APPROVE' ? (isDirector ? 'Final approval recorded.' : 'Recommendation recorded — forwarded to the next stage.') : dec === 'REJECT' ? 'Request rejected.' : 'Returned to the society for corrections.'); setDec(null); setComment('') }
    catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }
  const labels = { APPROVE: isDirector ? 'Final approve' : 'Recommend / approve stage', REJECT: isDirector ? 'Final reject' : 'Reject request', CHANGES: isDirector ? 'Return for corrections' : 'Request corrections' }

  return (
    <div>
      <Link to={backTo} className="inline-flex items-center gap-2 text-sm text-ink-2 hover:text-ink"><ArrowLeft className="size-4" />Back</Link>
      <div className="mb-8 mt-4 flex flex-wrap items-start justify-between gap-4">
        <div><p className="eyebrow">{req.id} · Version {req.version}</p><h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">{req.form.title}</h1>
          <p className="mt-2 text-ink-2">{society?.name} · {req.form.faculty || society?.faculty} · {req.form.merchandise ? 'Merchandise' : formatDate(req.form.date)}</p></div>
        <div className="flex items-center gap-2"><StatusBadge status={req.status} /></div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {isDirector && <Card title="Validation summary">
            <ul className="space-y-2 text-sm">
              {req.stages.filter((s) => s.applicable && s.roleId !== 'DIRECTOR').map((s) => <li key={s.id} className="flex items-center gap-2">{s.status === 'RECOMMENDED' ? <CheckCircle2 className="size-4 text-ok" /> : <AlertTriangle className="size-4 text-warn" />}{s.label}: <b>{s.status === 'RECOMMENDED' ? 'Recommended' : 'Outstanding'}</b></li>)}
              <li className="flex items-center gap-2">{vs ? (vs.state === 'AVAILABLE' || vs.state === 'PENDING' ? <CheckCircle2 className="size-4 text-ok" /> : <AlertTriangle className="size-4 text-err" />) : <ShieldCheck className="size-4 text-ink-2" />}Venue: <b>{vs ? ({ AVAILABLE: 'Available for final reservation', PENDING: 'Available (own pending request)', CONFIRMED: 'Conflict with a confirmed reservation', MAINTENANCE: 'Under maintenance', UNAVAILABLE: 'Unavailable' } as const)[vs.state] : 'External venue — not checked'}</b></li>
              {wantsPublicPost(req.form) && <li className="flex items-center gap-2">{req.form.poster ? <CheckCircle2 className="size-4 text-ok" /> : <AlertTriangle className="size-4 text-warn" />}Public listing: <b>{req.form.poster && req.form.publicDescription ? 'Complete (poster + description)' : 'Incomplete — cannot be published until completed'}</b></li>}
            </ul></Card>}
          <ApplicationTabs req={req} societyName={society?.name} />
        </div>

        <aside className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <Card title="Your decision">
            {assigned ? (<div className="space-y-3">
              <p className="text-sm text-ink-2">This application is assigned to you as <b className="text-ink">{stage?.label}</b>.</p>
              {isDirector && !canApprove && <Notice tone="warn" title="Final approval disabled">{outstanding.length ? `Outstanding stages: ${outstanding.map((o) => o.label).join(', ')}.` : 'The venue is no longer available for the requested slot.'}</Notice>}
              <Button variant="primary" className="w-full" disabled={!canApprove} onClick={() => { setDec('APPROVE'); setErr('') }}><ThumbsUp className="size-4" />{labels.APPROVE}</Button>
              <Button variant="light" className="w-full" onClick={() => { setDec('CHANGES'); setErr('') }}><MessageSquareWarning className="size-4" />{labels.CHANGES}</Button>
              <Button variant="danger" className="w-full" onClick={() => { setDec('REJECT'); setErr('') }}><XCircle className="size-4" />{labels.REJECT}</Button>
            </div>) : (
              <Notice tone="info">{req.status === 'UNDER_REVIEW' || req.status === 'SUBMITTED' ? `Currently with ${stage?.label}. You can’t decide on applications that aren’t assigned to you.` : `No decision is pending. Status: ${req.status.toLowerCase().replace('_', ' ')}.`}</Notice>)}
          </Card>
          <Card title="Approval progress"><Timeline req={req} /></Card>
          <Card title="Application history"><ul className="space-y-3 text-sm">{[...req.history].reverse().map((h, i) => <li key={i}><p>{h.action}</p><p className="text-xs text-ink-2">{h.actor} · {formatDateTime(h.at)} · v{h.version}</p></li>)}</ul></Card>
        </aside>
      </div>

      <Dialog open={!!dec} onClose={() => !busy && setDec(null)} title={dec ? `Confirm: ${labels[dec]}` : ''}
        footer={<><Button variant="ghost" onClick={() => setDec(null)} disabled={busy}>Cancel</Button><Button variant={dec === 'REJECT' ? 'danger' : 'maroon'} onClick={submit} loading={busy}>Confirm decision</Button></>}>
        <p className="mb-4 text-sm text-ink-2">{dec === 'APPROVE' ? (isDirector ? 'Final approval confirms the venue reservation and notifies the society.' : 'The application moves to the next applicable stage.') : dec === 'REJECT' ? 'Rejecting stops the workflow. The society is notified with your comment.' : 'The application returns to the society. Decisions already made stay valid unless the society changes material details.'}</p>
        <TextArea label={dec === 'APPROVE' ? 'Comment (optional)' : 'Comment (required)'} required={dec !== 'APPROVE'} value={comment} onChange={(e) => setComment(e.target.value)} hint="Visible to the applicant." />
        {err && <p role="alert" className="mt-2 text-sm text-err">{err}</p>}
      </Dialog>
    </div>
  )
}

