import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FlaskConical, X, RotateCcw } from 'lucide-react'
import { useAuth, dashboardPath } from '@/hooks/useAuth'
import { api } from '@/services/api'
import { resetDB } from '@/services/store'
import { useToast } from '@/components/common/misc'

/** DEVELOPMENT-ONLY role switcher. Not authentication; remove / disable with VITE_ENABLE_DEV_TOOLS=false. */
export function DevTools() {
  const [open, setOpen] = useState(false)
  const { user, db } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const active = db.users.filter((u) => u.status === 'active' && (!u.societyId || db.societies.find((s) => s.id === u.societyId)?.status === 'VERIFIED'))
  const groups: [string, typeof active][] = [
    ['Society representatives', active.filter((u) => u.role === 'society')],
    ['Approval officers', active.filter((u) => u.role === 'officer')],
    ['Director', active.filter((u) => u.role === 'director')],
    ['Administrator', active.filter((u) => u.role === 'admin')],
  ]
  return (
    <div className={`fixed bottom-4 left-4 ${open ? 'z-[90]' : 'z-[45]'}`}>
      {open ? (
        <div role="dialog" aria-label="Development role switcher" className="w-[300px] max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold"><FlaskConical className="size-4 text-maroon" />Dev role switcher</p>
            <button onClick={() => setOpen(false)} aria-label="Close" className="grid size-8 place-items-center rounded-full hover:bg-bg-2"><X className="size-4" /></button>
          </div>
          <p className="px-4 pt-3 text-xs text-ink-2">Development only — not real authentication. Switch accounts to walk the whole workflow.</p>
          <div className="max-h-[50vh] space-y-3 overflow-y-auto p-4">
            <div>
              <p className="eyebrow mb-1.5">Public access</p>
              <button type="button" aria-pressed={!user} onClick={() => {
                api.auth.logout()
                nav('/')
                setOpen(false)
              }} className={`w-full rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-bg-2 ${!user ? 'bg-bg-2 font-semibold' : ''}`}>
                General User <span className="text-ink-2">(Guest)</span>
              </button>
            </div>
            {groups.map(([g, us]) => (
              <div key={g}><p className="eyebrow mb-1.5">{g}</p>
                <div className="flex flex-col gap-1">
                  {us.map((u) => (
                    <button key={u.id} onClick={() => { api.auth.switchTo(u.id); nav(dashboardPath(u.role)); setOpen(false) }}
                      className={`rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-bg-2 ${user?.id === u.id ? 'bg-bg-2 font-semibold' : ''}`}>{u.name}</button>
                  ))}
                </div></div>
            ))}
          </div>
          <div className="border-t border-line p-3">
            <button onClick={async () => {
              if (!confirm('Reset all demo data to the initial state?')) return
              try { await resetDB(); api.auth.logout(); toast('Demo data reset.'); nav('/') }
              catch (failure) { toast((failure as Error).message, 'err') }
            }} className="flex w-full items-center justify-center gap-2 rounded-md border border-line py-2 text-sm hover:bg-bg-2"><RotateCcw className="size-4" />Reset demo data</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setOpen(true)} className="flex h-11 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-bg shadow-lg hover:bg-black"><FlaskConical className="size-4 text-gold" />Dev roles</button>
      )}
    </div>
  )
}
