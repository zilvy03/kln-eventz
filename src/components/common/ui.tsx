import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { Loader2, X, Inbox } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Icon } from './Icon'
import { STATUS_META } from '@/data/constants'
import type { AppStatus, StageStatus } from '@/types'
import { STAGE_LABEL } from '@/utils/workflow'

/* ---------------- Buttons ---------------- */
type Variant = 'primary' | 'maroon' | 'outline' | 'ghost' | 'danger' | 'light'
type Size = 'sm' | 'md' | 'lg'
const base = 'inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-all duration-200 disabled:opacity-45 disabled:cursor-not-allowed select-none'
const variants: Record<Variant, string> = {
  primary: 'bg-ink text-bg hover:bg-black',
  maroon: 'bg-maroon text-white hover:bg-maroon-dark',
  outline: 'border border-ink/70 text-ink hover:bg-ink hover:text-bg',
  ghost: 'text-ink hover:bg-bg-2',
  danger: 'bg-err text-white hover:bg-[#8f1c13]',
  light: 'bg-white text-ink border border-line hover:border-ink',
}
const sizes: Record<Size, string> = { sm: 'h-9 px-4 text-sm', md: 'h-11 px-6 text-sm', lg: 'h-14 px-8 text-base' }
export const btnClass = (v: Variant = 'primary', s: Size = 'md', extra?: string) => cn(base, variants[v], sizes[s], extra)

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }>(
  ({ variant = 'primary', size = 'md', loading, className, children, disabled, ...p }, ref) => (
    <button ref={ref} type="button" className={btnClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...p}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}{children}
    </button>
  ),
)
export function LinkButton({ variant = 'primary', size = 'md', className, ...p }: LinkProps & { variant?: Variant; size?: Size }) {
  return <Link className={btnClass(variant, size, className)} {...p} />
}

/* ---------------- Badges ---------------- */
const tones = {
  neutral: 'bg-bg-2 text-ink-2', info: 'bg-[#e8eef6] text-[#27476b]', warn: 'bg-[#f6ecd8] text-[#7d520f]',
  ok: 'bg-[#e1f0e8] text-[#1c5a3a]', err: 'bg-[#f7e2df] text-[#8f1c13]', maroon: 'bg-maroon text-white',
}
export type Tone = keyof typeof tones
export function Badge({ tone = 'neutral', icon, children, className }: { tone?: Tone; icon?: string; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium leading-none', tones[tone], className)}>{icon && <Icon name={icon} className="size-3.5" />}{children}</span>
}
export function StatusBadge({ status }: { status: AppStatus }) {
  const m = STATUS_META[status]
  return <Badge tone={m.tone} icon={m.icon}>{m.label}</Badge>
}
const stageTone: Record<StageStatus, { tone: Tone; icon: string }> = {
  WAITING: { tone: 'neutral', icon: 'Clock' }, PENDING: { tone: 'info', icon: 'Hourglass' }, RECOMMENDED: { tone: 'ok', icon: 'ThumbsUp' },
  CHANGES_REQUESTED: { tone: 'warn', icon: 'MessageSquareWarning' }, REJECTED: { tone: 'err', icon: 'CircleX' }, APPROVED: { tone: 'ok', icon: 'CircleCheck' }, NOT_APPLICABLE: { tone: 'neutral', icon: 'Minus' },
}
export function StageBadge({ status }: { status: StageStatus }) {
  const m = stageTone[status]
  return <Badge tone={m.tone} icon={m.icon}>{STAGE_LABEL[status]}</Badge>
}

/* ---------------- Form fields ---------------- */
const inputCls = 'w-full rounded-md border border-line bg-white px-3.5 h-11 text-[15px] text-ink placeholder:text-ink-2/70 transition-colors hover:border-ink-2/50 focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20 disabled:bg-bg-2 disabled:text-ink-2 aria-[invalid=true]:border-err'
interface FieldWrap { label: string; error?: string; hint?: string; required?: boolean; className?: string }
export function FieldShell({ label, error, hint, required, className, id, children }: FieldWrap & { id: string; children: ReactNode }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">{label}{required && <span className="text-err" aria-hidden> *</span>}</label>
      {children}
      {hint && !error && <p id={`${id}-h`} className="text-xs text-ink-2">{hint}</p>}
      {error && <p id={`${id}-e`} role="alert" className="text-xs font-medium text-err">{error}</p>}
    </div>
  )
}
export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldWrap>(({ label, error, hint, required, className, ...p }, ref) => {
  const id = useId()
  return <FieldShell id={id} label={label} error={error} hint={hint} required={required} className={className}><input id={id} ref={ref} className={inputCls} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : hint ? `${id}-h` : undefined} {...p} /></FieldShell>
})
export const SelectField = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & FieldWrap>(({ label, error, hint, required, className, children, ...p }, ref) => {
  const id = useId()
  return <FieldShell id={id} label={label} error={error} hint={hint} required={required} className={className}><select id={id} ref={ref} className={cn(inputCls, 'pr-8')} aria-invalid={!!error} {...p}>{children}</select></FieldShell>
})
export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & FieldWrap>(({ label, error, hint, required, className, ...p }, ref) => {
  const id = useId()
  return <FieldShell id={id} label={label} error={error} hint={hint} required={required} className={className}><textarea id={id} ref={ref} rows={4} className={cn(inputCls, 'h-auto py-2.5 leading-relaxed')} aria-invalid={!!error} {...p} /></FieldShell>
})
export const Check = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; error?: string }>(({ label, error, className, ...p }, ref) => (
  <div className={className}>
    <label className="flex items-start gap-3 text-sm cursor-pointer"><input ref={ref} type="checkbox" className="mt-0.5 size-[18px] rounded border-line accent-maroon" {...p} /><span>{label}</span></label>
    {error && <p role="alert" className="mt-1 text-xs font-medium text-err">{error}</p>}
  </div>
))

