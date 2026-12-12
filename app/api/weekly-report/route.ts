import { randomBytes } from 'crypto'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isScheduledDay, scheduleLabel, trackGroup } from '@/lib/track-schedule'

const ATTENDANCE_WEIGHT = 40
const PUNCTUALITY_WEIGHT = 30
const TASK_WEIGHT = 30
const WEEK_DAYS = 3

function weekDates(monday: string) {
  const base = new Date(`${monday}T00:00:00Z`).getTime()
  return Array.from({ length: 5 }, (_, i) => new Date(base + i * 86400000).toISOString().slice(0, 10))
}

function lagosToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
}

function weekRange(today: string) {
  const base = new Date(`${today}T00:00:00Z`)
  const dow = base.getUTCDay()
  const sinceMonday = dow === 0 ? 6 : dow - 1
  const monday = new Date(base.getTime() - sinceMonday * 86400000)
  const friday = new Date(monday.getTime() + 4 * 86400000)
  const iso = (d: Date) => d.toISOString().slice(0, 10)
  return { start: iso(monday), end: iso(friday) }
}

function minutesOfDay(time: string) {
  const match = /(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(time)
  if (!match) return 24 * 60
  let h = Number(match[1]) % 12
  if (match[3].toUpperCase() === 'PM') h += 12
  return h * 60 + Number(match[2])
}

function checkedOutBySixteen(value: Date | null) {
  if (!value) return false
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(value)
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value ?? 0)
  const hour = part('hour')
  return hour < 16 || (hour === 16 && part('minute') === 0 && part('second') === 0)
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    const participantId = url.searchParams.get('participantId')
    const shareToken = url.searchParams.get('shareToken')
    if (!participantId && !shareToken) {
      return NextResponse.json({ error: 'participantId or shareToken is required.' }, { status: 400 })
    }

    let participant = shareToken
      ? await prisma.participant.findFirst({
          where: { programShareToken: shareToken, role: 'student', isProgramStudent: true, status: 'active' },
          select: { id: true, name: true, track: true, isProgramStudent: true, programShareToken: true },
        })
      : await prisma.participant.findFirst({
          where: { id: participantId!, role: 'student', status: 'active' },
          select: { id: true, name: true, track: true, isProgramStudent: true, programShareToken: true },
        })
    if (!participant) return NextResponse.json({ error: 'Student not found.' }, { status: 404 })

    if (participant.isProgramStudent && !participant.programShareToken) {
      const newToken = randomBytes(32).toString('base64url')
      await prisma.participant.updateMany({
        where: { id: participant.id, programShareToken: null },
        data: { programShareToken: newToken },
      })
      participant = await prisma.participant.findUnique({
        where: { id: participant.id },
        select: { id: true, name: true, track: true, isProgramStudent: true, programShareToken: true },
      })
      if (!participant) return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
    }

    const { start, end } = weekRange(lagosToday())
    const students = await prisma.participant.findMany({
      where: {
        role: 'student',
        status: 'active',
        isProgramStudent: participant.isProgramStudent,
      },
      select: { id: true, name: true, track: true },
    })
    const records = students.length
      ? await prisma.attendance.findMany({
          where: {
            participantId: { in: students.map((student) => student.id) },
            date: { gte: start, lte: end },
          },
          select: {
            participantId: true,
            date: true,
            status: true,
            checkInTime: true,
            notes: true,
            checkedOutAt: true,
          },
        })
      : []

    const stats = new Map<string, {
      days: Set<string>
      onTime: Set<string>
      tasks: Set<string>
      checkoutBySixteen: Set<string>
      minutes: number
    }>()
    for (const record of records) {
      if (!record.participantId) continue
      const studentStats = stats.get(record.participantId) ?? {
        days: new Set<string>(),
        onTime: new Set<string>(),
        tasks: new Set<string>(),
        checkoutBySixteen: new Set<string>(),
        minutes: 0,
      }
      studentStats.days.add(record.date)
      if (record.status === 'on-time' || record.status === 'excused') studentStats.onTime.add(record.date)
      if (record.notes && /Task:\s*(submitted|\S+)/i.test(record.notes)) studentStats.tasks.add(record.date)
      if (checkedOutBySixteen(record.checkedOutAt)) studentStats.checkoutBySixteen.add(record.date)
      studentStats.minutes += minutesOfDay(record.checkInTime)
      stats.set(record.participantId, studentStats)
    }

    const scored = students.map((student) => {
      const current = stats.get(student.id)
      const group = trackGroup(student.track)
      const scheduledDates = new Set(
        group ? weekDates(start).filter((date) => isScheduledDay(group, date)) : [],
      )
      const scheduledDays = scheduledDates.size || WEEK_DAYS
      const countScheduled = (days?: Set<string>) =>
        days ? [...days].filter((date) => !group || scheduledDates.has(date)).length : 0
      const days = countScheduled(current?.days)
      const onTime = countScheduled(current?.onTime)
      const tasks = countScheduled(current?.tasks)
      const checkoutBySixteen = countScheduled(current?.checkoutBySixteen)
      const punctualRate = Math.min(onTime, scheduledDays) / scheduledDays
      const taskRate = Math.min(tasks, scheduledDays) / scheduledDays
      const checkoutRate = Math.min(checkoutBySixteen, scheduledDays) / scheduledDays
      const attendanceScore = participant.isProgramStudent
        ? punctualRate * 100
        : (Math.min(days, WEEK_DAYS) / WEEK_DAYS) * ATTENDANCE_WEIGHT
      const punctualityScore = participant.isProgramStudent
        ? punctualRate * 100
        : punctualRate * PUNCTUALITY_WEIGHT
      const taskScore = participant.isProgramStudent
        ? taskRate * 100
        : (Math.min(tasks, WEEK_DAYS) / WEEK_DAYS) * TASK_WEIGHT
      const total = participant.isProgramStudent
        ? ((punctualRate + taskRate + checkoutRate) / 3) * 100
        : attendanceScore + punctualityScore + taskScore
      const avgMinutes = days > 0 ? (current?.minutes ?? 0) / (current?.days.size || 1) : 24 * 60
      return {
        ...student,
        group,
        days,
        onTime,
        tasks,
        attendanceScore,
        punctualityScore,
        taskScore,
        total,
        avgMinutes,
      }
    })

    scored.sort((a, b) => b.total - a.total || a.avgMinutes - b.avgMinutes || a.name.localeCompare(b.name))
    const index = scored.findIndex((student) => student.id === participant.id)
    if (index === -1) return NextResponse.json({ error: 'Student not found.' }, { status: 404 })
    const me = scored[index]

    return NextResponse.json({
      name: me.name,
      track: me.track,
      weekStart: start,
      weekEnd: end,
      position: index + 1,
      totalStudents: scored.length,
      daysPresent: me.days,
      onTimeDays: me.onTime,
      tasksSubmitted: me.tasks,
      weekDays: WEEK_DAYS,
      schedule: me.group ? scheduleLabel(me.group, true) : '',
      attendanceScore: Math.round(me.attendanceScore),
      punctualityScore: Math.round(me.punctualityScore),
      taskScore: Math.round(me.taskScore),
      total: Math.round(me.total),
      programStudent: participant.isProgramStudent,
      shareToken: participant.isProgramStudent ? participant.programShareToken : null,
      weights: participant.isProgramStudent
        ? { attendance: 100, punctuality: 100, tasks: 100 }
        : { attendance: ATTENDANCE_WEIGHT, punctuality: PUNCTUALITY_WEIGHT, tasks: TASK_WEIGHT },
    })
  } catch (error) {
    console.error('Weekly report failed', error)
    return NextResponse.json({ error: 'Unable to build weekly report.' }, { status: 500 })
  }
}
