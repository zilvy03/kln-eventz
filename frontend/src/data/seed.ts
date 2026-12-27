import type { DB, EventRequest, PublicEvent, Society, User, Venue, WorkflowTemplate, Reservation } from '@/types'
import { CATEGORIES, FACULTIES, OFFICER_ROLES, POSITIONS, blankForm } from './constants'
import { buildStages, materialSnapshot } from '@/utils/workflow'
import { addDays, nowIso, todayColombo } from '@/utils/date'
import medkel from '@/assets/events/medkel-2026.webp'
import mrmiss from '@/assets/events/mr-miss-university-2026.webp'
import focus from '@/assets/events/focus-26.webp'
import stylish from '@/assets/events/stylish-marketer-2026.webp'
import talent from '@/assets/events/annual-talent-show.webp'
import science from '@/assets/events/science-cultural-2025.webp'
import agora from '@/assets/events/agora-2026.webp'
import vide from '@/assets/events/vide-musical.webp'

export const DB_VERSION = 6
const FCMS = FACULTIES[3], SCI = FACULTIES[2], MED = FACULTIES[4]

export const WORKFLOW: WorkflowTemplate = {
  id: 'wf_default', name: 'Standard event permission (proposed — confirm with university)', active: true,
  minLeadDays: 14,
  requiredDocuments: ['Signed event proposal', 'Budget estimate'],
  stages: [
    { id: 'st2', roleId: 'ASSISTANT_ADVISOR', label: 'Assistant Student Advisor', condition: { type: 'ALWAYS' } },
    { id: 'st3', roleId: 'SENIOR_ADVISOR', label: 'Senior Student Advisor', condition: { type: 'ALWAYS' } },
    { id: 'st4', roleId: 'FACULTY_DEAN', label: 'Faculty Dean', condition: { type: 'ALWAYS' } },
    { id: 'st5', roleId: 'ARTS_COUNCIL', label: 'Arts Council Authority', condition: { type: 'CATEGORY', categories: ['Music and Entertainment', 'Arts and Culture', 'Fashion and Lifestyle', 'Concert / Musical show', 'Cultural festival', 'Fashion show'] } },
    { id: 'st6', roleId: 'SPORTS_AUTHORITY', label: 'Sports Authority', condition: { type: 'CATEGORY', categories: ['Sports', 'Sports meet'] } },
    { id: 'st7', roleId: 'VENUE_OFFICER', label: 'Venue Officer', condition: { type: 'VENUE_MANAGED' } },
    { id: 'st8', roleId: 'DIRECTOR', label: 'Director of Student Welfare', condition: { type: 'ALWAYS' }, locked: true },
  ],
}

const soc = (id: string, name: string, faculty: string, category: string, description: string, logoText: string, tone: string, extra: Partial<Society> = {}): Society => ({
  id, name, faculty, category, email: `${id.replace('soc_', '')}@example.invalid`, description, status: 'VERIFIED', logoText, coverTone: tone,
  documents: ['Society constitution.pdf'], representatives: [], social: [], submittedAt: '2026-01-10T08:00:00.000Z', ...extra,
})

const rep = (i: number, name: string, pos: string, uid: string) => ({
  id: `rep_${uid}`, fullName: name, regNo: `DEMO/${2000 + i}`, email: `${uid}@example.invalid`, phone: '071 000 0000', position: pos, status: 'VERIFIED' as const, userId: uid,
})

