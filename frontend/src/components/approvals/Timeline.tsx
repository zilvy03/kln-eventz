import { motion } from 'motion/react'
import { Check, X, Minus, MessageSquareWarning, Hourglass, Clock } from 'lucide-react'
import type { EventRequest, StageInstance } from '@/types'
import { StageBadge } from '@/components/common/ui'
import { formatDateTime } from '@/utils/date'
import { cn } from '@/utils/cn'
import { progressOf } from '@/utils/workflow'

const dot = (s: StageInstance, current: boolean) => {
  const base = 'relative z-10 grid size-9 shrink-0 place-items-center rounded-full border-2 bg-bg'
  if (s.status === 'RECOMMENDED' || s.status === 'APPROVED') return <span className={cn(base, 'border-ok bg-ok text-white')}><Check className="size-4" /></span>
  if (s.status === 'REJECTED') return <span className={cn(base, 'border-err bg-err text-white')}><X className="size-4" /></span>
  if (s.status === 'CHANGES_REQUESTED') return <span className={cn(base, 'border-warn bg-warn text-white')}><MessageSquareWarning className="size-4" /></span>
  if (s.status === 'NOT_APPLICABLE') return <span className={cn(base, 'border-line text-ink-2/60')}><Minus className="size-4" /></span>
  if (s.status === 'PENDING') return <span className={cn(base, 'border-maroon text-maroon')}>{current && <span className="absolute inset-0 animate-ping rounded-full bg-maroon/25 motion-reduce:hidden" />}<Hourglass className="size-4" /></span>
  return <span className={cn(base, 'border-line text-ink-2')}><Clock className="size-4" /></span>
}

export function ProgressBar({ req }: { req: EventRequest }) {
  const p = progressOf(req)
  return (
    <div role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Approval progress" className="flex items-center gap-3">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-bg-2"><motion.div className="h-full rounded-full bg-maroon" initial={{ width: 0 }} animate={{ width: `${p.pct}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} /></div>
      <span className="text-xs tabular-nums text-ink-2">{p.done}/{p.total}</span>
    </div>
  )
}

export function Timeline({ req, showComments = true }: { req: EventRequest; showComments?: boolean }) {
  const submitted = req.submittedAt
  return (
    <ol className="relative">
      <li className="relative flex gap-4 pb-8">
        <span className="absolute left-[17px] top-9 h-[calc(100%-2.25rem)] w-0.5 bg-line" aria-hidden />
        <span className="relative z-10 grid size-9 shrink-0 place-items-center rounded-full bg-ok text-white"><Check className="size-4" /></span>
        <div><p className="font-medium">Request submitted</p><p className="text-sm text-ink-2">{submitted ? formatDateTime(submitted) : 'Not submitted yet'}{req.version > 1 && ` · Version ${req.version}`}</p></div>
      </li>
      {req.stages.map((s, i) => {
        const current = i === req.currentStage && (req.status === 'SUBMITTED' || req.status === 'UNDER_REVIEW' || req.status === 'CHANGES_REQUESTED')
        const last = i === req.stages.length - 1
        return (
          <motion.li key={s.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className={cn('relative flex gap-4', !last && 'pb-8', s.status === 'NOT_APPLICABLE' && 'opacity-60')} aria-current={current ? 'step' : undefined}>
            {!last && <span className="absolute left-[17px] top-9 h-[calc(100%-2.25rem)] w-0.5 bg-line" aria-hidden />}
            {dot(s, current)}
            <div className={cn('min-w-0 flex-1', current && '-mt-1 rounded-lg border border-maroon/30 bg-white p-3')}>
              <div className="flex flex-wrap items-center gap-2"><p className="font-medium">{s.label}</p><StageBadge status={s.status} />{current && <span className="rounded-full bg-maroon px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">Current stage</span>}</div>
              <p className="mt-0.5 text-sm text-ink-2">
                {s.status === 'NOT_APPLICABLE' ? s.reason : s.decidedAt ? `${s.decidedByName ?? 'Officer'} · ${formatDateTime(s.decidedAt)}` : s.status === 'PENDING' ? 'Awaiting decision' : 'Waits for earlier stages'}
              </p>
              {showComments && s.comment && <blockquote className="mt-2 border-l-2 border-gold bg-bg px-3 py-2 text-sm">{s.comment}</blockquote>}
            </div>
          </motion.li>
        )
      })}
    </ol>
  )
}
