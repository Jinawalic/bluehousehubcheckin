'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowLeft, GraduationCap, Loader2, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { HUB_TRACKS } from '@/components/student/student-registration-modal'

export default function ProgramRegistrationPage() {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formElement = event.currentTarget
    setIsSubmitting(true)
    const form = new FormData(formElement)
    try {
      const response = await fetch('/api/program/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(form.entries())),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Registration failed.')
      toast.success('You are registered for the one-year program.', {
        description: `Your check-in ID is ${result.identifier}. Keep it for your program check-ins.`,
      })
      formElement.reset()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to register right now.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-cyan-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-100 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Back to check-in
        </Link>
        <section className="mt-8 rounded-[30px] border border-white/15 bg-white/[0.08] p-6 shadow-2xl backdrop-blur-xl sm:p-9">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-300/15 text-cyan-200">
              <GraduationCap className="h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-200">Bluehouse Hub</p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">One-year student program</h1>
            </div>
          </div>
          <p className="mt-5 max-w-xl text-sm leading-6 text-blue-100/80">
            Register for the dedicated program check-in experience. Your eligible check-in days follow your track schedule.
          </p>
          <form onSubmit={submit} className="mt-7 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold sm:col-span-2">Full name
              <input name="name" required maxLength={120} className="mt-1.5 w-full rounded-xl border border-white/15 bg-slate-950/40 px-4 py-3 text-white outline-none focus:border-cyan-300" placeholder="Your registered full name" />
            </label>
            <label className="text-sm font-semibold">Email
              <input name="email" type="email" required maxLength={254} className="mt-1.5 w-full rounded-xl border border-white/15 bg-slate-950/40 px-4 py-3 text-white outline-none focus:border-cyan-300" placeholder="you@example.com" />
            </label>
            <label className="text-sm font-semibold">Phone
              <input name="phone" type="tel" required maxLength={40} className="mt-1.5 w-full rounded-xl border border-white/15 bg-slate-950/40 px-4 py-3 text-white outline-none focus:border-cyan-300" placeholder="+234 ..." />
            </label>
            <label className="text-sm font-semibold">School / institution
              <input name="school" required maxLength={160} className="mt-1.5 w-full rounded-xl border border-white/15 bg-slate-950/40 px-4 py-3 text-white outline-none focus:border-cyan-300" placeholder="Your institution" />
            </label>
            <label className="text-sm font-semibold">Track
              <select name="track" required defaultValue={HUB_TRACKS[0]} className="mt-1.5 w-full rounded-xl border border-white/15 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-300">
                {HUB_TRACKS.map((track) => <option key={track} value={track}>{track}</option>)}
              </select>
            </label>
            <div className="flex items-center gap-2 rounded-xl bg-cyan-300/10 px-4 py-3 text-sm text-cyan-100 sm:col-span-2">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              One-year program • dedicated attendance dashboard • shareable Friday performance card
            </div>
            <button disabled={isSubmitting} className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-60 sm:col-span-2">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? 'Registering…' : 'Register for the program'}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
