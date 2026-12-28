import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, CalendarPlus, Check, Link2, Share2, ShieldCheck, Ticket, FlaskConical, Mail } from 'lucide-react'
import { useApiQuery } from '@/hooks/useApiQuery'
import { getDB } from '@/services/store'
import { publishedEvents } from '@/utils/selectors'
import { Poster, Reveal, RevealText } from '@/components/common/misc'
import { Badge, Button, EmptyState, ErrorState, LinkButton, Skeleton } from '@/components/common/ui'
import { EventCard, admissionLabel, dateLabel, timeLabel } from '@/components/events/EventCard'
import { googleCalendarUrl, icsDownload } from '@/utils/date'

export default function EventDetailPage() {
  const { id } = useParams()
  const { data, isLoading, isError, refetch } = useApiQuery(['event', id], () => {
    const d = getDB(); const e = publishedEvents(d).find((x) => x.id === id)
    return { e, society: d.societies.find((s) => s.id === e?.societyId), related: publishedEvents(d).filter((x) => x.id !== id && (x.category === e?.category || x.societyId === e?.societyId)).slice(0, 3) }
  })
  const [copied, setCopied] = useState(false)
  const [calOpen, setCalOpen] = useState(false)

  if (isError) return <div className="container-x py-24"><ErrorState onRetry={() => refetch()} /></div>
  if (isLoading || !data) return <div className="container-x grid gap-10 py-16 lg:grid-cols-2"><Skeleton className="aspect-square" /><div className="space-y-4"><Skeleton className="h-10 w-3/4" /><Skeleton className="h-6 w-1/2" /><Skeleton className="h-40" /></div></div>
  const { e, society, related } = data
  if (!e) return <div className="container-x py-24"><EmptyState icon="" title="Event not found" body="This event doesn’t exist or isn’t published." action={<LinkButton to="/events">Back to events</LinkButton>} /></div>

  const share = async () => {
    const url = location.href
    if ('share' in navigator) { try { await navigator.share({ title: e.title, url }); return } catch { /* cancelled */ } }
    await navigator.clipboard?.writeText(url).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2500)
  }
  const official = !!e.requestId
  return (
    <article className="container-x py-8 md:py-14">
      <Link to="/events" className="inline-flex items-center gap-2 text-sm text-ink-2 hover:text-ink"><ArrowLeft className="size-4" />All events</Link>
      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-6">
          <div className="lg:sticky lg:top-24"><Reveal y={20}><Poster src={e.poster} w={e.posterW} h={e.posterH} alt={`Official poster: ${e.title}`} zoom={false} eager className="shadow-[0_30px_60px_-30px_rgba(0,0,0,.4)]" /></Reveal></div>
        </div>
        <div className="lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{e.category}</Badge>
            {official ? <Badge tone="ok" icon="CircleCheck"><ShieldCheck className="hidden" />Officially approved by the university</Badge>
              : <Badge tone="warn"><FlaskConical className="size-3.5" />Demonstration listing — approval not verified</Badge>}
          </div>
          <h1 className="mt-5 font-display text-[clamp(2.2rem,5vw,4.2rem)] font-bold leading-[0.95] tracking-[-0.035em]"><RevealText lines={[e.title]} /></h1>
          {e.titleSi && <p className="si mt-3 text-2xl text-ink-2" lang="si">{e.titleSi}</p>}
          <p className="mt-4 text-lg text-ink-2">Organized by {society ? <Link to={`/societies/${society.id}`} className="link-u font-medium text-ink">{e.organizerName}</Link> : e.organizerName}</p>

          <dl className="mt-10 grid gap-x-8 gap-y-6 border-y border-line py-8 sm:grid-cols-2">
            <div><dt className="eyebrow">Date</dt><dd className="mt-1.5 font-display text-2xl font-semibold tracking-tight">{dateLabel(e)}</dd>{e.date && e.dateNote && <dd className="mt-1 text-xs text-ink-2">{e.dateNote}</dd>}{!e.date && <dd className="mt-1 text-xs text-ink-2">No confirmed date has been published.</dd>}</div>
            <div><dt className="eyebrow">Time</dt><dd className="mt-1.5 font-display text-2xl font-semibold tracking-tight">{timeLabel(e)}</dd></div>
            <div><dt className="eyebrow">Venue</dt><dd className="mt-1.5 text-lg">{e.venueName}</dd></div>
            <div><dt className="eyebrow">Admission</dt><dd className="mt-1.5 text-lg">{admissionLabel(e)}</dd></div>
          </dl>

          <section className="mt-10"><h2 className="font-display text-2xl font-semibold tracking-tight">About this event</h2><p className="mt-3 max-w-prose leading-relaxed text-ink-2">{e.description}</p></section>
          {e.allowOutside !== undefined && <p className="mt-4 font-medium">{e.allowOutside ? 'Open to university and outside attendees' : 'University attendees only'}</p>}

          {e.tiers && (
            <section className="mt-10"><h2 className="font-display text-2xl font-semibold tracking-tight">Ticket categories</h2>
              <ul className="mt-4 divide-y divide-line border-y border-line">{e.tiers.map((t, index) => <li key={index} className="flex flex-wrap justify-between gap-2 py-3"><span>{t.name}</span><span className="font-display font-semibold">{e.allowOutside && t.outsidePrice !== undefined ? `Campus LKR ${t.price.toLocaleString()} · Outside LKR ${t.outsidePrice.toLocaleString()}` : `LKR ${t.price.toLocaleString()}`}</span></li>)}</ul>
            </section>
          )}
          {(e.ticketFormat === 'PRINTED' || e.ticketFormat === 'BOTH') && <section className="mt-10">
            <h2 className="font-display text-2xl font-semibold tracking-tight">Printed tickets</h2>
            <p className="mt-3 max-w-prose whitespace-pre-line text-ink-2">{e.printedTicketDetails?.trim() || 'Contact the organizing society to buy printed tickets directly.'}</p>
          </section>}
          {e.schedule && <section className="mt-10"><h2 className="font-display text-2xl font-semibold tracking-tight">Schedule</h2><ul className="mt-4 divide-y divide-line border-y border-line">{e.schedule.map((s) => <li key={s.time} className="flex gap-6 py-3"><span className="w-24 shrink-0 text-ink-2">{s.time}</span>{s.item}</li>)}</ul></section>}

          <div className="mt-10 flex flex-wrap gap-3">
            {official && e.admission === 'PAID' && e.ticketFormat !== 'PRINTED' && !!e.tiers?.length && <LinkButton to={`/checkout/${e.id}`} variant="maroon" size="lg"><Ticket className="size-4" />Buy electronic tickets</LinkButton>}
            {e.allowOutside !== false && e.externalTicketUrl && <a href={e.externalTicketUrl} target="_blank" rel="noreferrer noopener" className="inline-flex h-12 items-center gap-2 rounded-full bg-maroon px-7 text-sm font-medium text-white hover:bg-maroon-dark"><Ticket className="size-4" />External tickets<ArrowUpRight className="size-4" /></a>}
            {e.registrationUrl && <a href={e.registrationUrl} target="_blank" rel="noreferrer noopener" className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-7 text-sm font-medium text-bg hover:bg-black">Register<ArrowUpRight className="size-4" /></a>}
            {e.date && (
              <div className="relative"><Button variant="outline" size="lg" onClick={() => setCalOpen((o) => !o)} aria-expanded={calOpen}><CalendarPlus className="size-4" />Add to Calendar</Button>
                {calOpen && <div className="absolute left-0 top-14 z-10 w-56 rounded-lg border border-line bg-white p-1 shadow-lg">
                  <a className="block rounded-md px-3 py-2 text-sm hover:bg-bg" target="_blank" rel="noreferrer" href={googleCalendarUrl(e.title, e.date, e.start, e.end, e.venueName)}>Google Calendar</a>
                  <button className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-bg" onClick={() => { icsDownload(e.title, e.date!, e.start, e.end, e.venueName); setCalOpen(false) }}>Download .ics (Apple / Outlook)</button></div>}</div>
            )}
            <Button variant="light" size="lg" onClick={share}>{copied ? <Check className="size-4 text-ok" /> : 'share' in navigator ? <Share2 className="size-4" /> : <Link2 className="size-4" />}{copied ? 'Link copied' : 'Share Event'}</Button>
          </div>
          {!e.externalTicketUrl && e.externalTicketLabel && <p className="mt-4 text-sm text-ink-2"><Ticket className="mr-1.5 inline size-4" />{e.externalTicketLabel}</p>}
          {e.contact && <p className="mt-6 flex items-center gap-2 text-sm text-ink-2"><Mail className="size-4" />Organizer contact: <span className="text-ink">{e.contact}</span></p>}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-28 hairline pt-10"><h2 className="font-display text-h3 font-semibold">Related events</h2>
          <div className="mt-8 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">{related.map((r) => <EventCard key={r.id} e={r} />)}</div></section>
      )}
    </article>
  )
}
