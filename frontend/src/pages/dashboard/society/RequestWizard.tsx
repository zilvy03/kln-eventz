import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, ImageIcon, Plus, Save, Trash2, Upload, X } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { api, venueState, validateRequest } from '@/services/api'
import { Button, Card, Check, Dialog, Notice, PageHeader, SelectField, TextArea, TextField, LinkButton } from '@/components/common/ui'
import { InternalApplication, PublicListingPreview, DocumentList } from '@/components/approvals/RequestSummary'
import { useToast } from '@/components/common/misc'
import { EVENT_TYPES, FACULTIES, OTHER_PERMISSIONS, TICKET_FORMAT_LABELS, blankForm } from '@/data/constants'
import { diffDays, formatDate, todayColombo } from '@/utils/date'
import { cn } from '@/utils/cn'
import { compress } from '@/utils/image'
import type { RequestForm } from '@/types'

const num = (msg: string) => z.number({ error: msg }).min(0, msg)
const schema = z.object({
  applicantName: z.string().min(3, 'Enter the applicant’s full name'),
  applicantRegNo: z.string().min(4, 'Enter the registration number'),
  applicantEmail: z.string().email('Enter a valid email'),
  applicantPhone: z.string().regex(/^[0-9+\s-]{9,15}$/, 'Enter a valid contact number'),
  applicantPosition: z.string().min(1, 'Select your position'),
  title: z.string().min(5, 'Enter the event title'),
  purpose: z.string().min(20, 'Describe the purpose (at least 20 characters)'),
  description: z.string().min(40, 'Describe the event (at least 40 characters)'),
  eventType: z.string().min(1, 'Select an event type'),
  faculty: z.string().min(1, 'Select a faculty'),
  allowOutside: z.boolean(),
  organizingBodies: z.string(),
  expectedParticipants: z.number({ error: 'Enter the expected number of participants' }).int().min(1, 'Must be at least 1'),
  venueId: z.string().min(1, 'Select a venue'),
  externalVenueName: z.string(),
  sportsEquipment: z.string().optional(),
  date: z.string().min(1, 'Select the event date'),
  start: z.string().min(1, 'Enter the start time'),
  end: z.string().min(1, 'Enter the end time'),
  soundAmplification: z.enum(['YES', 'NO']),
  soundDetails: z.string(),
  ticketed: z.enum(['YES', 'NO']),
  ticketFormat: z.enum(['ELECTRONIC', 'PRINTED', 'BOTH']).optional(),
  printedTicketDetails: z.string().optional(),
  tiers: z.array(z.object({ name: z.string().min(1, 'Name required'), price: num('Enter a price'), outsidePrice: num('Enter a valid outside price').optional(), currency: z.literal('LKR') })),
  estimatedBudget: num('Enter the estimated budget'),
  fundingSource: z.string().min(3, 'Describe the funding source'),
  externalSponsors: z.string(),
  otherPermissions: z.array(z.string()),
  otherPermissionsNote: z.string(),
  guestsOutsideUniversity: z.enum(['YES', 'NO']),
  guestDetails: z.string(),
  documents: z.array(z.any()),
  treasurerLetter: z.object({ name: z.string(), size: z.number(), kind: z.string(), dataUrl: z.string().optional() }).optional(),
  wantsPublicPost: z.boolean().optional(),
  publicTitle: z.string(),
  publicDescription: z.string(),
  publicCategory: z.string(),
  publicContact: z.string(),
  registrationUrl: z.string(),
  ticketUrl: z.string(),
  admissionDetails: z.string(),
  poster: z.any().nullable().optional(),
  declaration: z.boolean(),
})

const CATEGORY_BY_EVENT_TYPE: Record<string, string> = {
  'Concert / Musical show': 'Music and Entertainment',
  Exhibition: 'Exhibitions',
  Competition: 'Competitions',
  'Workshop / Seminar': 'Workshops and Seminars',
  'Sports meet': 'Sports',
  'Cultural festival': 'Arts and Culture',
  'Fashion show': 'Fashion and Lifestyle',
  'Networking / Career': 'Career and Networking',
  'Community / Volunteering': 'Community and Volunteering',
}

function suggestedCategory(eventType: string, categories: { label: string }[]) {
  return categories.find(({ label }) => label === eventType || label === CATEGORY_BY_EVENT_TYPE[eventType])?.label ?? ''
}

