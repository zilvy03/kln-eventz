const TZ = 'Asia/Colombo'

/** Today's date (YYYY-MM-DD) in Asia/Colombo — never derived from poster text. */
export function todayColombo(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

export function nowIso() { return new Date().toISOString() }

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
export const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3))
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function parts(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return { y, m, d }
}
export function monthName(m: number) { return MONTHS[m - 1] }
export function pad(n: number) { return String(n).padStart(2, '0') }
export function toIso(y: number, m: number, d: number) { return `${y}-${pad(m)}-${pad(d)}` }

export function formatDate(iso: string | null | undefined, opts: { weekday?: boolean; short?: boolean } = {}) {
  if (!iso) return 'Date to be confirmed'
  const { y, m, d } = parts(iso)
  const dt = new Date(Date.UTC(y, m - 1, d))
  const wd = opts.weekday ? WEEKDAYS[dt.getUTCDay()] + ', ' : ''
  return opts.short ? `${wd}${d} ${MONTHS_SHORT[m - 1]} ${y}` : `${wd}${d} ${MONTHS[m - 1]} ${y}`
}

export function weekday(iso: string) {
  const { y, m, d } = parts(iso)
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

export function formatTime(t?: string) {
  if (!t) return ''
  const [h, mi] = t.split(':').map(Number)
  const ap = h >= 12 ? 'PM' : 'AM'
  return `${((h + 11) % 12) + 1}:${pad(mi)} ${ap}`
}

export function addDays(iso: string, n: number) {
  const { y, m, d } = parts(iso)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

export function diffDays(a: string, b: string) {
  const pa = parts(a), pb = parts(b)
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000)
}

export function startOfWeek(iso: string) {
  const { y, m, d } = parts(iso)
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return addDays(iso, -dow)
}

export function daysInMonth(y: number, m: number) { return new Date(Date.UTC(y, m, 0)).getUTCDate() }
export function firstWeekday(y: number, m: number) { return new Date(Date.UTC(y, m - 1, 1)).getUTCDay() }

export function relativeTime(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  const d = Math.floor(s / 86400)
  return d < 30 ? `${d} d ago` : formatDate(iso.slice(0, 10), { short: true })
}

export function formatDateTime(iso?: string) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

export function waitingDuration(iso?: string) {
  if (!iso) return '—'
  const h = (Date.now() - new Date(iso).getTime()) / 3600000
  if (h < 1) return '< 1 hour'
  if (h < 48) return `${Math.floor(h)} hours`
  return `${Math.floor(h / 24)} days`
}

export function timesOverlap(s1: string, e1: string, s2: string, e2: string) {
  return s1 < e2 && s2 < e1
}

export function googleCalendarUrl(title: string, date: string, start?: string, end?: string, location?: string) {
  const d = date.replace(/-/g, '')
  const t = (x?: string, fb = '090000') => (x ? x.replace(':', '') + '00' : fb)
  const dates = `${d}T${t(start)}/${d}T${t(end, '170000')}`
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${dates}&ctz=${TZ}&location=${encodeURIComponent(location ?? '')}`
}

export function icsDownload(title: string, date: string, start: string | undefined, end: string | undefined, location: string) {
  const d = date.replace(/-/g, '')
  const t = (x?: string, fb = '090000') => (x ? x.replace(':', '') + '00' : fb)
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kelaniya Events//EN', 'BEGIN:VEVENT',
    `UID:${d}-${title.replace(/\W/g, '')}@kelaniya-events`, `DTSTART;TZID=${TZ}:${d}T${t(start)}`, `DTEND;TZID=${TZ}:${d}T${t(end, '170000')}`,
    `SUMMARY:${title}`, `LOCATION:${location}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = document.createElement('a'); a.href = url; a.download = `${title.replace(/\W+/g, '-')}.ics`; a.click(); URL.revokeObjectURL(url)
}
