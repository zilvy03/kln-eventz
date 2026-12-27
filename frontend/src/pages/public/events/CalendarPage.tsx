import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useDB } from '@/services/store'
import { publishedEvents } from '@/utils/selectors'
import { MonthGrid } from '@/components/calendar/MonthGrid'
import { Poster } from '@/components/common/misc'
import { Button, EmptyState, Tabs } from '@/components/common/ui'
import { dateLabel, timeLabel } from '@/components/events/EventCard'
import { FACULTIES } from '@/data/constants'
import { WEEKDAYS, addDays, formatDate, monthName, parts, startOfWeek, todayColombo } from '@/utils/date'
import type { PublicEvent } from '@/types'

const sel = 'h-10 min-w-0 flex-1 rounded-md border border-line bg-white px-3 text-sm focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20'

function EventRow({ e }: { e: PublicEvent }) {
  return (
    <li><Link to={`/events/${e.id}`} className="group flex items-center gap-4 py-4">
      <div className="w-16 shrink-0"><Poster src={e.poster} w={e.posterW} h={e.posterH} alt="" /></div>
      <div className="min-w-0"><p className="eyebrow">{e.category}</p><p className="font-display text-lg font-semibold leading-tight tracking-tight">{e.title}</p><p className="text-sm text-ink-2">{dateLabel(e)} · {timeLabel(e)} · {e.venueName}</p></div>
    </Link></li>
  )
}

export default function CalendarPage() {
  const db = useDB()
  const today = todayColombo()
  const [view, setView] = useState<'month' | 'week' | 'agenda'>('month')
  const [cursor, setCursor] = useState(today)
  const [selected, setSelected] = useState<string | null>(null)
  const [cat, setCat] = useState('')
  const [fac, setFac] = useState('')
  const events = useMemo(() => publishedEvents(db).filter((e) => (!cat || e.category === cat) && (!fac || e.faculty === fac)), [db, cat, fac])
  const tbc = events.filter((e) => !e.date)
  const { y, m } = parts(cursor)

  const step = (dir: number) => {
    if (view === 'week') setCursor(addDays(cursor, dir * 7))
    else { const t = y * 12 + (m - 1) + dir; const ny = Math.floor(t / 12), nm = (t % 12) + 1; setCursor(`${ny}-${String(nm).padStart(2, '0')}-01`) }
  }
  const sw = startOfWeek(cursor)
  const week = Array.from({ length: 7 }, (_, i) => addDays(sw, i))
  const monthKey = `${y}-${String(m).padStart(2, '0')}`
  const agenda = events.filter((e) => e.date?.startsWith(monthKey)).sort((a, b) => a.date!.localeCompare(b.date!))
  const selEvents = selected ? events.filter((e) => e.date === selected) : []

  return (
    <div className="container-x py-12 md:py-20">
      <p className="eyebrow">Event calendar</p>
      <h1 className="mt-4 font-display text-h1 font-bold uppercase leading-[0.9] tracking-[-0.04em]">Mark your dates.</h1>
      <div className="mt-10 flex flex-wrap items-center gap-3 hairline pt-6">
        <Button variant="light" size="sm" onClick={() => { setCursor(today); setSelected(today) }}>Today</Button>
        {view === 'week' && <div className="flex items-center gap-1"><button onClick={() => step(-1)} aria-label="Previous week" className="grid size-9 place-items-center rounded-full border border-line hover:bg-bg-2"><ChevronLeft className="size-4" /></button><button onClick={() => step(1)} aria-label="Next week" className="grid size-9 place-items-center rounded-full border border-line hover:bg-bg-2"><ChevronRight className="size-4" /></button><span className="ml-2 text-sm text-ink-2">{formatDate(week[0], { short: true })} – {formatDate(week[6], { short: true })}</span></div>}
        {view === 'agenda' && <div className="flex items-center gap-1"><button onClick={() => step(-1)} aria-label="Previous month" className="grid size-9 place-items-center rounded-full border border-line hover:bg-bg-2"><ChevronLeft className="size-4" /></button><button onClick={() => step(1)} aria-label="Next month" className="grid size-9 place-items-center rounded-full border border-line hover:bg-bg-2"><ChevronRight className="size-4" /></button><span className="ml-2 font-medium">{monthName(m)} {y}</span></div>}
        <div className="flex w-full flex-wrap gap-3 sm:ml-auto sm:w-auto">
          <label className="sr-only" htmlFor="cc">Category</label>
          <select id="cc" className={sel} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{db.categories.map((c) => <option key={c.id}>{c.label}</option>)}</select>
          <label className="sr-only" htmlFor="cf">Faculty</label>
          <select id="cf" className={sel} value={fac} onChange={(e) => setFac(e.target.value)}><option value="">All faculties</option>{FACULTIES.map((f) => <option key={f}>{f}</option>)}</select>
        </div>
      </div>
      <div className="mt-4"><Tabs label="Calendar view" value={view} onChange={setView} items={[{ id: 'month', label: 'Month' }, { id: 'week', label: 'Week' }, { id: 'agenda', label: 'Agenda' }]} /></div>

      <div className="mt-8 grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {view === 'month' && <MonthGrid year={y} month={m} onNav={step} events={events} selected={selected} onSelect={setSelected} />}
          {view === 'week' && (
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-7">
              {week.map((d, i) => {
                const evs = events.filter((e) => e.date === d)
                return <div key={d} className="min-h-24 bg-white p-3 sm:min-h-72"><p className={`text-xs font-medium uppercase tracking-wider ${d === today ? 'text-maroon' : 'text-ink-2'}`}>{WEEKDAYS[i]}</p><p className={`font-display text-2xl font-semibold ${d === today ? 'text-maroon' : ''}`}>{parts(d).d}</p>
                  <ul className="mt-3 space-y-2">{evs.map((e) => <li key={e.id}><Link to={`/events/${e.id}`} className="block rounded-md bg-bg p-2 text-xs font-medium leading-snug hover:bg-bg-2">{e.title}<span className="block font-normal text-ink-2">{timeLabel(e)}</span></Link></li>)}</ul></div>
              })}
            </div>
          )}
          {view === 'agenda' && (agenda.length ? <ul className="divide-y divide-line border-y border-line">{agenda.map((e) => <EventRow key={e.id} e={e} />)}</ul> : <EmptyState icon="CircleX" title={`Nothing scheduled in ${monthName(m)} ${y}`} body="Use the arrows to browse other months, or clear the filters." />)}
        </div>
        <aside className="lg:col-span-4" aria-live="polite">
          <h2 className="font-display text-xl font-semibold tracking-tight">{selected ? formatDate(selected, { weekday: true }) : 'Select a date'}</h2>
          {selected ? (selEvents.length ? <ul className="mt-2 divide-y divide-line">{selEvents.map((e) => <EventRow key={e.id} e={e} />)}</ul> : <p className="mt-3 text-ink-2">No published events on this date.</p>) : <p className="mt-3 text-ink-2">Choose a day in the calendar to see its events.</p>}
          {tbc.length > 0 && <div className="mt-10"><h2 className="font-display text-xl font-semibold tracking-tight">Date to be confirmed</h2><p className="mt-1 text-sm text-ink-2">Announced events without a confirmed date.</p><ul className="mt-2 divide-y divide-line">{tbc.map((e) => <EventRow key={e.id} e={e} />)}</ul></div>}
        </aside>
      </div>
    </div>
  )
}
