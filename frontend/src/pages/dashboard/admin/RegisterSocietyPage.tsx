import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, ArrowRight, Check as CheckIcon, FileText, Upload, X } from 'lucide-react'
import { Button, Card, Check, Notice, PageHeader, SelectField, TextArea, TextField } from '@/components/common/ui'
import { FACULTIES, SOCIETY_CATEGORIES } from '@/data/constants'
import { api } from '@/services/api'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/components/common/misc'
import { cn } from '@/utils/cn'

const rep = z.object({
  fullName: z.string().min(3, 'Enter the full name'),
  regNo: z.string().min(4, 'Enter the student registration number'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().regex(/^[0-9+\s-]{9,15}$/, 'Enter a valid contact number'),
  position: z.string().min(1, 'Select a position'),
})
const schema = z.object({
  name: z.string().min(3, 'Enter the society name'), faculty: z.string().min(1, 'Select a faculty or department'), category: z.string().min(1, 'Select a category'),
  email: z.string().email('Enter a valid official email'), description: z.string().min(30, 'Describe the society in at least 30 characters'),
  reps: z.tuple([rep, rep, rep]),
  declaration: z.literal(true, { error: 'You must accept the declaration' }),
}).superRefine((v, ctx) => {
  const seen = (k: 'email' | 'regNo' | 'position') => v.reps.forEach((r, i) => { if (v.reps.findIndex((x) => x[k].toLowerCase() === r[k].toLowerCase()) !== i && r[k]) ctx.addIssue({ code: 'custom', path: ['reps', i, k], message: k === 'position' ? 'Each representative needs a different position' : `Duplicate ${k === 'email' ? 'email' : 'registration number'}` }) })
  seen('email'); seen('regNo'); seen('position')
})
type F = z.infer<typeof schema>
const STEPS = ['Society', 'Representative 1', 'Representative 2', 'Representative 3', 'Review']
const stepFields = (s: number): any[] => s === 0 ? ['name', 'faculty', 'category', 'email', 'description'] : s <= 3 ? ['fullName', 'regNo', 'email', 'phone', 'position'].map((k) => `reps.${s - 1}.${k}`) : ['declaration']

export default function RegisterSocietyPage() {
  const { db, user } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [step, setStep] = useState(0)
  const [docs, setDocs] = useState<File[]>([])
  const [docErr, setDocErr] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const f = useForm<F>({ resolver: zodResolver(schema), mode: 'onTouched', defaultValues: { reps: [{ position: db.positions[0] }, { position: db.positions[1] }, { position: db.positions[2] }] as any } })
  const { register, trigger, getValues, formState: { errors } } = f
  const e = errors as any

  const next = async () => {
    if (step === 0 && !docs.length) { setDocErr('Upload at least one supporting verification document.'); return }
    setDocErr('')
    if (await trigger(stepFields(step))) setStep((s) => s + 1)
  }
  const submit = async () => {
    if (!(await trigger())) { setErr('Some fields need attention. Go back and fix the highlighted fields.'); return }
    if (!user || busy) return
    const v = getValues(); setBusy(true); setErr('')
    try {
      await api.societies.register(user.id, { society: { name: v.name, faculty: v.faculty, category: v.category, email: v.email, description: v.description, documents: docs.map((d) => d.name) }, reps: v.reps })
      toast('Society registered. Representative activation details are in the demo email outbox.')
      nav('/dashboard/admin/societies?status=verified')
    } catch (x) { setErr((x as Error).message); setBusy(false) }
  }

  return (
    <div className="max-w-4xl">
      <PageHeader title="Register a society" subtitle="Add society details and appoint its three authorized representatives." />
      <Card>
      <ol className="mt-8 flex gap-1.5" aria-label="Progress">
        {STEPS.map((s, i) => <li key={s} className="flex-1" aria-current={i === step ? 'step' : undefined}><div className={cn('h-1 rounded-full transition-colors', i <= step ? 'bg-maroon' : 'bg-line')} /><span className={cn('mt-2 hidden text-xs sm:block', i === step ? 'font-semibold text-ink' : 'text-ink-2')}>{s}</span></li>)}
      </ol>
      <p className="mt-2 text-sm text-ink-2 sm:hidden">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>

      <form noValidate onSubmit={(ev) => ev.preventDefault()} className="mt-8 space-y-5">
        {step === 0 && (<>
          <TextField label="Society name" required error={e.name?.message} {...register('name')} />
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField label="Faculty or department" required error={e.faculty?.message} {...register('faculty')}><option value="">Select…</option>{FACULTIES.map((x) => <option key={x}>{x}</option>)}</SelectField>
            <SelectField label="Society category" required error={e.category?.message} {...register('category')}><option value="">Select…</option>{SOCIETY_CATEGORIES.map((x) => <option key={x}>{x}</option>)}</SelectField>
          </div>
          <TextField label="Official society email" type="email" required error={e.email?.message} {...register('email')} />
          <TextArea label="Description" required hint="Shown on the society’s public profile." error={e.description?.message} {...register('description')} />
          <div>
            <div><p className="mb-1.5 text-sm font-medium">Verification documents <span className="text-err">*</span></p>
              <label className="flex h-28 cursor-pointer items-center justify-center gap-3 rounded-md border border-dashed border-ink/30 bg-white text-sm text-ink-2 hover:border-maroon"><Upload className="size-4" />Upload PDF / images<input type="file" multiple accept=".pdf,image/*" className="sr-only" onChange={(x) => { setDocs((d) => [...d, ...Array.from(x.target.files ?? [])]); setDocErr('') }} /></label></div>
          </div>
          {docErr && <p role="alert" className="text-xs font-medium text-err">{docErr}</p>}
          {docs.length > 0 && <ul className="space-y-2">{docs.map((d, i) => <li key={i} className="flex items-center gap-3 rounded-md border border-line bg-white px-3 py-2 text-sm"><FileText className="size-4 text-ink-2" /><span className="flex-1 truncate">{d.name}</span><span className="text-xs text-ink-2">{Math.ceil(d.size / 1024)} KB</span><button onClick={() => setDocs((x) => x.filter((_, j) => j !== i))} aria-label={`Remove ${d.name}`} className="grid size-7 place-items-center rounded-full hover:bg-bg-2"><X className="size-4" /></button></li>)}</ul>}
          <p className="text-xs text-ink-2">Prototype: documents are not uploaded anywhere; only file names are kept.</p>
        </>)}

        {[1, 2, 3].map((n) => step === n && (
          <div key={n} className="space-y-5">
            <Notice>Each society has three authorized representatives. Each needs a university email and a distinct position.</Notice>
            <TextField label="Full name" required error={e.reps?.[n - 1]?.fullName?.message} {...register(`reps.${n - 1}.fullName` as any)} />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Student registration number" required error={e.reps?.[n - 1]?.regNo?.message} {...register(`reps.${n - 1}.regNo` as any)} />
              <SelectField label="Position" required error={e.reps?.[n - 1]?.position?.message} {...register(`reps.${n - 1}.position` as any)}>{db.positions.map((p) => <option key={p}>{p}</option>)}</SelectField>
            </div>
            <TextField label="University email" type="email" required error={e.reps?.[n - 1]?.email?.message} {...register(`reps.${n - 1}.email` as any)} />
            <TextField label="Contact number" type="tel" required error={e.reps?.[n - 1]?.phone?.message} {...register(`reps.${n - 1}.phone` as any)} />
          </div>
        ))}

        {step === 4 && (() => {
          const v = getValues()
          return (<div className="space-y-6">
            <dl className="divide-y divide-line rounded-lg border border-line bg-white text-sm">
              {([['Society', v.name], ['Faculty', v.faculty], ['Category', v.category], ['Official email', v.email], ['Documents', docs.map((d) => d.name).join(', ')]] as const).map(([k, val]) => <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-3"><dt className="text-ink-2">{k}</dt><dd className="sm:col-span-2">{val}</dd></div>)}
              {v.reps.map((r, i) => <div key={i} className="grid gap-1 px-4 py-3 sm:grid-cols-3"><dt className="text-ink-2">Representative {i + 1}</dt><dd className="sm:col-span-2"><b>{r.fullName}</b> · {r.position}<br />{r.regNo} · {r.email} · {r.phone}</dd></div>)}
            </dl>
            <Check label="I confirm that the society details are accurate and the named students are authorized representatives." error={e.declaration?.message} {...register('declaration')} />
            <Notice>The society will appear in the verified list. Representatives can sign in after activating their demo accounts.</Notice>
            {err && <Notice tone="err">{err}</Notice>}
          </div>)
        })()}

        <div className="flex justify-between pt-4">
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}><ArrowLeft className="size-4" />Back</Button>
          {step < 4 ? <Button onClick={next}>Continue<ArrowRight className="size-4" /></Button> : <Button variant="maroon" onClick={submit} loading={busy}><CheckIcon className="size-4" />Register society</Button>}
        </div>
      </form>
      </Card>
    </div>
  )
}
