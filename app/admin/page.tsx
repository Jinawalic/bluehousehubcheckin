'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminRootPage() {
  const router = useRouter()

  useEffect(() => {
    fetch('/api/admin/session', { cache: 'no-store' }).then(async (response) => {
      if (!response.ok) {
        router.replace('/admin/login')
        return
      }
      const { user } = await response.json()
      router.replace(user.role === 'Program Administrator' ? '/admin/program-dashboard' : '/admin/dashboard')
    })
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4EFFB]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-600 text-sm font-medium">Redirecting to Admin Portal...</p>
      </div>
    </div>
  )
}
