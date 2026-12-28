import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { CheckCircle2, AlertCircle, X } from 'lucide-react'
import { cn } from '@/utils/cn'

/* ---------------- Toasts ---------------- */
interface T { id: number; msg: string; tone: 'ok' | 'err' }
const Ctx = createContext<(msg: string, tone?: 'ok' | 'err') => void>(() => {})
export const useToast = () => useContext(Ctx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, set] = useState<T[]>([])
  const push = useCallback((msg: string, tone: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random()
    set((s) => [...s, { id, msg, tone }])
    setTimeout(() => set((s) => s.filter((x) => x.id !== id)), 5200)
  }, [])
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} role={t.tone === 'err' ? 'alert' : 'status'}
            className={cn('pointer-events-auto flex max-w-lg items-start gap-3 rounded-lg px-4 py-3 text-sm shadow-lg', t.tone === 'ok' ? 'bg-ink text-white' : 'bg-err text-white')}>
            {t.tone === 'ok' ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-gold" /> : <AlertCircle className="mt-0.5 size-4 shrink-0" />}
            <span>{t.msg}</span>
            <button onClick={() => set((s) => s.filter((x) => x.id !== t.id))} aria-label="Dismiss" className="ml-1 opacity-70 hover:opacity-100"><X className="size-4" /></button>
          </motion.div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

/* ---------------- Reveal on scroll ---------------- */
export function Reveal({ children, delay = 0, className, y = 28 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-8% 0px' }} transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  )
}

/** Line-by-line masked text reveal for big headings. */
export function RevealText({ lines, className, delay = 0 }: { lines: string[]; className?: string; delay?: number }) {
  return (
    <span className={cn('block', className)}>
      {lines.map((l, i) => (
        <span key={i} className="block overflow-hidden pb-[0.08em]">
          <motion.span className="block" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 0.95, delay: delay + i * 0.12, ease: [0.22, 1, 0.36, 1] }}>{l}</motion.span>
        </span>
      ))}
    </span>
  )
}

/* ---------------- Poster image — never cropped; natural aspect ratio ---------------- */
export function Poster({ src, w, h, alt, className, zoom = true, eager }: { src: string; w: number; h: number; alt: string; className?: string; zoom?: boolean; eager?: boolean }) {
  return (
    <div className={cn('overflow-hidden rounded-md bg-bg-2', className)} style={{ aspectRatio: `${w} / ${h}` }}>
      <img src={src} alt={alt} width={w} height={h} loading={eager ? 'eager' : 'lazy'} decoding="async"
        className={cn('size-full object-contain', zoom && 'transition-transform duration-[900ms] ease-out group-hover:scale-[1.035]')} />
    </div>
  )
}

/* ---------------- Responsive data table (table on desktop, stacked list on mobile) ---------------- */
export interface Col<T> { key: string; header: string; render: (r: T) => ReactNode; className?: string; primary?: boolean }
export function DataTable<T>({ cols, rows, rowKey, empty, caption }: { cols: Col<T>[]; rows: T[]; rowKey: (r: T) => string; empty?: ReactNode; caption: string }) {
  if (!rows.length) return <>{empty}</>
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-line bg-white md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-line bg-bg text-xs uppercase tracking-wider text-ink-2">
            <tr>{cols.map((c) => <th key={c.key} scope="col" className={cn('px-4 py-3 font-medium', c.className)}>{c.header}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => <tr key={rowKey(r)} className="transition-colors hover:bg-bg/70">{cols.map((c) => <td key={c.key} className={cn('px-4 py-3.5 align-middle', c.className)}>{c.render(r)}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      <ul className="space-y-3 md:hidden" aria-label={caption}>
        {rows.map((r) => (
          <li key={rowKey(r)} className="rounded-lg border border-line bg-white p-4">
            {cols.map((c) => c.primary ? <div key={c.key} className="mb-2 font-medium">{c.render(r)}</div> : (
              <div key={c.key} className="flex items-start justify-between gap-4 py-1 text-sm"><span className="shrink-0 text-ink-2">{c.header}</span><span className="text-right">{c.render(r)}</span></div>
            ))}
          </li>
        ))}
      </ul>
    </>
  )
}

export function Logo({ light, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <span aria-hidden className="relative grid size-9 place-items-center rounded-[10px] bg-maroon font-display text-sm font-bold text-bg">KE<span className="absolute inset-x-2 bottom-1.5 h-[2px] bg-gold" /></span>
      <span className={cn('font-display text-[15px] font-bold leading-none tracking-[0.14em]', light ? 'text-bg' : 'text-ink')}>KELANIYA<br /><span className="text-[11px] font-medium tracking-[0.34em] opacity-70">EVENTS</span></span>
    </span>
  )
}

export function SocietyLogo({ text, tone, size = 'md' }: { text: string; tone: string; size?: 'sm' | 'md' | 'lg' }) {
  const s = { sm: 'size-9 text-xs', md: 'size-14 text-base', lg: 'size-24 text-3xl' }[size]
  return <span role="img" aria-label={`Logo placeholder ${text}`} className={cn('grid shrink-0 place-items-center rounded-full font-display font-bold text-bg ring-1 ring-black/5', s)} style={{ background: tone }}>{text}</span>
}
