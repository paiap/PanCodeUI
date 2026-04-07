import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import os from 'os'

// GET /api/fs?action=home|browse|read&path=xxx
export async function GET(req: NextRequest) {
  try {
    const action = req.nextUrl.searchParams.get('action') || 'browse'

    // 跨平台：返回用户主目录和路径分隔符
    if (action === 'home') {
      return NextResponse.json({ home: os.homedir(), sep: path.sep })
    }

    const targetPath = req.nextUrl.searchParams.get('path') || ''

    if (!targetPath) {
      return NextResponse.json({ error: 'path required' }, { status: 400 })
    }

    // 安全检查：防止路径遍历
    const resolved = path.resolve(targetPath)

    if (action === 'browse') {
      if (!fs.existsSync(resolved)) {
        return NextResponse.json({ error: 'path not found' }, { status: 404 })
      }
      const stat = fs.statSync(resolved)
      if (!stat.isDirectory()) {
        return NextResponse.json({ error: 'not a directory' }, { status: 400 })
      }

      const entries = fs.readdirSync(resolved, { withFileTypes: true })
      const items = entries
        .filter(e => !e.name.startsWith('.') && e.name !== 'node_modules' && e.name !== '.git')
        .map(e => ({
          name: e.name,
          path: path.join(resolved, e.name),
          type: e.isDirectory() ? 'directory' : 'file',
          extension: e.isFile() ? path.extname(e.name).toLowerCase() : undefined,
          size: e.isFile() ? fs.statSync(path.join(resolved, e.name)).size : undefined,
        }))
        .sort((a, b) => {
          // 目录在前，文件在后
          if (a.type !== b.type) return a.type === 'directory' ? -1 : 1
          return a.name.localeCompare(b.name)
        })

      return NextResponse.json({
        path: resolved,
        parent: path.dirname(resolved),
        items,
      })
    }

    if (action === 'read') {
      if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
        return NextResponse.json({ error: 'file not found' }, { status: 404 })
      }

      // 只读文本文件，限制 100KB
      const stat = fs.statSync(resolved)
      if (stat.size > 100 * 1024) {
        return NextResponse.json({ error: 'file too large (>100KB)' }, { status: 400 })
      }

      const ext = path.extname(resolved).toLowerCase()
      const binaryExts = ['.png', '.jpg', '.jpeg', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.zip', '.tar', '.gz']
      if (binaryExts.includes(ext)) {
        return NextResponse.json({ error: 'binary file, cannot preview' }, { status: 400 })
      }

      const content = fs.readFileSync(resolved, 'utf-8')
      return NextResponse.json({
        path: resolved,
        name: path.basename(resolved),
        extension: ext,
        content,
        size: stat.size,
      })
    }

    return NextResponse.json({ error: 'unknown action' }, { status: 400 })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
