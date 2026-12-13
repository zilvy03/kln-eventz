import { useState } from 'react'
import { Button, Card, Notice, PageHeader, TextArea, TextField } from '@/components/common/ui'
import { useToast } from '@/components/common/misc'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services/api'
import { formatDateTime } from '@/utils/date'
import type { EventRequest } from '@/types'

export default function VenueInventoryPage() {
  const { user, db } = useAuth()
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  if (user?.officerRole !== 'VENUE_OFFICER') return <Notice tone="err">Venue Officer access required.</Notice>
  const venue = db.venues.find((entry) => entry.id === user.venueId && entry.managed)
  const events = db.requests.filter((request) => request.form.venueId === venue?.id && (request.status === 'APPROVED' || request.status === 'PUBLISHED'))
  return <div>
    <PageHeader title="Venue inventory" subtitle="Maintain equipment and seating counts for university-managed venues." />
    {!venue ? <Notice>No managed venues are available.</Notice> : <Card title={venue.name}>
      <form key={venue.id} className="mt-5 space-y-5" onSubmit={async (event) => {
        event.preventDefault()
        if (busy) return
        const data = new FormData(event.currentTarget)
        setBusy(true)
        try {
          await api.venues.updateInventory(user.id, venue.id, {
            seats: Number(data.get('seats')),
            tables: Number(data.get('tables')),
            projectors: Number(data.get('projectors')),
            other: String(data.get('other') ?? ''),
          })
          toast('Venue inventory saved.')
        } catch (failure) {
          toast((failure as Error).message, 'err')
        } finally { setBusy(false) }
      }}>
        <div className="grid gap-5 sm:grid-cols-3">
          <TextField label="Seats" name="seats" type="number" min={0} step={1} required defaultValue={venue.inventory?.seats} />
          <TextField label="Tables" name="tables" type="number" min={0} step={1} required defaultValue={venue.inventory?.tables} />
          <TextField label="Projectors" name="projectors" type="number" min={0} step={1} required defaultValue={venue.inventory?.projectors} />
        </div>
        <TextArea label="Other equipment and quantities" name="other" defaultValue={venue.inventory?.other} />
        <Button type="submit" variant="maroon" loading={busy}>Save inventory</Button>
      </form>
    </Card>}
    {events.map((request) => <Card key={request.id} title={request.form.title} className="mt-6">
      <p className="mb-4 text-sm text-ink-2">{request.id} · {request.form.date}</p>
      <div className="grid gap-6 md:grid-cols-2"><Inspection request={request} phase="before" userId={user.id} /><Inspection request={request} phase="after" userId={user.id} /></div>
    </Card>)}
  </div>
}

function Inspection({ request, phase, userId }: { request: EventRequest; phase: 'before' | 'after'; userId: string }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const saved = request.venueReports?.[phase]
  return <form className="space-y-3 rounded-lg border border-line p-4" onSubmit={async (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await api.venues.saveCondition(userId, request.id, phase, { venue: String(data.get('venue')), equipment: String(data.get('equipment')) })
      toast('Condition report saved.')
    } catch (error) { toast((error as Error).message, 'err') }
    finally { setBusy(false) }
  }}>
    <h3 className="font-semibold">{phase === 'before' ? 'Before the event' : 'After the event'}</h3>
    <TextArea label="Venue condition" name="venue" defaultValue={saved?.venue} />
    <TextArea label="Equipment condition" name="equipment" defaultValue={saved?.equipment} />
    {saved && <p className="text-xs text-ink-2">Saved by {saved.officer} · {formatDateTime(saved.at)}</p>}
    <Button type="submit" variant="light" loading={busy}>Save report</Button>
  </form>
}
