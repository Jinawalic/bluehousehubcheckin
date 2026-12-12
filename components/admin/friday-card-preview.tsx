'use client'

import { X } from 'lucide-react'
import { WeeklyPerformanceCard } from '@/components/student/weekly-performance-card'

export function FridayCardPreview({
  participantId,
  studentName,
  onClose,
}: {
  participantId: string
  studentName: string
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Friday performance card preview for ${studentName}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">Friday card preview</h2>
            <p className="truncate text-xs text-slate-500">{studentName}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Friday card preview" className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="overflow-y-auto p-3 sm:p-5">
          <WeeklyPerformanceCard participantId={participantId} previewMode />
        </div>
      </div>
    </div>
  )
}
