import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ApplicationActions, type Placement, type Rung } from './ApplicationActions'

export const dynamic = 'force-dynamic'

// uNick Teacher Academy: zgłoszenia na praktyki, mentorzy i drabinka cen.
// Grupy mentorskie do 6 osób, maksymalnie 8 (twardy limit pilnuje baza).
const SOFT_CAP = 6
const HARD_CAP = 8

type Status = 'applied' | 'accepted' | 'matched' | 'active' | 'graduated' | 'withdrawn' | 'rejected'

type Application = {
  id: string
  created_at: string
  reference: string
  full_name: string
  email: string
  phone: string | null
  tier: string | null
  intake: string
  heard_from: string | null
  status: Status
  notes: string | null
  profile_id: string | null
  mentor_assignments: { id: string; mentor_teacher_id: string; status: string }[]
  practicum_placements: Placement[]
  teacher_price_ladder: Rung[]
}

type MentorLoad = { mentor_teacher_id: string; full_name: string; active_trainees: number }

const STATUS_LABEL: Record<Status, string> = {
  applied: 'Zgłoszenie',
  accepted: 'Przyjęty (dostęp do przewodnika)',
  matched: 'Ma mentora',
  active: 'Na praktykach',
  graduated: 'Absolwent',
  withdrawn: 'Zrezygnował',
  rejected: 'Odrzucony',
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', timeZone: 'Europe/Warsaw' })

function Tile({ label, value, note, tone }: { label: string; value: string; note?: string; tone: 'dark' | 'amber' | 'green' }) {
  const tones = { dark: 'bg-gray-900 text-white', amber: 'bg-amber-100 text-amber-950', green: 'bg-green-700 text-white' }
  return (
    <article className={`rounded-2xl p-5 ${tones[tone]}`}>
      <p className="text-sm opacity-80">{label}</p>
      <strong className="text-3xl tabular-nums">{value}</strong>
      {note && <p className="text-xs opacity-70">{note}</p>}
    </article>
  )
}

export default async function Page() {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await db.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin' && profile?.role !== 'reception') redirect('/admin/dashboard')

  const [{ data: apps, error }, { data: load }] = await Promise.all([
    db
      .from('practicum_applications')
      .select('id, created_at, reference, full_name, email, phone, tier, intake, heard_from, status, notes, profile_id, mentor_assignments(id, mentor_teacher_id, status), practicum_placements(id, practice_student_name, status, lessons_completed, testimonial_received_at), teacher_price_ladder(id, step, rate, currency, paying_clients, suggested_next_rate, ended_at)')
      .order('created_at', { ascending: true }),
    db.from('mentor_load').select('*').order('full_name'),
  ])

  const rows = (apps ?? []) as unknown as Application[]
  const mentors = (load ?? []) as MentorLoad[]
  const open = rows.filter((r) => r.status !== 'withdrawn' && r.status !== 'rejected')
  const waiting = open.filter((r) => r.status === 'accepted' && !r.mentor_assignments.some((m) => m.status === 'active'))
  const practising = open.filter((r) => r.status === 'active' || r.status === 'matched')
  const activeMentors = mentors.filter((m) => m.active_trainees > 0)

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6">
      <header className="mb-6">
        <p className="text-xs font-bold uppercase text-[#B4321E]">uNick Teacher Academy</p>
        <h1 className="text-2xl font-black">Praktyki i mentorzy</h1>
        <p className="text-gray-500">
          Przyjęcie zgłoszenia włącza dostęp do przewodnika. Mentor prowadzi do {SOFT_CAP} osób, maksymalnie {HARD_CAP}.
        </p>
      </header>

      {error && (
        <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
          Nie udało się pobrać zgłoszeń. Odśwież stronę.
        </p>
      )}

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Tile tone="dark" label="Zgłoszenia" value={String(open.length)} note={`${rows.length - open.length} zamkniętych`} />
        <Tile tone="amber" label="Czekają na mentora" value={String(waiting.length)} />
        <Tile tone="green" label="Na praktykach" value={String(practising.length)}
          note={`${activeMentors.length} mentorów w użyciu`} />
      </div>

      <section className="mb-10" aria-labelledby="mentors">
        <h2 id="mentors" className="mb-3 text-xl font-black">Obciążenie mentorów</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {mentors.map((m) => {
            const tone = m.active_trainees >= HARD_CAP ? 'bg-red-50 border-red-200 text-red-800'
              : m.active_trainees >= SOFT_CAP ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-white border-gray-200'
            return (
              <div key={m.mentor_teacher_id} className={`flex items-center justify-between rounded-xl border px-4 py-2 ${tone}`}>
                <span className="font-medium">{m.full_name}</span>
                <span className="tabular-nums text-sm">{m.active_trainees} / {SOFT_CAP}{m.active_trainees >= SOFT_CAP ? ` (max ${HARD_CAP})` : ''}</span>
              </div>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="apps">
        <h2 id="apps" className="mb-4 text-xl font-black">Zgłoszenia</h2>
        {rows.length === 0 ? (
          <p className="rounded-xl bg-white p-8 text-gray-500">
            Brak zgłoszeń. Formularz działa pod <span className="font-mono text-sm">/en/teacher-academy/apply</span>.
          </p>
        ) : (
          <div className="space-y-3">
            {rows.map((r) => {
              const active = r.mentor_assignments.find((m) => m.status === 'active')
              const mentorName = active ? mentors.find((m) => m.mentor_teacher_id === active.mentor_teacher_id)?.full_name : null
              return (
                <details key={r.id} className="rounded-xl border border-gray-200 bg-white p-4">
                  <summary className="cursor-pointer font-bold">
                    <span className="font-mono">{r.reference}</span> · {r.full_name}
                    {r.tier && <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs uppercase">{r.tier}</span>}
                    <span className="ml-2 text-sm font-normal text-gray-500">{STATUS_LABEL[r.status]}</span>
                    {mentorName && <span className="ml-2 text-sm font-normal text-gray-500">· mentor: {mentorName}</span>}
                    <span className="ml-2 text-sm font-normal text-gray-400">{fmt(r.created_at)}</span>
                  </summary>
                  <div className="mt-4 space-y-4 text-sm">
                    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                      <div><dt className="text-gray-500">Kontakt</dt>
                        <dd className="font-medium">
                          <a href={`mailto:${r.email}`} className="text-[#1E3282] hover:underline">{r.email}</a>
                          {r.phone && <> · <a href={`tel:${r.phone}`} className="text-[#1E3282] hover:underline">{r.phone}</a></>}
                        </dd></div>
                      <div><dt className="text-gray-500">Nabór · źródło</dt>
                        <dd className="font-medium">{r.intake}{r.heard_from ? ` · ${r.heard_from}` : ''}</dd></div>
                      {!r.profile_id && (
                        <div className="sm:col-span-2"><dd className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                          Brak konta z tym adresem. Przewodnik odblokuje się po założeniu konta na ten e-mail i ponownym połączeniu.
                        </dd></div>
                      )}
                      {r.notes && (
                        <div className="sm:col-span-2"><dt className="text-gray-500">Dlaczego chce uczyć</dt>
                          <dd className="whitespace-pre-line">{r.notes}</dd></div>
                      )}
                    </dl>
                    <ApplicationActions
                      id={r.id}
                      email={r.email}
                      status={r.status}
                      statusLabels={STATUS_LABEL}
                      activeAssignmentId={active?.id ?? null}
                      mentors={mentors.map((m) => ({ id: m.mentor_teacher_id, name: m.full_name, load: m.active_trainees }))}
                      hardCap={HARD_CAP}
                      placements={r.practicum_placements}
                      ladder={r.teacher_price_ladder}
                    />
                  </div>
                </details>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
