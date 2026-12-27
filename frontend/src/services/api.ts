/**
 * MOCK API — simulates the Spring Boot REST layer against the local demo store.
 * IMPORTANT: every rule enforced here (assignment checks, stage order, publication gating,
 * role scoping) MUST be re-enforced server-side. Frontend checks are not security.
 */
import type {
  DB, Representative, VenueReport, PaymentTerms, EventRequest, ListingCopy, Order, PublicEvent, RequestForm, Society, User, Venue, VenueInventory, WorkflowTemplate, Reservation,
} from '@/types'
import { getDB, mutate, setSession } from './store'
import { buildStages, correctionReviewer, isAssignedTo, isMaterialChange, materialSnapshot, matchesOfficerScope, nextWaitingIndex, wantsPublicPost } from '@/utils/workflow'
import { FACULTIES } from '@/data/constants'
import { diffDays, nowIso, timesOverlap, todayColombo, formatDate } from '@/utils/date'
import { uid } from '@/utils/cn'

export class ApiError extends Error {}
const delay = (ms = 220) => new Promise((r) => setTimeout(r, ms))
async function run<T>(fn: () => T, ms?: number): Promise<T> { await delay(ms); return fn() }

/* ----------------------------- helpers ----------------------------- */
const note = (d: DB, userIds: string[], kind: string, title: string, body: string, link?: string) => {
  userIds.forEach((userId) => d.notifications.unshift({ id: uid('n'), userId, kind, title, body, link, at: nowIso(), read: false }))
}
const email = (d: DB, to: string, subject: string, body: string) => {
  if (to) (d.emailOutbox ??= []).unshift({ id: uid('mail'), to, subject, body, at: nowIso() })
}
const audit = (d: DB, actor: string, action: string, target: string) => d.audit.unshift({ id: uid('a'), at: nowIso(), actor, action, target })
const adminIds = (d: DB) => d.users.filter((u) => u.role === 'admin').map((u) => u.id)
const societyUserIds = (d: DB, societyId: string) => d.users.filter((u) => u.societyId === societyId && u.status === 'active').map((u) => u.id)
function officersFor(d: DB, req: EventRequest) {
  const soc = d.societies.find((s) => s.id === req.societyId)
  return d.users.filter((u) => isAssignedTo(u, req, soc)).map((u) => u.id)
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
  if (!FACULTIES.includes(form.faculty ?? '')) errs.push('Select a faculty.')
  if (form.merchandise) {
    const { price, stock } = form.merchandise
    if (!validPrice(price) || price === 0 || !Number.isSafeInteger(stock) || stock < 1) errs.push('Enter a positive item price and a whole-number stock quantity.')
    if (!form.publicTitle.trim() || !form.publicDescription.trim() || !form.poster) errs.push('Provide the item name, description and an image showing the university logo.')
    if (!form.declaration || !form.documents.length) errs.push('Accept the declaration and attach a supporting document.')
    return errs
  }
  if (form.ticketed === 'YES' && (!form.tiers.length || form.tiers.some((t) => !t.name.trim() || !validPrice(t.price) || (t.outsidePrice !== undefined && !validPrice(t.outsidePrice))))) errs.push('Enter valid ticket names and prices.')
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

const validPrice = (price: number) => Number.isFinite(price) && price >= 0 && Number.isSafeInteger(Math.round(price * 100))

/* ------------------------------ the API ------------------------------ */
export const api = {
  auth: {
    login: (email: string, password: string) => run(() => {
      const d = getDB()
      const u = d.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
      if (!u || password !== (u.demoPassword ?? 'demo')) throw new ApiError('Invalid demo credentials.')
      if (u.status === 'pending') throw new ApiError('Your account is not activated yet. Use the activation link sent to your university email.')
      if (u.status === 'suspended') throw new ApiError('This account is deactivated.')
      if (u.societyId && d.societies.find((s) => s.id === u.societyId)?.status !== 'VERIFIED') throw new ApiError('Your society is not verified or has been deactivated.')
      setSession(u.id)
      return u
    }, 500),
    changePassword: (id: string, current: string, next: string) => run(() => mutate((d) => {
      const user = getUser(d, id)
      if (current !== (user.demoPassword ?? 'demo')) throw new ApiError('Current demo password is incorrect.')
      if (!next) throw new ApiError('Enter a new demo password.')
      user.demoPassword = next
    })),
    switchTo: (id: string) => setSession(id), // dev tools only
    logout: () => setSession(null),
    activate: (userId: string) => run(() => mutate((d) => {
      const u = getUser(d, userId); u.status = 'active'; audit(d, u.name, 'Activated account', u.email); return u
    })),
  },

  societies: {
    appointRepresentative: (adminId: string, societyId: string, details: Pick<Representative, 'fullName' | 'regNo' | 'email' | 'phone' | 'position'>, year: string) => run(() => mutate((d) => {
      const admin = getUser(d, adminId)
      if (admin.role !== 'admin') throw new ApiError('Administrator access required.')
      const society = d.societies.find((s) => s.id === societyId)
      if (!society) throw new ApiError('Society not found.')
      const previous = society.representatives.find((rep) => rep.position === details.position)
      const previousUser = d.users.find((user) => user.id === previous?.userId)
      const existing = d.users.find((user) => user.email.toLowerCase() === details.email.toLowerCase())
      if (existing && existing !== previousUser) throw new ApiError('That email is already assigned to another account.')
      const password = uid('demo')
      const user: User = { id: existing?.id ?? uid('u'), name: details.fullName, email: details.email, role: 'society', societyId, position: details.position, appointmentYear: year, demoPassword: password, status: 'active' }
      if (existing) Object.assign(existing, user)
      else d.users.push(user)
      if (previousUser && previousUser !== existing) previousUser.status = 'suspended'
      const representative: Representative = { ...details, id: previous?.id ?? uid('rep'), userId: user.id, status: 'VERIFIED' }
      if (previous) Object.assign(previous, representative)
      else society.representatives.push(representative)
      email(d, user.email, 'Society representative login details', `Sign in as ${user.email} with temporary demo password ${password}. You can change it in Account settings.`)
      audit(d, admin.name, `Appointed representative for ${year}`, user.email)
    })),
    register: (adminId: string, p: { society: Omit<Society, 'id' | 'status' | 'representatives' | 'logoText' | 'coverTone' | 'social' | 'submittedAt'>; reps: Pick<Representative, 'fullName' | 'regNo' | 'email' | 'phone' | 'position'>[] }) => run(() => mutate((d) => {
      const admin = getUser(d, adminId)
      if (admin.role !== 'admin' || admin.status !== 'active') throw new ApiError('Administrator access required.')
      const id = `soc_${uid('x')}`
      const initials = p.society.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'S'
      const society: Society = { ...p.society, id, status: 'VERIFIED', logoText: initials, coverTone: '#711C32', social: [], submittedAt: nowIso(), representatives: [] }
      for (const details of p.reps) {
        if (d.users.some((user) => user.email.toLowerCase() === details.email.toLowerCase())) throw new ApiError(`An account already uses ${details.email}.`)
        const representative: Representative = { ...details, id: uid('rep'), status: 'VERIFIED', userId: uid('u') }
        society.representatives.push(representative)
        provisionRepresentative(d, society, representative, representative.userId!)
      }
      d.societies.push(society)
      audit(d, admin.name, 'Registered society', society.name)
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
            provisionRepresentative(d, s, r, userId)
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
      if (action === 'verify' && !r.userId) { const userId = uid('u'); r.userId = userId; provisionRepresentative(d, s, r, userId) }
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
      provisionRepresentative(d, s, r, userId)
      audit(d, 'Administrator', 'Replaced representative', `${r.fullName} · ${s.name}`)
    })),
    updateProfile: (userId: string, patch: Partial<Pick<Society, 'description' | 'contact' | 'payoutAccount'>>) => run(() => mutate((d) => {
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
        const previousStages = r.stages
        r.academicSupervisor = undefined
        r.stages = buildStages(d.workflow, r.form, venue, society, r.version)
        if (resubmit) {
          for (const stage of r.stages.filter((entry) => entry.roleId === 'ASSISTANT_ADVISOR')) {
            const stageKey = stage.id.slice(0, stage.id.lastIndexOf('_'))
            const previous = previousStages.find((entry) => entry.id.slice(0, entry.id.lastIndexOf('_')) === stageKey)
            const reviewer = previous && correctionReviewer(previous)
            const advisor = reviewer && d.users.find((entry) => entry.id === reviewer)
            if (advisor && matchesOfficerScope(advisor, r, society)) {
              stage.correctionReviewerId = advisor.id
              stage.comment = previous?.comment
            }
          }
        }
        r.currentStage = r.stages.findIndex((s) => s.applicable && s.status === 'PENDING')
        if (resubmit) r.history.push({ at: nowIso(), actor: 'system', action: 'Material change detected — all approval stages restarted', version: r.version })
      } else {
        const i = r.correctionFromStage ?? r.stages.findIndex((s) => s.status === 'CHANGES_REQUESTED')
        r.stages[i].status = 'PENDING'; r.currentStage = i
      }
      r.status = 'SUBMITTED'; r.submittedAt = r.submittedAt ?? nowIso(); r.updatedAt = nowIso(); r.lastSubmittedForm = materialSnapshot(r.form); r.correctionFromStage = undefined
      r.history.push({ at: nowIso(), actor: u.name, action: resubmit ? 'Resubmitted after corrections' : 'Submitted application', version: r.version })
      if (venue?.managed) {
        d.reservations = d.reservations.filter((x) => x.requestId !== r.id)
        d.reservations.push({ id: uid('res'), venueId: venue.id, requestId: r.id, title: r.form.title, date: r.form.date, start: r.form.start, end: r.form.end, status: 'PENDING' })
        r.reservation = 'PENDING'
      }
      const st = r.stages[r.currentStage]
      note(d, officersFor(d, r), 'ASSIGNMENT', 'New approval assignment', `“${r.form.title}” is awaiting your review.`, `/dashboard/${st.roleId === 'DIRECTOR' ? 'director' : 'officer'}/requests/${r.id}`)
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
        if (st.roleId === 'ASSISTANT_ADVISOR') st.correctionReviewerId = u.id
        st.status = 'CHANGES_REQUESTED'; r.status = 'CHANGES_REQUESTED'; r.correctionFromStage = r.currentStage; act('Requested corrections')
        note(d, socUsers, 'CORRECTIONS', 'Corrections requested', `${st.label} requested changes to “${r.form.title}”.`, `/dashboard/society/requests/${r.id}/tracking`)
      } else if (!isDirector) {
        st.status = 'RECOMMENDED'; act('Recommended')
        const next = nextWaitingIndex(r.stages, r.currentStage)
        if (next < 0) throw new ApiError('Workflow misconfigured: no following stage.')
        r.stages[next].status = 'PENDING'; r.currentStage = next; r.status = 'UNDER_REVIEW'
        const ns = r.stages[next]
        note(d, officersFor(d, r), 'ASSIGNMENT', 'New approval assignment', `“${r.form.title}” is awaiting your review.`, `/dashboard/${ns.roleId === 'DIRECTOR' ? 'director' : 'officer'}/requests/${r.id}`)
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
        if (wantsPublicPost(r.form)) {
          socUsers.forEach((id) => email(d, getUser(d, id).email, 'Approved listing ready to publish', `The Director approved “${r.form.title}”. Sign in and open Approved & published to publish it.`))
          note(d, socUsers, 'READY', 'Approved listing ready to publish', `You can now publish “${r.form.title}”.`, '/dashboard/society/published')
        }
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
    updatePost: (userId: string, reqId: string, copy: ListingCopy) => run(() => mutate((d) => {
      const user = getUser(d, userId)
      const request = getReq(d, reqId)
      assertSocietyAccess(d, user, request)
      if (user.status !== 'active' || request.publication === 'UNPUBLISHED_BY_ADMIN' || request.cancelRequested ||
          (request.status !== 'APPROVED' && request.status !== 'PUBLISHED')) throw new ApiError('This listing is unavailable for editing.')
      const post = d.events.find((event) => event.requestId === reqId && event.published && event.societyId === user.societyId)
      if (request.status === 'PUBLISHED' && !post) throw new ApiError('Published listing not found.')
      applyListingCopy(request.form, copy)
      if (request.form.merchandise) {
        if (copy.merchandiseQuestions) request.form.merchandise.questions = copy.merchandiseQuestions
        request.form.merchandise.afterPurchaseDescription = copy.afterPurchaseDescription ?? ''
        request.form.merchandise.afterPurchaseUrl = copy.afterPurchaseUrl ?? ''
        request.form.merchandise.saleEndsAt = copy.saleEndsAt ? new Date(copy.saleEndsAt).toISOString() : undefined
        request.form.merchandise.responsesEndAt = copy.responsesEndAt ? new Date(copy.responsesEndAt).toISOString() : undefined
        request.form.merchandise.buyerEmailMessage = copy.buyerEmailMessage ?? ''
      }
      if (post) {
        post.title = request.form.publicTitle
        post.description = request.form.publicDescription
        post.contact = request.form.publicContact || undefined
        post.merchandise = request.form.merchandise
        if (copy.poster) {
          post.poster = copy.poster.dataUrl
          post.posterW = copy.poster.w
          post.posterH = copy.poster.h
        }
      }
      request.updatedAt = nowIso()
      audit(d, user.name, 'Edited public post', request.id)
    })),
    publish: (userId: string, reqId: string, copy?: ListingCopy) => run(() => mutate((d) => {
      const user = getUser(d, userId)
      const r = getReq(d, reqId)
      assertSocietyAccess(d, user, r)
      if (user.status !== 'active' || r.status !== 'APPROVED' || r.publication === 'UNPUBLISHED_BY_ADMIN' || r.cancelRequested) throw new ApiError('This listing is unavailable for publication.')
      const f = r.form
      if (f.merchandise) {
        if (copy?.merchandiseQuestions) f.merchandise.questions = copy.merchandiseQuestions
        f.merchandise.afterPurchaseDescription = copy?.afterPurchaseDescription ?? ''
        f.merchandise.afterPurchaseUrl = copy?.afterPurchaseUrl ?? ''
        f.merchandise.saleEndsAt = copy?.saleEndsAt ? new Date(copy.saleEndsAt).toISOString() : undefined
        f.merchandise.responsesEndAt = copy?.responsesEndAt ? new Date(copy.responsesEndAt).toISOString() : undefined
        f.merchandise.buyerEmailMessage = copy?.buyerEmailMessage ?? ''
      }
      if (!wantsPublicPost(f)) throw new ApiError('This event was submitted without a public post.')
      if (copy) applyListingCopy(f, copy)
      const missing = [!f.publicTitle && 'public title', !f.publicDescription && 'public description', !f.publicCategory && 'category', !f.poster && 'event poster'].filter(Boolean)
      if (missing.length) throw new ApiError(`Publication requirements not met: missing ${missing.join(', ')}.`)
      const soc = d.societies.find((s) => s.id === r.societyId)!
      const venue = d.venues.find((v) => v.id === f.venueId)
      const ev: PublicEvent = {
        id: `ev_${r.id}`, requestId: r.id, title: f.publicTitle, category: f.publicCategory, societyId: soc.id, organizerName: soc.name, faculty: f.faculty || soc.faculty,
        merchandise: f.merchandise, allowOutside: f.allowOutside,
        payment: f.merchandise || (f.ticketed === 'YES' && f.ticketFormat !== 'PRINTED') ? paymentTerms(d, soc) : undefined,
        ticketFormat: !f.merchandise && f.ticketed === 'YES' ? f.ticketFormat ?? 'ELECTRONIC' : undefined,
        printedTicketDetails: !f.merchandise && f.ticketed === 'YES' && (f.ticketFormat === 'PRINTED' || f.ticketFormat === 'BOTH') ? f.printedTicketDetails : undefined,
        date: f.date || null, start: f.start, end: f.end, venueName: venue?.managed === false ? (f.externalVenueName || venue.name) : (venue?.name ?? 'To be confirmed'),
        admission: f.merchandise || f.ticketed === 'YES' ? 'PAID' : 'FREE', tiers: f.ticketed === 'YES' && f.tiers.length ? f.tiers : undefined, description: f.publicDescription,
        poster: f.poster!.dataUrl, posterW: f.poster!.w, posterH: f.poster!.h, externalTicketUrl: f.ticketFormat === 'PRINTED' && f.ticketed === 'YES' ? undefined : f.ticketUrl || undefined, registrationUrl: f.registrationUrl || undefined,
        contact: f.publicContact || undefined, published: true,
      }
      const i = d.events.findIndex((e) => e.id === ev.id)
      if (i >= 0) d.events[i] = ev; else d.events.unshift(ev)
      r.status = 'PUBLISHED'; r.publication = 'PUBLISHED'; r.updatedAt = nowIso()
      note(d, societyUserIds(d, r.societyId), 'PUBLISHED', 'Listing published', `“${ev.title}” is now visible on the public site.`, ev.merchandise ? '/shop' : `/events/${ev.id}`)
      audit(d, user.name, 'Published listing', r.id)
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
    saveCondition: (userId: string, requestId: string, phase: 'before' | 'after', report: Pick<VenueReport, 'venue' | 'equipment'>) => run(() => mutate((d) => {
      const user = getUser(d, userId)
      const request = getReq(d, requestId)
      if (user.officerRole !== 'VENUE_OFFICER' || user.venueId !== request.form.venueId) throw new ApiError('This event is outside your assigned venue.')
      request.venueReports ??= {}
      request.venueReports[phase] = { ...report, at: nowIso(), officer: user.name }
      audit(d, user.name, `Saved ${phase}-event condition report`, request.id)
    })),
    updateInventory: (userId: string, venueId: string, inventory: VenueInventory) => run(() => mutate((d) => {
      const user = getUser(d, userId)
      if (user.role !== 'officer' || user.officerRole !== 'VENUE_OFFICER' || user.status !== 'active' || user.venueId !== venueId) throw new ApiError('Venue Officer access required.')
      const venue = d.venues.find((v) => v.id === venueId && v.managed)
      if (!venue) throw new ApiError('University-managed venue not found.')
      if (![inventory.seats, inventory.tables, inventory.projectors].every((count) => Number.isSafeInteger(count) && count >= 0)) throw new ApiError('Enter non-negative whole-number counts.')
      venue.inventory = { ...inventory, other: inventory.other.trim() }
      audit(d, user.name, 'Updated venue inventory', venue.name)
    })),
    upsert: (v: Venue) => run(() => mutate((d) => { const i = d.venues.findIndex((x) => x.id === v.id); if (i >= 0) d.venues[i] = v; else d.venues.push(v); audit(d, 'Administrator', 'Saved venue', v.name) })),
    block: (venueId: string, date: string, reason: 'MAINTENANCE' | 'UNAVAILABLE', n: string) => run(() => mutate((d) => {
      const v = d.venues.find((x) => x.id === venueId)!
      if (d.reservations.some((r) => r.venueId === venueId && r.date === date && r.status === 'CONFIRMED')) throw new ApiError('A confirmed reservation exists on that date.')
      v.blockedDates.push({ date, reason, note: n }); audit(d, 'Administrator', 'Blocked date', `${v.name} ${date}`)
    })),
    unblock: (venueId: string, date: string) => run(() => mutate((d) => { const v = d.venues.find((x) => x.id === venueId)!; v.blockedDates = v.blockedDates.filter((b) => b.date !== date) })),
  },

  checkout: {
    notifyBuyers: (userId: string, listingId: string, message: string) => run(() => mutate((d) => {
      const user = getUser(d, userId)
      const listing = d.events.find((event) => event.id === listingId && event.merchandise)
      if (!listing || user.role !== 'society' || user.societyId !== listing.societyId) throw new ApiError('Merchandise listing unavailable.')
      if (!message.trim()) throw new ApiError('Write an email message first.')
      const orders = (d.orders ?? []).filter((order) => order.listingId === listingId && order.buyerEmail)
      orders.forEach((order) => email(d, order.buyerEmail!, `Update about ${listing.title}`, message.trim()))
      return orders.length
    })),
    markPickupReady: (userId: string, orderId: string) => run(() => mutate((d) => {
      const user = getUser(d, userId)
      const order = d.orders?.find((entry) => entry.id === orderId)
      const listing = d.events.find((entry) => entry.id === order?.listingId)
      if (!order || !listing?.merchandise || user.role !== 'society' || user.societyId !== listing.societyId) throw new ApiError('Merchandise order unavailable.')
      if (order.pickupReadyAt) return
      order.pickupReadyAt = nowIso()
      email(d, order.buyerEmail ?? '', 'Your merchandise is ready for pickup', `Order ${order.id}: ${listing.title} is ready. Contact ${listing.contact || listing.organizerName} for pickup arrangements.`)
    })),
    pay: (id: string, listingId: string, audience: Order['audience'], quantity: number, tierIndex: number, expectedTotal: number, buyerEmail: string, answers: Record<string, string> = {}) => run(() => mutate((d) => {
      const existing = d.orders?.find((order) => order.id === id)
      if (existing) return existing
      const listing = d.events.find((event) => event.id === listingId && event.published)
      if (!listing) throw new ApiError('This listing is no longer available.')
      if (!Number.isSafeInteger(quantity) || quantity < 1) throw new ApiError('Enter a positive whole-number quantity.')
      if (audience !== 'campus' && audience !== 'outside') throw new ApiError('Select an attendee type.')
      let price: number
      if (listing.merchandise) {
        for (const question of listing.merchandise.questions ?? []) if (question.required && !answers[question.id]?.trim()) throw new ApiError(`Answer required: ${question.label}`)
        const sold = (d.orders ?? []).filter((order) => order.listingId === listing.id).reduce((sum, order) => sum + order.quantity, 0)
        if (quantity > listing.merchandise.stock - sold) throw new ApiError('There is insufficient stock for this order.')
        price = listing.merchandise.price
      } else {
        if (listing.date && (listing.date < todayColombo() || (listing.end && new Date(`${listing.date}T${listing.end}:00+05:30`).getTime() <= Date.now()))) throw new ApiError('Booking for this event has closed.')
        if (listing.allowOutside === false && audience === 'outside') throw new ApiError('This event is open to university attendees only.')
        const tier = listing.tiers?.[tierIndex]
        if (listing.ticketFormat === 'PRINTED') throw new ApiError('Printed tickets are sold directly by the society.')
        if (!tier || listing.admission !== 'PAID' || !listing.requestId) throw new ApiError('Select an available ticket tier.')
        price = audience === 'outside' ? tier.outsidePrice ?? tier.price : tier.price
      }
      const cents = Math.round(price * 100) * quantity
      if (!Number.isSafeInteger(cents) || cents / 100 !== expectedTotal) throw new ApiError('The checkout total has changed. Review the order and try again.')
      const order: Order = { id, listingId, audience, quantity, total: cents / 100, buyerEmail, answers: listing.merchandise ? answers : undefined, split: paymentSplit(cents / 100, listing.payment?.commissionRate ?? 0), tierIndex: listing.merchandise ? undefined : tierIndex }
      d.orders ??= []
      d.orders.push(order)
      return order
    }), 500),
  },

  notifications: {
    read: (id: string) => mutate((d) => { const n = d.notifications.find((x) => x.id === id); if (n) n.read = true }),
    readAll: (userId: string) => mutate((d) => { d.notifications.forEach((n) => { if (n.userId === userId) n.read = true }) }),
  },

  admin: {
    savePaymentSettings: (userId: string, settings: NonNullable<DB['paymentSettings']>) => run(() => mutate((d) => {
      if (getUser(d, userId).role !== 'admin') throw new ApiError('Administrator access required.')
      d.paymentSettings = settings
    })),
    saveWorkflow: (t: WorkflowTemplate) => run(() => mutate((d) => {
      const last = t.stages[t.stages.length - 1]
      if (!last || last.roleId !== 'DIRECTOR') throw new ApiError('The Director must remain the final approval stage.')
      if (t.stages.filter((s) => s.roleId === 'DIRECTOR').length !== 1) throw new ApiError('Exactly one Director stage is required.')
      d.workflow = t; audit(d, 'Administrator', 'Updated workflow template (applies to new submissions only)', t.name)
    })),
    registerStaff: (adminId: string, appointment: User) => run(() => mutate((d) => {
      const admin = getUser(d, adminId)
      if (admin.role !== 'admin') throw new ApiError('Administrator access required.')
      const existing = d.users.find((user) => user.email.toLowerCase() === appointment.email.toLowerCase())
      if (existing && existing.role !== 'officer' && existing.role !== 'director') throw new ApiError('That email belongs to a different account.')
      checkStaffAssignment(d, appointment, existing?.id)
      if (existing) Object.assign(existing, { ...appointment, id: existing.id })
      else d.users.push(appointment)
      audit(d, admin.name, `Registered staff for ${appointment.appointmentYear}`, appointment.email)
    })),
    setUserStatus: (id: string, status: User['status']) => run(() => mutate((d) => {
      const user = getUser(d, id)
      if (status === 'active') checkStaffAssignment(d, user, id)
      user.status = status
      audit(d, 'Administrator', `User ${status}`, user.email)
    })),
    saveCategories: (c: DB['categories']) => run(() => mutate((d) => { d.categories = c; audit(d, 'Administrator', 'Updated categories', `${c.length} categories`) })),
  },
}

function applyListingCopy(form: RequestForm, { publicTitle, publicDescription, publicContact, poster }: ListingCopy) {
  form.publicTitle = publicTitle.trim()
  form.publicDescription = publicDescription.trim()
  form.publicContact = publicContact.trim()
  if (poster) form.poster = poster
  if (!form.publicTitle || !form.publicDescription) throw new ApiError('Enter a public title and description.')
}

function checkStaffAssignment(d: DB, appointment: User, existingId?: string) {
  if (appointment.officerRole === 'ASSISTANT_ADVISOR' || appointment.officerRole === 'VENUE_OFFICER') return
  if (!appointment.faculty && !appointment.venueId) return
  const filled = d.users.some((user) => user.id !== existingId && user.status === 'active' &&
    user.officerRole === appointment.officerRole && user.faculty === appointment.faculty && user.venueId === appointment.venueId)
  if (filled) throw new ApiError('All positions in this assignment are filled. Renew a staff member using their existing email or suspend the outgoing account first.')
}

function provisionRepresentative(d: DB, society: Society, representative: Representative, id: string) {
  const { fullName: name, email: address, position } = representative
  d.users.push({ id, name, email: address, role: 'society', societyId: society.id, position, status: 'pending' })
  email(d, address, 'Society representative login details', `Open /activate with ${address}, then sign in using that address and the demo password “demo”.`)
}

function paymentTerms(d: DB, society: Society): PaymentTerms {
  return { societyAccount: society.payoutAccount || 'demo-society', adminAccount: d.paymentSettings?.adminAccount || 'demo-admin', commissionRate: d.paymentSettings?.commissionRate ?? 0 }
}

export function paymentSplit(total: number, rate: number) {
  const cents = Math.round(total * 100)
  const commission = Math.round(cents * Math.min(100, Math.max(0, rate || 0)) / 100)
  return { society: (cents - commission) / 100, commission: commission / 100 }
}

function releaseRes(d: DB, r: EventRequest, confirmed = false) {
  d.reservations = d.reservations.filter((x) => !(x.requestId === r.id && (confirmed || x.status === 'PENDING')))
  r.reservation = 'RELEASED'
}