const societies: Society[] = [
  soc('soc_fm', 'Future Marketers', FCMS, 'Professional', 'Student marketing community of the Department of Marketing Management — organisers of the Annual Talent Show.', 'FM', '#711C32', {
    representatives: [rep(1, 'Demo President', 'President', 'u_fm_pres'), rep(2, 'Demo Secretary', 'Secretary', 'u_fm_sec'), rep(3, 'Demo Treasurer', 'Treasurer', 'u_fm_tre')],
    social: [{ label: 'Facebook', href: '#' }, { label: 'Instagram', href: '#' }],
  }),
  soc('soc_mm', 'Department of Marketing Management', FCMS, 'Academic', 'Organising unit behind Stylish Marketer, the department’s annual fashion and marketing showcase.', 'MM', '#202020'),
  soc('soc_rotaract', 'Rotaract Club, University of Kelaniya', FACULTIES[1], 'Community Service', 'Service-minded club organising community projects and the Mr. & Miss University pageant.', 'RC', '#B69A60'),
  soc('soc_vide', 'ViDE Club — Literature & Culture Avenue', FACULTIES[0], 'Arts & Media', 'The Literature & Culture Avenue of the ViDE Club, presenting music and cultural evenings.', 'VD', '#561224'),
  soc('soc_sci', 'Students’ Council, Faculty of Science', SCI, 'Cultural', 'Elected student body of the Faculty of Science, organising cultural and welfare events.', 'SC', '#2f4a43'),
  soc('soc_fin', 'Department of Finance', FCMS, 'Academic', 'Department of Finance — presenter of AGORA 2026.', 'DF', '#1d3a5f'),
  soc('soc_med', 'MedKel Organising Committee', MED, 'Academic', 'Faculty of Medicine committee behind the MedKel Medical Exhibition.', 'MK', '#6b6b65'),
  soc('soc_focus', 'FOCUS’26 Organising Committee', FACULTIES[5], 'Arts & Media', 'Organising committee of the FOCUS’26 photography exhibition. (Organiser name is not printed on the poster — to be confirmed.)', 'F6', '#1f4fd8'),
  soc('soc_debate', 'Kelaniya Debating Union (demo registration)', FACULTIES[0], 'Academic', 'Demonstration registration awaiting administrator verification.', 'KD', '#6b6b65', {
    status: 'PENDING', submittedAt: nowIso(),
    representatives: [
      { id: 'rep_d1', fullName: 'Demo Applicant One', regNo: 'DEMO/3001', email: 'd1@example.invalid', phone: '071 000 0000', position: 'President', status: 'PENDING' },
      { id: 'rep_d2', fullName: 'Demo Applicant Two', regNo: 'DEMO/3002', email: 'd2@example.invalid', phone: '071 000 0000', position: 'Secretary', status: 'PENDING' },
      { id: 'rep_d3', fullName: 'Demo Applicant Three', regNo: 'DEMO/3003', email: 'd3@example.invalid', phone: '071 000 0000', position: 'Treasurer', status: 'PENDING' },
    ],
  }),
]

const users: User[] = [
  { id: 'u_fm_pres', name: 'Demo President (Future Marketers)', email: 'president@demo.kln', role: 'society', societyId: 'soc_fm', position: 'President', status: 'active' },
  { id: 'u_fm_sec', name: 'Demo Secretary (Future Marketers)', email: 'secretary@demo.kln', role: 'society', societyId: 'soc_fm', position: 'Secretary', status: 'active' },
  { id: 'u_fm_tre', name: 'Demo Treasurer (Future Marketers)', email: 'treasurer@demo.kln', role: 'society', societyId: 'soc_fm', position: 'Treasurer', status: 'active' },
  ...FACULTIES.flatMap((faculty, i): User[] => [
    ...[0, 1].map((slot): User => {
      const suffix = i === 3 && slot === 0 ? '' : `${i}-${slot + 1}`
      return { id: `o_asa${suffix}`, name: `Assistant Student Advisor ${slot + 1} · ${faculty}`, email: `asa${suffix}@demo.kln`, role: 'officer', officerRole: 'ASSISTANT_ADVISOR', faculty, status: 'active' }
    }),
    { id: i === 3 ? 'o_ssa' : `o_ssa${i}`, name: `Senior Student Advisor · ${faculty}`, email: i === 3 ? 'ssa@demo.kln' : `ssa${i}@demo.kln`, role: 'officer', officerRole: 'SENIOR_ADVISOR', faculty, status: 'active' },
  ]),
  ...FACULTIES.map((f, i): User => ({ id: `o_dean${i}`, name: `Dean — ${f.replace('Faculty of ', '')} (demo)`, email: `dean${i}@demo.kln`, role: 'officer', officerRole: 'FACULTY_DEAN', faculty: f, status: 'active' })),
  ...['v_dharmaloka', 'v_lt', 'v_open'].map((venueId, i): User => ({
    id: i ? `o_venue${i}` : 'o_venue', name: `Venue Officer ${i + 1} (demo)`, email: i ? `venue${i}@demo.kln` : 'venue@demo.kln',
    role: 'officer', officerRole: 'VENUE_OFFICER', venueId, status: 'active',
  })),
  { id: 'o_arts', name: 'Arts Council Authority (demo)', email: 'arts@demo.kln', role: 'officer', officerRole: 'ARTS_COUNCIL', status: 'active' },
  { id: 'o_sports', name: 'Sports Authority (demo)', email: 'sports@demo.kln', role: 'officer', officerRole: 'SPORTS_AUTHORITY', status: 'active' },
  { id: 'dir', name: 'Director of Student Welfare (demo)', email: 'director@demo.kln', role: 'director', officerRole: 'DIRECTOR', status: 'active' },
  { id: 'adm', name: 'System Administrator (demo)', email: 'admin@demo.kln', role: 'admin', status: 'active' },
]

