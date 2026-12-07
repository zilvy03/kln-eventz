import { useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, MailCheck, Clock3, ShieldAlert, TimerOff, UserX, BadgeCheck, KeyRound } from 'lucide-react'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button, Check, LinkButton, Notice, TextField } from '@/components/common/ui'
import { api } from '@/services/api'
import { dashboardPath, useAuth } from '@/hooks/useAuth'
import { useToast } from '@/components/common/misc'
import { DEV_TOOLS } from '@/services/config'

const loginSchema = z.object({ email: z.string().min(1, 'Enter your email or username'), password: z.string().min(1, 'Enter your password'), remember: z.boolean().optional() })

export function LoginPage() {
  const nav = useNavigate()
  const loc = useLocation()
  const { user } = useAuth()
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) })
  if (user) return <Navigate to={(loc.state as { from?: string } | null)?.from ?? dashboardPath(user.role)} replace />
  const submit = handleSubmit(async (v) => {
    setErr('')
    try { const u = await api.auth.login(v.email, v.password); nav(dashboardPath(u.role), { replace: true }) } catch (e) { setErr((e as Error).message) }
  })
  return (
    <AuthShell>
      <p className="eyebrow">University of Kelaniya</p>
      <h1 className="mt-3 font-display text-5xl font-bold tracking-[-0.04em]">Welcome back.</h1>
      <p className="mt-3 text-ink-2">Sign in to manage event requests, approvals and venues.</p>
      {(loc.state as { expired?: boolean } | null)?.expired && <div className="mt-6"><Notice tone="warn">Your session expired. Please sign in again.</Notice></div>}
      <form onSubmit={submit} noValidate className="mt-8 space-y-5">
        {err && <Notice tone="err">{err}</Notice>}
        <TextField label="Email or authorized username" autoComplete="username" required error={errors.email?.message} {...register('email')} />
        <div className="relative">
          <TextField label="Password" type={show ? 'text' : 'password'} autoComplete="current-password" required error={errors.password?.message} {...register('password')} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} className="absolute right-2 top-[30px] grid size-9 place-items-center rounded-full text-ink-2 hover:bg-bg-2">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
        </div>
        <div className="flex items-center justify-between"><Check label="Remember me" {...register('remember')} /><Link to="/forgot-password" className="text-sm font-medium text-maroon hover:underline">Forgot password?</Link></div>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Sign In</Button>
      </form>
      <p className="mt-8 text-sm text-ink-2">New society? <Link to="/register-society" className="font-medium text-maroon hover:underline">Register your society</Link></p>
      <p className="mt-2 text-sm text-ink-2">Roles are assigned by the university; you cannot choose your own.</p>
      {DEV_TOOLS && (
        <div className="mt-8 rounded-lg border border-dashed border-line p-4 text-xs text-ink-2">
          <p className="font-semibold text-ink">Demo accounts (development only — mock auth, not secure)</p>
          <p className="mt-1">Password for all: <code className="rounded bg-bg-2 px-1">demo</code></p>
          <ul className="mt-2 grid grid-cols-1 gap-x-4 sm:grid-cols-2"><li>president@demo.kln</li><li>treasurer.officer@demo.kln</li><li>asa@demo.kln</li><li>ssa@demo.kln</li><li>dean3@demo.kln (FCMS)</li><li>arts@demo.kln · venue@demo.kln</li><li>director@demo.kln</li><li>admin@demo.kln</li></ul>
        </div>
      )}
    </AuthShell>
  )
}

function Done({ icon, title, body, children, tone = 'maroon' }: { icon: ReactNode; title: string; body: ReactNode; children?: ReactNode; tone?: 'maroon' | 'warn' | 'err' }) {
  return (
    <AuthShell>
      <span className={`grid size-14 place-items-center rounded-full ${tone === 'err' ? 'bg-[#f7e2df] text-err' : tone === 'warn' ? 'bg-[#f6ecd8] text-warn' : 'bg-maroon text-white'}`}>{icon}</span>
      <h1 className="mt-6 font-display text-4xl font-bold tracking-[-0.03em]">{title}</h1>
      <div className="mt-3 text-ink-2">{body}</div>
      <div className="mt-8 flex flex-wrap gap-3">{children}</div>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm<{ email: string }>({ resolver: zodResolver(z.object({ email: z.string().email('Enter a valid email address') })) })
  if (sent) return <Done icon={<MailCheck className="size-6" />} title="Check your email" body="If an account exists for that address, a reset link has been sent. (Prototype: no email is actually sent.)"><LinkButton to="/reset-password" variant="light">Open demo reset page</LinkButton><LinkButton to="/login">Back to sign in</LinkButton></Done>
  return (
    <AuthShell>
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em]">Forgot password?</h1><p className="mt-3 text-ink-2">Enter your university email and we’ll send a reset link.</p>
      <form className="mt-8 space-y-5" noValidate onSubmit={handleSubmit(() => setSent(true))}><TextField label="University email" type="email" required error={errors.email?.message} {...register('email')} /><Button type="submit" size="lg" className="w-full">Send reset link</Button></form>
      <Link to="/login" className="mt-6 text-sm font-medium text-maroon hover:underline">Back to sign in</Link>
    </AuthShell>
  )
}

