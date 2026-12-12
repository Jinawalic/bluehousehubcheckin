'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'

export default function ProgramAccessPage() {
  const router = useRouter()
  const [authorized, setAuthorized] = useState(false)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    fetch('/api/admin/session', { cache: 'no-store' }).then(async (response) => {
      if (!response.ok) {
        router.replace('/admin/login')
        return
      }
      const { user } = await response.json()
      if (user.role === 'Program Administrator') {
        router.replace('/admin/program-dashboard')
        return
      }
      setAuthorized(true)
    })
  }, [router])

  const createAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    try {
      const response = await fetch('/api/admin/program-admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to create account.')
      setName('')
      setEmail('')
      setPassword('')
      toast.success(`Program dashboard access created for ${result.user.email}.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to create account.')
    } finally {
      setSaving(false)
    }
  }

  const copyProgramDashboardLink = async () => {
    const url = `${window.location.origin}/admin/program-dashboard`
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Program dashboard sign-in link copied.')
    } catch {
      toast.error('Unable to copy the link. Open the dashboard and copy its address.')
    }
  }

  if (!authorized) return <main className="min-h-screen bg-slate-50" />

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-xl">
        <Link href="/admin/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950">
          <ArrowLeft className="h-4 w-4" /> Main dashboard
        </Link>
        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-700"><ShieldCheck className="h-6 w-6" /></div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-700">Super admin only</p>
              <h1 className="mt-1 text-2xl font-black text-slate-950">Program dashboard access</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">Create an account that can monitor the one-year cohort but cannot access the main admin dashboard.</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4">
            <div className="min-w-0">
              <p className="text-xs font-bold text-indigo-950">Program admin sign-in link</p>
              <p className="mt-1 break-all text-xs text-indigo-800">{typeof window === 'undefined' ? '/admin/program-dashboard' : `${window.location.origin}/admin/program-dashboard`}</p>
              <p className="mt-1 text-[11px] text-indigo-700">Admins still need their own credentials; the link does not grant access by itself.</p>
            </div>
            <button type="button" onClick={copyProgramDashboardLink} className="shrink-0 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-indigo-800">Copy link</button>
          </div>
          <form onSubmit={createAdmin} className="mt-7 space-y-4">
            <label className="block text-sm font-semibold text-slate-700">Administrator name
              <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">Email
              <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required maxLength={254} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">Temporary password (minimum 12 characters)
              <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="new-password" minLength={12} required className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
            </label>
            <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900"><KeyRound className="mt-0.5 h-4 w-4 shrink-0" />Share this password only with the authorized program administrator using a secure channel.</p>
            <button disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 font-bold text-white hover:bg-indigo-800 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? 'Creating account…' : 'Create program administrator'}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
