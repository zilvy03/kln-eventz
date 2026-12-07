import { Plus } from 'lucide-react'
import { Reveal } from '@/components/common/misc'
import { LinkButton } from '@/components/common/ui'

const STEPS = [
  ['Register your society', 'The administrator verifies the society and its three authorized representatives before any event request can be made.'],
  ['Complete the digital permission form', 'One guided form replaces the paper permission form: event, venue, finances, documents and declaration.'],
  ['Sequential approvals', 'The application moves from officer to officer in order. Each can recommend, request corrections or reject.'],
  ['Director’s final decision', 'The Director of Student Welfare gives the final approval and the venue reservation is confirmed.'],
  ['Publication', 'Approved events with a complete public listing appear on this site for everyone to discover.'],
]
const FAQ = [
  ['Do I need an account to browse events?', 'No. Everything on the public site — events, calendar and society profiles — is open without logging in.'],
  ['Does this platform sell tickets?', 'No. Events may link to an external ticket or registration provider. “Booking” here means organizing an event and reserving a venue.'],
  ['Who can organize an event?', 'Verified society representatives (up to three per society, e.g. President, Secretary and Treasurer).'],
  ['Who approves events?', 'A configurable sequence of university officers, with the Director of Student Welfare as final approval authority. The exact order is to be confirmed with the university.'],
  ['What if corrections are requested?', 'You will see the officer’s comments, correct the application and resubmit. Major changes (date, venue, budget…) restart the earlier approvals.'],
  ['Are the posters real listings?', 'The posters shown in this prototype are demonstration content and are not verified live listings.'],
]

export default function AboutPage() {
  return (
    <div>
      <section className="container-x py-12 md:py-24">
        <p className="eyebrow">About</p>
        <h1 className="mt-4 max-w-5xl font-display text-h1 font-bold uppercase leading-[0.9] tracking-[-0.04em]">One place for every <span className="font-serif font-normal normal-case italic tracking-normal text-maroon">campus experience.</span></h1>
        <p className="mt-8 max-w-2xl text-xl leading-relaxed text-ink-2">Kelaniya Events helps students and the public discover what is happening at the University of Kelaniya, and helps societies get their events approved without chasing paper signatures.</p>
      </section>

      <section className="container-x grid gap-12 hairline py-16 md:grid-cols-2 md:py-24">
        <Reveal><h2 className="font-display text-h2 font-bold uppercase tracking-[-0.03em]">For students</h2>
          <ul className="mt-6 space-y-4 text-lg text-ink-2"><li>One searchable calendar of approved events.</li><li>Clear dates, venues and ticket information.</li><li>Add events straight to your own calendar.</li><li>Browse societies and what they organize.</li></ul></Reveal>
        <Reveal delay={0.1}><h2 className="font-display text-h2 font-bold uppercase tracking-[-0.03em]">For societies</h2>
          <ul className="mt-6 space-y-4 text-lg text-ink-2"><li>One digital permission form, saved as you go.</li><li>See exactly which officer holds your application.</li><li>Check venue availability before you apply.</li><li>Automatic publication once approved.</li></ul></Reveal>
      </section>

      <section id="process" className="scroll-mt-24 bg-ink py-16 text-bg md:py-28">
        <div className="container-x">
          <p className="eyebrow !text-gold">How approvals work</p>
          <h2 className="mt-3 font-display text-h2 font-bold uppercase tracking-[-0.03em]">The digital permission process</h2>
          <ol className="mt-12 grid gap-px bg-white/15 md:grid-cols-5">
            {STEPS.map(([t, b], i) => <li key={t} className="bg-ink p-6"><span className="font-display text-5xl font-bold text-gold">{String(i + 1).padStart(2, '0')}</span><h3 className="mt-6 font-display text-xl font-semibold leading-tight">{t}</h3><p className="mt-3 text-sm text-bg/65">{b}</p></li>)}
          </ol>
          <p className="mt-8 max-w-3xl text-sm text-bg/60">Officers approve one after another — never in parallel. At each step an officer can recommend the application, send it back for corrections, or reject it. Intermediate approval stages and conditional authorities are configurable and pending confirmation by the university.</p>
        </div>
      </section>

      <section id="faq" className="container-x scroll-mt-24 py-16 md:py-28">
        <h2 className="font-display text-h2 font-bold uppercase tracking-[-0.03em]">Frequently asked questions</h2>
        <div className="mt-10 hairline">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group border-b border-line py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-display text-xl font-medium tracking-tight [&::-webkit-details-marker]:hidden">{q}<Plus className="size-5 shrink-0 transition-transform group-open:rotate-45" /></summary><p className="mt-3 max-w-3xl text-ink-2">{a}</p></details>
          ))}
        </div>
      </section>

      <section className="container-x grid gap-10 hairline py-16 md:grid-cols-3">
        {[['privacy', 'Privacy Policy'], ['terms', 'Terms & Conditions'], ['accessibility', 'Accessibility']].map(([id, t]) => (
          <div key={id} id={id} className="scroll-mt-24"><h2 className="font-display text-xl font-semibold">{t}</h2><p className="mt-2 text-sm text-ink-2">{id === 'accessibility' ? 'This site targets WCAG 2.2 AA: keyboard navigation, visible focus, semantic structure, reduced-motion support and sufficient contrast. Report issues to the university contact once provided.' : 'The official text will be provided by the University of Kelaniya before launch. This is a placeholder for the prototype.'}</p></div>
        ))}
      </section>
      <section className="container-x pb-8"><LinkButton to="/register-society" size="lg">Register Your Society</LinkButton></section>
    </div>
  )
}
