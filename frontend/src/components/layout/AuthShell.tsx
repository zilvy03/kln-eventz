import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Logo, Poster } from '@/components/common/misc'
import { useDB } from '@/services/store'

/** Split-screen shell: poster composition left, form right. */
export function AuthShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const db = useDB()
  const ids = ['vide-musical', 'stylish-marketer-2026', 'agora-2026']
  const evs = ids.map((i) => db.events.find((e) => e.id === i)).filter(Boolean)
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside aria-hidden className="relative hidden overflow-hidden bg-bg-2 lg:block">
        <div className="absolute inset-0 grid grid-cols-2 gap-6 p-14">
          <div className="space-y-6 pt-20">{evs[0] && <div className="rotate-[-2deg]"><Poster src={evs[0].poster} w={evs[0].posterW} h={evs[0].posterH} alt="" eager zoom={false} /></div>}{evs[2] && <Poster src={evs[2].poster} w={evs[2].posterW} h={evs[2].posterH} alt="" zoom={false} />}</div>
          <div className="space-y-6 pt-0">{evs[1] && <div className="rotate-[1.5deg]"><Poster src={evs[1].poster} w={evs[1].posterW} h={evs[1].posterH} alt="" eager zoom={false} /></div>}</div>
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-bg-2 via-bg-2/95 to-transparent p-14 pt-32">
          <p className="font-display text-5xl font-bold uppercase leading-[0.9] tracking-[-0.04em]">Beyond the<br />lecture hall.</p>
          <p className="mt-4 text-sm text-ink-2">Discover. Connect. Experience.</p>
        </div>
      </aside>
      <main id="main" className="flex flex-col px-6 py-8 sm:px-12 lg:px-16">
        <div className="flex items-center justify-between"><Link to="/" aria-label="Kelaniya Events home"><Logo /></Link><Link to="/" className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink"><ArrowLeft className="size-4" />Back to website</Link></div>
        <div className={`mx-auto flex w-full flex-1 flex-col justify-center py-12 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>{children}</div>
      </main>
    </div>
  )
}
