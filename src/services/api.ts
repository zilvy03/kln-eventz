/**
 * MOCK API — simulates the Spring Boot REST layer against the local demo store.
 * IMPORTANT: every rule enforced here (assignment checks, stage order, publication gating,
 * role scoping) MUST be re-enforced server-side. Frontend checks are not security.
 */
import type {
  DB, EventRequest, OfficerRoleId, PublicEvent, RequestForm, Society, User, Venue, WorkflowTemplate, Reservation,
} from '@/types'
import { getDB, mutate, setSession } from './store'
import { buildStages, isAssignedTo, isMaterialChange, materialSnapshot, nextWaitingIndex } from '@/utils/workflow'
import { diffDays, nowIso, timesOverlap, todayColombo, formatDate } from '@/utils/date'
import { uid } from '@/utils/cn'

export class ApiError extends Error {}
const delay = (ms = 220) => new Promise((r) => setTimeout(r, ms))
async function run<T>(fn: () => T, ms?: number): Promise<T> { await delay(ms); return fn() }

/* ----------------------------- helpers ----------------------------- */
const note = (d: DB, userIds: string[], kind: string, title: string, body: string, link?: string) => {
  userIds.forEach((userId) => d.notifications.unshift({ id: uid('n'), userId, kind, title, body, link, at: nowIso(), read: false }))
}
const audit = (d: DB, actor: string, action: string, target: string) => d.audit.unshift({ id: uid('a'), at: nowIso(), actor, action, target })
const adminIds = (d: DB) => d.users.filter((u) => u.role === 'admin').map((u) => u.id)
const societyUserIds = (d: DB, societyId: string) => d.users.filter((u) => u.societyId === societyId && u.status === 'active').map((u) => u.id)
function officersFor(d: DB, roleId: OfficerRoleId, req: EventRequest) {
  const soc = d.societies.find((s) => s.id === req.societyId)
  return d.users.filter((u) => (roleId === 'DIRECTOR' ? u.role === 'director' : u.officerRole === roleId && (roleId !== 'FACULTY_DEAN' || u.faculty === soc?.faculty)) && u.status === 'active').map((u) => u.id)
}
const getUser = (d: DB, id: string) => { const u = d.users.find((x) => x.id === id); if (!u) throw new ApiError('Unknown user'); return u }
function getReq(d: DB, id: string) { const r = d.requests.find((x) => x.id === id); if (!r) throw new ApiError('Request not found'); return r }
function assertSocietyAccess(d: DB, user: User, req: EventRequest) {
  if (user.role !== 'society' || user.societyId !== req.societyId) throw new ApiError('You do not have access to this society’s applications.')
}

/* ------------------------- venue availability ------------------------ */
export type DayState = 'AVAILABLE' | 'PENDING' | 'CONFIRMED' | 'UNAVAILABLE' | 'MAINTENANCE'
export function venueState(d: DB, venueId: string, date: string, start?: string, end?: string, excludeReq?: string): { state: DayState; conflicts: Reservation[]; note?: string } {
  const v = d.venues.find((x) => x.id === venueId)
  if (!v) return { state: 'AVAILABLE', conflicts: [] }
  const block = v.blockedDates.find((b) => b.date === date)
  if (block) return { state: block.reason, conflicts: [], note: block.note }
  const s = start ?? '00:00', e = end ?? '23:59'
  const conflicts = d.reservations.filter((r) => r.venueId === venueId && r.date === date && r.requestId !== excludeReq && timesOverlap(s, e, r.start, r.end))
  if (conflicts.some((c) => c.status === 'CONFIRMED')) return { state: 'CONFIRMED', conflicts }
  if (conflicts.length) return { state: 'PENDING', conflicts }
  return { state: 'AVAILABLE', conflicts }
}

