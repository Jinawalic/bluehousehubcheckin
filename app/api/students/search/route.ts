import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(request: Request) {
  try {
    const query = new URL(request.url).searchParams.get('q')?.trim() ?? ''
    if (query.length < 2) return NextResponse.json({ students: [] })

    const students = await prisma.participant.findMany({
      where: {
        role: 'student',
        status: 'active',
        name: { contains: query, mode: 'insensitive' },
      },
      orderBy: { name: 'asc' },
      take: 8,
      select: { id: true, name: true, track: true },
    })
    return NextResponse.json({ students })
  } catch (error) {
    console.error('Student name suggestions failed', error)
    return NextResponse.json({ error: 'Unable to load student suggestions.' }, { status: 500 })
  }
}
