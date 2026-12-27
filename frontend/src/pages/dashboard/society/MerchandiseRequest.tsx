import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Check, Notice, PageHeader, SelectField, TextArea, TextField } from '@/components/common/ui'
import { blankForm, FACULTIES } from '@/data/constants'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services/api'
import type { EventRequest, MerchandiseQuestion, RequestForm, UploadFileKind } from '@/types'
import { compress } from '@/utils/image'

export default function MerchandiseRequest({ request }: { request?: EventRequest }) {
  const { user, society } = useAuth()
  const navigate = useNavigate()
  const [id, setId] = useState(request?.id ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const previous = request?.form
  const [questions, setQuestions] = useState(() => request?.form.merchandise?.questions ?? [])
  const editable = !request || (request.societyId === user?.societyId && ['DRAFT', 'CHANGES_REQUESTED'].includes(request.status))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !editable || busy) return
    const data = new FormData(event.currentTarget)
    const value = (key: string) => String(data.get(key) ?? '').trim()
    const photo = data.get('photo') as File | null
    const document = data.get('document') as File | null
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const submitForReview = submitter?.getAttribute('value') !== 'draft'
    setBusy(true)
    setError('')
    try {
      const poster = photo?.size ? { name: photo.name, ...await compress(photo, 1200) } : previous?.poster
      const documents = document?.size ? [{ name: document.name, size: document.size, kind: document.type, dataUrl: await readDocument(document) }] : previous?.documents ?? []
      const representative = society?.representatives.find((rep) => rep.userId === user.id)
      const form: RequestForm = {
        ...blankForm(), applicantName: user.name, applicantEmail: user.email,
        applicantRegNo: representative?.regNo ?? '', applicantPhone: representative?.phone ?? '',
        applicantPosition: user.position ?? '', organizingBodies: society?.name ?? '',
        title: value('title'), publicTitle: value('title'), description: value('description'),
        publicDescription: value('description'), faculty: value('faculty'),
        eventType: 'Merchandise', publicCategory: 'Merchandise',
        merchandise: { price: Number(value('price')), stock: Number(value('stock')), questions },
        poster, documents, declaration: data.has('declaration'),
      }
      const requestId = await api.requests.saveDraft(user.id, id, form)
      setId(requestId)
      if (submitForReview) await api.requests.submit(user.id, requestId)
      navigate(submitForReview ? `/dashboard/society/requests/${requestId}/tracking` : '/dashboard/society/requests')
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function editQuestion(index: number, change: Partial<(typeof questions)[number]>) {
    setQuestions((all) => all.map((question, i) => i === index ? { ...question, ...change } : question))
  }

  if (!editable) return <Notice tone="warn">This merchandise application is unavailable for editing.</Notice>
  return <div>
    <PageHeader title={request ? 'Edit merchandise request' : 'Request merchandise approval'} subtitle="Submit a university-logo item for approval before it can appear in the shop." />
    <Card><form onSubmit={submit} className="max-w-2xl space-y-5">
      <TextField name="title" label="Item name" placeholder="e.g. University logo T-shirt" defaultValue={previous?.title} required />
      <TextArea name="description" label="Item description and logo use" defaultValue={previous?.publicDescription} required />
      <SelectField name="faculty" label="Faculty" defaultValue={previous?.faculty ?? society?.faculty ?? ''} required>
        <option value="">Select a faculty</option>{FACULTIES.map((faculty) => <option key={faculty}>{faculty}</option>)}
      </SelectField>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="price" label="Unit price (LKR)" type="number" min="0.01" step="0.01" defaultValue={previous?.merchandise?.price} required />
        <TextField name="stock" label="Units available" type="number" min={1} step={1} defaultValue={previous?.merchandise?.stock} required />
      </div>
      <section className="space-y-4 rounded-lg border border-line p-4">
        <div><h2 className="font-display text-xl font-semibold">Shop questions</h2><p className="mt-1 text-sm text-ink-2">Customers answer these before payment.</p></div>
        {questions.map((question, index) => <div key={question.id} className="space-y-3 rounded-md border border-line bg-bg p-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_220px_auto]">
            <TextField label={`Question ${index + 1}`} value={question.label} onChange={(event) => editQuestion(index, { label: event.target.value })} />
            <SelectField label="Answer type" value={question.type} onChange={(event) => editQuestion(index, { type: event.target.value as typeof question.type })}>
              {QUESTION_TYPES.map(([type, label, icon]) => <option key={type} value={type}>{icon} {label}</option>)}
            </SelectField>
            <Button type="button" variant="light" className="self-end" onClick={() => setQuestions((all) => all.filter((_, i) => i !== index))}>Remove</Button>
          </div>
          {['multiple', 'checkboxes', 'dropdown'].includes(question.type) && <div className="space-y-2">
            <p className="text-sm font-medium">Options</p>
            {(question.options ?? []).map((option, optionIndex) => <div key={`${question.id}-${optionIndex}`} className="flex items-center gap-2">
              <TextField label={`Option ${optionIndex + 1}`} value={option} onChange={(event) => {
                const options = [...(question.options ?? [])]
                options[optionIndex] = event.target.value
                editQuestion(index, { options })
              }} />
              <Button type="button" variant="light" className="shrink-0" aria-label={`Remove option ${optionIndex + 1}`} onClick={() => editQuestion(index, { options: (question.options ?? []).filter((_, i) => i !== optionIndex) })}>Remove</Button>
            </div>)}
            <Button type="button" variant="light" onClick={() => editQuestion(index, { options: [...(question.options ?? []), ''] })}>Add option</Button>
          </div>}
          {question.type === 'file' && <UploadSettings question={question} update={(change) => editQuestion(index, change)} />}
          <Check checked={question.required} onChange={(event) => editQuestion(index, { required: event.target.checked })} label="Required" />
        </div>)}
        <Button type="button" variant="light" onClick={() => setQuestions((all) => [...all, newQuestion()])}>Add question</Button>
      </section>
      <TextField name="photo" label="Item image showing the university logo" type="file" accept="image/*" hint={previous?.poster?.name} />
      <TextField name="document" label="Supporting document" type="file" accept="application/pdf,image/*" hint={previous?.documents[0]?.name} />
      <Check name="declaration" defaultChecked={previous?.declaration} label="I confirm that this submission accurately describes the proposed use of the university logo." />
      {error && <Notice tone="err">{error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="maroon" loading={busy}>Submit for approval</Button>
        <Button type="submit" variant="light" value="draft" formNoValidate disabled={busy}>Save draft</Button>
      </div>
    </form></Card>
  </div>
}

function readDocument(file: File): Promise<string> {
  if (file.size > 1024 * 1024) return Promise.reject(new Error('The supporting document must be 1 MB or less.'))
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read the supporting document.'))
    reader.readAsDataURL(file)
  })
}

const QUESTION_TYPES = [
  ['short', 'Short answer', '✏️'], ['paragraph', 'Paragraph', '📝'], ['multiple', 'Multiple choice', '🔘'], ['checkboxes', 'Checkboxes', '☑️'], ['dropdown', 'Dropdown', '🔽'], ['file', 'File upload', '📎'], ['scale', 'Linear scale', '🎚️'], ['rating', 'Rating', '⭐'], ['date', 'Date', '📅'], ['time', 'Time', '🕒'],
] as const

function newQuestion() {
  return { id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, label: '', type: 'short' as const, required: true, options: [] as string[] }
}

const FILE_KINDS: [UploadFileKind, string][] = [['document', 'Document'], ['presentation', 'Presentation'], ['spreadsheet', 'Spreadsheet'], ['drawing', 'Drawing'], ['pdf', 'PDF'], ['image', 'Image'], ['video', 'Video'], ['audio', 'Audio']]
function UploadSettings({ question, update }: { question: MerchandiseQuestion; update: (change: Partial<MerchandiseQuestion>) => void }) {
  return <div className="space-y-3 rounded-md bg-bg p-3"><Check label="Allow only specific file types" checked={!!question.allowedFileTypes?.length} onChange={(event) => update({ allowedFileTypes: event.target.checked ? question.allowedFileTypes?.length ? question.allowedFileTypes : ['pdf'] : [] })} />{!!question.allowedFileTypes?.length && <div className="grid grid-cols-2 gap-2">{FILE_KINDS.map(([kind, label]) => <Check key={kind} label={label} checked={question.allowedFileTypes?.includes(kind)} onChange={(event) => update({ allowedFileTypes: event.target.checked ? [...(question.allowedFileTypes ?? []), kind] : (question.allowedFileTypes ?? []).filter((value) => value !== kind) })} />)}</div>}<div className="grid gap-3 sm:grid-cols-2"><SelectField label="Maximum number of files" value={question.maxFiles ?? 1} onChange={(event) => update({ maxFiles: Number(event.target.value) })}>{[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}</option>)}</SelectField><SelectField label="Maximum file size" value={question.maxFileSizeMb ?? 10} onChange={(event) => update({ maxFileSizeMb: Number(event.target.value) })}>{[1, 5, 10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} MB</option>)}</SelectField></div></div>
}