const venues: Venue[] = [
  { id: 'v_dharmaloka', name: 'Dharmaloka Hall', kind: 'UNIVERSITY', location: 'University of Kelaniya', capacity: null, facilities: ['Stage', 'Sound system', 'Stage lighting', 'Air conditioning'], rules: 'Capacity and facilities are to be verified by the Venue Officer. Setup access is scheduled with the venue office.', managed: true, blockedDates: [] },
  { id: 'v_lt', name: 'Lecture Theatre Complex (demo venue)', kind: 'UNIVERSITY', location: 'University of Kelaniya', capacity: null, facilities: ['Projector', 'PA system'], rules: 'Demo venue record. Daytime events only.', managed: true, blockedDates: [] },
  { id: 'v_open', name: 'Open-Air Space (demo venue)', kind: 'UNIVERSITY', location: 'University of Kelaniya', capacity: null, facilities: ['Power access'], rules: 'Demo venue record. Weather contingency required.', managed: true, blockedDates: [] },
  { id: 'v_ext', name: 'External venue (specify in request)', kind: 'EXTERNAL', location: 'Outside the university', capacity: null, facilities: [], rules: 'External venues are not managed by the university and are not part of the reservation inventory.', managed: false, blockedDates: [] },
]

const ev = (e: Partial<PublicEvent> & Pick<PublicEvent, 'id' | 'title' | 'category' | 'societyId' | 'organizerName' | 'faculty' | 'poster' | 'posterW' | 'posterH' | 'description'>): PublicEvent => ({
  date: null, venueName: 'Venue to be confirmed', admission: 'UNKNOWN', published: true, demo: true, ...e,
})

const events: PublicEvent[] = [
  ev({ id: 'stylish-marketer-2026', title: 'Stylish Marketer 2026 — Grand Finale', category: 'Fashion and Lifestyle', societyId: 'soc_mm', organizerName: 'Department of Marketing Management', faculty: FCMS, poster: stylish, posterW: 1638, posterH: 2048,
    date: '2026-11-06', start: '18:00', timeNote: 'Onwards', venueName: 'Dharmaloka Hall, University of Kelaniya', admission: 'PAID',
    tiers: [{ name: 'Standard', price: 500, currency: 'LKR' }, { name: 'Silver', price: 1000, currency: 'LKR' }, { name: 'Gold', price: 2000, currency: 'LKR' }, { name: 'VIP', price: 5000, currency: 'LKR' }],
    externalTicketLabel: 'Ticket information on poster: eventshere.com', description: 'The grand finale of Stylish Marketer 2026. Ticket categories and prices are exactly as printed on the poster. Check the organiser for availability.' }),
  ev({ id: 'vide-musical', title: 'Musical Night by the Literature & Culture Avenue', category: 'Music and Entertainment', societyId: 'soc_vide', organizerName: 'Literature & Culture Avenue, ViDE Club', faculty: FACULTIES[0], poster: vide, posterW: 1080, posterH: 1080,
    date: '2026-11-25', dateNote: 'Year not printed on poster — demo data', start: '18:00', timeNote: 'Onwards', venueName: 'Dharmaloka Hall, University of Kelaniya', admission: 'PAID',
    tiers: [{ name: 'Standing', price: 1500, currency: 'LKR' }, { name: 'Back seating', price: 2000, currency: 'LKR' }, { name: 'Front seating', price: 3000, currency: 'LKR' }],
    description: 'A musical evening organised by the Literature & Culture Avenue of the ViDE Club, University of Kelaniya. Prices as printed on the poster.' }),
  ev({ id: 'annual-talent-show', title: 'Annual Talent Show', category: 'Arts and Culture', societyId: 'soc_fm', organizerName: 'Future Marketers', faculty: FCMS, poster: talent, posterW: 1638, posterH: 2048,
    date: '2026-10-05', dateNote: 'Year not printed on poster — demo data', start: '18:00', venueName: 'University of Kelaniya (hall as printed on poster)', admission: 'UNKNOWN',
    description: 'The annual talent show presented by Future Marketers of the Department of Marketing Management.' }),
  ev({ id: 'focus-26', title: 'FOCUS’26 — Photography Exhibition', category: 'Exhibitions', societyId: 'soc_focus', organizerName: 'FOCUS’26 Organising Committee', faculty: FACULTIES[5], poster: focus, posterW: 2048, posterH: 2048,
    date: null, dateNote: 'Thu 5 – Sun 8, 8 am – 6 pm (month not printed on poster)', timeNote: '8:00 AM – 6:00 PM daily', venueName: 'Dharmaloka Hall, University of Kelaniya', admission: 'UNKNOWN',
    description: 'A four-day photography exhibition at Dharmaloka Hall. The poster prints the weekdays and dates but not the month; the organiser will confirm.' }),
  ev({ id: 'mr-miss-university-2026', title: 'Mr. & Miss University 2026 — Grand Finale', category: 'Music and Entertainment', societyId: 'soc_rotaract', organizerName: 'Rotaract Club, University of Kelaniya', faculty: FACULTIES[1], poster: mrmiss, posterW: 1080, posterH: 1080,
    date: null, dateNote: 'Date to be confirmed by organiser', start: '17:00', timeNote: 'Onwards', venueName: 'Cinnamon Lakeside, Colombo (external venue)', admission: 'UNKNOWN',
    externalTicketLabel: 'Booking via PickMe Explore (as printed on poster)', description: 'The grand finale of the Mr. & Miss University 2026 pageant at an external venue. Booking is through the ticketing partner printed on the poster.' }),
  ev({ id: 'agora-2026', title: 'AGORA 2026 — The Legend Comes Alive', category: 'Competitions', societyId: 'soc_fin', organizerName: 'Department of Finance', faculty: FCMS, poster: agora, posterW: 1080, posterH: 1080,
    date: null, dateNote: 'Date to be confirmed by organiser', venueName: 'Venue to be confirmed', admission: 'UNKNOWN',
    description: 'AGORA 2026, proudly presented by the Department of Finance, University of Kelaniya.' }),
  ev({ id: 'medkel-2026', title: 'MedKel 2026 — Medical Exhibition', titleSi: 'වෛද්‍ය ප්‍රදර්ශනය 2026', category: 'Exhibitions', societyId: 'soc_med', organizerName: 'Faculty of Medicine', faculty: MED, poster: medkel, posterW: 1600, posterH: 1600,
    date: null, dateNote: 'Date to be confirmed by organiser', venueName: 'Faculty of Medicine, University of Kelaniya', admission: 'UNKNOWN',
    description: 'The MedKel Medical Exhibition 2026, celebrating the Faculty of Medicine’s 35th anniversary. Ticket counters are mentioned on the poster; admission details are to be confirmed.' }),
  ev({ id: 'science-cultural-2025', title: 'Cultural Evening — Students’ Council, Faculty of Science', category: 'Arts and Culture', societyId: 'soc_sci', organizerName: 'Students’ Council, Faculty of Science', faculty: SCI, poster: science, posterW: 2048, posterH: 2048,
    date: null, dateNote: 'Poster marked 2025 — date not printed', start: '19:00', venueName: 'University of Kelaniya', admission: 'UNKNOWN',
    description: 'A cultural event organised by the Students’ Council of the Faculty of Science, University of Kelaniya (2025 edition).' }),
]

