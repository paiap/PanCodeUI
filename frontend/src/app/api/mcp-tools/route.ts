import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import os from 'os'

const HOME = os.homedir()
const CLAUDE_CONFIG = path.join(HOME, '.claude.json')
const DATA_DIR = path.join(process.cwd(), 'data')
const MCP_TOOLS_FILE = path.join(DATA_DIR, 'mcp-tools.json')

interface MCPToolConfig {
  name: string
  type: string
  command?: string
  args?: string[]
  url?: string
  env?: Record<string, string>
}

// GET: 扫描 + 列出已导入 + 测试连接
export async function GET(req: NextRequest) {
  const action = req.nextUrl.searchParams.get('action') || 'list'

  if (action === 'test') {
    // 测试所有 MCP server 的连接
    try {
      const { testMCPConnections } = await import('@/lib/agent/tools/mcp-bridge')
      const results = await testMCPConnections()
      return NextResponse.json({ results })
    } catch (err) {
      return NextResponse.json({
        error: `测试失败: ${err instanceof Error ? err.message : '未知错误'}`,
        results: [],
      }, { status: 500 })
    }
  }

  if (action === 'scan') {
    // 扫描 claude.json 中的 mcpServers
    const sources: { source: string; tools: MCPToolConfig[] }[] = []

    // 1. Claude
    if (fs.existsSync(CLAUDE_CONFIG)) {
      try {
        const config = JSON.parse(fs.readFileSync(CLAUDE_CONFIG, 'utf-8'))
        const servers: Record<string, MCPToolConfig> = config.mcpServers || {}
        const tools = Object.entries(servers).map(([name, cfg]) => ({
          name, type: cfg.type || 'stdio', command: cfg.command, args: cfg.args, url: cfg.url, env: cfg.env,
        }))
        sources.push({ source: 'Claude', tools })
      } catch { /* ignore */ }
    }

    // 2. Gemini (检查 gemini 配置)
    const geminiConfig = path.join(HOME, '.gemini', 'settings.json')
    if (fs.existsSync(geminiConfig)) {
      try {
        const config = JSON.parse(fs.readFileSync(geminiConfig, 'utf-8'))
        const servers: Record<string, MCPToolConfig> = config.mcpServers || {}
        const tools = Object.entries(servers).map(([name, cfg]) => ({
          name, type: cfg.type || 'stdio', command: cfg.command, args: cfg.args, url: cfg.url, env: cfg.env,
        }))
        if (tools.length > 0) sources.push({ source: 'Gemini', tools })
      } catch { /* ignore */ }
    }

    // 3. Codex (检查 codex 配置)
    const codexConfig = path.join(HOME, '.codex', 'config.json')
    if (fs.existsSync(codexConfig)) {
      try {
        const config = JSON.parse(fs.readFileSync(codexConfig, 'utf-8'))
        const servers: Record<string, MCPToolConfig> = config.mcpServers || {}
        const tools = Object.entries(servers).map(([name, cfg]) => ({
          name, type: cfg.type || 'stdio', command: cfg.command, args: cfg.args, url: cfg.url, env: cfg.env,
        }))
        if (tools.length > 0) sources.push({ source: 'Codex', tools })
      } catch { /* ignore */ }
    }

    return NextResponse.json({ sources })
  }

  // action=list — 返回已导入的 MCP 工具
  ensureFile(MCP_TOOLS_FILE, '{"tools":[]}')
  const data = JSON.parse(fs.readFileSync(MCP_TOOLS_FILE, 'utf-8'))
  return NextResponse.json(data)
}

// POST: 批量导入 MCP 工具
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { tools } = body as { tools: MCPToolConfig[] }

    ensureDir(DATA_DIR)
    ensureFile(MCP_TOOLS_FILE, '{"tools":[]}')
    const existing = JSON.parse(fs.readFileSync(MCP_TOOLS_FILE, 'utf-8'))
    const existingNames = new Set((existing.tools || []).map((t: MCPToolConfig) => t.name))

    const newTools = tools.filter(t => !existingNames.has(t.name))
    const merged = [...(existing.tools || []), ...newTools]

    fs.writeFileSync(MCP_TOOLS_FILE, JSON.stringify({ tools: merged }, null, 2), 'utf-8')
    return NextResponse.json({ imported: newTools.length, total: merged.length })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

// DELETE: 删除已导入的 MCP 工具
export async function DELETE(req: NextRequest) {
  try {
    const name = req.nextUrl.searchParams.get('name')
    if (!name) return NextResponse.json({ error: 'name required' }, { status: 400 })

    ensureFile(MCP_TOOLS_FILE, '{"tools":[]}')
    const existing = JSON.parse(fs.readFileSync(MCP_TOOLS_FILE, 'utf-8'))
    const filtered = (existing.tools || []).filter((t: MCPToolConfig) => t.name !== name)
    fs.writeFileSync(MCP_TOOLS_FILE, JSON.stringify({ tools: filtered }, null, 2), 'utf-8')
    return NextResponse.json({ success: true })
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

function ensureFile(filePath: string, defaultContent: string) {
  ensureDir(path.dirname(filePath))
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, defaultContent, 'utf-8')
}
