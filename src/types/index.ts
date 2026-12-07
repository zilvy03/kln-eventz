export type Role = 'society' | 'officer' | 'director' | 'admin'

export type AppStatus =
  | 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'CHANGES_REQUESTED'
  | 'REJECTED' | 'APPROVED' | 'PUBLISHED' | 'CANCELLED'

export type StageStatus =
  | 'WAITING' | 'PENDING' | 'RECOMMENDED' | 'CHANGES_REQUESTED' | 'REJECTED' | 'APPROVED' | 'NOT_APPLICABLE'

export type ReservationStatus = 'NONE' | 'PENDING' | 'CONFIRMED' | 'RELEASED'
export type PublicationStatus = 'UNPUBLISHED' | 'PUBLISHED' | 'UNPUBLISHED_BY_ADMIN'

export type OfficerRoleId =
  | 'SENIOR_TREASURER' | 'ASSISTANT_ADVISOR' | 'SENIOR_ADVISOR' | 'FACULTY_DEAN'
  | 'ARTS_COUNCIL' | 'SPORTS_AUTHORITY' | 'VENUE_OFFICER' | 'DIRECTOR'

export interface OfficerRole { id: OfficerRoleId; label: string }

export interface User {
  id: string
  name: string
  email: string
  role: Role
  /** society reps */
  societyId?: string
  position?: string
  /** officers */
  officerRole?: OfficerRoleId
  faculty?: string
  status: 'active' | 'pending' | 'suspended'
}

export type SocietyStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'INACTIVE' | 'INFO_REQUESTED'

export interface Representative {
  id: string
  fullName: string
  regNo: string
  email: string
  phone: string
  position: string
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REPLACEMENT_REQUESTED'
  userId?: string
}

export interface Society {
  id: string
  name: string
  faculty: string
  category: string
  email: string
  description: string
  status: SocietyStatus
  logoText: string
  coverTone: string
  documents: string[]
  representatives: Representative[]
  social: { label: string; href: string }[]
  contact?: string
  submittedAt: string
  adminNote?: string
}

export interface Venue {
  id: string
  name: string
  kind: 'UNIVERSITY' | 'EXTERNAL'
  location: string
  capacity: number | null
  facilities: string[]
  rules: string
  managed: boolean
  blockedDates: { date: string; reason: 'MAINTENANCE' | 'UNAVAILABLE'; note: string }[]
}

export interface Reservation {
  id: string
  venueId: string
  requestId: string | null
  title: string
  date: string
  start: string
  end: string
  status: 'PENDING' | 'CONFIRMED'
}

export interface EventCategory { id: string; label: string; icon: string }

export interface TicketTier { name: string; price: number; currency: 'LKR' }

export interface PublicEvent {
  id: string
  requestId?: string
  title: string
  titleSi?: string
  category: string
  societyId: string
  organizerName: string
  faculty: string
  date: string | null
  dateNote?: string
  start?: string
  end?: string
  timeNote?: string
  venueName: string
  admission: 'FREE' | 'PAID' | 'UNKNOWN'
  tiers?: TicketTier[]
  description: string
  poster: string
  posterW: number
  posterH: number
  externalTicketLabel?: string
  externalTicketUrl?: string
  registrationUrl?: string
  contact?: string
  schedule?: { time: string; item: string }[]
  published: boolean
  demo?: boolean
}

export interface FormDocument { name: string; size: number; kind: string; dataUrl?: string }

export interface RequestForm {
  // Step 1 applicant
  applicantName: string
  applicantRegNo: string
  applicantEmail: string
  applicantPhone: string
  applicantPosition: string
  // Step 2 event
  title: string
  purpose: string
  description: string
  eventType: string
  organizingBodies: string
  expectedParticipants: number
  // Step 3 venue
  venueId: string
  externalVenueName: string
  date: string
  start: string
  end: string
  soundAmplification: 'YES' | 'NO'
  soundDetails: string
  // Step 4 finance
  ticketed: 'YES' | 'NO'
  tiers: TicketTier[]
  estimatedBudget: number
  fundingSource: string
  externalSponsors: string
  otherPermissions: string[]
  otherPermissionsNote: string
  guestsOutsideUniversity: 'YES' | 'NO'
  guestDetails: string
  // Step 5 docs
  documents: FormDocument[]
  // Public info
  publicTitle: string
  publicDescription: string
  publicCategory: string
  publicContact: string
  registrationUrl: string
  ticketUrl: string
  admissionDetails: string
  poster?: { name: string; dataUrl: string; w: number; h: number } | null
  // Step 6
  declaration: boolean
}

export interface StageInstance {
  id: string
  roleId: OfficerRoleId
  label: string
  applicable: boolean
  reason?: string
  status: StageStatus
  decidedBy?: string
  decidedByName?: string
  decidedAt?: string
  comment?: string
  version?: number
}

export interface ActivityEntry { at: string; actor: string; action: string; version: number }

export interface EventRequest {
  id: string
  societyId: string
  createdBy: string
  version: number
  status: AppStatus
  form: RequestForm
  stages: StageInstance[]
  currentStage: number
  reservation: ReservationStatus
  publication: PublicationStatus
  submittedAt?: string
  updatedAt: string
  finalApprovedAt?: string
  correctionFromStage?: number
  lastSubmittedForm?: Pick<RequestForm, 'venueId' | 'date' | 'start' | 'end' | 'expectedParticipants' | 'estimatedBudget' | 'ticketed' | 'soundAmplification'>
  history: ActivityEntry[]
  cancelRequested?: boolean
  cancelledReason?: string
  demo?: boolean
}

export interface Notification {
  id: string
  userId: string
  kind: string
  title: string
  body: string
  link?: string
  at: string
  read: boolean
}

export interface AuditEntry { id: string; at: string; actor: string; action: string; target: string }

export interface WorkflowStageDef {
  id: string
  roleId: OfficerRoleId
  label: string
  condition: { type: 'ALWAYS' } | { type: 'CATEGORY'; categories: string[] } | { type: 'VENUE_MANAGED' } | { type: 'FACULTY'; faculties: string[] }
  locked?: boolean
}

export interface WorkflowTemplate {
  id: string
  name: string
  active: boolean
  stages: WorkflowStageDef[]
  requiredDocuments: string[]
  minLeadDays: number
}

export interface DB {
  v: number
  societies: Society[]
  users: User[]
  requests: EventRequest[]
  events: PublicEvent[]
  reservations: Reservation[]
  venues: Venue[]
  notifications: Notification[]
  audit: AuditEntry[]
  workflow: WorkflowTemplate
  categories: EventCategory[]
  officerRoles: OfficerRole[]
  positions: string[]
}