const D = todayColombo()
function mkRequest(n: number, title: string, stage: 'draft' | 'st2' | 'changes' | 'director', daysAhead: number, venueId: string, cat: string): EventRequest {
  const form = {
    ...blankForm(), applicantName: 'Demo President', applicantRegNo: 'DEMO/2001', applicantEmail: 'president@demo.kln', applicantPhone: '071 000 0000', applicantPosition: 'President',
    title, purpose: 'Demonstration request used to preview the workflow.', description: `${title} — demonstration application.`, eventType: cat === 'Academic' ? 'Workshop / Seminar' : 'Concert / Musical show',
    organizingBodies: 'Future Marketers', expectedParticipants: 150, venueId, date: addDays(D, daysAhead), start: '14:00', end: '17:00',
    ticketed: stage === 'director' ? 'YES' as const : 'NO' as const, tiers: stage === 'director' ? [{ name: 'General admission', price: 500, currency: 'LKR' as const }] : [], documents: [{ name: 'Event proposal (demo).pdf', size: 184320, kind: 'application/pdf' }], estimatedBudget: 85000, fundingSource: 'Society funds', declaration: true, publicTitle: title, publicDescription: `${title}, organised by Future Marketers.`, publicCategory: cat,
    publicContact: 'futuremarketers@example.invalid', admissionDetails: 'Free admission',
    poster: { name: 'Demo poster', dataUrl: stylish, w: 1080, h: 1350 },
  }
  const tpl = WORKFLOW
  const venue = venues.find((v) => v.id === venueId)
  const society = societies[0]
  const stages = buildStages(tpl, form, venue, society, 1)
  const base: EventRequest = {
    id: `REQ-2026-${String(n).padStart(4, '0')}`, societyId: 'soc_fm', createdBy: 'u_fm_pres', version: 1, status: 'DRAFT', form, stages: [], currentStage: -1,
    reservation: 'NONE', publication: 'UNPUBLISHED', updatedAt: nowIso(), history: [{ at: nowIso(), actor: 'Demo President', action: 'Created draft', version: 1 }], demo: true,
  }
  if (stage === 'draft') return base
  const decide = (i: number, status: 'RECOMMENDED' | 'CHANGES_REQUESTED', comment: string) => { stages[i].status = status; stages[i].decidedAt = nowIso(); stages[i].decidedByName = 'Demo officer'; stages[i].comment = comment }
  base.stages = stages; base.submittedAt = nowIso(); base.lastSubmittedForm = materialSnapshot(form)
  base.history.push({ at: nowIso(), actor: 'Demo President', action: 'Submitted application', version: 1 })
  if (stage === 'st2') { base.status = 'SUBMITTED'; base.currentStage = 0; return base }
  if (stage === 'changes') {
    decide(0, 'CHANGES_REQUESTED', 'Please attach the signed proposal and clarify the guest list.')
    base.status = 'CHANGES_REQUESTED'; base.currentStage = 0; base.correctionFromStage = 0; return base
  }
  // director queue: everything before director recommended
  stages.forEach((s, i) => { if (s.applicable && s.roleId !== 'DIRECTOR') decide(i, 'RECOMMENDED', 'Recommended.') })
  const di = stages.findIndex((s) => s.roleId === 'DIRECTOR'); stages[di].status = 'PENDING'; base.status = 'UNDER_REVIEW'; base.currentStage = di
  return base
}

