import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Mail, Search } from 'lucide-react'
import { useDB } from '@/services/store'
import { SocietyLogo, Reveal } from '@/components/common/misc'
import { EmptyState, LinkButton } from '@/components/common/ui'
import { EventCard } from '@/components/events/EventCard'
import { FACULTIES, SOCIETY_CATEGORIES } from '@/data/constants'
import { isPast, isUpcoming, publishedEvents, societyEventCount, sortByDate } from '@/utils/selectors'

const sel = 'h-11 rounded-md border border-line bg-white px-3 text-sm focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20'

export function SocietiesPage() {
  const db = useDB()
  const [q, setQ] = useState(''); const [fac, setFac] = useState(''); const [cat, setCat] = useState('')
  const list = useMemo(() => db.societies.filter((s) => s.status === 'VERIFIED' && (!fac || s.faculty === fac) && (!cat || s.category === cat) &&
    (!q.trim() || (s.name + s.description).toLowerCase().includes(q.trim().toLowerCase()))), [db, q, fac, cat])
  return (
    <div className="container-x py-12 md:py-20">
      <p className="eyebrow">Society directory</p>
      <h1 className="mt-4 font-display text-h1 font-bold uppercase leading-[0.9] tracking-[-0.04em]">The people<br />behind it.</h1>
      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-3 hairline pt-8 md:grid-cols-[1fr_auto_auto]">
        <div className="relative"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-2" /><label htmlFor="sq" className="sr-only">Search societies</label>
          <input id="sq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search societies" className={`${sel} w-full pl-10`} /></div>
        <select aria-label="Faculty" className={sel} value={fac} onChange={(e) => setFac(e.target.value)}><option value="">All faculties</option>{FACULTIES.map((f) => <option key={f}>{f}</option>)}</select>
        <select aria-label="Category" className={sel} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{SOCIETY_CATEGORIES.map((f) => <option key={f}>{f}</option>)}</select>
      </div>
      <p className="mt-6 text-sm text-ink-2" aria-live="polite">{list.length} verified {list.length === 1 ? 'society' : 'societies'}</p>
      {list.length ? (
        <ul className="mt-4 grid gap-x-12 md:grid-cols-2">
          {list.map((s, i) => (
            <Reveal key={s.id} delay={(i % 2) * 0.08}><li className="hairline list-none"><Link to={`/societies/${s.id}`} className="group grid grid-cols-[auto_1fr_auto] items-start gap-5 py-7">
              <SocietyLogo text={s.logoText} tone={s.coverTone} />
              <div className="min-w-0"><p className="eyebrow">{s.category}</p><p className="font-display text-2xl font-semibold leading-tight tracking-tight">{s.name}</p><p className="text-sm text-ink-2">{s.faculty}</p><p className="mt-2 text-sm text-ink-2">{s.description}</p></div>
              <div className="text-right"><p className="font-display text-4xl font-semibold">{societyEventCount(db, s.id)}</p><p className="text-xs text-ink-2">events</p></div>
            </Link></li></Reveal>
          ))}
        </ul>
      ) : <div className="mt-8"><EmptyState icon="" title="No societies found" body="Try changing your filters." /></div>}
    </div>
  )
}

export function SocietyProfilePage() {
  const { id } = useParams()
  const db = useDB()
  const s = db.societies.find((x) => x.id === id && x.status === 'VERIFIED')
  if (!s) return <div className="container-x py-24"><EmptyState icon="" title="Society not found" action={<LinkButton to="/societies">Back to directory</LinkButton>} /></div>
  const evs = publishedEvents(db).filter((e) => e.societyId === s.id)
  const up = evs.filter((e) => isUpcoming(e)).sort(sortByDate), past = evs.filter((e) => isPast(e)).sort((a, b) => sortByDate(b, a))
  return (
    <div>
      <div className="relative h-56 md:h-72" style={{ background: s.coverTone }}>
        <div aria-hidden className="absolute inset-0 opacity-20" style={{ backgroundImage: 'repeating-linear-gradient(135deg,transparent 0 22px,rgba(255,255,255,.35) 22px 23px)' }} />
        <div className="container-x relative pt-8"><Link to="/societies" className="inline-flex items-center gap-2 text-sm text-white/80 hover:text-white"><ArrowLeft className="size-4" />Societies</Link></div>
      </div>
      <div className="container-x">
        <div className="-mt-12 flex flex-wrap items-end gap-6 md:-mt-16"><div className="rounded-full ring-8 ring-bg"><SocietyLogo text={s.logoText} tone={s.coverTone} size="lg" /></div></div>
        <div className="mt-6 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7"><p className="eyebrow">{s.category} · {s.faculty}</p><h1 className="mt-2 font-display text-[clamp(2rem,5vw,4rem)] font-bold leading-[0.95] tracking-[-0.035em]">{s.name}</h1><p className="mt-5 max-w-prose text-lg leading-relaxed text-ink-2">{s.description}</p></div>
          <div className="space-y-4 lg:col-span-4 lg:col-start-9"><p className="eyebrow">Public contact</p><p className="flex items-center gap-2 text-sm"><Mail className="size-4 text-ink-2" />{s.contact ?? 'Contact details not published'}</p>
            {s.social.length > 0 && <ul className="flex gap-4 text-sm">{s.social.map((l) => <li key={l.label}><a className="link-u" href={l.href} onClick={(e) => l.href === '#' && e.preventDefault()}>{l.label}</a></li>)}</ul>}</div>
        </div>
        <section className="mt-20 hairline pt-8"><h2 className="font-display text-h3 font-semibold">Upcoming events</h2>
          {up.length ? <div className="mt-8 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">{up.map((e) => <EventCard key={e.id} e={e} />)}</div> : <p className="mt-4 text-ink-2">No upcoming events published.</p>}</section>
        <section className="mt-20 hairline pt-8"><h2 className="font-display text-h3 font-semibold">Past events</h2>
          {past.length ? <div className="mt-8 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">{past.map((e) => <EventCard key={e.id} e={e} />)}</div> : <p className="mt-4 text-ink-2">No past events yet.</p>}</section>
      </div>
    </div>
  )
}
