import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, FilePlus2, FileText, CalendarRange, GitBranch, Globe, Bell, Building2, Users, Settings, LogOut, Menu, X, ChevronsLeft, ChevronsRight,
  ClipboardList, CheckCheck, History, UserRound, Inbox, BarChart3, ShieldCheck, Workflow, MapPin, CalendarCheck, Tags, ScrollText, XCircle, ArrowLeft, UserCog,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services/api'
import { unreadCount } from '@/utils/selectors'
import { Logo, useToast } from '@/components/common/misc'
import { cn } from '@/utils/cn'
import { relativeTime } from '@/utils/date'
import type { Role } from '@/types'

type Item = { to: string; label: string; icon: typeof Bell; end?: boolean }
const B = '/dashboard'
const NAV: Record<Role, Item[]> = {
  society: [
    { to: `${B}/society`, label: 'Overview', icon: LayoutDashboard, end: true },
    { to: `${B}/society/requests/new`, label: 'Create Event Request', icon: FilePlus2 },
    { to: `${B}/society/merchandise/new`, label: 'Create Merchandise Request', icon: FilePlus2 },
    { to: `${B}/society/requests`, label: 'My Requests', icon: FileText, end: true },
    { to: `${B}/society/venues`, label: 'Venue Availability', icon: CalendarRange },
    { to: `${B}/society/tracking`, label: 'Approval Tracking', icon: GitBranch },
    { to: `${B}/society/published`, label: 'Approved & published', icon: Globe },
    { to: `${B}/society/notifications`, label: 'Notifications', icon: Bell },
    { to: `${B}/society/profile`, label: 'Society Profile', icon: Building2 },
    { to: `${B}/society/representatives`, label: 'Representatives', icon: Users },
    { to: `${B}/society/settings`, label: 'Settings', icon: Settings },
  ],
  officer: [
    { to: `${B}/officer`, label: 'Overview', icon: LayoutDashboard, end: true },
    { to: `${B}/officer/pending`, label: 'Pending Requests', icon: Inbox },
    { to: `${B}/officer/reviewed`, label: 'Reviewed Requests', icon: CheckCheck },
    { to: `${B}/officer/history`, label: 'Approval History', icon: History },
    { to: `${B}/officer/notifications`, label: 'Notifications', icon: Bell },
    { to: `${B}/officer/profile`, label: 'Profile', icon: UserRound },
  ],
  director: [
    { to: `${B}/director`, label: 'Overview', icon: LayoutDashboard, end: true },
    { to: `${B}/director/queue`, label: 'Final Approval Queue', icon: ClipboardList },
    { to: `${B}/director/requests`, label: 'All Event Requests', icon: FileText },
    { to: `${B}/director/approved`, label: 'Approved Events', icon: CalendarCheck },
    { to: `${B}/director/rejected`, label: 'Rejected Events', icon: XCircle },
    { to: `${B}/director/reports`, label: 'Reports', icon: BarChart3 },
    { to: `${B}/director/notifications`, label: 'Notifications', icon: Bell },
    { to: `${B}/director/settings`, label: 'Settings', icon: Settings },
  ],
  admin: [
    { to: `${B}/admin`, label: 'Overview', icon: LayoutDashboard, end: true },
    { to: `${B}/admin/societies`, label: 'Society Management', icon: Building2 },
    { to: `${B}/admin/representatives`, label: 'Representative Management', icon: ShieldCheck },
    { to: `${B}/admin/users`, label: 'User Management', icon: Users },
    { to: `${B}/admin/officers`, label: 'Approval Officers', icon: UserCog },
    { to: `${B}/admin/workflow`, label: 'Approval Workflow', icon: Workflow },
    { to: `${B}/admin/venues`, label: 'Venue Management', icon: MapPin },
    { to: `${B}/admin/events`, label: 'Event Management', icon: CalendarCheck },
    { to: `${B}/admin/categories`, label: 'Event Categories', icon: Tags },
    { to: `${B}/admin/notifications`, label: 'Notifications', icon: Bell },
    { to: `${B}/admin/reports`, label: 'Reports', icon: BarChart3 },
    { to: `${B}/admin/audit`, label: 'Audit Logs', icon: ScrollText },
    { to: `${B}/admin/settings`, label: 'System Settings', icon: Settings },
  ],
}
const ROLE_LABEL: Record<Role, string> = { society: 'Society Representative', officer: 'Approval Officer', director: 'Director', admin: 'Administrator' }

function Bell_({ role }: { role: Role }) {
  const { user, db } = useAuth()
  const toast = useToast()
  const showWriteError = (error: Error) => toast(error.message, 'err')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const nav = useNavigate()
  useEffect(() => {
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k) }
  }, [])
  if (!user) return null
  const mine = db.notifications.filter((n) => n.userId === user.id)
  const unread = unreadCount(db, user.id)
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label={`Notifications, ${unread} unread`} aria-expanded={open} className="relative grid size-10 place-items-center rounded-full hover:bg-bg-2">
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-maroon px-1 text-[10px] font-bold leading-4 text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(92vw,380px)] rounded-lg border border-line bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3"><p className="font-display font-semibold">Notifications</p>
            <button onClick={() => api.notifications.readAll(user.id).catch(showWriteError)} className="text-xs font-medium text-maroon hover:underline">Mark all as read</button></div>
          <ul className="max-h-[360px] divide-y divide-line overflow-y-auto">
            {mine.slice(0, 6).map((n) => (
              <li key={n.id}><button onClick={() => { void api.notifications.read(n.id).catch(showWriteError); setOpen(false); if (n.link) nav(n.link) }} className={cn('flex w-full gap-3 px-4 py-3 text-left hover:bg-bg', !n.read && 'bg-[#f9f4f5]')}>
                <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-maroon')} />
                <span className="min-w-0 text-sm"><span className="block font-medium">{n.title}</span><span className="block text-ink-2">{n.body}</span><span className="mt-1 block text-xs text-ink-2/80">{relativeTime(n.at)}</span></span>
              </button></li>
            ))}
            {!mine.length && <li className="px-4 py-8 text-center text-sm text-ink-2">No notifications yet.</li>}
          </ul>
          <Link onClick={() => setOpen(false)} to={`${B}/${role}/notifications`} className="block border-t border-line px-4 py-3 text-center text-sm font-medium hover:bg-bg">View all notifications</Link>
        </div>
      )}
    </div>
  )
}

