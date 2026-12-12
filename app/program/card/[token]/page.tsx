import type { Metadata } from 'next'
import { WeeklyPerformanceCard } from '@/components/student/weekly-performance-card'

export const metadata: Metadata = {
  title: 'Bluehouse Hub Weekly Performance',
  robots: { index: false, follow: false },
}

export default async function SharedProgramCardPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <WeeklyPerformanceCard shareToken={token} />
      </div>
    </main>
  )
}
