import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const CONVERSATIONS_DIR = path.join(process.cwd(), 'data', 'conversations')

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const filePath = path.join(CONVERSATIONS_DIR, `${params.id}.json`)
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: '对话不存在' }, { status: 404 })
    }
    const conversation = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
    return NextResponse.json({ conversation })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const filePath = path.join(CONVERSATIONS_DIR, `${params.id}.json`)
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}
