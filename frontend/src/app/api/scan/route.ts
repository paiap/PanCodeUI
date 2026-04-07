import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import os from 'os'

const HOME = os.homedir()

interface ScanItem {
  id: string
  name: string
  description: string
  filePath: string
  source: string
  model?: string
  category?: string
  tools?: string[]
  version?: string
  focusAreas?: string[]
  approach?: string
  output?: string
  content: string     // Markdown 正文（system prompt）
}

function scanMarkdownFiles(dir: string, source: string): ScanItem[] {
  if (!fs.existsSync(dir)) return []
  const results: ScanItem[] = []

  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const skillFile = path.join(dir, entry.name, 'SKILL.md')
      const indexFile = path.join(dir, entry.name, 'index.md')
      const target = fs.existsSync(skillFile) ? skillFile : fs.existsSync(indexFile) ? indexFile : null
      if (target) {
        const item = parseMarkdown(target, entry.name, source)
        if (item) results.push(item)
      }
    } else if (entry.name.endsWith('.md')) {
      const item = parseMarkdown(path.join(dir, entry.name), entry.name.replace('.md', ''), source)
      if (item) results.push(item)
    }
  }
  return results
}

function parseMarkdown(filePath: string, fallbackId: string, source: string): ScanItem | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8')
    const { data, content } = matter(raw)
    // 确保 model/category 等字段为字符串，tools 为字符串数组
    const safeStr = (v: unknown): string | undefined =>
      typeof v === 'string' ? v : v != null && v !== undefined ? JSON.stringify(v) : undefined
    const safeStrArr = (v: unknown): string[] =>
      Array.isArray(v) ? v.map((t: unknown) => typeof t === 'string' ? t : JSON.stringify(t)) : []

    return {
      id: data.name ? slugify(data.name) : fallbackId,
      name: data.name || fallbackId,
      description: safeStr(data.description) || '',
      filePath,
      source,
      model: safeStr(data.model),
      category: safeStr(data.category),
      tools: safeStrArr(data.tools),
      version: safeStr(data.version),
      focusAreas: safeStrArr(data.focus_areas || data.focusAreas),
      approach: safeStr(data.approach) || '',
      output: safeStr(data.output) || '',
      content: content || '',
    }
  } catch {
    return null
  }
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-').replace(/^-|-$/g, '')
}

// GET /api/scan?source=claude|openclaw|codex
export async function GET(req: NextRequest) {
  try {
    const source = req.nextUrl.searchParams.get('source') || 'claude'
    let agents: ScanItem[] = []
    let skills: ScanItem[] = []

    if (source === 'claude') {
      agents = scanMarkdownFiles(path.join(HOME, '.claude', 'agents'), 'claude')
      skills = scanMarkdownFiles(path.join(HOME, '.claude', 'skills'), 'claude')
    } else if (source === 'openclaw') {
      agents = scanMarkdownFiles(path.join(HOME, '.openclaw', 'agents'), 'openclaw')
      skills = scanMarkdownFiles(path.join(HOME, '.openclaw', 'skills'), 'openclaw')
      const configFile = path.join(HOME, '.openclaw', 'openclaw.json')
      if (fs.existsSync(configFile)) {
        try {
          const config = JSON.parse(fs.readFileSync(configFile, 'utf-8'))
          if (config.agents) {
            for (const [key, val] of Object.entries(config.agents as Record<string, unknown>)) {
              const a = val as Record<string, unknown>
              const modelVal = a.model
              agents.push({
                id: slugify(key), name: String(a.name || key), description: String(a.description || ''),
                filePath: configFile, source: 'openclaw',
                model: typeof modelVal === 'string' ? modelVal : modelVal ? JSON.stringify(modelVal) : undefined,
                content: '',
              })
            }
          }
          if (config.skills) {
            for (const [key, val] of Object.entries(config.skills as Record<string, unknown>)) {
              const s = val as Record<string, unknown>
              skills.push({
                id: slugify(key), name: String(s.name || key), description: String(s.description || ''),
                filePath: configFile, source: 'openclaw', category: typeof s.category === 'string' ? s.category : undefined,
                content: '',
              })
            }
          }
        } catch { /* ignore */ }
      }
    } else if (source === 'codex') {
      agents = scanMarkdownFiles(path.join(HOME, '.codex', 'agents'), 'codex')
      skills = scanMarkdownFiles(path.join(HOME, '.codex', 'skills'), 'codex')
    }

    return NextResponse.json({ agents, skills })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

// POST /api/scan — 批量导入（复制文件到 data 目录）
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { items, type } = body as { items: ScanItem[]; type: 'agent' | 'skill' }
    const { writeAgent, writeSkill } = await import('@/lib/data-path')
    const imported: string[] = []

    for (const item of items) {
      const id = `${item.id}-imported`

      if (type === 'agent') {
        writeAgent(id, {
          name: item.name,
          description: item.description,
          model: item.model || 'sonnet',
          tools: item.tools || [],
          skills: [],
          status: 'active',
          source: item.source,
          version: item.version || '1.0.0',
          focusAreas: item.focusAreas || [],
          approach: item.approach || '',
          output: item.output || '',
          systemPrompt: item.content || '',
          createdAt: new Date().toISOString().split('T')[0],
        })
      } else {
        writeSkill(id, {
          name: item.name,
          description: item.description,
          category: item.category || 'general',
          source: item.source,
          version: item.version || '0.1.0',
          tools: item.tools || [],
          triggerKeywords: [],
          content: item.content || '',
          createdAt: new Date().toISOString().split('T')[0],
        })
      }
      imported.push(id)
    }

    return NextResponse.json({ imported, count: imported.length })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
