import { useState } from 'react'
import { FileText } from 'lucide-react'
import type { EventRequest, RequestForm } from '@/types'
import { TICKET_FORMAT_LABELS } from '@/data/constants'
import { useDB } from '@/services/store'
import { Dialog, Card, Badge } from '@/components/common/ui'
import { formatDate, formatTime } from '@/utils/date'
import { wantsPublicPost } from '@/utils/workflow'

const Row = ({ k, v }: { k: string; v?: React.ReactNode }) => (
  <div className="grid gap-1 py-2.5 text-sm sm:grid-cols-[200px_1fr] sm:gap-6"><dt className="text-ink-2">{k}</dt><dd className="min-w-0 break-words">{v || <span className="text-ink-2">—</span>}</dd></div>
)
const Group = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section><h3 className="eyebrow mb-1 mt-6 first:mt-0">{title}</h3><dl className="divide-y divide-line border-y border-line">{children}</dl></section>
)

/** Internal permission application (private view — never shown publicly). */
export function InternalApplication({ f, societyName }: { f: RequestForm; societyName?: string }) {
  const db = useDB()
  const venue = db.venues.find((v) => v.id === f.venueId)
  return (
    <div>
      <Group title="Applicant & society">
        <Row k="Society" v={societyName} /><Row k="Applicant" v={`${f.applicantName} (${f.applicantPosition})`} />
        <Row k="Faculty" v={f.faculty} />
        <Row k="Registration no." v={f.applicantRegNo} /><Row k="Contact" v={`${f.applicantEmail} · ${f.applicantPhone}`} />
      </Group>
      {f.merchandise ? <Group title="University merchandise">
        <Row k="Item" v={f.title} /><Row k="Description and logo use" v={f.publicDescription} />
        <Row k="Unit price" v={`LKR ${f.merchandise.price.toLocaleString()}`} /><Row k="Units available" v={f.merchandise.stock} />
      </Group> : <>
      <Group title="Event information">
        <Row k="Event title" v={f.title} /><Row k="Event type" v={f.eventType} /><Row k="Purpose" v={f.purpose} /><Row k="Description" v={f.description} />
        <Row k="Organizing bodies" v={f.organizingBodies} /><Row k="Expected participants" v={f.expectedParticipants} />
      </Group>
      <Group title="Venue, date & time">
        <Row k="Venue" v={venue ? `${venue.name}${venue.managed ? '' : ` — ${f.externalVenueName}`}` : '—'} />
        <Row k="Date" v={f.date ? formatDate(f.date, { weekday: true }) : ''} /><Row k="Time" v={f.start ? `${formatTime(f.start)} – ${formatTime(f.end)}` : ''} />
        {f.sportsEquipment && <Row k="Sports ground and equipment" v={f.sportsEquipment} />}
        <Row k="Sound amplification" v={f.soundAmplification === 'YES' ? `Yes — ${f.soundDetails}` : 'No'} />
      </Group>
      <Group title="Financial, ticket & other requirements">
        <Row k="Attendance" v={f.allowOutside === false ? 'University only' : 'University and outside attendees'} />
        {f.ticketed === 'YES' && <Row k="Ticket format" v={TICKET_FORMAT_LABELS[f.ticketFormat ?? 'ELECTRONIC']} />}
        {f.ticketed === 'YES' && f.ticketFormat && f.ticketFormat !== 'ELECTRONIC' && <Row k="Printed ticket sales" v={f.printedTicketDetails} />}
        <Row k="Ticketed event" v={f.ticketed === 'YES' ? f.tiers.map((t) => `${t.name}: LKR ${t.price.toLocaleString()}${f.allowOutside && t.outsidePrice !== undefined ? ` (outside: LKR ${t.outsidePrice.toLocaleString()})` : ''}`).join(' · ') : 'No'} />
        <Row k="Estimated budget" v={`${f.estimatedBudget.toLocaleString()} LKR`} /><Row k="Funding source" v={f.fundingSource} /><Row k="Sponsors" v={f.externalSponsors} />
        <Row k="Other permissions" v={f.otherPermissions.length ? f.otherPermissions.join(', ') + (f.otherPermissionsNote ? ` — ${f.otherPermissionsNote}` : '') : 'None declared'} />
        <Row k="Outside guests" v={f.guestsOutsideUniversity === 'YES' ? f.guestDetails : 'No'} />
      </Group>
      </>}
    </div>
  )
}

