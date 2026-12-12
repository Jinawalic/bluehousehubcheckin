'use client'

import { useMemo, useState } from 'react'
import { Rotate3D, Clock3, BookOpenCheck, Users } from 'lucide-react'

type Student = { id: string; name: string }
type Record = {
  participantId?: string | null
  identifier: string
  name: string
  date?: string | null
  timestamp?: string | null
  checkInTime: string
  status: string
  notes?: string | null
}

function lagosDate() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
}

function minutesOfDay(value: string) {
  const match = /(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(value)
  if (!match) return null
  let hour = Number(match[1]) % 12
  if (match[3].toUpperCase() === 'PM') hour += 12
  return hour * 60 + Number(match[2])
}

function dateFor(record: Record) {
  return record.date || record.timestamp?.slice(0, 10) || ''
}

export function HubAnalytics3D({ students, records }: { students: Student[]; records: Record[] }) {
  const [window, setWindow] = useState<'today' | 'week' | 'all'>('week')
  const [tilt, setTilt] = useState(55)
  const [rotation, setRotation] = useState(-28)
  const today = lagosDate()
  const monday = useMemo(() => {
    const date = new Date(`${today}T12:00:00Z`)
    const day = date.getUTCDay()
    date.setUTCDate(date.getUTCDate() - (day === 0 ? 6 : day - 1))
    return date.toISOString().slice(0, 10)
  }, [today])

  const rows = useMemo(() => {
    const selected = records.filter((record) => {
      const date = dateFor(record)
      return window === 'today' ? date === today : window === 'week' ? date >= monday && date <= today : true
    })
    return students.map((student) => {
      const own = selected.filter((record) => record.participantId === student.id)
      const checkIns = own.map((record) => minutesOfDay(record.checkInTime)).filter((value): value is number => value !== null)
      const mean = checkIns.length ? Math.round(checkIns.reduce((sum, value) => sum + value, 0) / checkIns.length) : null
      const days = new Set(own.map(dateFor))
      const tasks = own.filter((record) => record.notes && /Task:\s*(submitted|\S+)/i.test(record.notes)).length
      const punctual = own.filter((record) => record.status === 'on-time').length
      const average = mean === null ? '—' : `${String(Math.floor(mean / 60) % 12 || 12).padStart(2, '0')}:${String(mean % 60).padStart(2, '0')} ${mean >= 720 ? 'PM' : 'AM'}`
      return { id: student.id, name: student.name, days: days.size, tasks, punctual, average }
    }).sort((a, b) => b.days - a.days || b.tasks - a.tasks || a.name.localeCompare(b.name)).slice(0, 12)
  }, [students, records, today, monday, window])

  const max = Math.max(1, ...rows.flatMap((row) => [row.days, row.tasks, row.punctual]))
  const barHeight = (value: number) => Math.max(value ? 10 : 2, Math.round((value / max) * 112))

  return (
    <section className="overflow-hidden rounded-[26px] border border-indigo-100 bg-gradient-to-br from-slate-950 via-[#101b43] to-[#132d52] p-5 text-white shadow-[0_24px_70px_-35px_rgba(27,56,120,0.65)] sm:p-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-cyan-200">
            <Rotate3D className="h-4 w-4" />
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]">Live hub analytics · 3D view</p>
          </div>
          <h2 className="mt-2 text-xl font-black sm:text-2xl">Student activity orbit</h2>
          <p className="mt-1 text-xs text-blue-100/70">Drag the view sliders to explore attendance, task submissions, and arrival patterns.</p>
        </div>
        <select value={window} onChange={(event) => setWindow(event.target.value as typeof window)} className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white">
          <option value="today">Today</option>
          <option value="week">This week</option>
          <option value="all">Program history</option>
        </select>
      </header>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="text-[11px] font-semibold text-blue-100/80">Tilt
          <input type="range" min="25" max="72" value={tilt} onChange={(event) => setTilt(Number(event.target.value))} className="mt-1 block w-full accent-cyan-300" aria-label="Rotate chart tilt" />
        </label>
        <label className="text-[11px] font-semibold text-blue-100/80">Rotation
          <input type="range" min="-45" max="15" value={rotation} onChange={(event) => setRotation(Number(event.target.value))} className="mt-1 block w-full accent-cyan-300" aria-label="Rotate chart angle" />
        </label>
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.035] p-3 sm:p-5">
        {rows.length ? (
          <div className="min-w-[700px] px-4 py-10" style={{ perspective: '1100px' }}>
            <div className="grid gap-3 transition-transform duration-300" style={{ transform: `rotateX(${tilt}deg) rotateZ(${rotation}deg)`, transformStyle: 'preserve-3d' }}>
              {rows.map((row, index) => (
                <div key={row.id} className="flex items-end gap-3 border-b border-white/10 pb-2" style={{ transform: `translateZ(${index * 2}px)`, transformStyle: 'preserve-3d' }}>
                  <div className="w-32 shrink-0 self-center truncate text-xs font-bold text-white" title={row.name}>{row.name}</div>
                  {[
                    { label: 'Days', value: row.days, color: 'bg-blue-400', side: 'bg-blue-700', top: 'bg-blue-200' },
                    { label: 'Tasks', value: row.tasks, color: 'bg-cyan-300', side: 'bg-cyan-700', top: 'bg-cyan-100' },
                    { label: 'On time', value: row.punctual, color: 'bg-violet-300', side: 'bg-violet-700', top: 'bg-violet-100' },
                  ].map((bar) => (
                    <div key={bar.label} className="flex w-20 flex-col items-center gap-1">
                      <span className="text-[10px] font-bold text-white/85">{bar.value}</span>
                      <div className="relative w-8" style={{ height: `${barHeight(bar.value)}px`, transformStyle: 'preserve-3d' }}>
                        <div className={`absolute inset-0 ${bar.color} shadow-[0_0_22px_rgba(125,211,252,0.16)]`} />
                        <div className={`absolute left-full top-0 h-full w-2 origin-left ${bar.side}`} style={{ transform: 'rotateY(90deg)' }} />
                        <div className={`absolute bottom-full left-0 h-2 w-full origin-bottom ${bar.top}`} style={{ transform: 'rotateX(90deg)' }} />
                      </div>
                      <span className="text-[9px] text-white/55">{bar.label}</span>
                    </div>
                  ))}
                  <div className="flex min-w-28 items-center gap-1.5 self-center text-[11px] font-semibold text-amber-100">
                    <Clock3 className="h-3.5 w-3.5" /> {row.average}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="py-12 text-center text-sm text-blue-100/65">No student activity in this time range yet.</p>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-[11px] font-semibold text-blue-100/75">
        <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> Days present</span>
        <span className="inline-flex items-center gap-1.5"><BookOpenCheck className="h-3.5 w-3.5" /> Tasks submitted</span>
        <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> On-time count & average check-in time</span>
      </div>
    </section>
  )
}
