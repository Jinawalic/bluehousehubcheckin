import { createHmac, timingSafeEqual } from 'crypto'

function secret() {
  const value = process.env.AUTH_SECRET
  if (!value) throw new Error('AUTH_SECRET is not configured.')
  return value
}

export function createAttendanceActionToken(attendanceId: string) {
  return createHmac('sha256', secret()).update(`attendance-action:${attendanceId}`).digest('base64url')
}

export function verifyAttendanceActionToken(attendanceId: string, token: unknown) {
  if (typeof token !== 'string') return false
  const expected = Buffer.from(createAttendanceActionToken(attendanceId))
  const provided = Buffer.from(token)
  return expected.length === provided.length && timingSafeEqual(expected, provided)
}