export function PublicListingPreview({ f }: { f: RequestForm }) {
  return (
    <div className="grid gap-6 sm:grid-cols-[180px_1fr]">
      {f.poster ? <img src={f.poster.dataUrl} alt="Uploaded poster preview" width={f.poster.w} height={f.poster.h} className="w-full rounded-md" /> : <div className="grid aspect-square place-items-center rounded-md border border-dashed border-line bg-bg text-center text-xs text-ink-2">No poster uploaded</div>}
      <dl className="divide-y divide-line border-y border-line"><Row k="Public title" v={f.publicTitle} /><Row k="Category" v={f.publicCategory} /><Row k="Description" v={f.publicDescription} /><Row k="Public contact" v={f.publicContact} /><Row k="Admission" v={f.admissionDetails} />
        <Row k="Registration link" v={f.registrationUrl} /><Row k="Ticket link" v={f.ticketUrl} /></dl>
    </div>
  )
}

export function DocumentList({ f }: { f: RequestForm }) {
  const [open, setOpen] = useState<number | null>(null)
  const documents = f.treasurerLetter ? [f.treasurerLetter, ...f.documents] : f.documents
  if (!documents.length) return <p className="text-sm text-ink-2">No documents attached.</p>
  const d = open !== null ? documents[open] : null
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2">
        {documents.map((x, i) => (
          <li key={i}><button onClick={() => setOpen(i)} className="flex w-full items-center gap-3 rounded-md border border-line bg-white p-3 text-left hover:border-ink">
            {x.dataUrl && x.kind.startsWith('image/') ? <img src={x.dataUrl} alt="" className="size-12 rounded object-cover" /> : <span className="grid size-12 place-items-center rounded bg-bg-2"><FileText className="size-5 text-ink-2" /></span>}
            <span className="min-w-0 text-sm"><span className="block truncate font-medium">{x === f.treasurerLetter ? `Senior Treasurer approval letter · ${x.name}` : x.name}</span><span className="text-xs text-ink-2">{Math.ceil(x.size / 1024)} KB · Preview</span></span></button></li>
        ))}
      </ul>
      <Dialog open={!!d} onClose={() => setOpen(null)} title={d?.name ?? ''} wide>
        {d?.dataUrl && d.kind.startsWith('image/') ? <img src={d.dataUrl} alt={d.name} className="mx-auto max-h-[55vh] rounded" /> : <div className="space-y-3 text-sm text-ink-2"><FileText className="size-10" /><p>{d?.name} — {d && Math.ceil(d.size / 1024)} KB.</p>{d?.dataUrl?.startsWith('data:application/pdf;base64,') ? <a href={d.dataUrl} download={d.name} className="link-u">Download PDF</a> : <p>Only the file metadata is available.</p>}</div>}
      </Dialog>
    </>
  )
}

export function ApplicationTabs({ req, societyName }: { req: EventRequest; societyName?: string }) {
  return (
    <div className="space-y-6">
      <Card title="Permission application" action={<Badge tone="neutral">Private · v{req.version}</Badge>}><InternalApplication f={req.form} societyName={societyName} /></Card>
      {req.academicSupervisor && <Card title="Academic staff assignment">
        <p>{req.academicSupervisor.name} · {req.academicSupervisor.mobile}</p>
        <p className="mt-2 text-sm text-ink-2">Responsible for staying until the event finishes.</p>
      </Card>}
      {req.venueReports && <Card title="Venue condition reports">
        <div className="grid gap-4 sm:grid-cols-2">{(['before', 'after'] as const).map((phase) => {
          const report = req.venueReports?.[phase]
          return report && <section key={phase}><h3 className="font-semibold">{phase === 'before' ? 'Before the event' : 'After the event'}</h3><p className="mt-2 text-sm">Venue condition · {report.venue}</p><p className="text-sm">Equipment condition · {report.equipment}</p><p className="mt-2 text-xs text-ink-2">{report.officer}</p></section>
        })}</div>
      </Card>}
      <Card title="Supporting documents"><DocumentList f={req.form} /></Card>
      {wantsPublicPost(req.form) && <Card title="Public listing & poster" action={<Badge tone="info">Public view</Badge>}><PublicListingPreview f={req.form} /></Card>}
    </div>
  )
}

