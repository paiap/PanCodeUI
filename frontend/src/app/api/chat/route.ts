import { NextRequest, NextResponse } from 'next/server'
import {
  orchestratorPlan,
  orchestratorSynthesize,
  streamAgentResponse,
} from '@/lib/agent/workflow'
import type { TaskPlan, AgentResult } from '@/lib/agent/workflow'
import { readAgent, listWorkspaces } from '@/lib/data-path'

export const runtime = 'nodejs'
export const maxDuration = 120

interface ChatRequestBody {
  workspaceId: string
  userMessage: string
  mentionedAgentIds: string[]
  mentionAll: boolean
  agentId?: string  // 单 Agent 直连模式
  messages?: { role: 'user' | 'assistant'; content: string }[]
}

export async function POST(req: NextRequest) {
  try {
    const body: ChatRequestBody = await req.json()
    const { workspaceId, mentionedAgentIds, mentionAll } = body

    // ===== 单 Agent 直连模式（Agent 管理页的独立对话） =====
    if (body.agentId && workspaceId === 'single-agent') {
      const agent = readAgent(body.agentId)
      if (!agent) {
        return NextResponse.json({ error: 'Agent 不存在' }, { status: 404 })
      }
      return streamSingleAgent(body.agentId, body.messages || [])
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

    // 确定目标 Agent 列表
    let targetAgentIds: string[]
    if (mentionAll) {
      const allIds = [orchestratorId, ...(ws.agents || [])]
      targetAgentIds = [...new Set(allIds)]
    } else if (mentionedAgentIds.length > 0) {
      targetAgentIds = mentionedAgentIds
    } else {
      // 无 @mention → 走完整三阶段流程（指挥官规划）
      return streamThreePhase(orchestratorId, workspaceId, body.userMessage, body.messages || [])
    }

    // 有 @mention 的情况
    if (targetAgentIds.length === 1) {
      return streamSingleAgent(targetAgentIds[0], body.messages || [])
    }

    // 多个 @mention → 简化流程（跳过规划，直接执行+汇总）
    return streamDirectParallel(targetAgentIds, workspaceId, body.userMessage, body.messages || [], orchestratorId)
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : '内部错误'
    return NextResponse.json({ error: errorMsg }, { status: 500 })
  }
}

// ========== 单 Agent 流式响应 ==========

function streamSingleAgent(
  agentId: string,
  history: { role: 'user' | 'assistant'; content: string }[],
) {
  const agentName = readAgent(agentId)?.name || agentId

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()
      try {
        // 发送 agents_start 让前端创建 Agent 消息占位
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'agents_start', agentIds: [agentId], agentNames: [agentName] })}\n\n`,
        ))

        const agentStream = await streamAgentResponse(agentId, 'single-agent', history)
        const reader = agentStream.getReader()

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          controller.enqueue(value)
        }

        // 发送 all_done 标记结束
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'all_done' })}\n\n`,
        ))
        controller.close()
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '未知错误'
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'error', content: errorMsg, agentName })}\n\n`,
        ))
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}

// ========== 三阶段完整流程 ==========

function streamThreePhase(
  orchestratorId: string,
  workspaceId: string,
  userMessage: string,
  history: { role: 'user' | 'assistant'; content: string }[],
) {
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // ---- Phase 1: 指挥官规划 ----
        const plan = await orchestratorPlan(orchestratorId, workspaceId, userMessage)

        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'orchestrator_plan', summary: plan.summary, tasks: plan.tasks })}\n\n`,
        ))

        // ---- Phase 2: Agent 并行执行 ----
        const agentResults = await runAgentsParallel(
          plan, workspaceId, userMessage, history, controller, encoder,
        )

        // ---- Phase 3: 指挥官汇总 ----
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'synthesis_start', agentName: readAgent(orchestratorId)?.name || orchestratorId })}\n\n`,
        ))

        const synthesisStream = await orchestratorSynthesize(
          orchestratorId, workspaceId, userMessage, plan, agentResults,
        )
        const synthesisReader = synthesisStream.getReader()

        while (true) {
          const { done, value } = await synthesisReader.read()
          if (done) break
          controller.enqueue(value)
        }

        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'all_done' })}\n\n`,
        ))
        controller.close()
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '未知错误'
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'error', content: errorMsg, agentName: 'system' })}\n\n`,
        ))
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}

// ========== @mention 直接并行（跳过规划，但保留汇总） ==========

function streamDirectParallel(
  agentIds: string[],
  workspaceId: string,
  userMessage: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  orchestratorId: string,
) {
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      // 构建简单任务计划（每个 Agent 都做完整任务）
      const plan: TaskPlan = {
        summary: userMessage,
        tasks: agentIds.map(id => ({
          agentId: id,
          agentName: readAgent(id)?.name || id,
          task: userMessage,
        })),
      }

      const agentResults = await runAgentsParallel(
        plan, workspaceId, userMessage, history, controller, encoder,
      )

      // 如果有多个 Agent 完成，指挥官汇总
      if (agentIds.length > 1 && agentResults.length > 1) {
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'synthesis_start', agentName: readAgent(orchestratorId)?.name || orchestratorId })}\n\n`,
        ))

        const synthesisStream = await orchestratorSynthesize(
          orchestratorId, workspaceId, userMessage, plan, agentResults,
        )
        const reader = synthesisStream.getReader()

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          controller.enqueue(value)
        }
      }

      controller.enqueue(encoder.encode(
        `data: ${JSON.stringify({ type: 'all_done' })}\n\n`,
      ))
      controller.close()
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}

// ========== Agent 并行执行（Phase 2 共用逻辑） ==========

async function runAgentsParallel(
  plan: TaskPlan,
  workspaceId: string,
  userMessage: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder,
): Promise<AgentResult[]> {
  const agentIds = plan.tasks.map(t => t.agentId)
  const agentNames = plan.tasks.map(t => t.agentName)

  // 发送 agents_start
  controller.enqueue(encoder.encode(
    `data: ${JSON.stringify({ type: 'agents_start', agentIds, agentNames })}\n\n`,
  ))

  const agentResults: AgentResult[] = []

  // 并行执行所有 Agent
  const promises = plan.tasks.map(async (task) => {
    let fullText = ''
    try {
      const agentStream = await streamAgentResponse(
        task.agentId,
        workspaceId,
        history,
        task.task,    // taskContext: 具体任务描述
        plan,         // taskPlan: 完整任务计划
        (result) => { fullText = result },  // onComplete 回调
      )
      const reader = agentStream.getReader()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        controller.enqueue(value)
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '未知错误'
      fullText = `错误: ${errorMsg}`
      controller.enqueue(encoder.encode(
        `data: ${JSON.stringify({ type: 'error', content: errorMsg, agentName: task.agentName })}\n\n`,
      ))
    }

    agentResults.push({
      agentId: task.agentId,
      agentName: task.agentName,
      result: fullText,
    })

    // 发送 agent_result 事件
    controller.enqueue(encoder.encode(
      `data: ${JSON.stringify({ type: 'agent_result', agentName: task.agentName, content: fullText })}\n\n`,
    ))
  })

  await Promise.allSettled(promises)

  // 所有 Agent 完成
  controller.enqueue(encoder.encode(
    `data: ${JSON.stringify({ type: 'agents_all_done' })}\n\n`,
  ))

  return agentResults
}