export function validateRequest(d: DB, form: RequestForm, excludeId?: string): string[] {
  const errs: string[] = []
  const tpl = d.workflow
  const venue = d.venues.find((v) => v.id === form.venueId)
  if (!form.title) errs.push('Event title is required.')
  if (!form.date) errs.push('Event date is required.')
  else {
    const lead = diffDays(todayColombo(), form.date)
    if (lead < 0) errs.push('Event date cannot be in the past.')
    else if (lead < tpl.minLeadDays) errs.push(`Applications must be submitted at least ${tpl.minLeadDays} days before the event (configurable — confirm with the university).`)
  }
  if (form.start && form.end && form.end <= form.start) errs.push('End time must be after the start time.')
  if (venue?.managed && form.date) {
    const s = venueState(d, venue.id, form.date, form.start, form.end, excludeId)
    if (s.state === 'CONFIRMED') errs.push(`${venue.name} already has a confirmed reservation overlapping this time.`)
    if (s.state === 'MAINTENANCE' || s.state === 'UNAVAILABLE') errs.push(`${venue.name} is unavailable on this date${s.note ? ` (${s.note})` : ''}.`)
  }
  if (!form.declaration) errs.push('The declaration must be accepted.')
  if (!form.documents.length) errs.push('Attach at least one supporting document.')
  return errs
}

