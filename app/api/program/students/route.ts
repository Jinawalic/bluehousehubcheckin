import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { trackGroup } from '@/lib/track-schedule'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
    const school = typeof body.school === 'string' ? body.school.trim() : ''
    const track = typeof body.track === 'string' ? body.track.trim() : ''

    if (!name || !emailPattern.test(email) || !phone || !school || !track || !trackGroup(track)) {
      return NextResponse.json({ error: 'Enter all required fields and choose a track with an active check-in schedule.' }, { status: 400 })
    }

    const duplicate = await prisma.participant.findFirst({
      where: { OR: [{ email }, { name: { equals: name, mode: 'insensitive' }, role: 'student' }] },
      select: { id: true },
    })
    if (duplicate) return NextResponse.json({ error: 'A participant with this email or student name already exists.' }, { status: 409 })

    const participant = await prisma.$transaction(async (transaction) => {
      const students = await transaction.participant.findMany({
        where: { role: 'student', isProgramStudent: true },
        select: { identifier: true },
      })
      const highestIdentifier = students.reduce((highest, student) => {
        const match = student.identifier.match(/^1YR\/(\d+)$/i)
        return match ? Math.max(highest, Number(match[1])) : highest
      }, 0)
      const identifier = `1YR/${String(highestIdentifier + 1).padStart(3, '0')}`

      return transaction.participant.create({
        data: {
          name,
          email,
          phone,
          school,
          track,
          studentType: 'year-program',
          months: 12,
          role: 'student',
          identifier,
          isProgramStudent: true,
        },
        select: { id: true, name: true, identifier: true },
      })
    })

    return NextResponse.json(participant, { status: 201 })
  } catch (error) {
    console.error('Program student registration failed', error)
    return NextResponse.json({ error: 'Unable to register for the one-year program right now.' }, { status: 500 })
  }
}
