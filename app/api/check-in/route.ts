import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isScheduledDay, scheduleLabel, trackGroup } from '@/lib/track-schedule'
import { createAttendanceActionToken, verifyAttendanceActionToken } from '@/lib/attendance-token'

const ROLE_VALUES = ['student', 'mentor'] as const

type Role = (typeof ROLE_VALUES)[number]

const AUTO_CHECKOUT_HOUR = 16

function isRole(value: unknown): value is Role {
  return typeof value === 'string' && ROLE_VALUES.includes(value as Role)
}

function lagosDateAndTime() {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '0'
  const hour = Number(get('hour'))
  const date = `${get('year')}-${get('month')}-${get('day')}`
  const checkInTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Lagos',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now)
  return { hour, date, checkInTime }
}

function distanceInMeters(latitude: number, longitude: number, targetLatitude: number, targetLongitude: number) {
  const earthRadius = 6371000
  const toRadians = (value: number) => (value * Math.PI) / 180
  const latitudeDelta = toRadians(targetLatitude - latitude)
  const longitudeDelta = toRadians(targetLongitude - longitude)
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(latitude)) * Math.cos(toRadians(targetLatitude)) * Math.sin(longitudeDelta / 2) ** 2
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export async function GET() {
  try {
    const setting = await prisma.hubSetting.findUnique({ where: { id: 'default' } })
    const { hour, date, checkInTime } = lagosDateAndTime()
    const openHour = setting?.openHour ?? 9
    const closeHour = setting?.closeHour ?? 18
    const isOpen = hour >= openHour && hour < closeHour

    return NextResponse.json({
      openHour,
      closeHour,
      latitude: setting?.latitude ?? 9.88452647721506,
      longitude: setting?.longitude ?? 8.876546119960212,
      geofenceRadius: setting?.geofenceRadius ?? 100,
      timezone: setting?.timezone ?? 'Africa/Lagos',
      currentHour: hour,
      currentDate: date,
      currentTime: checkInTime,
      isOpen,
    })
  } catch (error) {
    console.error('Failed to get check-in info', error)
    return NextResponse.json({ error: 'Unable to get check-in status' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const rawIdentifier = typeof body.identifier === 'string' ? body.identifier.trim() : ''
    const rawName = typeof body.name === 'string' ? body.name.trim() : ''
    const participantId = typeof body.participantId === 'string' ? body.participantId.trim() : ''
    const role = body.role
    const latitude = typeof body.latitude === 'number' ? body.latitude : null
    const longitude = typeof body.longitude === 'number' ? body.longitude : null

    if ((!rawIdentifier && !rawName) || !isRole(role)) {
      return NextResponse.json({ error: 'A valid name or identifier and role are required.' }, { status: 400 })
    }

    // Clean whitespace and prepare case-insensitive search term
    const cleanSearchTerm = (rawName || rawIdentifier).replace(/\s+/g, ' ')
    const identifier = rawIdentifier.toUpperCase()

    const [participant, setting] = await Promise.all([
      role === 'student'
        ? participantId
          ? prisma.participant.findFirst({
              where: { id: participantId, role: 'student' },
            })
          : prisma.participant.findFirst({
            where: {
              role: 'student',
              OR: [
                { name: { equals: cleanSearchTerm, mode: 'insensitive' } },
                { identifier: { equals: cleanSearchTerm, mode: 'insensitive' } },
              ],
            },
            })
        : prisma.participant.findFirst({
            where: {
              role: 'mentor',
              OR: [
                { identifier: { equals: rawIdentifier, mode: 'insensitive' } },
                { name: { equals: cleanSearchTerm, mode: 'insensitive' } },
              ],
            },
          }),
      prisma.hubSetting.findUnique({ where: { id: 'default' } }),
    ])

    if (!participant || participant.role !== role || participant.status !== 'active') {
      return NextResponse.json({ error: 'No active participant was found for this name or identifier.' }, { status: 404 })
    }

    const { hour, date, checkInTime } = lagosDateAndTime()

    const existingAttendance = await prisma.attendance.findFirst({
      where: { participantId: participant.id, date },
    })
    if (existingAttendance) {
      if (existingAttendance.checkedOutAt || hour >= AUTO_CHECKOUT_HOUR) {
        return NextResponse.json({ error: 'You already checked out today. See you tomorrow!' }, { status: 409 })
      }
      return NextResponse.json({
        id: existingAttendance.id,
        actionToken: createAttendanceActionToken(existingAttendance.id),
        participantId: participant.id,
        name: participant.name,
        track: participant.track,
        identifier: participant.identifier,
        role: participant.role,
        checkInTime: existingAttendance.checkInTime,
        timestamp: existingAttendance.timestamp.toISOString(),
        resumed: true,
      })
    }

    const group = trackGroup(participant.track)
    if (!group) {
      if (participant.role === 'student') {
        console.error(`Check-in blocked: unrecognised track "${participant.track}" for ${participant.identifier}`)
        return NextResponse.json(
          { error: 'Your track is not recognised, so you cannot check in. Please contact the hub admin to fix your registration.' },
          { status: 403 },
        )
      }
    } else if (!isScheduledDay(group, date)) {
      return NextResponse.json(
        { error: `You can't check in today because it is not your day. ${participant.track} days are ${scheduleLabel(group)}.` },
        { status: 403 },
      )
    }

    const openHour = setting?.openHour ?? 9
    const closeHour = setting?.closeHour ?? 18
    if (hour < openHour || hour >= closeHour) {
      return NextResponse.json({ error: `Check-in is open from ${openHour}:00 to ${closeHour}:00 Lagos time.` }, { status: 400 })
    }

    const hubLatitude = setting?.latitude ?? 9.88452647721506
    const hubLongitude = setting?.longitude ?? 8.876546119960212
    const distanceMeters = latitude !== null && longitude !== null
      ? distanceInMeters(latitude, longitude, hubLatitude, hubLongitude)
      : 0
    const geofenceRadius = setting?.geofenceRadius ?? 100

    if (latitude !== null && longitude !== null && distanceMeters > geofenceRadius) {
      return NextResponse.json({ error: `You are ${Math.round(distanceMeters)}m from the hub. Move within ${geofenceRadius}m to check in.` }, { status: 400 })
    }

    const attendance = await prisma.attendance.create({
      data: {
        participantId: participant.id,
        identifier: participant.identifier,
        name: participant.name,
        role: participant.role,
        track: participant.track,
        latitude,
        longitude,
        distanceMeters,
        status: hour < 10 ? 'on-time' : 'late',
        checkInTime,
        date,
      },
    })

    return NextResponse.json({
      id: attendance.id,
      actionToken: createAttendanceActionToken(attendance.id),
      participantId: participant.id,
      name: participant.name,
      track: participant.track,
      identifier: participant.identifier,
      role: participant.role,
      checkInTime,
      timestamp: attendance.timestamp.toISOString(),
    }, { status: 201 })
  } catch (error) {
    console.error('Check-in failed', error)
    return NextResponse.json({ error: 'Unable to process check-in right now.' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json()
    const { attendanceId, actionToken, taskLink, taskReason, action } = body

    if (!attendanceId || typeof attendanceId !== 'string') {
      return NextResponse.json({ error: 'Attendance ID is required.' }, { status: 400 })
    }
    if (!verifyAttendanceActionToken(attendanceId, actionToken)) {
      return NextResponse.json({ error: 'Attendance action token is invalid.' }, { status: 403 })
    }
    if (action !== undefined && action !== 'checkout') {
      return NextResponse.json({ error: 'Unsupported attendance action.' }, { status: 400 })
    }

    if (action === 'checkout') {
      const current = await prisma.attendance.findUnique({ where: { id: attendanceId }, select: { checkedOutAt: true } })
      if (!current) return NextResponse.json({ error: 'Attendance record not found.' }, { status: 404 })
      if (current.checkedOutAt) return NextResponse.json({ ok: true, checkedOutAt: current.checkedOutAt })
      const updated = await prisma.attendance.update({ where: { id: attendanceId }, data: { checkedOutAt: new Date() } })
      return NextResponse.json({ ok: true, checkedOutAt: updated.checkedOutAt })
    }

    const cleanLink = typeof taskLink === 'string' ? taskLink.trim() : ''
    const cleanReason = typeof taskReason === 'string' ? taskReason.trim() : ''
    if (!cleanLink && !cleanReason) {
      return NextResponse.json({ error: 'A task link or summary is required.' }, { status: 400 })
    }

    const noteParts: string[] = []
    if (cleanLink || cleanReason) noteParts.push('Task: submitted')
    if (cleanLink) noteParts.push(`Link: ${cleanLink.slice(0, 1000)}`)
    if (cleanReason) noteParts.push(`Reason: ${cleanReason.slice(0, 2000)}`)

    const updated = await prisma.attendance.update({
      where: { id: attendanceId },
      data: {
        notes: noteParts.length > 0 ? noteParts.join(' | ') : 'Task acknowledged (no links submitted)',
      },
    })

    return NextResponse.json({ ok: true, attendance: updated })
  } catch (error) {
    console.error('Task submission update failed', error)
    return NextResponse.json({ error: 'Unable to save task details.' }, { status: 500 })
  }
}
