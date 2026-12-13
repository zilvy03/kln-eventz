import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Check, Notice, PageHeader, SelectField, TextArea, TextField } from '@/components/common/ui'
import { blankForm, FACULTIES } from '@/data/constants'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services/api'
import type { EventRequest, RequestForm } from '@/types'
import { compress } from '@/utils/image'

export default function MerchandiseRequest({ request }: { request?: EventRequest }) {
  const { user, society } = useAuth()
  const navigate = useNavigate()
  const [id, setId] = useState(request?.id ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const previous = request?.form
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
        merchandise: { price: Number(value('price')), stock: Number(value('stock')) },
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

