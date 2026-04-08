import { NextRequest, NextResponse } from 'next/server'
import type { StreamMode } from '@langchain/langgraph'
import { readAgent, listWorkspaces } from '@/lib/data-path'
import { getWorkflowGraph } from '@/lib/agent/graph'
import { graphToSseStream } from '@/lib/agent/graph/sse-bridge'
import { HumanMessage } from '@langchain/core/messages'

export const runtime = 'nodejs'
export const maxDuration = 120

interface ChatRequestBody {
  workspaceId: string
  userMessage: string
  mentionedAgentIds: string[]
  mentionAll: boolean
  agentId?: string  // 单 Agent 直连模式
  messages?: { role: 'user' | 'assistant'; content: string }[]
  conversationId?: string  // 用于 checkpoint thread_id
}

export async function POST(req: NextRequest) {
  try {
    const body: ChatRequestBody = await req.json()
    const { workspaceId, mentionedAgentIds, mentionAll, conversationId } = body

    // ===== 单 Agent 直连模式（Agent 管理页的独立对话） =====
    if (body.agentId && workspaceId === 'single-agent') {
      const agent = readAgent(body.agentId)
      if (!agent) {
        return NextResponse.json({ error: 'Agent 不存在' }, { status: 404 })
      }
      return streamFromGraph({
        workspaceId: 'single-agent',
        orchestratorId: body.agentId,
        userMessage: body.userMessage,
        mentionedAgentIds: [body.agentId],
        mentionAll: false,
        history: body.messages || [],
        conversationId: conversationId || body.agentId,
      })
    }

    // ===== 多 Agent 工作区模式 =====
    const workspaces = listWorkspaces()
    const ws = workspaces.find(w => w.id === workspaceId)
    if (!ws) {
      return NextResponse.json({ error: '工作区不存在' }, { status: 404 })
    }

    const orchestratorId = ws.orchestratorId
    if (!orchestratorId) {
      return NextResponse.json({ error: '工作区未配置指挥官' }, { status: 400 })
    }

    return streamFromGraph({
      workspaceId,
      orchestratorId,
      userMessage: body.userMessage,
      mentionedAgentIds,
      mentionAll,
      history: body.messages || [],
      conversationId: conversationId || workspaceId,
    })
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : '内部错误'
    return NextResponse.json({ error: errorMsg }, { status: 500 })
  }
}

// ========== 通过 LangGraph StateGraph 统一处理 ==========

interface GraphStreamParams {
  workspaceId: string
  orchestratorId: string
  userMessage: string
  mentionedAgentIds: string[]
  mentionAll: boolean
  history: { role: 'user' | 'assistant'; content: string }[]
  conversationId: string
}

function streamFromGraph(params: GraphStreamParams): Response {
  const {
    workspaceId, orchestratorId, userMessage,
    mentionedAgentIds, mentionAll, history, conversationId,
  } = params

  // 构建 LangChain 消息历史
  const messages = history.map(m =>
    new HumanMessage(m.content),
  )

  // 图输入
  const input = {
    userMessage,
    workspaceId,
    orchestratorId,
    mentionedAgentIds,
    mentionAll,
    messages,
  }

  // 配置：thread_id 用于 checkpoint
  const config = {
    configurable: { thread_id: conversationId },
    streamMode: ['custom'] as StreamMode[],
  }

  // 在 ReadableStream 内部异步拉取 graph stream
  const encoder = new TextEncoder()
  const sseStream = new ReadableStream({
    async start(controller) {
      try {
        const graph = getWorkflowGraph()
        const graphStream = await graph.stream(input, config)

        for await (const event of graphStream) {
          // LangGraph custom stream 格式: [path[], "custom", payload]
          const ev = event as unknown as any[]
          if (Array.isArray(ev) && ev.length >= 3 && ev[1] === 'custom') {
            const payload = ev[2]
            if (payload && typeof payload === 'object' && 'type' in payload) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
              )
            }
          }
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '未知错误'
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'error', content: errorMsg, agentName: 'system' })}\n\n`),
        )
      }
      controller.close()
    },
  })

  return new Response(sseStream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}
