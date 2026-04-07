import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const DATA_DIR = path.join(process.cwd(), 'data')
const MEMORY_DIR = path.join(DATA_DIR, 'memory')

interface MemoryItem {
  id: string
  namespace: string
  key: string
  content: string
  preview: string
  createdAt: string
}

// GET: 列出所有记忆（支持搜索）
export async function GET(req: NextRequest) {
  const search = req.nextUrl.searchParams.get('search') || ''
  const namespace = req.nextUrl.searchParams.get('namespace') || ''

  if (!fs.existsSync(MEMORY_DIR)) {
    return NextResponse.json({ memories: [] })
  }

  const memories: MemoryItem[] = []

  const namespaces = namespace
    ? [namespace]
    : fs.readdirSync(MEMORY_DIR).filter(f => fs.statSync(path.join(MEMORY_DIR, f)).isDirectory())

  for (const ns of namespaces) {
    const nsDir = path.join(MEMORY_DIR, ns)
    if (!fs.existsSync(nsDir)) continue

    const files = fs.readdirSync(nsDir).filter(f => f.endsWith('.md'))
    for (const file of files) {
      const filePath = path.join(nsDir, file)
      try {
        const content = fs.readFileSync(filePath, 'utf-8')
        const key = file.replace('.md', '')
        const stat = fs.statSync(filePath)
        const item: MemoryItem = {
          id: `${ns}/${key}`,
          namespace: ns,
          key,
          content,
          preview: content.slice(0, 200),
          createdAt: stat.mtime.toISOString().split('T')[0],
        }

        // 搜索过滤
        if (search) {
          const q = search.toLowerCase()
          if (
            !key.toLowerCase().includes(q) &&
            !content.toLowerCase().includes(q) &&
            !ns.toLowerCase().includes(q)
          ) continue
        }

        memories.push(item)
      } catch { /* ignore */ }
    }
  }

  // 按时间倒序
  memories.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return NextResponse.json({ memories })
}
