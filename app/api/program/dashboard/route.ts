import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireProgramAdmin } from '@/lib/admin-auth'

export async function GET() {
  try {
    await requireProgramAdmin()
    const students = await prisma.participant.findMany({
      where: { role: 'student', isProgramStudent: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, identifier: true, track: true, status: true, createdAt: true },
    })
    const participantIds = students.map((student) => student.id)
    const records = participantIds.length
      ? await prisma.attendance.findMany({
          where: { participantId: { in: participantIds } },
          orderBy: { timestamp: 'desc' },
        })
      : []

    return NextResponse.json({ students, records })
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    console.error('Program dashboard load failed', error)
    return NextResponse.json({ error: 'Unable to load program dashboard data.' }, { status: 500 })
  }
}
