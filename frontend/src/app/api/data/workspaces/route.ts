import { NextRequest, NextResponse } from 'next/server'
import { listWorkspaces, writeWorkspaces, WorkspaceConfig } from '@/lib/data-path'

// GET /api/data/workspaces
export async function GET() {
  try {
    const workspaces = listWorkspaces()
    return NextResponse.json({ workspaces })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

// POST /api/data/workspaces — 新增
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const workspaces = listWorkspaces()
    const ws: WorkspaceConfig = {
      id: `ws-${Date.now()}`,
      name: body.name || '新工作区',
      path: body.path || '',
      description: body.description || '',
      orchestratorId: body.orchestratorId || '',
      agents: body.agents || [],
      status: 'active',
      createdAt: new Date().toISOString().split('T')[0],
    }
    workspaces.push(ws)
    writeWorkspaces(workspaces)
    return NextResponse.json({ workspace: ws })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

// PUT /api/data/workspaces — 更新
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json()
    const workspaces = listWorkspaces()
    const idx = workspaces.findIndex(w => w.id === body.id)
    if (idx === -1) return NextResponse.json({ error: 'not found' }, { status: 404 })
    workspaces[idx] = { ...workspaces[idx], ...body }
    writeWorkspaces(workspaces)
    return NextResponse.json({ workspace: workspaces[idx] })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

// DELETE /api/data/workspaces?id=xxx
export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
    const workspaces = listWorkspaces().filter(w => w.id !== id)
    writeWorkspaces(workspaces)
    return NextResponse.json({ success: true })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
