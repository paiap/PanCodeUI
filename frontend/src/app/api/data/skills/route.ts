import { NextRequest, NextResponse } from 'next/server'
import { listSkills, readSkill, writeSkill, deleteSkillFile } from '@/lib/data-path'

export async function GET() {
  try {
    const skills = listSkills()
    return NextResponse.json({ skills })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const id = body.id || `skill-${Date.now()}`
    writeSkill(id, {
      name: body.name || id,
      description: body.description || '',
      category: body.category || 'general',
      source: body.source || 'custom',
      version: body.version || '0.1.0',
      tools: body.tools || [],
      triggerKeywords: body.triggerKeywords || [],
      content: body.content || '',
      createdAt: body.createdAt || new Date().toISOString().split('T')[0],
    })
    return NextResponse.json({ skill: readSkill(id) })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json()
    const { id, ...fields } = body
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
    const existing = readSkill(id)
    writeSkill(id, { ...existing, ...fields, id: undefined })
    return NextResponse.json({ skill: readSkill(id) })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
    deleteSkillFile(id)
    return NextResponse.json({ success: true })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
