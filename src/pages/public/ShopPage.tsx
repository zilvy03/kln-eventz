import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Button, Card, EmptyState, LinkButton, Notice, PageHeader, SelectField, TextField } from '@/components/common/ui'
import { Poster } from '@/components/common/misc'
import { api, paymentSplit } from '@/services/api'
import { useDB } from '@/services/store'
import type { Order } from '@/types'
import { uid } from '@/utils/cn'

export function ShopPage() {
  const db = useDB()
  const items = db.events.filter((listing) => listing.published && listing.merchandise)
  return <div className="container-x py-14">
    <PageHeader title="University merchandise" subtitle="Shop approved university-logo items from campus societies." />
    {items.length === 0 && <EmptyState icon="Inbox" title="No merchandise available yet" />}
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const sold = (db.orders ?? []).filter((order) => order.listingId === item.id).reduce((sum, order) => sum + order.quantity, 0)
        return <Card key={item.id}>
          <Poster src={item.poster} w={item.posterW} h={item.posterH} alt={item.title} zoom={false} />
          <h2 className="mt-4 font-display text-2xl font-semibold">{item.title}</h2>
          <p className="mt-1 text-sm text-ink-2">{item.organizerName}</p>
          <p className="mt-3">{item.description}</p>
          <p className="my-4 font-semibold">LKR {item.merchandise!.price.toLocaleString()}</p>
          {sold < item.merchandise!.stock ? <LinkButton variant="maroon" to={`/checkout/${item.id}`}>Buy item</LinkButton> : <p>Sold out</p>}
        </Card>
      })}
    </div>
  </div>
}

export function CheckoutPage() {
  const { id } = useParams()
  return <Checkout key={id} id={id} />
}

function Checkout({ id }: { id?: string }) {
  const db = useDB()
  const listing = db.events.find((event) => event.id === id && event.published)
  const [audience, setAudience] = useState<Order['audience']>('outside')
  const [tierIndex, setTierIndex] = useState(0)
  const [buyerEmail, setBuyerEmail] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [order, setOrder] = useState<Order>()
  const [orderId] = useState(() => uid('order'))
  const item = listing?.merchandise
  const tier = listing?.tiers?.[tierIndex]
  const price = item?.price ?? (audience === 'outside' ? tier?.outsidePrice ?? tier?.price : tier?.price) ?? 0
  const count = Number(quantity)
  const total = Math.round(price * 100) * count / 100
  const split = paymentSplit(total, listing?.payment?.commissionRate ?? 0)
  const back = item ? '/shop' : listing ? `/events/${listing.id}` : '/events'
  const available = listing && (item || (listing.requestId && listing.admission === 'PAID' && listing.ticketFormat !== 'PRINTED' && tier))

  return <div className="container-x max-w-2xl py-14">
    <PageHeader title="Checkout" subtitle={listing?.title} />
    {order ? <Card title={item ? 'Demo purchase complete' : 'Demo tickets booked'}>
      <p>Order reference {order.id}</p><p className="my-3">{order.quantity} × {listing?.title ?? 'Order'} · LKR {order.total.toLocaleString()}</p>
      {item && <p className="mb-4 text-sm text-ink-2">When the society marks this order ready, the demo creates a pickup email for {order.buyerEmail || 'the buyer'}.</p>}
      {order.split && <p className="mb-4 text-sm">Society payout LKR {order.split.society.toFixed(2)} · Admin commission LKR {order.split.commission.toFixed(2)}</p>}
      <LinkButton to={back}>Done</LinkButton>
    </Card> : !available ? <EmptyState icon="Inbox" title="Checkout unavailable" body={listing?.ticketFormat === 'PRINTED' ? 'Printed tickets are sold directly by the society. See the event page for purchase details.' : undefined} action={<LinkButton to={back}>Go back</LinkButton>} /> :
      <Card><form className="space-y-5" onSubmit={async (event) => {
        event.preventDefault()
        if (busy || !listing) return
        setError('')
        setBusy(true)
        try { setOrder(await api.checkout.pay(orderId, listing.id, audience, count, tierIndex, total, buyerEmail)) }
        catch (failure) { setError((failure as Error).message) }
        finally { setBusy(false) }
      }}>
        <Notice tone="info">Demo payment only. No money is charged.</Notice>
        {!item && <>
          {listing.allowOutside === false && <p>Only university attendees can book this event. Select university attendee to confirm your eligibility.</p>}
          <SelectField label="Attendee type" value={audience} onChange={(event) => setAudience(event.target.value as Order['audience'])}>
            <option value="outside">Outside the university{listing.allowOutside === false ? ' (ineligible)' : ''}</option><option value="campus">University attendee</option>
          </SelectField>
          <SelectField label="Ticket category" value={tierIndex} onChange={(event) => setTierIndex(Number(event.target.value))}>
            {listing.tiers?.map((option, index) => <option key={index} value={index}>{option.name}</option>)}
          </SelectField>
        </>}
        {item && <TextField label="Email for pickup updates" type="email" value={buyerEmail} onChange={(event) => setBuyerEmail(event.target.value)} hint="Use a demo email address." />}
        <TextField label="Quantity" type="number" min={1} step={1} required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        <p className="text-lg font-semibold">Total LKR {total.toLocaleString()}</p>
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 border-t border-line pt-4 text-sm">
          <dt>Society payout · {listing.organizerName}</dt><dd>LKR {split.society.toFixed(2)}</dd>
          <dt>Admin commission ({listing.payment?.commissionRate ?? 0}%)</dt><dd>LKR {split.commission.toFixed(2)}</dd>
        </dl>
        {error && <Notice tone="err">{error}</Notice>}
        <div className="flex gap-3"><Button type="submit" variant="maroon" loading={busy} disabled={!item && listing.allowOutside === false && audience === 'outside'}>Confirm demo {total === 0 ? 'order' : 'payment'}</Button><LinkButton to={back} variant="light">Back</LinkButton></div>
      </form></Card>}
  </div>
}

