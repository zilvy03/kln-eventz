import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, Search, SearchX, X } from 'lucide-react'
import { useApiQuery } from '@/hooks/useApiQuery'
import { getDB } from '@/services/store'
import { publishedEvents, isPast, isUpcoming, sortByDate } from '@/utils/selectors'
import { EventCard } from '@/components/events/EventCard'
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/common/ui'
import { Reveal } from '@/components/common/misc'
import { FACULTIES } from '@/data/constants'
import { cn } from '@/utils/cn'

const sel = 'h-11 w-full rounded-md border border-line bg-white px-3 text-sm focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20'

export default function ExplorePage() {
  const [sp, setSp] = useSearchParams()
  const get = (k: string, d = '') => sp.get(k) ?? d
  const set = (k: string, v: string) => setSp((p) => { v ? p.set(k, v) : p.delete(k); return p }, { replace: true })
  const q = get('q'), cat = get('category'), fac = get('faculty'), from = get('from'), to = get('to'), adm = get('adm'), when = get('when', 'upcoming'), sort = get('sort', 'date'), view = get('view', 'grid')
  const { data, isLoading, isError, refetch } = useApiQuery(['events'], () => ({ events: publishedEvents(getDB()), categories: getDB().categories }))

  const list = useMemo(() => {
    let r = data?.events ?? []
    const t = q.trim().toLowerCase()
    if (t) r = r.filter((e) => [e.title, e.organizerName, e.venueName, e.titleSi ?? ''].some((x) => x.toLowerCase().includes(t)))
    if (cat) r = r.filter((e) => e.category === cat)
    if (fac) r = r.filter((e) => e.faculty === fac)
    if (adm) r = r.filter((e) => (adm === 'free' ? e.admission === 'FREE' : e.admission === 'PAID'))
    if (from) r = r.filter((e) => e.date && e.date >= from)
    if (to) r = r.filter((e) => e.date && e.date <= to)
    if (when === 'upcoming') r = r.filter((e) => isUpcoming(e)); else if (when === 'past') r = r.filter((e) => isPast(e))
    return [...r].sort(sort === 'title' ? (a, b) => a.title.localeCompare(b.title) : sort === 'date-desc' ? (a, b) => sortByDate(b, a) : sortByDate)
  }, [data, q, cat, fac, adm, from, to, when, sort])

  const active = [q, cat, fac, adm, from, to].filter(Boolean).length + (when !== 'upcoming' ? 1 : 0)
  const clear = () => setSp({}, { replace: true })

  return (
    <div className="container-x py-12 md:py-20">
      <header className="max-w-5xl">
        <p className="eyebrow">Explore events</p>
        <h1 className="mt-4 font-display text-h1 font-bold uppercase leading-[0.9] tracking-[-0.04em]">Find your next <span className="font-serif font-normal normal-case italic tracking-normal text-maroon">experience.</span></h1>
      </header>

      <form role="search" onSubmit={(e) => e.preventDefault()} className="mt-12 space-y-4 hairline pt-8">
        <div className="relative"><Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-2" />
          <label htmlFor="q" className="sr-only">Search by event title, organizer or venue</label>
          <input id="q" value={q} onChange={(e) => set('q', e.target.value)} placeholder="Search by event title, organizer or venue" className="h-14 w-full rounded-full border border-line bg-white pl-12 pr-12 text-base focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20" />
          {q && <button type="button" onClick={() => set('q', '')} aria-label="Clear search" className="absolute right-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full hover:bg-bg-2"><X className="size-4" /></button>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="text-xs font-medium text-ink-2">Category<select className={cn(sel, 'mt-1')} value={cat} onChange={(e) => set('category', e.target.value)}><option value="">All categories</option>{data?.categories.map((c) => <option key={c.id}>{c.label}</option>)}</select></label>
          <label className="text-xs font-medium text-ink-2">Faculty<select className={cn(sel, 'mt-1')} value={fac} onChange={(e) => set('faculty', e.target.value)}><option value="">All faculties</option>{FACULTIES.map((f) => <option key={f}>{f}</option>)}</select></label>
          <label className="text-xs font-medium text-ink-2">Admission<select className={cn(sel, 'mt-1')} value={adm} onChange={(e) => set('adm', e.target.value)}><option value="">Free &amp; paid</option><option value="free">Free</option><option value="paid">Paid</option></select></label>
          <label className="text-xs font-medium text-ink-2">From<input type="date" className={cn(sel, 'mt-1')} value={from} onChange={(e) => set('from', e.target.value)} /></label>
          <label className="text-xs font-medium text-ink-2">To<input type="date" className={cn(sel, 'mt-1')} value={to} min={from} onChange={(e) => set('to', e.target.value)} /></label>
          <label className="text-xs font-medium text-ink-2">Sort by<select className={cn(sel, 'mt-1')} value={sort} onChange={(e) => set('sort', e.target.value)}><option value="date">Date: soonest first</option><option value="date-desc">Date: latest first</option><option value="title">Title: A–Z</option></select></label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Time filter" className="inline-flex rounded-full border border-line bg-white p-1 text-sm">
            {[['upcoming', 'Upcoming'], ['past', 'Past'], ['all', 'All']].map(([v, l]) => <button key={v} type="button" aria-pressed={when === v} onClick={() => set('when', v === 'upcoming' ? '' : v)} className={cn('rounded-full px-4 py-1.5 font-medium transition-colors', when === v ? 'bg-ink text-bg' : 'text-ink-2 hover:text-ink')}>{l}</button>)}
          </div>
          <div className="flex items-center gap-3">
            <p className="text-sm text-ink-2" aria-live="polite"><strong className="text-ink">{list.length}</strong> {list.length === 1 ? 'event' : 'events'}</p>
            {active > 0 && <Button variant="ghost" size="sm" onClick={clear}><X className="size-4" />Clear Filters</Button>}
            <div role="group" aria-label="View" className="inline-flex rounded-full border border-line bg-white p-1">
              <button type="button" aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => set('view', '')} className={cn('grid size-8 place-items-center rounded-full', view === 'grid' && 'bg-ink text-bg')}><LayoutGrid className="size-4" /></button>
              <button type="button" aria-label="List view" aria-pressed={view === 'list'} onClick={() => set('view', 'list')} className={cn('grid size-8 place-items-center rounded-full', view === 'list' && 'bg-ink text-bg')}><List className="size-4" /></button>
            </div>
          </div>
        </div>
      </form>

      <div className="mt-12">
        {isError ? <ErrorState onRetry={() => refetch()} /> : isLoading ? (
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="space-y-3"><Skeleton className="aspect-square" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>)}</div>
        ) : !list.length ? (
          <EmptyState icon="" title="No events match your search" body="Try a different keyword, widen the date range, or clear the filters." action={<Button onClick={clear}><SearchX className="size-4" />Clear Filters</Button>} />
        ) : view === 'list' ? (
          <div className="hairline">{list.map((e) => <EventCard key={e.id} e={e} layout="list" />)}</div>
        ) : (
          <div className="columns-1 gap-x-8 sm:columns-2 lg:columns-3">{list.map((e, i) => <Reveal key={e.id} delay={(i % 3) * 0.06} className="mb-14 break-inside-avoid"><EventCard e={e} /></Reveal>)}</div>
        )}
      </div>
    </div>
  )
}
