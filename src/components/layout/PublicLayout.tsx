import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Menu, Search, X, ArrowUpRight } from 'lucide-react'
import { Logo } from '@/components/common/misc'
import { btnClass, Dialog, LinkButton } from '@/components/common/ui'
import { useAuth, dashboardPath } from '@/hooks/useAuth'
import { cn } from '@/utils/cn'
import { CATEGORIES } from '@/data/constants'

const LINKS = [
  { to: '/', label: 'Home', end: true }, { to: '/events', label: 'Explore Events' }, { to: '/calendar', label: 'Calendar' },
  { to: '/societies', label: 'Societies' }, { to: '/about', label: 'About' },
]

function Nav() {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState(false)
  const [q, setQ] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const { user } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => { setOpen(false) }, [loc.pathname])
  useEffect(() => { const f = () => setScrolled(window.scrollY > 12); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f) }, [])
  const organizeTo = user?.role === 'society' ? '/dashboard/society/requests/new' : '/register-society'
  return (
    <header className={cn('sticky top-0 z-50 transition-all duration-300', scrolled ? 'border-b border-line bg-bg/90 backdrop-blur-md' : 'bg-bg')}>
      <div className="container-x flex h-[72px] items-center justify-between gap-6">
        <Link to="/" aria-label="Kelaniya Events — home"><Logo /></Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => cn('relative px-4 py-2 text-sm font-medium transition-colors', isActive ? 'text-ink' : 'text-ink-2 hover:text-ink')}>
              {({ isActive }) => (<>{l.label}{isActive && <motion.span layoutId="nav-ind" className="absolute inset-x-4 -bottom-0.5 h-[2px] bg-maroon" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}</>)}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <button onClick={() => setSearch(true)} aria-label="Search events" className="grid size-10 place-items-center rounded-full hover:bg-bg-2"><Search className="size-[18px]" /></button>
          {user
            ? <Link to={dashboardPath(user.role)} className="hidden px-3 text-sm font-medium hover:underline sm:block">Dashboard</Link>
            : <Link to="/login" className="hidden px-3 text-sm font-medium hover:underline sm:block">Login</Link>}
          <LinkButton to={organizeTo} variant="outline" size="sm" className="max-md:hidden">Organize an Event</LinkButton>
          <button onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="grid size-10 place-items-center rounded-full hover:bg-bg-2 lg:hidden"><Menu className="size-5" /></button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[60] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
            <motion.aside role="dialog" aria-modal aria-label="Menu" className="absolute right-0 top-0 flex h-full w-[min(88vw,380px)] flex-col bg-bg p-6" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
              <div className="flex items-center justify-between"><Logo /><button onClick={() => setOpen(false)} aria-label="Close menu" className="grid size-10 place-items-center rounded-full hover:bg-bg-2"><X className="size-5" /></button></div>
              <nav aria-label="Mobile" className="mt-10 flex flex-col">
                {LINKS.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => cn('flex items-center justify-between border-b border-line py-4 font-display text-3xl font-medium tracking-tight', isActive && 'text-maroon')}>{l.label}<ArrowUpRight className="size-5 opacity-40" /></NavLink>)}
              </nav>
              <div className="mt-auto grid gap-3 pt-8">
                {user ? <LinkButton to={dashboardPath(user.role)} variant="light">Go to dashboard</LinkButton> : <LinkButton to="/login" variant="light">Login</LinkButton>}
                <LinkButton to={organizeTo}>Organize an Event</LinkButton>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <Dialog open={search} onClose={() => setSearch(false)} title="Search events">
        <form onSubmit={(e) => { e.preventDefault(); setSearch(false); nav(`/events?q=${encodeURIComponent(q)}`) }} role="search" className="space-y-3">
          <label htmlFor="gs" className="sr-only">Search by event title, organizer or venue</label>
          <input id="gs" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Event title, organizer or venue" className="h-12 w-full rounded-md border border-line px-4 focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20" />
          <button className={btnClass('primary', 'md', 'w-full')}>Search</button>
        </form>
      </Dialog>
    </header>
  )
}

function Footer() {
  const col = 'space-y-3 text-sm text-ink-2 [&_a:hover]:text-ink'
  return (
    <footer className="mt-32 bg-ink text-bg">
      <div className="container-x py-16 md:py-24">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo light />
            <p className="mt-8 max-w-sm font-display text-3xl font-medium leading-tight tracking-tight md:text-4xl">Your Campus.<br />Your Experiences.</p>
            <p className="mt-6 max-w-sm text-sm text-bg/60">University of Kelaniya, Sri Lanka. Kelaniya Events is a prototype under development; branding is temporary pending university approval.</p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 md:col-span-7">
            <nav aria-label="Footer navigation"><h3 className="eyebrow !text-gold mb-4">Explore</h3>
              <ul className={cn(col, '!text-bg/70 [&_a:hover]:!text-white')}>{LINKS.map((l) => <li key={l.to}><Link to={l.to}>{l.label}</Link></li>)}<li><Link to="/login">Login</Link></li></ul></nav>
            <nav aria-label="Categories"><h3 className="eyebrow !text-gold mb-4">Categories</h3>
              <ul className={cn(col, '!text-bg/70 [&_a:hover]:!text-white')}>{CATEGORIES.slice(0, 6).map((c) => <li key={c.id}><Link to={`/events?category=${encodeURIComponent(c.id)}`}>{c.label}</Link></li>)}</ul></nav>
            <nav aria-label="Organizer resources" className="col-span-2 sm:col-span-1"><h3 className="eyebrow !text-gold mb-4">Organizers</h3>
              <ul className={cn(col, '!text-bg/70 [&_a:hover]:!text-white')}>
                <li><Link to="/register-society">Register your society</Link></li><li><Link to="/login">Organizer login</Link></li><li><Link to="/about#process">Approval process</Link></li><li><Link to="/about#faq">FAQ</Link></li></ul></nav>
          </div>
        </div>
        <div className="mt-16 grid gap-6 border-t border-bg/15 pt-8 text-sm text-bg/60 md:grid-cols-2">
          <div>
            <p className="text-bg/90">Contact</p>
            <p>Email: [to be provided by the university]</p><p>Phone: [to be provided by the university]</p>
            <a href="https://www.kln.ac.lk" target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-bg/90 underline-offset-4 hover:underline">University website <ArrowUpRight className="size-3.5" /></a>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 md:justify-end">
            <li><Link to="/about#privacy" className="hover:text-white">Privacy Policy</Link></li><li><Link to="/about#terms" className="hover:text-white">Terms &amp; Conditions</Link></li><li><Link to="/about#accessibility" className="hover:text-white">Accessibility</Link></li>
          </ul>
        </div>
        <p className="mt-10 text-xs text-bg/40">© {new Date().getFullYear()} University of Kelaniya · Prototype for demonstration. Posters shown are demonstration content, not verified live listings.</p>
      </div>
    </footer>
  )
}

export function PublicLayout() {
  const loc = useLocation()
  useEffect(() => { if (!loc.hash) window.scrollTo(0, 0); else document.querySelector(loc.hash)?.scrollIntoView() }, [loc.pathname, loc.hash])
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Nav />
      <motion.main key={loc.pathname} id="main" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}><Outlet /></motion.main>
      <Footer />
    </>
  )
}
