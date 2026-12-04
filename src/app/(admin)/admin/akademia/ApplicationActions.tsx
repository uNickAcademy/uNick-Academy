'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export type Placement = {
  id: string
  practice_student_name: string | null
  status: 'planned' | 'active' | 'completed' | 'cancelled'
  lessons_completed: number
  testimonial_received_at: string | null
}
export type Rung = {
  id: string
  step: number
  rate: number
  currency: string
  paying_clients: number
  suggested_next_rate: number
  ended_at: string | null
}

type Mentor = { id: string; name: string; load: number }

const btn = 'rounded-full border border-gray-300 px-3 py-1 text-xs hover:bg-gray-100 disabled:opacity-50'

export function ApplicationActions(props: {
  id: string
  email: string
  status: string
  statusLabels: Record<string, string>
  activeAssignmentId: string | null
  mentors: Mentor[]
  hardCap: number
  placements: Placement[]
  ladder: Rung[]
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mentorId, setMentorId] = useState('')
  const [studentName, setStudentName] = useState('')
  const [rate, setRate] = useState('')

  async function run(fn: (db: ReturnType<typeof createClient>) => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true)
    setError(null)
    const { error: e } = await fn(createClient())
    setBusy(false)
    if (e) setError(e.message.includes('8 active') ? 'Ten mentor ma już 8 aktywnych praktykantów.' : e.message)
    else router.refresh()
  }

  const setStatus = (status: string) =>
    run(async (db) => {
      const patch: Record<string, unknown> = { status, status_changed_at: new Date().toISOString() }
      if (status === 'graduated') patch.graduated_at = new Date().toISOString()
      // Przy przyjęciu łączymy zgłoszenie z kontem, żeby przewodnik się odblokował.
      if (status === 'accepted') {
        const { data: p } = await db.from('profiles').select('id').eq('email', props.email).maybeSingle()
        if (p) patch.profile_id = p.id
      }
      return db.from('practicum_applications').update(patch).eq('id', props.id)
    })

  const assignMentor = () =>
    run(async (db) => {
      const res = await db.from('mentor_assignments').insert({ mentor_teacher_id: mentorId, application_id: props.id })
      if (res.error) return res
      if (props.status === 'accepted') {
        return db.from('practicum_applications').update({ status: 'matched', status_changed_at: new Date().toISOString() }).eq('id', props.id)
      }
      return res
    })

  const endMentor = () =>
    run((db) => db.from('mentor_assignments')
      .update({ status: 'ended', ends_on: new Date().toISOString().slice(0, 10) })
      .eq('id', props.activeAssignmentId!))

  const addPlacement = () =>
    run((db) => db.from('practicum_placements').insert({
      application_id: props.id,
      mentor_assignment_id: props.activeAssignmentId,
      practice_student_name: studentName.trim(),
      status: 'active',
      starts_on: new Date().toISOString().slice(0, 10),
    }))

  const addLesson = (p: Placement) =>
    run((db) => db.from('practicum_placements').update({ lessons_completed: p.lessons_completed + 1 }).eq('id', p.id))

  const markTestimonial = (p: Placement) =>
    run((db) => db.from('practicum_placements')
      .update({ testimonial_received_at: new Date().toISOString(), status: 'completed', ends_on: new Date().toISOString().slice(0, 10) })
      .eq('id', p.id))

  const current = props.ladder.find((r) => !r.ended_at)
  const addRung = () =>
    run(async (db) => {
      const now = new Date().toISOString()
      if (current) {
        const res = await db.from('teacher_price_ladder').update({ ended_at: now }).eq('id', current.id)
        if (res.error) return res
      }
      return db.from('teacher_price_ladder').insert({
        application_id: props.id,
        step: (current?.step ?? 0) + 1,
        rate: Number(rate),
        currency: current?.currency ?? 'pln',
      })
    })

  const addClient = () =>
    run((db) => db.from('teacher_price_ladder').update({ paying_clients: current!.paying_clients + 1 }).eq('id', current!.id))

  const totalLessons = props.placements.reduce((n, p) => n + p.lessons_completed, 0)
  const testimonials = props.placements.filter((p) => p.testimonial_received_at).length

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-red-800">{error}</p>}

      <div>
        <p className="mb-1 text-gray-500">Status</p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(props.statusLabels).map(([s, label]) => (
            <button key={s} type="button" disabled={busy || s === props.status} onClick={() => setStatus(s)}
              className={s === props.status ? 'rounded-full bg-[#1E3282] px-3 py-1 text-xs font-bold text-white' : btn}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1 text-gray-500">Mentor</p>
        {props.activeAssignmentId ? (
          <button type="button" className={btn} disabled={busy} onClick={endMentor}>Zakończ przydział mentora</button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <select value={mentorId} onChange={(e) => setMentorId(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1">
              <option value="">Wybierz mentora</option>
              {props.mentors.map((m) => (
                <option key={m.id} value={m.id} disabled={m.load >= props.hardCap}>
                  {m.name} ({m.load})
                </option>
              ))}
            </select>
            <button type="button" className={btn} disabled={busy || !mentorId} onClick={assignMentor}>Przydziel</button>
          </div>
        )}
      </div>

      <div>
        <p className="mb-1 text-gray-500">
          Praktyki · {totalLessons} lekcji · {testimonials} opinii {totalLessons >= 5 && testimonials > 0 ? '· gotowy do płatnych lekcji' : ''}
        </p>
        <ul className="mb-2 space-y-1">
          {props.placements.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{p.practice_student_name ?? 'Uczeń'}</span>
              <span className="text-gray-500">{p.lessons_completed} lekcji</span>
              <button type="button" className={btn} disabled={busy} onClick={() => addLesson(p)}>+1 lekcja</button>
              {p.testimonial_received_at
                ? <span className="text-green-700">opinia otrzymana</span>
                : <button type="button" className={btn} disabled={busy} onClick={() => markTestimonial(p)}>Opinia otrzymana</button>}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Imię ucznia na praktyki"
            className="rounded-lg border border-gray-300 px-2 py-1" />
          <button type="button" className={btn} disabled={busy || studentName.trim().length < 2} onClick={addPlacement}>Dodaj ucznia</button>
        </div>
      </div>

      {props.status === 'graduated' && (
        <div>
          <p className="mb-1 text-gray-500">Drabinka cenowa</p>
          {current && (
            <p className="mb-2">
              Stopień {current.step}: <strong>{current.rate} {current.currency.toUpperCase()}</strong> · {current.paying_clients} płacących klientów
              {current.paying_clients >= 5 && <> · <span className="font-bold text-[#B4321E]">czas na podwyżkę do {current.suggested_next_rate}</span></>}
              <button type="button" className={`${btn} ml-2`} disabled={busy} onClick={addClient}>+1 klient</button>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal"
              placeholder={current ? String(current.suggested_next_rate) : 'Stawka startowa'}
              className="w-36 rounded-lg border border-gray-300 px-2 py-1" />
            <button type="button" className={btn} disabled={busy || !(Number(rate) > 0)} onClick={addRung}>
              {current ? 'Nowy stopień' : 'Ustaw pierwszą stawkę'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