const requests: EventRequest[] = [
  mkRequest(1, 'Public Speaking Workshop', 'st2', 35, 'v_lt', 'Workshops and Seminars'),
  mkRequest(2, 'Brand Strategy Seminar', 'draft', 50, 'v_lt', 'Academic'),
  mkRequest(3, 'Campus Music Evening', 'changes', 45, 'v_dharmaloka', 'Music and Entertainment'),
  mkRequest(4, 'Career Networking Forum', 'director', 28, 'v_lt', 'Career and Networking'),
]

const reservations: Reservation[] = [
  { id: 'res_1', venueId: 'v_dharmaloka', requestId: null, title: 'Stylish Marketer 2026', date: '2026-11-06', start: '16:00', end: '23:00', status: 'CONFIRMED' },
  { id: 'res_2', venueId: 'v_dharmaloka', requestId: null, title: 'ViDE Musical Night', date: '2026-11-25', start: '16:00', end: '23:00', status: 'CONFIRMED' },
  { id: 'res_3', venueId: 'v_dharmaloka', requestId: null, title: 'Confirmed university event (demo)', date: addDays(D, 45), start: '09:00', end: '18:00', status: 'CONFIRMED' },
  { id: 'res_4', venueId: 'v_lt', requestId: null, title: 'Pending request (demo)', date: addDays(D, 35), start: '09:00', end: '12:00', status: 'PENDING' },
]
venues[2].blockedDates.push({ date: addDays(D, 40), reason: 'MAINTENANCE', note: 'Ground maintenance (demo)' })

export function seedDB(): DB {
  return {
    v: DB_VERSION, societies, users, requests, events, reservations, venues,
    notifications: [
      { id: 'n1', userId: 'u_fm_pres', kind: 'CORRECTIONS', title: 'Corrections requested', body: 'Assistant Student Advisor requested changes to “Campus Music Evening”.', link: '/dashboard/society/requests/REQ-2026-0003/tracking', at: nowIso(), read: false },
      { id: 'n2', userId: 'o_asa', kind: 'ASSIGNMENT', title: 'New approval assignment', body: '“Public Speaking Workshop” is awaiting your review.', link: '/dashboard/officer/requests/REQ-2026-0001', at: nowIso(), read: false },
      { id: 'n3', userId: 'dir', kind: 'ASSIGNMENT', title: 'Awaiting final approval', body: '“Career Networking Forum” is ready for your decision.', link: '/dashboard/director/requests/REQ-2026-0004', at: nowIso(), read: false },
      { id: 'n4', userId: 'adm', kind: 'REGISTRATION', title: 'Society registration submitted', body: 'Kelaniya Debating Union is awaiting verification.', link: '/dashboard/admin/societies', at: nowIso(), read: false },
    ],
    audit: [{ id: 'a0', at: nowIso(), actor: 'system', action: 'Demo data initialised', target: '—' }],
    workflow: WORKFLOW, categories: CATEGORIES, officerRoles: OFFICER_ROLES, positions: POSITIONS,
  }
}
