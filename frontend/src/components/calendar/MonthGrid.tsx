import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/utils/cn'
import { WEEKDAYS, daysInMonth, firstWeekday, monthName, toIso, todayColombo } from '@/utils/date'
import type { PublicEvent } from '@/types'

export function MonthGrid({ year, month, onNav, events, selected, onSelect, compact }: {
  year: number; month: number; onNav: (dm: number) => void; events: PublicEvent[]; selected?: string | null; onSelect: (iso: string) => void; compact?: boolean
}) {
  const today = todayColombo()
  const lead = firstWeekday(year, month)
  const n = daysInMonth(year, month)
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  const by = new Map<string, PublicEvent[]>()
  events.forEach((e) => { if (e.date) by.set(e.date, [...(by.get(e.date) ?? []), e]) })
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-display text-xl font-semibold tracking-tight md:text-2xl" aria-live="polite">{monthName(month)} <span className="text-ink-2">{year}</span></h3>
        <div className="flex gap-1">
          <button onClick={() => onNav(-1)} aria-label="Previous month" className="grid size-9 place-items-center rounded-full border border-line hover:bg-bg-2"><ChevronLeft className="size-4" /></button>
          <button onClick={() => onNav(1)} aria-label="Next month" className="grid size-9 place-items-center rounded-full border border-line hover:bg-bg-2"><ChevronRight className="size-4" /></button>
        </div>
      </div>
      <div role="grid" aria-label={`${monthName(month)} ${year}`}>
        <div role="row" className="grid grid-cols-7 border-b border-line pb-2 text-center text-[11px] font-medium uppercase tracking-wider text-ink-2">{WEEKDAYS.map((w) => <span key={w} role="columnheader">{compact ? w[0] : w}</span>)}</div>
        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            if (!d) return <div key={i} role="gridcell" className={cn('border-b border-line/60', compact ? 'h-10' : 'h-14 sm:h-24')} />
            const iso = toIso(year, month, d)
            const evs = by.get(iso) ?? []
            const sel = selected === iso
            return (
              <button key={i} role="gridcell" onClick={() => onSelect(iso)} aria-pressed={sel} aria-label={`${d} ${monthName(month)}${evs.length ? `, ${evs.length} event${evs.length > 1 ? 's' : ''}` : ''}${iso === today ? ', today' : ''}`}
                className={cn('relative flex flex-col items-center border-b border-line/60 text-sm transition-colors hover:bg-bg-2', compact ? 'h-10 justify-center' : 'h-14 justify-start pt-2 sm:h-24 sm:items-start sm:px-2.5', sel && 'bg-maroon text-white hover:bg-maroon')}>
                <span className={cn('grid size-7 place-items-center rounded-full font-medium', iso === today && !sel && 'bg-ink text-bg')}>{d}</span>
                {evs.length > 0 && (compact || true) && (
                  <span className="mt-1 flex gap-0.5" aria-hidden>{evs.slice(0, 3).map((e) => <span key={e.id} className={cn('size-1.5 rounded-full', sel ? 'bg-gold' : 'bg-maroon')} />)}</span>
                )}
                {!compact && evs[0] && <span className={cn('mt-1 hidden w-full truncate text-left text-[11px] sm:block', sel ? 'text-white/90' : 'text-ink-2')}>{evs[0].title}</span>}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