const resetSchema = z.object({ password: z.string().min(8, 'Use at least 8 characters'), confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
export function ResetPasswordPage() {
  const [ok, setOk] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) })
  if (ok) return <Done icon={<KeyRound className="size-6" />} title="Password updated" body="You can now sign in with your new password. (Prototype: the demo password stays “demo”.)"><LinkButton to="/login">Sign in</LinkButton></Done>
  return (
    <AuthShell>
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em]">Reset password</h1><p className="mt-3 text-ink-2">Choose a new password for your account.</p>
      <form className="mt-8 space-y-5" noValidate onSubmit={handleSubmit(() => setOk(true))}>
        <TextField label="New password" type="password" autoComplete="new-password" required error={errors.password?.message} {...register('password')} />
        <TextField label="Confirm new password" type="password" autoComplete="new-password" required error={errors.confirm?.message} {...register('confirm')} />
        <Button type="submit" size="lg" className="w-full">Update password</Button></form>
    </AuthShell>
  )
}

export function ActivatePage() {
  const [sp] = useSearchParams()
  const uid = sp.get('u')
  const [state, setState] = useState<'idle' | 'ok' | 'err'>('idle')
  const toast = useToast()
  const { db } = useAuth()
  const pending = db.users.filter((u) => u.status === 'pending')
  const target = uid ? db.users.find((u) => u.id === uid) : null
  const go = async (id: string) => { try { await api.auth.activate(id); setState('ok'); toast('Account activated.') } catch { setState('err') } }
  if (state === 'ok') return <Done icon={<BadgeCheck className="size-6" />} title="Account activated" body="Your representative account is ready. Sign in with the demo password “demo”."><LinkButton to="/login">Sign in</LinkButton></Done>
  return (
    <AuthShell>
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em]">Account activation</h1>
      <p className="mt-3 text-ink-2">Representatives activate their account after the administrator verifies the society. In production this page is reached from a one-time email link.</p>
      {state === 'err' && <div className="mt-6"><Notice tone="err">That activation link is invalid or expired.</Notice></div>}
      {target ? <div className="mt-8 rounded-lg border border-line bg-white p-5"><p className="font-medium">{target.name}</p><p className="text-sm text-ink-2">{target.email}</p>{target.status === 'active' ? <p className="mt-3 text-sm text-ok">Already active.</p> : <Button className="mt-4" onClick={() => go(target.id)}>Activate account</Button>}</div>
        : <div className="mt-8 space-y-3"><p className="eyebrow">Pending demo accounts</p>{pending.length ? pending.map((u) => <div key={u.id} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white p-4"><span className="text-sm"><b className="block">{u.name}</b>{u.email}</span><Button size="sm" onClick={() => go(u.id)}>Activate</Button></div>) : <Notice>No accounts are waiting for activation. Approve a society registration in the administrator dashboard first.</Notice>}</div>}
    </AuthShell>
  )
}

export function PendingVerificationPage() {
  return <Done icon={<Clock3 className="size-6" />} title="Registration received" body={<><p>Thank you. Your society and its three representatives are now <b>pending verification</b> by a university administrator.</p><p className="mt-3">Your accounts stay inactive and event requests cannot be submitted until verification is complete. You’ll be notified by email.</p></>}><LinkButton to="/">Back to website</LinkButton><LinkButton to="/about#process" variant="light">How approvals work</LinkButton></Done>
}
export function RegistrationRejectedPage() {
  return <Done tone="err" icon={<UserX className="size-6" />} title="Registration not approved" body="The administrator could not verify this society registration. Reasons and next steps are sent to the official society email. You may register again with corrected information."><LinkButton to="/register-society">Register again</LinkButton><LinkButton to="/" variant="light">Back to website</LinkButton></Done>
}
export function UnauthorizedPage() {
  const { user } = useAuth()
  return <Done tone="err" icon={<ShieldAlert className="size-6" />} title="Unauthorized access" body="You don’t have permission to view this page. Each role has its own workspace, and societies can only see their own applications."><LinkButton to={user ? dashboardPath(user.role) : '/login'}>{user ? 'Go to my dashboard' : 'Sign in'}</LinkButton><LinkButton to="/" variant="light">Public website</LinkButton></Done>
}
export function SessionExpiredPage() {
  return <Done tone="warn" icon={<TimerOff className="size-6" />} title="Session expired" body="For your security you’ve been signed out after a period of inactivity. Sign in again to continue where you left off."><Link to="/login" state={{ expired: true }} className="inline-flex h-11 items-center rounded-full bg-ink px-6 text-sm font-medium text-bg">Sign in again</Link></Done>
}
