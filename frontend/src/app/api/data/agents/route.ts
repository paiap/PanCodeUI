import { NextRequest, NextResponse } from 'next/server'
import { listAgents, readAgent, writeAgent, deleteAgentFile } from '@/lib/data-path'

export async function GET() {
  try {
    const agents = listAgents()
    return NextResponse.json({ agents })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const id = body.id || `agent-${Date.now()}`
    writeAgent(id, {
      name: body.name || id,
      description: body.description || '',
      model: body.model || 'sonnet',
      tools: body.tools || [],
      skills: body.skills || [],
      status: body.status || 'active',
      source: body.source || 'custom',
      version: body.version || '1.0.0',
      focusAreas: body.focusAreas || [],
      approach: body.approach || '',
      output: body.output || '',
      systemPrompt: body.systemPrompt || '',
      createdAt: body.createdAt || new Date().toISOString().split('T')[0],
    })
    return NextResponse.json({ agent: readAgent(id) })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json()
    const { id, ...fields } = body
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
    const existing = readAgent(id)
    writeAgent(id, { ...existing, ...fields, id: undefined })
    return NextResponse.json({ agent: readAgent(id) })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
    deleteAgentFile(id)
    return NextResponse.json({ success: true })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
