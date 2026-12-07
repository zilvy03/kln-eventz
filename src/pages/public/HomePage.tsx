import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform } from 'motion/react'
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarX2 } from 'lucide-react'
import { useDB } from '@/services/store'
import { Poster, Reveal, RevealText, SocietyLogo } from '@/components/common/misc'
import { LinkButton } from '@/components/common/ui'
import { Icon } from '@/components/common/Icon'
import { EventCard, DateNumeral, dateLabel, timeLabel } from '@/components/events/EventCard'
import { MonthGrid } from '@/components/calendar/MonthGrid'
import { happeningToday, publishedEvents, societyEventCount, upcomingEvents } from '@/utils/selectors'
import { formatDate, parts, todayColombo } from '@/utils/date'
import type { PublicEvent } from '@/types'

function Hero({ events }: { events: PublicEvent[] }) {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y1 = useTransform(scrollYProgress, [0, 1], [0, -70])
  const y2 = useTransform(scrollYProgress, [0, 1], [0, 50])
  const y3 = useTransform(scrollYProgress, [0, 1], [0, -130])
  const pick = (id: string) => events.find((e) => e.id === id)
  const [a, b, c, d] = [pick('stylish-marketer-2026'), pick('agora-2026'), pick('vide-musical'), pick('mr-miss-university-2026')]
  const slot = (e: PublicEvent | undefined, cls: string, y: typeof y1, rot: number, delay: number) => e && (
    <motion.div style={{ y }} className={`absolute ${cls}`}>
      <motion.div initial={{ opacity: 0, y: 60, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: rot }} transition={{ duration: 1.1, delay, ease: [0.22, 1, 0.36, 1] }}>
        <Link to={`/events/${e.id}`} className="group block rounded-md ring-1 ring-black/10 shadow-[0_18px_40px_-20px_rgba(0,0,0,.35)]"><Poster src={e.poster} w={e.posterW} h={e.posterH} alt={`Poster: ${e.title}`} eager /></Link>
      </motion.div>
    </motion.div>
  )
  return (
    <section ref={ref} className="relative overflow-hidden pb-10 pt-8 md:pt-14">
      <div className="container-x">
        <div className="flex items-end justify-between"><p className="eyebrow">University of Kelaniya · Sri Lanka</p><p className="eyebrow hidden sm:block">Discover. Connect. Experience.</p></div>
        <h1 className="relative z-20 mt-5 font-display text-hero font-bold uppercase leading-[0.86] tracking-[-0.045em] text-ink">
          <RevealText lines={['Beyond the']} />
          <RevealText lines={['Lecture Hall.']} delay={0.15} />
        </h1>
        <div className="relative mt-8 grid gap-10 lg:mt-0 lg:grid-cols-12">
          <div className="relative z-20 flex flex-col justify-between gap-10 lg:col-span-4 lg:pb-6 lg:pt-8">
            <div>
              <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.8 }} className="max-w-sm text-lg leading-relaxed text-ink-2 md:text-xl">
                Discover the experiences, creativity and connections that bring our university to life.
              </motion.p>
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85, duration: 0.8 }} className="mt-8 flex flex-wrap gap-3">
                <LinkButton to="/events" size="lg">Explore Events<ArrowRight className="size-4" /></LinkButton>
                <LinkButton to="/register-society" variant="outline" size="lg">Organize an Event</LinkButton>
              </motion.div>
            </div>
            <a href="#featured" className="hidden items-center gap-3 text-xs font-medium uppercase tracking-[0.2em] text-ink-2 lg:flex" aria-label="Scroll to featured events">
              <span className="grid size-10 place-items-center rounded-full border border-line"><ArrowDown className="size-4 animate-bounce motion-reduce:animate-none" /></span>Scroll
            </a>
          </div>
          {/* poster collage (desktop) */}
          <div className="relative hidden h-[640px] lg:col-span-8 lg:block xl:h-[700px]">
            {slot(c, 'left-0 top-32 w-[30%]', y2, -3, 0.5)}
            {slot(a, 'left-[31%] top-0 w-[31%]', y1, 2, 0.35)}
            {slot(b, 'left-[62%] top-44 w-[24%]', y3, 4, 0.65)}
            {slot(d, 'left-[76%] top-[-20px] w-[22%]', y2, -2, 0.8)}
          </div>
          {/* poster strip (mobile / tablet) */}
          <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 lg:hidden" aria-label="Featured posters">
            {[a, c, b, d].map((e) => e && (
              <li key={e.id} className="w-[62%] max-w-[300px] shrink-0 snap-start sm:w-[40%]"><Link to={`/events/${e.id}`} className="group block"><Poster src={e.poster} w={e.posterW} h={e.posterH} alt={`Poster: ${e.title}`} eager /></Link></li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function Ticker() {
  const words = ['Discover', 'Connect', 'Experience', 'Beyond the Lecture Hall', 'Your Campus', 'Your Experiences']
  const row = [...words, ...words]
  return (
    <div className="overflow-hidden border-y border-line py-4" aria-hidden>
      <div className="marquee-track flex gap-10 whitespace-nowrap font-display text-2xl font-medium uppercase tracking-tight text-ink/80 md:text-3xl">
        {[...row, ...row].map((w, i) => <span key={i} className="flex items-center gap-10">{w}<span className="size-2 rounded-full bg-gold" /></span>)}
      </div>
    </div>
  )
}

function Featured({ events }: { events: PublicEvent[] }) {
  const get = (id: string) => events.find((e) => e.id === id)
  const big = get('stylish-marketer-2026'), s1 = get('vide-musical'), s2 = get('mr-miss-university-2026'), s3 = get('agora-2026')
  if (!big) return null
  return (
    <section id="featured" className="container-x scroll-mt-24 py-24 md:py-36">
      <Reveal><div className="flex flex-wrap items-end justify-between gap-6 hairline pt-6">
        <h2 className="max-w-3xl font-display text-h1 font-bold uppercase leading-[0.9] tracking-[-0.04em]">Experience the <span className="font-serif font-normal normal-case italic tracking-normal text-maroon">Extraordinary.</span></h2>
        <p className="eyebrow">Featured · Demonstration content</p></div></Reveal>
      <div className="mt-14 grid items-start gap-10 lg:grid-cols-12 lg:gap-8">
        <Reveal className="lg:col-span-6">
          <Link to={`/events/${big.id}`} className="group relative block">
            <Poster src={big.poster} w={big.posterW} h={big.posterH} alt={`Poster: ${big.title}`} />
          </Link>
          <DateNumeral date={big.date} className="float-right ml-4 mt-5 font-display text-7xl font-bold leading-none tracking-tighter text-ink md:text-8xl" />
          <div className="mt-6 max-w-lg space-y-2">
            <p className="eyebrow">{big.category}</p>
            <h3 className="font-display text-3xl font-semibold tracking-tight">{big.title}</h3>
            <p className="text-ink-2">{big.organizerName} · {dateLabel(big)} · {big.venueName}</p>
            <Link to={`/events/${big.id}`} className="link-u inline-flex items-center gap-1 pt-2 font-medium">View Details<ArrowUpRight className="size-4" /></Link>
          </div>
        </Reveal>
        <div className="grid gap-10 sm:grid-cols-2 lg:col-span-6 lg:pt-24">
          {[s1, s2, s3].map((e, i) => e && (
            <Reveal key={e.id} delay={i * 0.1} className={i === 2 ? 'sm:col-span-2 sm:max-w-[60%] sm:justify-self-end' : i === 1 ? 'sm:mt-16' : ''}>
              <EventCard e={e} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function Today({ events, next }: { events: PublicEvent[]; next?: PublicEvent }) {
  const today = todayColombo()
  const { d, m } = parts(today)
  return (
    <section className="bg-bg-2 py-20 md:py-28">
      <div className="container-x grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="eyebrow">Happening today</p>
          <p className="mt-4 font-display text-[clamp(5rem,12vw,9rem)] font-bold leading-none tracking-tighter">{String(d).padStart(2, '0')}</p>
          <p className="mt-1 font-display text-xl uppercase tracking-[0.2em] text-ink-2">{formatDate(today, { weekday: true }).split(',')[0]} · {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m - 1]}</p>
          <p className="mt-3 text-xs text-ink-2">Colombo time (Asia/Colombo)</p>
        </div>
        <div className="lg:col-span-8">
          {events.length ? (
            <ul className="divide-y divide-line border-y border-line">
              {events.map((e) => (
                <li key={e.id}><Link to={`/events/${e.id}`} className="group flex items-center gap-6 py-5">
                  <div className="w-20 shrink-0"><Poster src={e.poster} w={e.posterW} h={e.posterH} alt="" /></div>
                  <div className="min-w-0 flex-1"><p className="font-display text-2xl font-semibold tracking-tight">{e.title}</p><p className="text-sm text-ink-2">{timeLabel(e)} · {e.venueName}</p></div>
                  <ArrowUpRight className="size-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link></li>
              ))}
            </ul>
          ) : (
            <div className="flex h-full min-h-[240px] flex-col justify-center rounded-lg border border-dashed border-ink/25 p-8 md:p-12">
              <CalendarX2 className="size-8 text-ink-2" aria-hidden />
              <h2 className="mt-5 font-display text-3xl font-semibold tracking-tight md:text-4xl">A quiet day on campus.</h2>
              <p className="mt-3 max-w-lg text-ink-2">No published events are scheduled for today. Take a look at what’s coming up instead.</p>
              <div className="mt-6 flex flex-wrap gap-3"><LinkButton to="/events" variant="primary">Explore upcoming events</LinkButton>
                {next?.date && <LinkButton to={`/events/${next.id}`} variant="light">Next: {next.title}</LinkButton>}</div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function Upcoming({ events }: { events: PublicEvent[] }) {
  return (
    <section className="container-x py-24 md:py-36">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div><p className="eyebrow">Upcoming</p><h2 className="mt-3 font-display text-h2 font-bold uppercase tracking-[-0.035em]">On the horizon</h2></div>
        <LinkButton to="/events" variant="outline">View All Events<ArrowRight className="size-4" /></LinkButton>
      </div>
      <div className="mt-12 columns-1 gap-x-8 sm:columns-2 lg:columns-3">
        {events.slice(0, 6).map((e, i) => <Reveal key={e.id} delay={(i % 3) * 0.08} className="mb-14 break-inside-avoid"><EventCard e={e} /></Reveal>)}
        {!events.length && <p className="text-ink-2">No upcoming events are published yet.</p>}
      </div>
    </section>
  )
}

function Categories({ counts }: { counts: Record<string, number> }) {
  const db = useDB()
  return (
    <section className="container-x pb-24 md:pb-36">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4"><p className="eyebrow">Explore by category</p><h2 className="mt-3 font-display text-h2 font-bold uppercase leading-[0.95] tracking-[-0.035em]">Find your<br />kind of night.</h2></div>
        <ul className="lg:col-span-8 hairline">
          {db.categories.map((c, i) => (
            <li key={c.id} className="border-b border-line">
              <Link to={`/events?category=${encodeURIComponent(c.id)}`} className="group flex items-center gap-4 py-4 transition-colors hover:bg-bg-2/60 md:gap-6 md:py-5">
                <span className="w-8 font-display text-sm text-ink-2">{String(i + 1).padStart(2, '0')}</span>
                <Icon name={c.icon} className="size-5 text-maroon" />
                <span className="flex-1 font-display text-xl font-medium tracking-tight transition-transform duration-300 group-hover:translate-x-2 md:text-3xl">{c.label}</span>
                <span className="text-sm text-ink-2">{counts[c.id] ?? 0}</span>
                <ArrowUpRight className="size-5 opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function CalendarPreview({ events }: { events: PublicEvent[] }) {
  const dated = events.filter((e) => e.date).map((e) => e.date as string).sort()
  const today = todayColombo()
  const cur = parts(today)
  const hasThisMonth = dated.some((x) => x.startsWith(today.slice(0, 7)))
  const init = hasThisMonth || !dated.length ? cur : parts(dated[dated.length - 1])
  const [ym, setYm] = useState({ y: init.y, m: init.m })
  const [sel, setSel] = useState<string | null>(null)
  const nav = (dm: number) => setYm(({ y, m }) => { const t = y * 12 + (m - 1) + dm; return { y: Math.floor(t / 12), m: (t % 12) + 1 } })
  const selEvents = sel ? events.filter((e) => e.date === sel) : []
  const monthEvents = events.filter((e) => e.date?.startsWith(`${ym.y}-${String(ym.m).padStart(2, '0')}`))
  return (
    <section className="border-y border-line bg-white py-20 md:py-28">
      <div className="container-x grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="eyebrow">Event calendar</p>
          <h2 className="mt-3 font-display text-h2 font-bold uppercase leading-[0.95] tracking-[-0.035em]">Mark your<br />dates.</h2>
          <div className="mt-8 min-h-[150px]" aria-live="polite">
            {sel ? (selEvents.length ? <ul className="space-y-4">{selEvents.map((e) => <li key={e.id}><Link to={`/events/${e.id}`} className="group flex items-center gap-4"><div className="w-14 shrink-0"><Poster src={e.poster} w={e.posterW} h={e.posterH} alt="" /></div><div><p className="font-display text-lg font-semibold leading-tight">{e.title}</p><p className="text-sm text-ink-2">{formatDate(sel)} · {timeLabel(e)}</p></div></Link></li>)}</ul>
              : <p className="text-ink-2">No published events on {formatDate(sel)}.</p>)
              : <p className="text-ink-2">{monthEvents.length ? `${monthEvents.length} published event${monthEvents.length > 1 ? 's' : ''} this month. Select a highlighted date to see details.` : 'No published events this month. Use the arrows to browse other months.'}</p>}
          </div>
          <LinkButton to="/calendar" variant="outline" className="mt-6">Full Calendar<ArrowRight className="size-4" /></LinkButton>
        </div>
        <div className="lg:col-span-7"><MonthGrid year={ym.y} month={ym.m} onNav={nav} events={events} selected={sel} onSelect={setSel} compact /></div>
      </div>
    </section>
  )
}

function Societies() {
  const db = useDB()
  const list = db.societies.filter((s) => s.status === 'VERIFIED').slice(0, 6)
  return (
    <section className="container-x py-24 md:py-36">
      <div className="flex flex-wrap items-end justify-between gap-6"><div><p className="eyebrow">Discover societies</p><h2 className="mt-3 font-display text-h2 font-bold uppercase tracking-[-0.035em]">The people behind it</h2></div>
        <LinkButton to="/societies" variant="outline">All societies<ArrowRight className="size-4" /></LinkButton></div>
      <ul className="mt-12 grid gap-x-12 gap-y-2 md:grid-cols-2">
        {list.map((s) => (
          <li key={s.id} className="hairline"><Link to={`/societies/${s.id}`} className="group grid grid-cols-[auto_1fr_auto] items-center gap-5 py-6">
            <SocietyLogo text={s.logoText} tone={s.coverTone} />
            <div className="min-w-0"><p className="font-display text-xl font-semibold leading-tight tracking-tight">{s.name}</p><p className="truncate text-sm text-ink-2">{s.faculty}</p><p className="mt-1 line-clamp-1 text-sm text-ink-2">{s.description}</p></div>
            <div className="text-right"><p className="font-display text-3xl font-semibold">{societyEventCount(db, s.id)}</p><p className="text-xs text-ink-2">events</p></div>
          </Link></li>
        ))}
      </ul>
    </section>
  )
}

function OrganizerCta() {
  return (
    <section className="container-x pb-4">
      <Reveal>
        <div className="relative overflow-hidden rounded-lg bg-ink px-6 py-16 text-bg md:px-16 md:py-28">
          <p className="eyebrow !text-gold">For organizers</p>
          <h2 className="mt-5 max-w-4xl font-display text-h1 font-bold uppercase leading-[0.9] tracking-[-0.04em]">Have an idea?<br /><span className="font-serif font-normal normal-case italic tracking-normal text-gold">Make it happen.</span></h2>
          <p className="mt-8 max-w-xl text-lg text-bg/70">Bring your next university event to life with a simpler, smarter event approval process.</p>
          <div className="mt-10 flex flex-wrap gap-3">
            <LinkButton to="/register-society" variant="light" size="lg">Register Your Society</LinkButton>
            <LinkButton to="/login" variant="outline" size="lg" className="!border-bg/50 !text-bg hover:!bg-bg hover:!text-ink">Organize an Event</LinkButton>
          </div>
          <span aria-hidden className="pointer-events-none absolute -right-10 -top-16 select-none font-display text-[22rem] font-bold leading-none text-white/[0.04]">01</span>
        </div>
      </Reveal>
    </section>
  )
}

export default function HomePage() {
  const db = useDB()
  const events = useMemo(() => publishedEvents(db), [db])
  const today = useMemo(() => happeningToday(db), [db])
  const upcoming = useMemo(() => upcomingEvents(db), [db])
  const counts = useMemo(() => Object.fromEntries(db.categories.map((c) => [c.id, events.filter((e) => e.category === c.id).length])), [db, events])
  return (
    <>
      <Hero events={events} />
      <Ticker />
      <Featured events={events} />
      <Today events={today} next={upcoming.find((e) => e.date)} />
      <Upcoming events={upcoming} />
      <Categories counts={counts} />
      <CalendarPreview events={events} />
      <Societies />
      <OrganizerCta />
    </>
  )
}
