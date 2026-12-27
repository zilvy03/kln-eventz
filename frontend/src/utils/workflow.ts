import type { EventRequest, RequestForm, Society, StageInstance, StageStatus, User, Venue, WorkflowTemplate, WorkflowStageDef } from '@/types'


/** Evaluate whether a configured stage applies to a given request. */
export function stageApplies(def: WorkflowStageDef, form: RequestForm, venue: Venue | undefined, society: Society | undefined): { ok: boolean; reason?: string } {
  const c = def.condition
  if (c.type === 'ALWAYS') return { ok: true }
  if (c.type === 'CATEGORY') {
    const ok = c.categories.includes(form.publicCategory) || c.categories.includes(form.eventType)
    return { ok, reason: ok ? undefined : 'Event category does not require this authority' }
  }
  if (c.type === 'VENUE_MANAGED') {
    const ok = !!venue?.managed
    return { ok, reason: ok ? undefined : 'Venue is not university-managed' }
  }
  if (c.type === 'FACULTY') {
    const ok = c.faculties.includes(form.faculty || society?.faculty || '')
    return { ok, reason: ok ? undefined : 'Not required for this faculty' }
  }
  return { ok: true }
}

/** Snapshot the active template into per-request stage instances. Later template edits never touch these. */
export function buildStages(tpl: WorkflowTemplate, form: RequestForm, venue: Venue | undefined, society: Society | undefined, version: number): StageInstance[] {
  const stages: StageInstance[] = tpl.stages.filter((stage) => stage.roleId !== 'SENIOR_TREASURER').map((def, i) => {
    const ap = stageApplies(def, form, venue, society)
    return {
      id: `${def.id}_${i}`, roleId: def.roleId, label: def.label,
      applicable: ap.ok, reason: ap.reason,
      status: ap.ok ? 'WAITING' : 'NOT_APPLICABLE', version,
    }
  })
  const first = stages.findIndex((s) => s.applicable)
  if (first >= 0) stages[first].status = 'PENDING'
  return stages
}

export function firstPendingIndex(stages: StageInstance[]) {
  return stages.findIndex((s) => s.applicable && (s.status === 'PENDING' || s.status === 'CHANGES_REQUESTED'))
}

export function nextWaitingIndex(stages: StageInstance[], from: number) {
  for (let i = from + 1; i < stages.length; i++) if (stages[i].applicable && stages[i].status === 'WAITING') return i
  return -1
}

type Material = NonNullable<EventRequest['lastSubmittedForm']>
export function materialSnapshot(f: RequestForm): Material {
  const commercialTerms = f.merchandise
    ? JSON.stringify([f.merchandise, f.title, f.publicDescription, f.poster?.name, f.poster?.dataUrl])
    : JSON.stringify([f.tiers, f.ticketFormat ?? 'ELECTRONIC', f.printedTicketDetails, f.eventType, f.publicCategory, f.sportsEquipment, f.treasurerLetter?.name, f.treasurerLetter?.dataUrl])
  return { venueId: f.venueId, date: f.date, start: f.start, end: f.end, expectedParticipants: f.expectedParticipants, estimatedBudget: f.estimatedBudget, ticketed: f.ticketed, soundAmplification: f.soundAmplification, faculty: f.faculty, allowOutside: f.allowOutside, commercialTerms }
}
/** Changes to date/venue/time/size/budget/ticketing/sound invalidate earlier approvals. */
export function isMaterialChange(prev: Material | undefined, next: RequestForm) {
  if (!prev) return false
  const n = materialSnapshot(next)
  return (Object.keys(n) as (keyof Material)[]).some((k) => prev[k] !== n[k])
}

export function isAssignedTo(user: User, req: EventRequest, society: Society | undefined) {
  if (user.status !== 'active') return false
  if (user.role === 'director') {
    const st = req.stages[req.currentStage]
    return !!st && st.roleId === 'DIRECTOR' && (req.status === 'SUBMITTED' || req.status === 'UNDER_REVIEW')
  }
  if (user.role !== 'officer') return false
  if (req.status !== 'SUBMITTED' && req.status !== 'UNDER_REVIEW') return false
  const st = req.stages[req.currentStage]
  if (!st || !st.applicable || st.status !== 'PENDING') return false
  if (st.roleId !== user.officerRole) return false
  const reviewer = correctionReviewer(st)
  if (reviewer && reviewer !== user.id) return false
  return matchesOfficerScope(user, req, society)
}

export function correctionReviewer(stage: StageInstance) {
  if (stage.roleId !== 'ASSISTANT_ADVISOR') return undefined
  return stage.correctionReviewerId ?? (['PENDING', 'CHANGES_REQUESTED'].includes(stage.status) ? stage.decidedBy : undefined)
}

export function wantsPublicPost(form: RequestForm) {
  return !!form.merchandise || form.wantsPublicPost !== false
}

export function facultyScoped(role?: User['officerRole']) {
  return role === 'ASSISTANT_ADVISOR' || role === 'SENIOR_ADVISOR' || role === 'FACULTY_DEAN'
}

export function matchesOfficerScope(user: User, req: EventRequest, society: Society | undefined) {
  if (facultyScoped(user.officerRole)) return user.faculty === (req.form.faculty || society?.faculty)
  if (user.officerRole === 'VENUE_OFFICER') return user.venueId === req.form.venueId
  return true
}

export const STAGE_LABEL: Record<StageStatus, string> = {
  WAITING: 'Waiting', PENDING: 'Pending Review', RECOMMENDED: 'Recommended', CHANGES_REQUESTED: 'Changes Requested',
  REJECTED: 'Rejected', APPROVED: 'Approved', NOT_APPLICABLE: 'Not Applicable',
}

export function currentStageLabel(req: EventRequest) {
  if (req.status === 'DRAFT') return 'Not submitted'
  if (req.status === 'REJECTED') return 'Workflow stopped'
  if (req.status === 'CANCELLED') return 'Cancelled'
  if (req.status === 'APPROVED' || req.status === 'PUBLISHED') return 'Completed'
  if (req.status === 'CHANGES_REQUESTED') return 'Returned to society'
  return req.stages[req.currentStage]?.label ?? '—'
}

export function progressOf(req: EventRequest) {
  const app = req.stages.filter((s) => s.applicable)
  const done = app.filter((s) => s.status === 'RECOMMENDED' || s.status === 'APPROVED').length
  return { done, total: app.length, pct: app.length ? Math.round((done / app.length) * 100) : 0 }
}
