import { Link } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, Clock, MapPin } from 'lucide-react'
import type { PublicEvent } from '@/types'
import { Poster } from '@/components/common/misc'
import { Badge } from '@/components/common/ui'
import { formatDate, formatTime, parts, MONTHS_SHORT } from '@/utils/date'

export const dateLabel = (e: PublicEvent) => (e.date ? formatDate(e.date, { short: true }) : e.dateNote ?? 'Date to be confirmed')
export const timeLabel = (e: PublicEvent) => (e.start ? `${formatTime(e.start)}${e.end ? ` – ${formatTime(e.end)}` : e.timeNote ? ' onwards' : ''}` : e.timeNote ?? 'Time to be confirmed')
export const admissionLabel = (e: PublicEvent) => (e.admission === 'FREE' ? 'Free admission' : e.admission === 'PAID' ? (e.tiers?.length ? `From ${Math.min(...e.tiers.map((t) => t.price)).toLocaleString()} LKR` : 'Paid admission') : 'Admission info to be confirmed')

/** Large date numeral in the editorial style. */
export function DateNumeral({ date, className }: { date: string | null; className?: string }) {
  if (!date) return <span className={className}>TBC</span>
  const { d, m } = parts(date)
  return <span className={className}>{String(d).padStart(2, '0')}<span className="ml-1 text-[0.4em] uppercase tracking-widest">{MONTHS_SHORT[m - 1]}</span></span>
}

export function EventCard({ e, layout = 'grid' }: { e: PublicEvent; layout?: 'grid' | 'list' }) {
  if (layout === 'list') {
    return (
      <Link to={`/events/${e.id}`} className="group grid grid-cols-[96px_1fr] gap-4 border-b border-line py-5 sm:grid-cols-[140px_1fr_auto] sm:gap-8">
        <Poster src={e.poster} w={e.posterW} h={e.posterH} alt={`Poster: ${e.title}`} />
        <div className="min-w-0">
          <p className="eyebrow">{e.category}</p>
          <h3 className="mt-1.5 font-display text-xl font-semibold leading-tight tracking-tight sm:text-2xl">{e.title}</h3>
          <p className="mt-1 text-sm text-ink-2">{e.organizerName}</p>
          <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">
            <div className="flex items-center gap-1.5"><CalendarDays className="size-4" /><dt className="sr-only">Date</dt><dd>{dateLabel(e)}</dd></div>
            <div className="flex items-center gap-1.5"><Clock className="size-4" /><dt className="sr-only">Time</dt><dd>{timeLabel(e)}</dd></div>
            <div className="flex items-center gap-1.5"><MapPin className="size-4" /><dt className="sr-only">Venue</dt><dd>{e.venueName}</dd></div>
          </dl>
        </div>
        <span className="hidden items-center gap-1 self-center text-sm font-medium sm:flex">View Details<ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
      </Link>
    )
  }
  return (
    <article className="group">
      <Link to={`/events/${e.id}`} className="block" aria-label={`${e.title} — view details`}>
        <Poster src={e.poster} w={e.posterW} h={e.posterH} alt={`Poster: ${e.title}`} />
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap items-center gap-2"><span className="eyebrow">{e.category}</span>
            {e.admission === 'FREE' && <Badge tone="ok">Free</Badge>}</div>
          <h3 className="font-display text-xl font-semibold leading-tight tracking-tight">{e.title}</h3>
          <p className="text-sm text-ink-2">{e.organizerName}</p>
          <ul className="space-y-1 pt-1 text-sm text-ink-2">
            <li className="flex gap-2"><CalendarDays className="mt-0.5 size-4 shrink-0" />{dateLabel(e)}</li>
            <li className="flex gap-2"><Clock className="mt-0.5 size-4 shrink-0" />{timeLabel(e)}</li>
            <li className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0" />{e.venueName}</li>
          </ul>
          <p className="pt-1 text-sm text-ink-2">{admissionLabel(e)}</p>
          <span className="link-u mt-1 inline-flex items-center gap-1 text-sm font-medium">View Details<ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
        </div>
      </Link>
    </article>
  )
}