export function DashboardLayout({ role }: { role: Role }) {
  const { user, society } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  useEffect(() => { setDrawer(false); window.scrollTo(0, 0) }, [loc.pathname])

  // NOTE: client-side guard for UX only — the backend must enforce authorisation.
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  if (user.role !== role) return <Navigate to="/unauthorized" replace />
  const items = user.officerRole === 'VENUE_OFFICER'
    ? [...NAV[role], { to: `${B}/officer/venue-inventory`, label: 'Venue Inventory', icon: MapPin }]
    : NAV[role]
  const logout = () => { api.auth.logout(); nav('/') }

  const SidebarBody = ({ compact }: { compact: boolean }) => (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-[72px] items-center border-b border-white/10 px-5', compact && 'justify-center px-0')}>
        <Link to="/" aria-label="Public website"><span className={compact ? 'grid size-9 place-items-center rounded-[10px] bg-maroon font-display text-sm font-bold text-bg' : ''}>{compact ? 'KE' : <Logo light />}</span></Link>
      </div>
      <nav aria-label="Dashboard" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} title={compact ? i.label : undefined}
            className={({ isActive }) => cn('group relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors', compact && 'justify-center px-0', isActive ? 'bg-white/10 text-white' : 'text-bg/65 hover:bg-white/5 hover:text-white')}>
            {({ isActive }) => (<>{isActive && <motion.span layoutId={`side-${compact}`} className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-gold" />}<i.icon className="size-[18px] shrink-0" aria-hidden />{!compact && <span className="truncate">{i.label}</span>}{compact && <span className="sr-only">{i.label}</span>}</>)}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <button onClick={logout} className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-bg/65 hover:bg-white/5 hover:text-white', compact && 'justify-center px-0')} title="Logout"><LogOut className="size-[18px]" />{compact ? <span className="sr-only">Logout</span> : 'Logout'}</button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-bg">
      <a href="#dmain" className="skip-link">Skip to content</a>
      <aside className={cn('fixed inset-y-0 left-0 z-40 hidden bg-ink text-bg transition-[width] duration-300 lg:block', collapsed ? 'w-[76px]' : 'w-[264px]')}><SidebarBody compact={collapsed} /></aside>
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-[60] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-ink/50" onClick={() => setDrawer(false)} />
            <motion.aside role="dialog" aria-modal aria-label="Dashboard menu" className="absolute inset-y-0 left-0 w-[min(84vw,300px)] bg-ink text-bg" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ duration: 0.3 }}>
              <button onClick={() => setDrawer(false)} aria-label="Close menu" className="absolute right-3 top-4 grid size-9 place-items-center rounded-full hover:bg-white/10"><X className="size-5" /></button>
              <SidebarBody compact={false} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={cn('transition-[padding] duration-300', collapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]')}>
        <header className="sticky top-0 z-30 flex h-[72px] items-center gap-3 border-b border-line bg-bg/90 px-4 backdrop-blur-md md:px-8">
          <button onClick={() => setDrawer(true)} aria-label="Open menu" className="grid size-10 place-items-center rounded-full hover:bg-bg-2 lg:hidden"><Menu className="size-5" /></button>
          <button onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="hidden size-10 place-items-center rounded-full hover:bg-bg-2 lg:grid">{collapsed ? <ChevronsRight className="size-5" /> : <ChevronsLeft className="size-5" />}</button>
          <Link to="/" className="hidden items-center gap-1.5 text-sm text-ink-2 hover:text-ink sm:flex"><ArrowLeft className="size-4" />Public site</Link>
          <div className="ml-auto flex items-center gap-2">
            <Link to={`${B}/${role}/${role === 'admin' ? 'account' : 'settings'}`} className="grid size-10 place-items-center rounded-full hover:bg-bg-2" aria-label="Account settings"><Settings className="size-5" /></Link>
            <Bell_ role={role} />
            <div className="hidden text-right leading-tight sm:block"><p className="text-sm font-medium">{user.name}</p><p className="text-xs text-ink-2">{ROLE_LABEL[role]}{society ? ` · ${society.name}` : ''}</p></div>
            <span aria-hidden className="grid size-10 place-items-center rounded-full bg-maroon text-sm font-semibold text-white">{user.name[0]}</span>
          </div>
        </header>
        <main id="dmain" className="mx-auto max-w-[1360px] px-4 py-8 md:px-8 md:py-10">
          <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}><Outlet /></motion.div>
        </main>
      </div>
    </div>
  )
}