/* ------------------------------ the API ------------------------------ */
export const api = {
  auth: {
    login: (email: string, password: string) => run(() => {
      const d = getDB()
      const u = d.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
      // DEMO ONLY: accepts the fixed demo password. Real authentication is JWT-based on the backend.
      if (!u || password !== 'demo') throw new ApiError('Invalid credentials. (Demo password is “demo”.)')
      if (u.status === 'pending') throw new ApiError('Your account is not activated yet. Use the activation link sent to your university email.')
      if (u.status === 'suspended') throw new ApiError('This account is deactivated.')
      if (u.societyId && d.societies.find((s) => s.id === u.societyId)?.status !== 'VERIFIED') throw new ApiError('Your society is not verified or has been deactivated.')
      setSession(u.id)
      return u
    }, 500),
    switchTo: (id: string) => setSession(id), // dev tools only
    logout: () => setSession(null),
    activate: (userId: string) => run(() => mutate((d) => {
      const u = getUser(d, userId); u.status = 'active'; audit(d, u.name, 'Activated account', u.email); return u
    })),
  },

  societies: {
    register: (p: { society: Omit<Society, 'id' | 'status' | 'representatives' | 'logoText' | 'coverTone' | 'social' | 'submittedAt'>; reps: Society['representatives']; }) => run(() => mutate((d) => {
      const id = `soc_${uid('x')}`
      const initials = p.society.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'S'
      d.societies.push({ ...p.society, id, status: 'PENDING', logoText: initials, coverTone: '#711C32', social: [], submittedAt: nowIso(), representatives: p.reps.map((r) => ({ ...r, id: uid('rep'), status: 'PENDING' })) })
      note(d, adminIds(d), 'REGISTRATION', 'Society registration submitted', `${p.society.name} is awaiting verification.`, '/dashboard/admin/societies')
      audit(d, p.society.email, 'Submitted society registration', p.society.name)
      return id
    }), 600),
    review: (adminId: string, id: string, action: 'approve' | 'reject' | 'info' | 'activate' | 'deactivate', msg?: string) => run(() => mutate((d) => {
      if (getUser(d, adminId).role !== 'admin') throw new ApiError('Administrator access required.')
      const s = d.societies.find((x) => x.id === id); if (!s) throw new ApiError('Society not found')
      if ((action === 'reject' || action === 'info') && !msg?.trim()) throw new ApiError('A message to the applicant is required.')
      s.adminNote = msg
      if (action === 'approve' || action === 'activate') {
        s.status = 'VERIFIED'
        s.representatives.forEach((r) => {
          r.status = 'VERIFIED'
          if (!r.userId) {
            const userId = uid('u'); r.userId = userId
            d.users.push({ id: userId, name: r.fullName, email: r.email, role: 'society', societyId: s.id, position: r.position, status: 'pending' })
          }
        })
      }
      if (action === 'reject') { s.status = 'REJECTED'; s.representatives.forEach((r) => (r.status = 'REJECTED')) }
      if (action === 'info') s.status = 'INFO_REQUESTED'
      if (action === 'deactivate') { s.status = 'INACTIVE' }
      audit(d, 'Administrator', `Society ${action}`, s.name)
      return s
    })),
    verifyRep: (adminId: string, socId: string, repId: string, action: 'verify' | 'reject') => run(() => mutate((d) => {
      if (getUser(d, adminId).role !== 'admin') throw new ApiError('Administrator access required.')
      const s = d.societies.find((x) => x.id === socId)!; const r = s.representatives.find((x) => x.id === repId)!
      r.status = action === 'verify' ? 'VERIFIED' : 'REJECTED'
      if (action === 'verify' && !r.userId) { const userId = uid('u'); r.userId = userId; d.users.push({ id: userId, name: r.fullName, email: r.email, role: 'society', societyId: s.id, position: r.position, status: 'pending' }) }
      audit(d, 'Administrator', `Representative ${action}`, `${r.fullName} · ${s.name}`)
    })),
    requestReplacement: (userId: string, repId: string, reason: string) => run(() => mutate((d) => {
      const u = getUser(d, userId); const s = d.societies.find((x) => x.id === u.societyId)!
      const r = s.representatives.find((x) => x.id === repId); if (!r) throw new ApiError('Representative not found')
      r.status = 'REPLACEMENT_REQUESTED'
      note(d, adminIds(d), 'REPLACEMENT', 'Representative replacement requested', `${s.name}: ${r.fullName} — ${reason}`, '/dashboard/admin/representatives')
      audit(d, u.name, 'Requested representative replacement', r.fullName)
    })),
    resolveReplacement: (adminId: string, socId: string, repId: string, accept: boolean, replacement?: { fullName: string; regNo: string; email: string; phone: string }) => run(() => mutate((d) => {
      if (getUser(d, adminId).role !== 'admin') throw new ApiError('Administrator access required.')
      const s = d.societies.find((x) => x.id === socId)!; const r = s.representatives.find((x) => x.id === repId)!
      if (!accept) { r.status = 'VERIFIED'; return }
      if (!replacement?.fullName || !replacement.email) throw new ApiError('Replacement details are required.')
      if (r.userId) { const u = d.users.find((x) => x.id === r.userId); if (u) u.status = 'suspended' }
      Object.assign(r, replacement, { status: 'VERIFIED' as const, userId: undefined })
      const userId = uid('u'); r.userId = userId
      d.users.push({ id: userId, name: r.fullName, email: r.email, role: 'society', societyId: s.id, position: r.position, status: 'pending' })
      audit(d, 'Administrator', 'Replaced representative', `${r.fullName} · ${s.name}`)
    })),
    updateProfile: (userId: string, patch: Partial<Pick<Society, 'description' | 'contact'>>) => run(() => mutate((d) => {
      const u = getUser(d, userId); const s = d.societies.find((x) => x.id === u.societyId)!; Object.assign(s, patch); audit(d, u.name, 'Updated society profile', s.name)
    })),
  },

  requests: {
    saveDraft: (userId: string, id: string | null, form: RequestForm) => run(() => mutate((d) => {
      const u = getUser(d, userId)
      if (u.role !== 'society' || !u.societyId) throw new ApiError('Only society representatives can create requests.')
      if (d.societies.find((s) => s.id === u.societyId)?.status !== 'VERIFIED') throw new ApiError('Your society is not verified.')
      if (id) {
        const r = getReq(d, id); assertSocietyAccess(d, u, r)
        if (r.status !== 'DRAFT' && r.status !== 'CHANGES_REQUESTED') throw new ApiError('Only drafts or returned applications can be edited.')
        r.form = form; r.updatedAt = nowIso(); r.history.push({ at: nowIso(), actor: u.name, action: 'Saved changes', version: r.version }); return r.id
      }
      const n = Math.max(0, ...d.requests.map((r) => Number(r.id.split('-').pop()))) + 1
      const rid = `REQ-2026-${String(n).padStart(4, '0')}`
      d.requests.unshift({ id: rid, societyId: u.societyId, createdBy: u.id, version: 1, status: 'DRAFT', form, stages: [], currentStage: -1, reservation: 'NONE', publication: 'UNPUBLISHED', updatedAt: nowIso(), history: [{ at: nowIso(), actor: u.name, action: 'Created draft', version: 1 }] })
      return rid
    }), 300),

    submit: (userId: string, id: string) => run(() => mutate((d) => {
      const u = getUser(d, userId); const r = getReq(d, id); assertSocietyAccess(d, u, r)
      if (r.status !== 'DRAFT' && r.status !== 'CHANGES_REQUESTED') throw new ApiError('This application has already been submitted.') // duplicate-submission guard
      const errs = validateRequest(d, r.form, r.id); if (errs.length) throw new ApiError(errs.join(' '))
      const venue = d.venues.find((v) => v.id === r.form.venueId); const society = d.societies.find((s) => s.id === r.societyId)
      const resubmit = r.status === 'CHANGES_REQUESTED'
      if (resubmit) r.version += 1
      if (!resubmit || isMaterialChange(r.lastSubmittedForm, r.form)) {
        r.stages = buildStages(d.workflow, r.form, venue, society, r.version)
        r.currentStage = r.stages.findIndex((s) => s.applicable && s.status === 'PENDING')
        if (resubmit) r.history.push({ at: nowIso(), actor: 'system', action: 'Material change detected — all approval stages restarted', version: r.version })
      } else {
        const i = r.correctionFromStage ?? r.stages.findIndex((s) => s.status === 'CHANGES_REQUESTED')
        r.stages[i].status = 'PENDING'; r.stages[i].comment = r.stages[i].comment; r.currentStage = i
      }
      r.status = 'SUBMITTED'; r.submittedAt = r.submittedAt ?? nowIso(); r.updatedAt = nowIso(); r.lastSubmittedForm = materialSnapshot(r.form); r.correctionFromStage = undefined
      r.history.push({ at: nowIso(), actor: u.name, action: resubmit ? 'Resubmitted after corrections' : 'Submitted application', version: r.version })
      if (venue?.managed) {
        d.reservations = d.reservations.filter((x) => x.requestId !== r.id)
        d.reservations.push({ id: uid('res'), venueId: venue.id, requestId: r.id, title: r.form.title, date: r.form.date, start: r.form.start, end: r.form.end, status: 'PENDING' })
        r.reservation = 'PENDING'
      }
      const st = r.stages[r.currentStage]
      note(d, officersFor(d, st.roleId, r), 'ASSIGNMENT', 'New approval assignment', `“${r.form.title}” is awaiting your review.`, `/dashboard/${st.roleId === 'DIRECTOR' ? 'director' : 'officer'}/requests/${r.id}`)
      note(d, societyUserIds(d, r.societyId), 'SUBMITTED', 'Event request submitted', `“${r.form.title}” (${r.id}) was submitted and is with ${st.label}.`, `/dashboard/society/requests/${r.id}/tracking`)
      audit(d, u.name, resubmit ? 'Resubmitted request' : 'Submitted request', r.id)
      return r.id
    }), 500),

    decide: (userId: string, id: string, decision: 'APPROVE' | 'REJECT' | 'CHANGES', comment: string) => run(() => mutate((d) => {
      const u = getUser(d, userId); const r = getReq(d, id)
      const society = d.societies.find((s) => s.id === r.societyId)
      if (!isAssignedTo(u, r, society)) throw new ApiError('This application is not currently assigned to you.')
      if (decision !== 'APPROVE' && !comment.trim()) throw new ApiError('A comment is required when rejecting or requesting corrections.')
      const st = r.stages[r.currentStage]
      const isDirector = st.roleId === 'DIRECTOR'
      st.decidedAt = nowIso(); st.decidedBy = u.id; st.decidedByName = u.name; st.comment = comment.trim() || undefined; st.version = r.version
      const act = (a: string) => r.history.push({ at: nowIso(), actor: `${u.name}`, action: `${st.label}: ${a}`, version: r.version })
      const socUsers = societyUserIds(d, r.societyId)

      if (decision === 'REJECT') {
        st.status = 'REJECTED'; r.status = 'REJECTED'; act('Rejected'); releaseRes(d, r)
        note(d, socUsers, 'REJECTED', 'Event request rejected', `“${r.form.title}” was rejected at ${st.label}.`, `/dashboard/society/requests/${r.id}/tracking`)
      } else if (decision === 'CHANGES') {
        st.status = 'CHANGES_REQUESTED'; r.status = 'CHANGES_REQUESTED'; r.correctionFromStage = r.currentStage; act('Requested corrections')
        note(d, socUsers, 'CORRECTIONS', 'Corrections requested', `${st.label} requested changes to “${r.form.title}”.`, `/dashboard/society/requests/${r.id}/tracking`)
      } else if (!isDirector) {
        st.status = 'RECOMMENDED'; act('Recommended')
        const next = nextWaitingIndex(r.stages, r.currentStage)
        if (next < 0) throw new ApiError('Workflow misconfigured: no following stage.')
        r.stages[next].status = 'PENDING'; r.currentStage = next; r.status = 'UNDER_REVIEW'
        const ns = r.stages[next]
        note(d, officersFor(d, ns.roleId, r), 'ASSIGNMENT', 'New approval assignment', `“${r.form.title}” is awaiting your review.`, `/dashboard/${ns.roleId === 'DIRECTOR' ? 'director' : 'officer'}/requests/${r.id}`)
        note(d, socUsers, 'STAGE', 'Approval stage completed', `${st.label} recommended “${r.form.title}”. Now with ${ns.label}.`, `/dashboard/society/requests/${r.id}/tracking`)
      } else {
        // Director final approval — blocked unless every applicable earlier stage is recommended.
        const pending = r.stages.filter((s) => s.applicable && s.roleId !== 'DIRECTOR' && s.status !== 'RECOMMENDED')
        if (pending.length) throw new ApiError(`Cannot approve: outstanding stages — ${pending.map((p) => p.label).join(', ')}.`)
        const venue = d.venues.find((v) => v.id === r.form.venueId)
        if (venue?.managed) {
          const s = venueState(d, venue.id, r.form.date, r.form.start, r.form.end, r.id)
          if (s.state === 'CONFIRMED' || s.state === 'MAINTENANCE' || s.state === 'UNAVAILABLE') throw new ApiError(`Final availability check failed: ${venue.name} is no longer available for this slot.`)
          const res = d.reservations.find((x) => x.requestId === r.id)
          if (res) res.status = 'CONFIRMED'
          else d.reservations.push({ id: uid('res'), venueId: venue.id, requestId: r.id, title: r.form.title, date: r.form.date, start: r.form.start, end: r.form.end, status: 'CONFIRMED' })
          r.reservation = 'CONFIRMED'
        }
        st.status = 'APPROVED'; r.status = 'APPROVED'; r.finalApprovedAt = nowIso(); act('Final approval granted')
        note(d, socUsers, 'APPROVED', 'Final approval received', `“${r.form.title}” has been approved by the Director.`, `/dashboard/society/requests/${r.id}/tracking`)
        if (venue?.managed) note(d, socUsers, 'VENUE', 'Venue reservation confirmed', `${venue.name} is reserved on ${formatDate(r.form.date)}.`, `/dashboard/society/venues`)
        note(d, adminIds(d), 'READY', 'Approved event ready for publication', `“${r.form.title}” can now be reviewed and published.`, '/dashboard/admin/events')
      }
      r.updatedAt = nowIso(); audit(d, u.name, `${st.label}: ${decision}`, r.id)
    }), 450),

    withdraw: (userId: string, id: string) => run(() => mutate((d) => {
      const u = getUser(d, userId); const r = getReq(d, id); assertSocietyAccess(d, u, r)
      if (r.status === 'DRAFT') { d.requests = d.requests.filter((x) => x.id !== id); return }
      if (r.status === 'APPROVED' || r.status === 'PUBLISHED') {
        r.cancelRequested = true; note(d, adminIds(d), 'CANCEL', 'Cancellation requested', `${r.form.title}: society requested cancellation.`, '/dashboard/admin/events'); audit(d, u.name, 'Requested cancellation', r.id); return
      }
      if (r.status === 'REJECTED' || r.status === 'CANCELLED') throw new ApiError('Nothing to withdraw.')
      r.status = 'CANCELLED'; releaseRes(d, r); r.history.push({ at: nowIso(), actor: u.name, action: 'Withdrawn by society', version: r.version }); audit(d, u.name, 'Withdrew request', r.id)
    })),
  },

  events: {
    publish: (adminId: string, reqId: string) => run(() => mutate((d) => {
      if (getUser(d, adminId).role !== 'admin') throw new ApiError('Administrator access required.')
      const r = getReq(d, reqId)
      if (r.status !== 'APPROVED' && !(r.status === 'PUBLISHED')) throw new ApiError('Only finally approved events can be published.')
      const f = r.form
      const missing = [!f.publicTitle && 'public title', !f.publicDescription && 'public description', !f.publicCategory && 'category', !f.poster && 'event poster'].filter(Boolean)
      if (missing.length) throw new ApiError(`Publication requirements not met: missing ${missing.join(', ')}.`)
      const soc = d.societies.find((s) => s.id === r.societyId)!
      const venue = d.venues.find((v) => v.id === f.venueId)
      const ev: PublicEvent = {
        id: `ev_${r.id}`, requestId: r.id, title: f.publicTitle, category: f.publicCategory, societyId: soc.id, organizerName: soc.name, faculty: soc.faculty,
        date: f.date, start: f.start, end: f.end, venueName: venue?.managed === false ? (f.externalVenueName || venue.name) : (venue?.name ?? 'To be confirmed'),
        admission: f.ticketed === 'YES' ? 'PAID' : 'FREE', tiers: f.tiers.length ? f.tiers : undefined, description: f.publicDescription,
        poster: f.poster!.dataUrl, posterW: f.poster!.w, posterH: f.poster!.h, externalTicketUrl: f.ticketUrl || undefined, registrationUrl: f.registrationUrl || undefined,
        contact: f.publicContact || undefined, published: true,
      }
      const i = d.events.findIndex((e) => e.id === ev.id)
      if (i >= 0) d.events[i] = ev; else d.events.unshift(ev)
      r.status = 'PUBLISHED'; r.publication = 'PUBLISHED'; r.updatedAt = nowIso()
      note(d, societyUserIds(d, r.societyId), 'PUBLISHED', 'Event published', `“${ev.title}” is now visible on the public site.`, `/events/${ev.id}`)
      audit(d, 'Administrator', 'Published event', r.id)
    }), 400),
    unpublish: (adminId: string, evId: string) => run(() => mutate((d) => {
      if (getUser(d, adminId).role !== 'admin') throw new ApiError('Administrator access required.')
      const e = d.events.find((x) => x.id === evId); if (!e) throw new ApiError('Event not found')
      e.published = false
      const r = e.requestId ? d.requests.find((x) => x.id === e.requestId) : undefined
      if (r && r.status === 'PUBLISHED') { r.status = 'APPROVED'; r.publication = 'UNPUBLISHED_BY_ADMIN' }
      audit(d, 'Administrator', 'Unpublished event', evId)
    })),
    republishSeed: (adminId: string, evId: string) => run(() => mutate((d) => {
      const e = d.events.find((x) => x.id === evId); if (!e) throw new ApiError('Event not found')
      if (e.requestId) throw new ApiError('Use the request publication flow for workflow events.')
      e.published = true; audit(d, 'Administrator', 'Republished demo event', evId)
    })),
    cancel: (adminId: string, reqId: string, reason: string) => run(() => mutate((d) => {
      if (getUser(d, adminId).role !== 'admin') throw new ApiError('Administrator access required.')
      if (!reason.trim()) throw new ApiError('A cancellation reason is required.')
      const r = getReq(d, reqId); r.status = 'CANCELLED'; r.cancelledReason = reason; r.cancelRequested = false; releaseRes(d, r, true)
      d.events.forEach((e) => { if (e.requestId === r.id) e.published = false })
      note(d, societyUserIds(d, r.societyId), 'CANCELLED', 'Event cancelled', `“${r.form.title}” was cancelled: ${reason}`, `/dashboard/society/requests/${r.id}/tracking`)
      audit(d, 'Administrator', 'Cancelled event', r.id)
    })),
  },

  venues: {
    upsert: (v: Venue) => run(() => mutate((d) => { const i = d.venues.findIndex((x) => x.id === v.id); if (i >= 0) d.venues[i] = v; else d.venues.push(v); audit(d, 'Administrator', 'Saved venue', v.name) })),
    block: (venueId: string, date: string, reason: 'MAINTENANCE' | 'UNAVAILABLE', n: string) => run(() => mutate((d) => {
      const v = d.venues.find((x) => x.id === venueId)!
      if (d.reservations.some((r) => r.venueId === venueId && r.date === date && r.status === 'CONFIRMED')) throw new ApiError('A confirmed reservation exists on that date.')
      v.blockedDates.push({ date, reason, note: n }); audit(d, 'Administrator', 'Blocked date', `${v.name} ${date}`)
    })),
    unblock: (venueId: string, date: string) => run(() => mutate((d) => { const v = d.venues.find((x) => x.id === venueId)!; v.blockedDates = v.blockedDates.filter((b) => b.date !== date) })),
  },

  notifications: {
    read: (id: string) => mutate((d) => { const n = d.notifications.find((x) => x.id === id); if (n) n.read = true }),
    readAll: (userId: string) => mutate((d) => { d.notifications.forEach((n) => { if (n.userId === userId) n.read = true }) }),
  },

  admin: {
    saveWorkflow: (t: WorkflowTemplate) => run(() => mutate((d) => {
      const last = t.stages[t.stages.length - 1]
      if (!last || last.roleId !== 'DIRECTOR') throw new ApiError('The Director must remain the final approval stage.')
      if (t.stages.filter((s) => s.roleId === 'DIRECTOR').length !== 1) throw new ApiError('Exactly one Director stage is required.')
      d.workflow = t; audit(d, 'Administrator', 'Updated workflow template (applies to new submissions only)', t.name)
    })),
    upsertUser: (u: User) => run(() => mutate((d) => { const i = d.users.findIndex((x) => x.id === u.id); if (i >= 0) d.users[i] = u; else d.users.push(u); audit(d, 'Administrator', 'Saved user', u.email) })),
    setUserStatus: (id: string, status: User['status']) => run(() => mutate((d) => { const u = getUser(d, id); u.status = status; audit(d, 'Administrator', `User ${status}`, u.email) })),
    saveCategories: (c: DB['categories']) => run(() => mutate((d) => { d.categories = c; audit(d, 'Administrator', 'Updated categories', `${c.length} categories`) })),
  },
}

function releaseRes(d: DB, r: EventRequest, confirmed = false) {
  d.reservations = d.reservations.filter((x) => !(x.requestId === r.id && (confirmed || x.status === 'PENDING')))
  r.reservation = 'RELEASED'
}

