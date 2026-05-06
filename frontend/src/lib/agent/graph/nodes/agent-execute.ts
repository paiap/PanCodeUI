/**
 * Agent Execute Node：被 Send() 调用，执行单个 Agent 的 React 循环
 * 通过 writer() 发出 SSE 事件
 */

import { writer } from '@langchain/langgraph'
import { createReactAgent } from '@langchain/langgraph/prebuilt'
import { HumanMessage, BaseMessage } from '@langchain/core/messages'
import { readAgent } from '@/lib/data-path'
import { buildAgentContext } from '@/lib/agent/context'
import { getAllToolsForAgent } from '@/lib/agent/tools'
import type { WorkflowStateType } from '../state'
import { createLlm } from '../shared-llm'

/**
 * 核心 Agent 执行逻辑（被 agent-execute 和 single-agent 共享）
 */
async function runAgent(
  agentId: string,
  workspaceId: string,
  messages: BaseMessage[],
  taskContext?: string,
  taskPlan?: any,
): Promise<{ result: string; agentName: string }> {
  const agent = readAgent(agentId)
  if (!agent) throw new Error(`Agent ${agentId} 不存在`)

  const agentName = agent.name

  // 构建 prompt
  let systemPrompt = buildAgentContext(agentId, workspaceId, taskContext, taskPlan)

  // 加载工具
  const tools = await getAllToolsForAgent(agent.tools || [])
  const toolNames = tools.map((t: any) => t.name || String(t))

  // 发送 tools_loaded
  writer({ type: 'tools_loaded', agentName, toolCount: toolNames.length, tools: toolNames })

  // 工具列表注入 prompt
  if (toolNames.length > 0) {
    const builtin = toolNames.filter((n: string) => !n.startsWith('mcp_'))
    const mcpServers: Record<string, string[]> = {}
    for (const name of toolNames) {
      if ((name as string).startsWith('mcp_')) {
        const parts = name.split('_')
        const server = parts.slice(1, -1).join('_') || parts[1]
        if (!mcpServers[server]) mcpServers[server] = []
        mcpServers[server].push(name)
      }
    }

    systemPrompt += `\n\n# 你可调用的工具\n`
    if (builtin.length > 0) {
      systemPrompt += `## 内置工具\n${builtin.map((n: string) => `- ${n}`).join('\n')}\n`
    }
    if (Object.keys(mcpServers).length > 0) {
      systemPrompt += `\n## MCP 工具服务器（${Object.keys(mcpServers).length} 个）\n`
      for (const [server, svrTools] of Object.entries(mcpServers)) {
        systemPrompt += `- **${server}**（${svrTools.length} 个工具）\n`
      }
      systemPrompt += `\n各服务器具体工具：\n`
      for (const [server, svrTools] of Object.entries(mcpServers)) {
        systemPrompt += `### ${server}\n${svrTools.map(t => `- ${t}`).join('\n')}\n`
      }
    }
    systemPrompt += `\n当用户问你有何工具时，先列出内置工具和 MCP 服务器名称及数量，再按需展开。`
  }

  // 创建 React Agent
  const llm = createLlm(agent.model)
  const config: Record<string, unknown> = {
    llm,
    messageModifier: systemPrompt,
    tools,
  }
  const agentGraph = createReactAgent(config as Parameters<typeof createReactAgent>[0])

  // 流式执行
  const eventStream = await agentGraph.stream({ messages })
  let previousContent = ''

  for await (const event of eventStream) {
    const msgs = event?.agent?.messages || event?.messages || []
    const lastMsg = msgs[msgs.length - 1]
    if (!lastMsg?.content || typeof lastMsg.content !== 'string') continue

    const newContent = lastMsg.content.slice(previousContent.length)
    if (newContent) {
      writer({ type: 'text', content: newContent, agentName })
    }
    previousContent = lastMsg.content
  }

  writer({ type: 'done', agentName })
  return { result: previousContent, agentName }
}

/**
 * Agent Execute Node — 被 Send() 并行调用
 */
export async function agentExecuteNode(
  state: WorkflowStateType,
): Promise<Partial<WorkflowStateType>> {
  const task = state.currentTask
  if (!task) {
    writer({ type: 'error', content: '未指定执行任务', agentName: 'system' })
    return { agentResults: [] }
  }

  // 通知前端有哪些 Agent 开始执行
  writer({ type: 'agents_start', agents: [{ agentId: task.agentId, agentName: task.agentName }] })

  try {
    const { result, agentName } = await runAgent(
      task.agentId,
      state.workspaceId,
      state.messages,
      task.task,
      state.taskPlan || undefined,
    )
    return { agentResults: [{ agentId: task.agentId, agentName, result }] }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : '未知错误'
    writer({ type: 'error', content: errorMsg, agentName: task.agentName })
    return { agentResults: [{ agentId: task.agentId, agentName: task.agentName, result: `错误: ${errorMsg}` }] }
  }
}

/**
 * Single Agent Node — 单 Agent 直连模式（不走 synthesize）
 */
export async function singleAgentNode(
  state: WorkflowStateType,
): Promise<Partial<WorkflowStateType>> {
  const task = state.taskPlan?.tasks?.[0]
  if (!task) {
    writer({ type: 'error', content: '未指定 Agent', agentName: 'system' })
    return {}
  }

  try {
    const { result, agentName } = await runAgent(
      task.agentId,
      state.workspaceId,
      state.messages,
      task.task,
    )
    writer({ type: 'all_done' })
    return { agentResults: [{ agentId: task.agentId, agentName, result }] }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : '未知错误'
    writer({ type: 'error', content: errorMsg, agentName: task.agentName })
    return { agentResults: [{ agentId: task.agentId, agentName: task.agentName, result: `错误: ${errorMsg}` }] }
  }
}