const STEPS = ['Applicant', 'Event', 'Venue & time', 'Finance & other', 'Documents & public listing', 'Review']
const FIELDS: (keyof RequestForm)[][] = [
  ['applicantName', 'applicantRegNo', 'applicantEmail', 'applicantPhone', 'applicantPosition'],
  ['title', 'purpose', 'description', 'eventType', 'expectedParticipants', 'faculty'],
  ['venueId', 'externalVenueName', 'date', 'start', 'end', 'soundDetails'],
  ['tiers', 'estimatedBudget', 'fundingSource', 'guestDetails'],
  ['publicTitle', 'publicDescription', 'publicCategory', 'registrationUrl', 'ticketUrl'],
  [],
]

export default function RequestWizard() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { user, society, db } = useAuth()
  const existing = id ? db.requests.find((r) => r.id === id) : undefined
  const [step, setStep] = useState(0)
  const [reqId, setReqId] = useState<string | null>(id ?? null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [submitErr, setSubmitErr] = useState('')
  const [posterErr, setPosterErr] = useState('')
  const submitted = useRef(false)
  const top = useRef<HTMLDivElement>(null)

  const defaults = useMemo<RequestForm>(() => {
    if (existing) return { ...existing.form, wantsPublicPost: existing.form.wantsPublicPost ?? true, ticketFormat: existing.form.ticketFormat ?? 'ELECTRONIC', faculty: existing.form.faculty ?? society?.faculty ?? '', allowOutside: existing.form.allowOutside ?? true, publicCategory: existing.form.publicCategory || suggestedCategory(existing.form.eventType, db.categories) }
    const rep = society?.representatives.find((r) => r.userId === user?.id)
    return { ...blankForm(), wantsPublicPost: false, faculty: society?.faculty ?? '', allowOutside: false, applicantName: user?.name.replace(/\s*\(.*\)/, '') ?? '', applicantRegNo: rep?.regNo ?? '', applicantEmail: user?.email ?? '', applicantPhone: rep?.phone ?? '', applicantPosition: user?.position ?? '', organizingBodies: society?.name ?? '', publicContact: society?.email ?? '' }
  }, [existing?.id]) // eslint-disable-line
  const f = useForm<RequestForm>({ resolver: zodResolver(schema) as any, defaultValues: defaults, mode: 'onTouched' })
  const { register, control, getValues, setValue, trigger, setError, clearErrors, formState: { errors } } = f
  const e = errors as any
  const eventTypeField = register('eventType')
  const tiers = useFieldArray({ control, name: 'tiers' })
  const w = useWatch({ control }) as RequestForm

  useEffect(() => { top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, [step])
  const locked = existing && existing.status !== 'DRAFT' && existing.status !== 'CHANGES_REQUESTED'
  const venue = db.venues.find((v) => v.id === w.venueId)
  const avail = venue?.managed && w.date ? venueState(db, venue.id, w.date, w.start || undefined, w.end || undefined, reqId ?? undefined) : null
  const lead = w.date ? diffDays(todayColombo(), w.date) : null
  const minLead = db.workflow.minLeadDays

  /** Cross-field / conditional checks that go beyond the per-field schema. */
  const extra = (s: number) => {
    const v = getValues(); let ok = true
    const bad = (n: any, m: string) => { setError(n, { message: m, type: 'manual' }); ok = false }
    if (s === 2) {
      if (venue && !venue.managed && !v.externalVenueName.trim()) bad('externalVenueName', 'Name the external venue')
      if (v.start && v.end && v.end <= v.start) bad('end', 'End time must be after the start time')
      if (v.date && lead !== null && lead < 0) bad('date', 'The event date cannot be in the past')
      else if (v.date && lead !== null && lead < minLead) bad('date', `Submit at least ${minLead} days before the event (submission deadline)`)
      if (avail && ['CONFIRMED', 'MAINTENANCE', 'UNAVAILABLE'].includes(avail.state)) bad('venueId', `${venue?.name} is not available for this date/time`)
      if (v.soundAmplification === 'YES' && !v.soundDetails.trim()) bad('soundDetails', 'Describe the sound amplification required')
    }
    if (s === 3) {
      if (v.ticketed === 'YES' && !v.tiers.length) bad('tiers', 'Add at least one ticket category')
      if (v.guestsOutsideUniversity === 'YES' && !v.guestDetails.trim()) bad('guestDetails', 'Provide details of outside guests')
    }
    if (s === 4) {
      if (!v.documents.length) { setError('documents' as any, { message: 'Attach at least one supporting document', type: 'manual' }); ok = false }
      if (v.wantsPublicPost) {
        if (v.publicTitle.trim().length < 3) bad('publicTitle', 'Enter the public event title')
        if (v.publicDescription.trim().length < 30) bad('publicDescription', 'Public description needs at least 30 characters')
        if (!v.publicCategory) bad('publicCategory', 'Select a category')
        for (const field of ['registrationUrl', 'ticketUrl'] as const) {
          if (v[field] && !z.url().safeParse(v[field]).success) bad(field, 'Enter a valid URL (https://…)')
        }
      }
    }
    return ok
  }
  const go = async (to: number) => {
    if (to > step) {
      clearErrors()
      const ok = await trigger(FIELDS[step] as any)
      if (!(extra(step) && ok)) return
    }
    setStep(to)
  }

  const persist = async (quiet = false) => {
    if (!user) return null
    const v = getValues()
    if (!v.title?.trim()) { toast('Enter an event title before saving a draft.', 'err'); return null }
    setSaving(true)
    try {
      const rid = await api.requests.saveDraft(user.id, reqId, v)
      if (!reqId) { setReqId(rid); window.history.replaceState(null, '', `/dashboard/society/requests/${rid}/edit`) }
      if (!quiet) toast('Draft saved.')
      return rid
    } catch (x) { toast((x as Error).message, 'err'); return null } finally { setSaving(false) }
  }

  const doSubmit = async () => {
    if (submitted.current) return // duplicate-submission guard
    submitted.current = true; setBusy(true); setSubmitErr('')
    try {
      const rid = await persist(true); if (!rid || !user) throw new Error('Could not save the application.')
      await api.requests.submit(user.id, rid)
      setConfirm(false); setDone(rid)
    } catch (x) { submitted.current = false; setSubmitErr((x as Error).message) } finally { setBusy(false) }
  }

  const readAttachment = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

  const addFiles = async (files: FileList | null) => {
    if (!files) return
    const out = [...getValues('documents')]
    for (const file of Array.from(files)) {
      if (file.size > 8 * 1024 * 1024) { toast(`${file.name} is larger than 8 MB.`, 'err'); continue }
      const isImg = file.type.startsWith('image/')
      try {
        out.push({ name: file.name, size: file.size, kind: file.type || 'file', dataUrl: isImg ? (await compress(file, 520)).dataUrl : await readAttachment(file) })
      } catch { toast(`Could not read ${file.name}.`, 'err') }
    }
    setValue('documents', out, { shouldDirty: true }); clearErrors('documents' as any)
  }
  const addPoster = async (file?: File) => {
    if (!file) return; setPosterErr('')
    if (!file.type.startsWith('image/')) { setPosterErr('Poster must be an image (JPG, PNG or WebP).'); return }
    try { const r = await compress(file, 1000); setValue('poster', { name: file.name, ...r }, { shouldDirty: true }); clearErrors('poster' as any) } catch (x) { setPosterErr((x as Error).message) }
  }

  if (!user || !society) return null
  if (existing && existing.societyId !== society.id) return <Notice tone="err" title="Not available">This application belongs to another society.</Notice>
  if (locked) return <Notice tone="warn" title="This application can’t be edited">It is currently {existing!.status.toLowerCase().replace('_', ' ')}. <LinkButton to={`/dashboard/society/requests/${existing!.id}/tracking`} variant="light" size="sm" className="ml-2">Track approval</LinkButton></Notice>

 const correction = existing?.status === 'CHANGES_REQUESTED' ? existing.stages[existing.correctionFromStage ?? 0] : null
  const full = validateRequest(db, { ...w, declaration: true } as RequestForm, reqId ?? undefined)

  return (
    <div ref={top} className="scroll-mt-24">
      <PageHeader title={existing ? 'Edit event request' : 'Create event request'} subtitle="Digital event permission form — progress is saved when you choose Save as Draft." actions={<Button variant="light" onClick={() => persist()} loading={saving}><Save className="size-4" />Save as Draft</Button>} />
      {correction && <div className="mb-6"><Notice tone="warn" title={`Corrections requested by ${correction.label}`}>{correction.comment}</Notice></div>}
      <Notice tone="info" title="Form fields pending verification">This form follows the proposed structure. Field labels and mandatory items must be checked against the official University of Kelaniya Event Permission Form before launch.</Notice>

      <nav aria-label="Form progress" className="mt-8">
        <ol className="grid grid-cols-6 gap-1.5">
          {STEPS.map((s, i) => (
            <li key={s}><button onClick={() => (i <= step ? setStep(i) : go(i))} aria-current={i === step ? 'step' : undefined} className="group block w-full text-left">
              <div className={cn('h-1.5 rounded-full transition-colors', i < step ? 'bg-maroon' : i === step ? 'bg-ink' : 'bg-line')} />
              <span className={cn('mt-2 hidden text-xs lg:block', i === step ? 'font-semibold text-ink' : 'text-ink-2')}>{i + 1}. {s}</span></button></li>
          ))}
        </ol>
        <p className="mt-2 text-sm font-medium lg:hidden">Step {step + 1} of {STEPS.length} — {STEPS[step]}</p>
      </nav>

      <form noValidate onSubmit={(x) => x.preventDefault()} className="mt-8 max-w-4xl space-y-8">
        {step === 0 && <Card title="Applicant and society information"><div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Society" value={society.name} readOnly disabled /><SelectField label="Representative position" required error={e.applicantPosition?.message} {...register('applicantPosition')}>{db.positions.map((p) => <option key={p}>{p}</option>)}</SelectField>
          <TextField label="Applicant full name" required error={e.applicantName?.message} {...register('applicantName')} />
          <TextField label="Student registration number" required error={e.applicantRegNo?.message} {...register('applicantRegNo')} />
          <TextField label="Email" type="email" required error={e.applicantEmail?.message} {...register('applicantEmail')} />
          <TextField label="Contact number" type="tel" required error={e.applicantPhone?.message} {...register('applicantPhone')} /></div></Card>}

        {step === 1 && <Card title="Event information"><div className="space-y-5">
          <SelectField label="Faculty" hint="The advisors and dean for this faculty will review the request." required error={e.faculty?.message} {...register('faculty')}><option value="">Select a faculty</option>{FACULTIES.map((faculty) => <option key={faculty}>{faculty}</option>)}</SelectField>
          <TextField label="Event title" required error={e.title?.message} {...register('title', { onBlur: () => !getValues('publicTitle') && setValue('publicTitle', getValues('title')) })} />
          <div className="grid gap-5 sm:grid-cols-2"><SelectField label="Event type" required error={e.eventType?.message} {...eventTypeField} onChange={(event) => {
            const previous = getValues('eventType')
            const category = getValues('publicCategory')
            void eventTypeField.onChange(event)
            if (!category || category === suggestedCategory(previous, db.categories)) {
              setValue('publicCategory', suggestedCategory(event.target.value, db.categories), { shouldDirty: true })
            }
          }}><option value="">Select…</option>{EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}</SelectField>
            <TextField label="Expected participants" type="number" min={1} required error={e.expectedParticipants?.message} {...register('expectedParticipants', { valueAsNumber: true })} /></div>
          <TextArea label="Purpose of the event" required error={e.purpose?.message} {...register('purpose')} />
          <TextArea label="Event description" required error={e.description?.message} {...register('description')} />
          <TextField label="Organizing bodies / collaborating units" error={e.organizingBodies?.message} {...register('organizingBodies')} /></div></Card>}

        {step === 2 && <Card title="Venue, date and time"><div className="space-y-5">
          <SelectField label="Venue" required error={e.venueId?.message} {...register('venueId')}><option value="">Select a venue…</option>{db.venues.map((v) => <option key={v.id} value={v.id}>{v.name}{v.managed ? '' : ' (external)'}</option>)}</SelectField>
          {venue && !venue.managed && <><Notice>External venues are not managed by the university and are not part of the reservation inventory. Availability cannot be checked here.</Notice><TextField label="External venue name & address" required error={e.externalVenueName?.message} {...register('externalVenueName')} /></>}
          {(w.eventType === 'Sports meet' || w.publicCategory === 'Sports') && <TextArea label="Sports ground and equipment" hint="List the ground or facilities and any equipment the Sports Authority should review." {...register('sportsEquipment')} />}
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField label="Event date" type="date" min={todayColombo()} required error={e.date?.message} {...register('date')} />
            <TextField label="Start time" type="time" required error={e.start?.message} {...register('start')} /><TextField label="End time" type="time" required error={e.end?.message} {...register('end')} /></div>
          {venue?.inventory && <p className="text-sm text-ink-2">{venue.inventory.seats} seats · {venue.inventory.tables} tables · {venue.inventory.projectors} projectors {venue.inventory.other && `· ${venue.inventory.other}`}</p>}
          {lead !== null && lead >= 0 && lead < minLead && <Notice tone="warn" title="Submission deadline">Applications must be submitted at least {minLead} days before the event (configurable — confirm with the university). This date is {lead} day{lead === 1 ? '' : 's'} away.</Notice>}
          {avail && <div aria-live="polite"><Notice tone={avail.state === 'AVAILABLE' ? 'ok' : avail.state === 'PENDING' ? 'warn' : 'err'} title={{ AVAILABLE: 'Available', PENDING: 'Pending request overlaps', CONFIRMED: 'Already reserved', UNAVAILABLE: 'Unavailable', MAINTENANCE: 'Under maintenance' }[avail.state]}>
            {avail.state === 'AVAILABLE' ? `${venue!.name} is free on ${formatDate(w.date)}. Reservation is confirmed only after final approval.` : avail.state === 'PENDING' ? 'Another request is awaiting approval for this slot. You may still apply; the first final approval wins.' : `${avail.conflicts[0]?.title ?? avail.note ?? 'Blocked'} — choose another date or time.`}</Notice></div>}
          <div className="grid gap-5 sm:grid-cols-2"><SelectField label="Sound amplification required?" required {...register('soundAmplification')}><option value="NO">No</option><option value="YES">Yes</option></SelectField></div>
          {w.soundAmplification === 'YES' && <TextArea label="Sound amplification details" required rows={3} error={e.soundDetails?.message} {...register('soundDetails')} />}</div></Card>}

        {step === 3 && <Card title="Financial, ticket and other requirements"><div className="space-y-6">
          <div className="grid gap-5 sm:grid-cols-2"><TextField label="Estimated budget (LKR)" type="number" min={0} required error={e.estimatedBudget?.message} {...register('estimatedBudget', { valueAsNumber: true })} /><TextField label="Source of funds" required error={e.fundingSource?.message} {...register('fundingSource')} /></div>
          <TextField label="External sponsors (if any)" {...register('externalSponsors')} />
          <Check label="Allow attendees from outside the university" {...register('allowOutside')} />
          <SelectField label="Will tickets be sold?" {...register('ticketed')} className="sm:max-w-xs"><option value="NO">No — free entry</option><option value="YES">Yes — ticketed</option></SelectField>
          {w.ticketed === 'YES' && <div className="space-y-3 rounded-lg bg-bg p-4">
            <SelectField label="Ticket format" {...register('ticketFormat')}>
              {Object.entries(TICKET_FORMAT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </SelectField>
            {(w.ticketFormat === 'PRINTED' || w.ticketFormat === 'BOTH') && <TextArea label="Where to buy printed tickets" hint="Add a sales location, hours, or organizer contact. This appears on the public event page." {...register('printedTicketDetails')} />}
            <p className="text-sm font-medium">Ticket categories</p>
            {tiers.fields.map((t, i) => <div key={t.id} className="grid grid-cols-[1fr_130px_auto] items-start gap-3"><TextField label={i === 0 ? 'Category name' : ''} aria-label="Category name" placeholder="e.g. Standard" error={e.tiers?.[i]?.name?.message} {...register(`tiers.${i}.name` as const)} /><TextField label={i === 0 ? 'Price (LKR)' : ''} aria-label="Price" type="number" min={0} error={e.tiers?.[i]?.price?.message} {...register(`tiers.${i}.price` as const, { valueAsNumber: true })} /><button type="button" onClick={() => tiers.remove(i)} aria-label="Remove category" className={cn('grid size-10 place-items-center rounded-full hover:bg-bg-2', i === 0 && 'mt-[26px]')}><Trash2 className="size-4" /></button></div>)}
            {e.tiers?.message && <p role="alert" className="text-xs font-medium text-err">{e.tiers.message}</p>}{e.tiers?.root?.message && <p className="text-xs text-err">{e.tiers.root.message}</p>}
            <Button variant="light" size="sm" onClick={() => tiers.append({ name: '', price: 0, currency: 'LKR' })}><Plus className="size-4" />Add category</Button>
            {w.allowOutside && tiers.fields.map((tier, index) => <TextField key={tier.id} label={`Outside price for ${w.tiers[index]?.name || `ticket category ${index + 1}`} (LKR)`} type="number" min={0} step="0.01" placeholder="Same as campus price" error={e.tiers?.[index]?.outsidePrice?.message} {...register(`tiers.${index}.outsidePrice`, { setValueAs: (value) => value === '' || value === undefined ? undefined : Number(value) })} />)}
            <p className="text-xs text-ink-2">{w.ticketFormat === 'PRINTED' ? 'The society sells printed tickets directly. The platform charges no commission on those sales.' : w.ticketFormat === 'BOTH' ? 'These prices apply to both formats. The platform commission applies only to electronic tickets sold through checkout.' : 'Electronic tickets use demo checkout and the configured platform commission.'}</p></div>}
          <fieldset><legend className="mb-2 text-sm font-medium">Other permissions obtained / required</legend><div className="grid gap-2.5 sm:grid-cols-2">{OTHER_PERMISSIONS.map((p) => <Check key={p} label={p} value={p} {...register('otherPermissions')} />)}</div></fieldset>
          <TextArea label="Notes on other permissions" rows={2} {...register('otherPermissionsNote')} />
          <SelectField label="Guests or performers from outside the university?" {...register('guestsOutsideUniversity')} className="sm:max-w-xs"><option value="NO">No</option><option value="YES">Yes</option></SelectField>
          {w.guestsOutsideUniversity === 'YES' && <TextArea label="Guest details" required rows={3} error={e.guestDetails?.message} {...register('guestDetails')} />}</div></Card>}

        {step === 4 && (<>
          <Card title="Senior Treasurer approval letter">
            <TextField label="Upload the signed approval letter" type="file" accept=".pdf,image/*" hint={w.treasurerLetter?.name ?? 'Obtain approval from the Senior Treasurer before submitting the event application.'} onChange={async (event) => {
              const file = event.target.files?.[0]
              if (!file) return
              event.target.value = ''
              try {
                setValue('treasurerLetter', { name: file.name, size: file.size, kind: file.type, dataUrl: await readAttachment(file) }, { shouldDirty: true })
              } catch { toast('Could not read the approval letter.', 'err') }
            }} />
            {w.treasurerLetter && <Button variant="ghost" size="sm" onClick={() => setValue('treasurerLetter', undefined, { shouldDirty: true })}>Remove letter</Button>}
          </Card>
          <Card title="Supporting documents (internal)">
            <p className="mb-4 text-sm text-ink-2">Attach the proposal and budget report for the Faculty Advisors to review. Required by the current workflow: {db.workflow.requiredDocuments.join(', ')}. These are private and never shown publicly.</p>
            <label className="flex h-28 cursor-pointer items-center justify-center gap-3 rounded-md border border-dashed border-ink/30 bg-white text-sm text-ink-2 hover:border-maroon"><Upload className="size-4" />Upload PDF or images (max 8 MB each)<input type="file" multiple accept=".pdf,image/*" className="sr-only" onChange={(x) => { addFiles(x.target.files); x.target.value = '' }} /></label>
            {e.documents?.message && <p role="alert" className="mt-2 text-xs font-medium text-err">{e.documents.message}</p>}
            {w.documents?.length > 0 && <ul className="mt-4 space-y-2">{w.documents.map((d, i) => <li key={i} className="flex items-center gap-3 rounded-md border border-line bg-white p-2.5 text-sm">{d.dataUrl && d.kind.startsWith('image/') ? <img src={d.dataUrl} alt="" className="size-10 rounded object-cover" /> : <span className="grid size-10 place-items-center rounded bg-bg-2"><FileText className="size-4 text-ink-2" /></span>}<span className="flex-1 truncate">{d.name}</span><span className="text-xs text-ink-2">{Math.ceil(d.size / 1024)} KB</span><button type="button" onClick={() => setValue('documents', w.documents.filter((_, j) => j !== i))} aria-label={`Remove ${d.name}`} className="grid size-8 place-items-center rounded-full hover:bg-bg-2"><X className="size-4" /></button></li>)}</ul>}
          </Card>
          <Card title="Public event post"><div className="space-y-5">
            <Check label="Add a public event post" checked={!!w.wantsPublicPost} onChange={(event) => {
              setValue('wantsPublicPost', event.target.checked, { shouldDirty: true })
              clearErrors(FIELDS[4])
            }} />
            {w.wantsPublicPost && <>
            <div className="grid gap-6 sm:grid-cols-[200px_1fr]">
              <div><p className="mb-1.5 text-sm font-medium">Event poster <span className="font-normal text-ink-2">(needed before publication)</span></p>
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-md border border-dashed border-ink/30 bg-white p-2 text-center text-xs text-ink-2 hover:border-maroon">{w.poster ? <img src={w.poster.dataUrl} alt="Poster preview" className="max-h-full max-w-full object-contain" /> : <><ImageIcon className="size-5" />Upload poster<br />(shown uncropped)</>}<input type="file" accept="image/*" className="sr-only" onChange={(x) => addPoster(x.target.files?.[0])} /></label>
                {(e.poster?.message || posterErr) && <p role="alert" className="mt-1.5 text-xs font-medium text-err">{e.poster?.message || posterErr}</p>}
                {w.poster && <button type="button" onClick={() => setValue('poster', null)} className="mt-1.5 text-xs text-maroon hover:underline">Remove poster</button>}</div>
              <div className="space-y-5"><TextField label="Public event title" required error={e.publicTitle?.message} {...register('publicTitle')} />
                <SelectField label="Event category" required error={e.publicCategory?.message} {...register('publicCategory')}><option value="">Select…</option>{db.categories.map((c) => <option key={c.id}>{c.label}</option>)}</SelectField></div></div>
            <TextArea label="Public description" required error={e.publicDescription?.message} {...register('publicDescription')} />
            <div className="grid gap-5 sm:grid-cols-2"><TextField label="Public contact (email or phone)" {...register('publicContact')} /><TextField label="Admission details" placeholder="e.g. Free entry" {...register('admissionDetails')} />
              <TextField label="External registration link" type="url" placeholder="https://" error={e.registrationUrl?.message} {...register('registrationUrl')} />{!(w.ticketed === 'YES' && w.ticketFormat === 'PRINTED') && <TextField label="External ticket link" type="url" placeholder="https://" error={e.ticketUrl?.message} {...register('ticketUrl')} />}</div>
            <p className="text-xs text-ink-2">You can publish this post after the Director approves the event.</p></>}</div></Card></>)}

        {step === 5 && (<div className="space-y-6">
          <Card title="Review your application"><InternalApplication f={w} societyName={society.name} /></Card>
          <Card title="Documents"><DocumentList f={w} /></Card>{w.wantsPublicPost && <Card title="Public listing preview"><PublicListingPreview f={w} /></Card>}
          {full.filter((m) => !m.includes('declaration')).length > 0 && <Notice tone="err" title="Resolve before submitting">{<ul className="list-disc pl-5">{full.filter((m) => !m.includes('declaration')).map((m) => <li key={m}>{m}</li>)}</ul>}</Notice>}
          <Card title="Declaration"><Check label="I declare that the information in this application is true and complete, and that I am authorized to submit it on behalf of my society. I understand that approval is sequential and final approval rests with the Director of Student Welfare." checked={!!w.declaration} onChange={(x) => setValue('declaration', x.target.checked, { shouldDirty: true })} /></Card></div>)}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}><ArrowLeft className="size-4" />Previous</Button>
          <div className="flex gap-3"><Button variant="light" onClick={() => persist()} loading={saving} className="sm:hidden"><Save className="size-4" />Save</Button>
            {step < 5 ? <Button onClick={() => go(step + 1)}>Next<ArrowRight className="size-4" /></Button> : <Button variant="maroon" disabled={full.length > 0 && !full.every((m) => m.includes('declaration'))} onClick={() => { if (!w.declaration) { toast('Please accept the declaration first.', 'err'); return } setSubmitErr(''); setConfirm(true) }}>Submit application</Button>}</div>
        </div>
      </form>

      <Dialog open={confirm} onClose={() => !busy && setConfirm(false)} title="Submit this application?" footer={<><Button variant="ghost" onClick={() => setConfirm(false)} disabled={busy}>Cancel</Button><Button variant="maroon" onClick={doSubmit} loading={busy}>Confirm &amp; submit</Button></>}>
        <p className="text-sm text-ink-2">Once submitted, your application goes to the first approval officer and you can’t edit it unless corrections are requested.</p>
        {submitErr && <div className="mt-4"><Notice tone="err">{submitErr}</Notice></div>}
      </Dialog>
    </div>
  )
}
