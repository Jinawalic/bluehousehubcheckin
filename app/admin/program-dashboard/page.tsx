'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { BookOpenCheck, Clock3, Eye, LogOut, RefreshCw, ShieldCheck, Users } from 'lucide-react'
import { toast } from 'sonner'
import { AnalyticsView } from '@/components/admin/analytics-view'
import { DEFAULT_HUB_SETTINGS } from '@/components/admin/types'
import { FridayCardPreview } from '@/components/admin/friday-card-preview'

type ProgramStudent = {
  id: string
  name: string
  identifier: string
  track: string
  status: string
}

type ProgramRecord = {
  id: string
  participantId?: string | null
  name: string
  identifier: string
  track?: string | null
  date: string
  checkInTime: string
  status: string
  notes?: string | null
  checkedOutAt?: string | null
}

type AdminUser = { name: string; email: string; role: string }

function todayInLagos() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
}

function hasTask(record: ProgramRecord) {
  return Boolean(record.notes && /Task:\s*(submitted|\S+)/i.test(record.notes))
}

export default function ProgramDashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<AdminUser | null>(null)
  const [students, setStudents] = useState<ProgramStudent[]>([])
  const [records, setRecords] = useState<ProgramRecord[]>([])
  const [selectedId, setSelectedId] = useState('all')
  const [previewStudent, setPreviewStudent] = useState<ProgramStudent | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (silent = false) => {
    const response = await fetch('/api/program/dashboard', { cache: 'no-store' })
    if (response.status === 401) {
      router.replace('/admin/login')
      return
    }
    if (response.status === 403) {
      router.replace('/admin/dashboard')
      return
    }
    if (!response.ok) {
      if (!silent) toast.error('Unable to load program attendance.')
      return
    }
    const data = await response.json() as { students: ProgramStudent[]; records: ProgramRecord[] }
    setStudents(data.students)
    setRecords(data.records)
  }, [router])

  useEffect(() => {
    let active = true
    const initialise = async () => {
      const response = await fetch('/api/admin/session', { cache: 'no-store' })
      if (!response.ok) {
        router.replace('/admin/login')
        return
      }
      const result = await response.json() as { user: AdminUser }
      if (!active) return
      setUser(result.user)
      await load()
      if (active) setLoading(false)
    }
    void initialise()
    return () => { active = false }
  }, [load, router])

  useEffect(() => {
    if (!user) return
    const timer = window.setInterval(() => { void load(true) }, 15000)
    const refresh = () => { if (document.visibilityState === 'visible') void load(true) }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [user, load])

  const today = todayInLagos()
  const liveRecords = useMemo(() => records.filter((record) => record.date === today), [records, today])
  const taskCount = liveRecords.filter(hasTask).length
  const onTimeCount = liveRecords.filter((record) => record.status === 'on-time').length
  const selectedStudent = students.find((student) => student.id === selectedId)
  const selectedHistory = selectedStudent ? records.filter((record) => record.participantId === selectedStudent.id) : []

  const logout = async () => {
    await fetch('/api/admin/session', { method: 'DELETE' })
    router.replace('/admin/login')
  }

  if (!user || loading) {
    return <main className="flex min-h-screen items-center justify-center bg-slate-950 text-sm font-semibold text-blue-100">Loading program dashboard…</main>
  }

  return (
    <main className="min-h-screen bg-[#f4f6fb] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-700 to-cyan-600 text-white shadow-lg shadow-indigo-900/20"><ShieldCheck className="h-5 w-5" /></div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-700">One-year cohort</p>
              <h1 className="text-lg font-black sm:text-xl">Program command dashboard</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {user.role !== 'Program Administrator' && <Link href="/admin/dashboard" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">Main dashboard</Link>}
            <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold hover:bg-slate-50"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
            <button type="button" onClick={logout} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700"><LogOut className="h-3.5 w-3.5" /> Sign out</button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-7 sm:py-8">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Program students', value: students.length, icon: Users, tint: 'text-indigo-700 bg-indigo-50' },
            { label: 'Checked in today', value: liveRecords.length, icon: Clock3, tint: 'text-cyan-700 bg-cyan-50' },
            { label: 'Tasks submitted today', value: taskCount, icon: BookOpenCheck, tint: 'text-emerald-700 bg-emerald-50' },
            { label: 'On-time check-ins', value: onTimeCount, icon: ShieldCheck, tint: 'text-violet-700 bg-violet-50' },
          ].map((item) => {
            const Icon = item.icon
            return <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className={`inline-flex rounded-xl p-2 ${item.tint}`}><Icon className="h-4 w-4" /></div><p className="mt-4 text-2xl font-black">{item.value}</p><p className="mt-1 text-xs font-semibold text-slate-500">{item.label}</p></article>
          })}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4">
            <h2 className="font-black">Program attendance analytics</h2>
            <p className="mt-1 text-xs text-slate-500">Standard hourly arrivals and track turnout for the one-year cohort.</p>
          </div>
          <AnalyticsView records={records} students={students} setting={DEFAULT_HUB_SETTINGS} />
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div><h2 className="font-black">Live program attendance</h2><p className="mt-1 text-xs text-slate-500">Today in Lagos time · task submissions remain in the student history for analytics.</p></div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{liveRecords.length} check-ins</span>
          </div>
          {liveRecords.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Student</th><th className="px-5 py-3">Track</th><th className="px-5 py-3">Check-in</th><th className="px-5 py-3">Punctuality</th><th className="px-5 py-3">Task</th><th className="px-5 py-3">Check-out</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {liveRecords.map((record) => <tr key={record.id} className="hover:bg-slate-50/70"><td className="px-5 py-3"><p className="font-bold">{record.name}</p><p className="text-xs text-slate-500">{record.identifier}</p></td><td className="px-5 py-3 text-xs text-slate-600">{record.track || '—'}</td><td className="px-5 py-3 font-semibold tabular-nums">{record.checkInTime}</td><td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${record.status === 'on-time' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{record.status}</span></td><td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${hasTask(record) ? 'bg-cyan-50 text-cyan-800' : 'bg-slate-100 text-slate-500'}`}>{hasTask(record) ? 'Submitted' : 'Pending'}</span></td><td className="px-5 py-3 text-xs font-semibold text-slate-600">{record.checkedOutAt ? new Date(record.checkedOutAt).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }) : 'In hub'}</td></tr>)}
                </tbody>
              </table>
            </div>
          ) : <p className="px-5 py-12 text-center text-sm text-slate-500">No program check-ins have been recorded today.</p>}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div><h2 className="font-black">Individual hub activity</h2><p className="mt-1 text-xs text-slate-500">Review an individual student&apos;s attendance and task history.</p></div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold">
                <option value="all">Choose a student</option>
                {students.map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}
              </select>
              {selectedStudent && (
                <button type="button" onClick={() => setPreviewStudent(selectedStudent)} className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-900 transition hover:bg-cyan-100">
                  <Eye className="h-4 w-4" /> Preview Friday card
                </button>
              )}
            </div>
          </div>
          {selectedStudent && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Check-in</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Task activity</th><th className="px-5 py-3">Checked out</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{selectedHistory.map((record) => <tr key={record.id}><td className="px-5 py-3">{record.date}</td><td className="px-5 py-3 font-semibold">{record.checkInTime}</td><td className="px-5 py-3">{record.status}</td><td className="px-5 py-3">{hasTask(record) ? record.notes : 'No task submitted'}</td><td className="px-5 py-3">{record.checkedOutAt ? new Date(record.checkedOutAt).toLocaleString('en-GB', { timeZone: 'Africa/Lagos' }) : 'Not recorded'}</td></tr>)}</tbody>
              </table>
              {!selectedHistory.length && <p className="p-6 text-sm text-slate-500">No history found for this student.</p>}
            </div>
          )}
        </section>
      </div>
      {previewStudent && (
        <FridayCardPreview
          participantId={previewStudent.id}
          studentName={previewStudent.name}
          onClose={() => setPreviewStudent(null)}
        />
      )}
    </main>
  )
}
