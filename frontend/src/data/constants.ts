import type { RequestForm, AppStatus, EventCategory, OfficerRole } from '@/types'

export const FACULTIES = [
  'Faculty of Humanities', 'Faculty of Social Sciences', 'Faculty of Science',
  'Faculty of Commerce and Management Studies', 'Faculty of Medicine', 'Faculty of Computing and Technology',
]
export const SOCIETY_CATEGORIES = ['Cultural', 'Academic', 'Sports', 'Community Service', 'Professional', 'Arts & Media', 'Faith & Wellbeing']
export const EVENT_TYPES = ['Concert / Musical show', 'Exhibition', 'Competition', 'Workshop / Seminar', 'Sports meet', 'Cultural festival', 'Fashion show', 'Networking / Career', 'Community / Volunteering', 'Other']
export const OTHER_PERMISSIONS = ['Police clearance', 'Fire & safety clearance', 'Performing-rights / music licence', 'Foreign guest approval', 'Faculty / department permission', 'Sponsor agreement']

export const CATEGORIES: EventCategory[] = [
  { id: 'Music and Entertainment', label: 'Music and Entertainment', icon: 'Music' },
  { id: 'Fashion and Lifestyle', label: 'Fashion and Lifestyle', icon: 'Shirt' },
  { id: 'Arts and Culture', label: 'Arts and Culture', icon: 'Palette' },
  { id: 'Academic', label: 'Academic', icon: 'GraduationCap' },
  { id: 'Exhibitions', label: 'Exhibitions', icon: 'Frame' },
  { id: 'Workshops and Seminars', label: 'Workshops and Seminars', icon: 'Presentation' },
  { id: 'Sports', label: 'Sports', icon: 'Trophy' },
  { id: 'Competitions', label: 'Competitions', icon: 'Medal' },
  { id: 'Career and Networking', label: 'Career and Networking', icon: 'Handshake' },
  { id: 'Community and Volunteering', label: 'Community and Volunteering', icon: 'HeartHandshake' },
]

export const OFFICER_ROLES: OfficerRole[] = [
  { id: 'ASSISTANT_ADVISOR', label: 'Assistant Student Advisor' },
  { id: 'SENIOR_ADVISOR', label: 'Senior Student Advisor' },
  { id: 'FACULTY_DEAN', label: 'Faculty Dean' },
  { id: 'ARTS_COUNCIL', label: 'Arts Council Authority' },
  { id: 'SPORTS_AUTHORITY', label: 'Sports Authority' },
  { id: 'VENUE_OFFICER', label: 'Venue Officer' },
  { id: 'DIRECTOR', label: 'Director of Student Welfare' },
]

export const TICKET_FORMAT_LABELS = {
  ELECTRONIC: 'Electronic tickets only',
  PRINTED: 'Printed tickets only',
  BOTH: 'Printed and electronic tickets',
} as const

export const POSITIONS = ['President', 'Secretary', 'Treasurer']

export const STATUS_META: Record<AppStatus, { label: string; tone: 'neutral' | 'info' | 'warn' | 'ok' | 'err' | 'maroon'; icon: string }> = {
  DRAFT: { label: 'Draft', tone: 'neutral', icon: 'FilePen' },
  SUBMITTED: { label: 'Submitted', tone: 'info', icon: 'Send' },
  UNDER_REVIEW: { label: 'Under review', tone: 'info', icon: 'Hourglass' },
  CHANGES_REQUESTED: { label: 'Changes requested', tone: 'warn', icon: 'MessageSquareWarning' },
  REJECTED: { label: 'Rejected', tone: 'err', icon: 'CircleX' },
  APPROVED: { label: 'Approved', tone: 'ok', icon: 'CircleCheck' },
  PUBLISHED: { label: 'Published', tone: 'maroon', icon: 'Globe' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', icon: 'Ban' },
}

export function blankForm(): RequestForm {
  return {
    applicantName: '', applicantRegNo: '', applicantEmail: '', applicantPhone: '', applicantPosition: '',
    title: '', purpose: '', description: '', eventType: '', organizingBodies: '', expectedParticipants: 0,
    venueId: '', externalVenueName: '', date: '', start: '', end: '', soundAmplification: 'NO', soundDetails: '',
    ticketed: 'NO', ticketFormat: 'ELECTRONIC', tiers: [], estimatedBudget: 0, fundingSource: '', externalSponsors: '',
    otherPermissions: [], otherPermissionsNote: '', guestsOutsideUniversity: 'NO', guestDetails: '',
    documents: [],
    publicTitle: '', publicDescription: '', publicCategory: '', publicContact: '', registrationUrl: '', ticketUrl: '', admissionDetails: '',
    poster: null, declaration: false,
  }
}
