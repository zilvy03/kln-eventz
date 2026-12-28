import type { DB, PublicEvent } from '@/types'
import { todayColombo } from './date'

export const publishedEvents = (d: DB) => d.events.filter((e) => e.published && !e.merchandise)
export const isPast = (e: PublicEvent, today = todayColombo()) => !!e.date && e.date < today
export const isUpcoming = (e: PublicEvent, today = todayColombo()) => !e.date || e.date >= today
export const happeningToday = (d: DB) => publishedEvents(d).filter((e) => e.date === todayColombo())
export const sortByDate = (a: PublicEvent, b: PublicEvent) => (a.date ?? '9999').localeCompare(b.date ?? '9999')
export const upcomingEvents = (d: DB) => publishedEvents(d).filter((e) => isUpcoming(e)).sort(sortByDate)
export const societyEventCount = (d: DB, socId: string) => publishedEvents(d).filter((e) => e.societyId === socId).length
export const eventsOn = (d: DB, date: string) => publishedEvents(d).filter((e) => e.date === date)
export const socName = (d: DB, id: string) => d.societies.find((s) => s.id === id)?.name ?? '—'
export const venueName = (d: DB, id: string) => d.venues.find((v) => v.id === id)?.name ?? '—'

export function unreadCount(d: DB, userId?: string | null) {
  return userId ? d.notifications.filter((n) => n.userId === userId && !n.read).length : 0
}