/* ---------------- Dialog (native <dialog>: focus trap + Esc built in) ---------------- */
export function Dialog({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current; if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  const tid = useId()
  return (
    <dialog ref={ref} aria-labelledby={tid} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}
      className={cn('m-auto w-[calc(100%-2rem)] rounded-lg bg-white p-0 text-ink shadow-xl backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]', wide ? 'max-w-2xl' : 'max-w-md')}>
      {open && (
        <div>
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <h2 id={tid} className="font-display text-xl font-semibold tracking-tight">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close dialog" className="-mr-2 grid size-9 place-items-center rounded-full hover:bg-bg-2"><X className="size-5" /></button>
          </div>
          <div className="max-h-[65vh] overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-3 border-t border-line bg-bg px-6 py-4">{footer}</div>}
        </div>
      )}
    </dialog>
  )
}

/* ---------------- States ---------------- */
export function EmptyState({ icon = 'Inbox', title, body, action }: { icon?: string; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-bg-2 text-ink-2">{icon ? <Icon name={icon} className="size-5" /> : <Inbox className="size-5" />}</span>
      <h3 className="font-display text-xl font-medium">{title}</h3>
      {body && <p className="max-w-md text-sm text-ink-2">{body}</p>}
      {action}
    </div>
  )
}
export function Skeleton({ className }: { className?: string }) { return <div aria-hidden className={cn('skeleton', className)} /> }
export function ErrorState({ title = 'Something went wrong', body = 'We couldn’t reach the server. Check your connection and try again.', onRetry }: { title?: string; body?: string; onRetry?: () => void }) {
  return <div role="alert"><EmptyState icon="WifiOff" title={title} body={body} action={onRetry && <Button variant="outline" onClick={onRetry}>Try again</Button>} /></div>
}

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'err' | 'ok'; title?: string; children: ReactNode }) {
  const c = { info: 'bg-[#e8eef6] border-[#c4d3e5] text-[#27476b]', warn: 'bg-[#f6ecd8] border-[#e5d2a8] text-[#6d470d]', err: 'bg-[#f7e2df] border-[#e8b9b3] text-[#8f1c13]', ok: 'bg-[#e1f0e8] border-[#b7d9c5] text-[#1c5a3a]' }[tone]
  return <div role={tone === 'err' ? 'alert' : 'status'} className={cn('rounded-md border px-4 py-3 text-sm', c)}>{title && <p className="font-semibold">{title}</p>}<div className={title ? 'mt-0.5' : ''}>{children}</div></div>
}

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line">
      {items.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cn('relative whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors', value === t.id ? 'text-ink' : 'text-ink-2 hover:text-ink')}>
          {t.label}{t.count !== undefined && <span className="ml-1.5 rounded-full bg-bg-2 px-1.5 py-0.5 text-[11px]">{t.count}</span>}
          {value === t.id && <span className="absolute inset-x-3 -bottom-px h-0.5 bg-maroon" />}
        </button>
      ))}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>{subtitle && <p className="mt-2 max-w-2xl text-ink-2">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  )
}

export function Stat({ label, value, icon, tone }: { label: string; value: ReactNode; icon?: string; tone?: Tone }) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 text-ink-2"><span className="min-w-0 break-words text-[11px] font-medium uppercase tracking-wider sm:text-xs">{label}</span>{icon && <Icon name={icon} className="size-4" />}</div>
      <p className={cn('mt-3 font-display text-4xl font-semibold tracking-tight', tone === 'warn' && 'text-warn', tone === 'err' && 'text-err', tone === 'ok' && 'text-ok')}>{value}</p>
    </div>
  )
}

export function Card({ className, children, title, action }: { className?: string; children: ReactNode; title?: string; action?: ReactNode }) {
  return (
    <section className={cn('rounded-lg border border-line bg-white', className)}>
      {title && <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4"><h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>{action}</header>}
      <div className="p-5">{children}</div>
    </section>
  )
}
