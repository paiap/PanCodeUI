import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const DATA_DIR = path.join(process.cwd(), 'data')
const CONVERSATIONS_DIR = path.join(DATA_DIR, 'conversations')

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

interface ConversationMessage {
  id: string
  senderId: string
  senderName: string
  senderType: string
  content: string
  isStreaming: boolean
  timestamp: string
  todos?: { id: string; content: string; status: string }[]
}

interface Conversation {
  id: string
  workspaceId: string
  title: string
  messages: ConversationMessage[]
  status: 'active' | 'completed' | 'cancelled' | 'interrupted'
  createdAt: string
  updatedAt: string
}

// GET: 列出对话（支持 ?workspaceId=xxx 过滤）
export async function GET(req: NextRequest) {
  try {
    ensureDir(CONVERSATIONS_DIR)
    const workspaceId = req.nextUrl.searchParams.get('workspaceId')

    const files = fs.readdirSync(CONVERSATIONS_DIR).filter(f => f.endsWith('.json'))
    const conversations: Conversation[] = []

    for (const file of files) {
      try {
        const raw = fs.readFileSync(path.join(CONVERSATIONS_DIR, file), 'utf-8')
        const conv: Conversation = JSON.parse(raw)
        if (!workspaceId || conv.workspaceId === workspaceId) {
          conversations.push({
            ...conv,
            messages: [], // 列表不返回消息内容
            status: conv.status || 'active',
          })
        }
      } catch { /* ignore corrupt files */ }
    }

    // 按更新时间倒序
    conversations.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())

    return NextResponse.json({ conversations })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}

// POST: 创建新对话
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { workspaceId, title } = body

    ensureDir(CONVERSATIONS_DIR)
    const id = `conv-${Date.now()}`
    const conversation: Conversation = {
      id,
      workspaceId,
      title: title || '新对话',
      messages: [],
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    fs.writeFileSync(
      path.join(CONVERSATIONS_DIR, `${id}.json`),
      JSON.stringify(conversation, null, 2),
      'utf-8',
    )

    return NextResponse.json({ conversation })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}

// PUT: 更新对话（追加消息）
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json()
    const { id, messages, title, status } = body

    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

    const filePath = path.join(CONVERSATIONS_DIR, `${id}.json`)
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: '对话不存在' }, { status: 404 })
    }

    const conversation: Conversation = JSON.parse(fs.readFileSync(filePath, 'utf-8'))

    if (title) conversation.title = title
    if (messages) conversation.messages = messages
    if (status) conversation.status = status
    conversation.updatedAt = new Date().toISOString()

    fs.writeFileSync(filePath, JSON.stringify(conversation, null, 2), 'utf-8')

    return NextResponse.json({ conversation })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}

// DELETE: 删除对话
export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

    const filePath = path.join(CONVERSATIONS_DIR, `${id}.json`)
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}
