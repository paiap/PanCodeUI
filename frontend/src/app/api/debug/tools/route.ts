import { NextResponse } from 'next/server'
import { getAllToolsForAgent } from '@/lib/agent/tools'

export const runtime = 'nodejs'

/**
 * 调试接口：检查 MCP 工具加载情况
 * GET /api/debug/tools
 */
export async function GET() {
  try {
    const tools = await getAllToolsForAgent([])  // 空的 agentTools，只看 MCP + 基础工具
    return NextResponse.json({
      total: tools.length,
      tools: tools.map((t: any) => ({
        name: t.name,
        description: t.description?.slice(0, 100),
      })),
    })
  } catch (err) {
    return NextResponse.json({
      error: err instanceof Error ? err.message : '未知错误',
      stack: err instanceof Error ? err.stack?.split('\n').slice(0, 5) : undefined,
    }, { status: 500 })
  }
}
