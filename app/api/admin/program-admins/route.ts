import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hashPassword, requireAdmin } from '@/lib/admin-auth'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: Request) {
  try {
    await requireAdmin()
    const body = await request.json()
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''

    if (!name || !emailPattern.test(email) || password.length < 12) {
      return NextResponse.json({ error: 'Enter a name, valid email, and a password of at least 12 characters.' }, { status: 400 })
    }
    if (await prisma.adminUser.findUnique({ where: { email }, select: { id: true } })) {
      return NextResponse.json({ error: 'An admin account already exists for this email.' }, { status: 409 })
    }

    const user = await prisma.adminUser.create({
      data: { name, email, password: await hashPassword(password), role: 'Program Administrator' },
      select: { id: true, name: true, email: true, role: true },
    })
    return NextResponse.json({ user }, { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    console.error('Program administrator creation failed', error)
    return NextResponse.json({ error: 'Unable to create the program admin account.' }, { status: 500 })
  }
}
