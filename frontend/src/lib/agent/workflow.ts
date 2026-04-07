/**
 * LangGraph Agent Workflow — Map-Reduce Supervisor 模式
 *
 * 三阶段协作流程：
 * 1. 指挥官规划（orchestratorPlan）：LLM 分析需求，生成结构化任务计划
 * 2. Agent 并行执行：每个 Agent 知道完整计划 + 自己的任务，独立执行
 * 3. 指挥官汇总（orchestratorSynthesize）：收集所有 Agent 结果，生成最终答案
 */

import { createReactAgent } from '@langchain/langgraph/prebuilt'
import { ChatAnthropic } from '@langchain/anthropic'
import { HumanMessage, SystemMessage, AIMessage, BaseMessage } from '@langchain/core/messages'
import { buildAgentContext } from './context'
import { getAllToolsForAgent } from './tools'
import { readAgent, listProviders, listWorkspaces } from '@/lib/data-path'

// model 别名映射
const MODEL_MAP: Record<string, string> = {
  sonnet: 'claude-sonnet-4-20250514',
  opus: 'claude-opus-4-20250115',
  haiku: 'claude-haiku-4-5-20251001',
}

function resolveModelId(model: string): string {
  const first = model.split(',')[0].trim()
  if (/-\d/.test(first)) return first
  return MODEL_MAP[first] || first
}

function createLlm(model: string) {
  const providers = listProviders()
  const provider = providers.find(p => p.isDefault) || providers[0]
  if (!provider) throw new Error('未配置供应商')

  return new ChatAnthropic({
    anthropicApiUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    model: resolveModelId(model),
    temperature: 0.7,
    maxTokens: 4096,
  })
}

// ========== 类型定义 ==========

export interface TaskAssignment {
  agentId: string
  agentName: string
  task: string
}

export interface TaskPlan {
  summary: string
  tasks: TaskAssignment[]
}

export interface AgentResult {
  agentId: string
  agentName: string
  result: string
}

// ========== Phase 1: 指挥官规划 ==========

/**
 * 指挥官分析用户需求，生成结构化任务计划
 */
export async function orchestratorPlan(
  orchestratorId: string,
  workspaceId: string,
  userMessage: string,
): Promise<TaskPlan> {
  const agent = readAgent(orchestratorId)
  if (!agent) throw new Error(`指挥官 ${orchestratorId} 不存在`)

  // 获取工作区中的所有 Agent
  const workspaces = listWorkspaces()
  const ws = workspaces.find(w => w.id === workspaceId)
  const allAgentIds = [orchestratorId, ...(ws?.agents || [])]
  const uniqueIds = [...new Set(allAgentIds)]

  const agentInfos = uniqueIds.map(id => {
    try {
      const a = readAgent(id)
      return { id: a.id, name: a.name, description: a.description, isOrchestrator: id === orchestratorId }
    } catch { return null }
  }).filter((a): a is NonNullable<typeof a> => a !== null)

  const systemPrompt = `你是一个任务分派专家。根据用户需求，分析并制定任务计划。

## 团队成员
${agentInfos.map(a => `- ${a.isOrchestrator ? '指挥官' : '成员'}: ${a.name} (${a.id}) — ${a.description}`).join('\n')}

## 输出格式
请用以下 JSON 格式输出（不要包含其他内容）：
{
  "summary": "你对需求的理解和整体方案概述",
  "tasks": [
    { "agentId": "agent-id", "agentName": "Agent名称", "task": "具体任务描述，包含背景、目标、预期输出" }
  ]
}

要求：
1. summary 要简洁清晰，说明整体方案
2. 每个 task 要具体、可执行，包含足够上下文让 Agent 独立完成
3. 只分配真正需要参与的 Agent，不要无脑分配所有人
4. 如果只有一个 Agent 能处理，就只分配一个`

  const llm = createLlm(agent.model)

  const response = await llm.invoke([
    new SystemMessage(systemPrompt),
    new HumanMessage(`用户需求: ${userMessage}`),
  ])

  const content = typeof response.content === 'string' ? response.content : ''
  const jsonMatch = content.match(/\{[\s\S]*\}/)
  if (!jsonMatch) {
    return {
      summary: `直接由指挥官 ${agent.name} 处理`,
      tasks: [{ agentId: orchestratorId, agentName: agent.name, task: userMessage }],
    }
  }

  try {
    const parsed = JSON.parse(jsonMatch[0])
    const validTasks = (parsed.tasks || []).filter(
      (t: TaskAssignment) => uniqueIds.includes(t.agentId),
    )
    if (validTasks.length === 0) {
      return {
        summary: parsed.summary || userMessage,
        tasks: [{ agentId: orchestratorId, agentName: agent.name, task: userMessage }],
      }
    }
    return {
      summary: parsed.summary || userMessage,
      tasks: validTasks,
    }
  } catch {
    return {
      summary: userMessage,
      tasks: [{ agentId: orchestratorId, agentName: agent.name, task: userMessage }],
    }
  }
}

// ========== Phase 2: Agent 执行 ==========

/**
 * 为指定 Agent 创建 LangGraph React Agent
 * 返回 agentGraph 和工具信息
 */
export async function createAgentGraph(agentId: string, workspaceId: string, taskContext?: string, taskPlan?: TaskPlan) {
  const agent = readAgent(agentId)
  if (!agent) throw new Error(`Agent ${agentId} 不存在`)

  let systemPrompt = buildAgentContext(agentId, workspaceId, taskContext, taskPlan)
  const llm = createLlm(agent.model)

  // 异步加载内置 + MCP 工具
  console.log(`[Workflow] 开始为 Agent ${agent.name} 加载工具...`)
  const tools = await getAllToolsForAgent(agent.tools || [])
  const toolNames = tools.map((t: any) => t.name || String(t))
  console.log(`[Workflow] Agent ${agent.name}: ${tools.length} 个工具可用:`, toolNames.join(', '))

  // 将工具列表注入 system prompt，按 MCP 服务器分组展示
  if (toolNames.length > 0) {
    // 按服务器分组：内置工具 + 各 MCP 服务器的工具
    const builtin: string[] = []
    const mcpServers: Record<string, string[]> = {}
    for (const name of toolNames) {
      if (name.startsWith('mcp_')) {
        // mcp_{server}_{tool} 格式
        const parts = name.split('_')
        const serverName = parts.slice(1, -1).join('_') || parts[1]
        if (!mcpServers[serverName]) mcpServers[serverName] = []
        mcpServers[serverName].push(name)
      } else {
        builtin.push(name)
      }
    }

    let toolSection = `\n\n# 你可调用的工具\n你可以直接调用以下工具，无需额外确认。\n`
    if (builtin.length > 0) {
      toolSection += `\n## 内置工具\n${builtin.map(n => `- ${n}`).join('\n')}\n`
    }
    const serverNames = Object.keys(mcpServers)
    if (serverNames.length > 0) {
      toolSection += `\n## MCP 工具服务器（${serverNames.length} 个）\n`
      for (const [server, tools] of Object.entries(mcpServers)) {
        toolSection += `- **${server}**（${tools.length} 个工具）\n`
      }
      toolSection += `\n各服务器下的具体工具：\n`
      for (const [server, tools] of Object.entries(mcpServers)) {
        toolSection += `### ${server}\n${tools.map(t => `- ${t}`).join('\n')}\n`
      }
    }
    toolSection += `\n当用户问你有何工具时，先列出内置工具和 MCP 服务器名称及数量，再按需展开。`
    systemPrompt += toolSection
  }

  const config: Record<string, unknown> = {
    llm,
    messageModifier: systemPrompt,
    tools,
  }
  const agentGraph = createReactAgent(config as Parameters<typeof createReactAgent>[0])

  return { agentGraph, agentName: agent.name, agentId, toolNames }
}

/**
 * 流式执行 Agent 并通过 SSE 返回增量内容
 * onComplete 回调在执行完成后返回完整输出
 */
export async function streamAgentResponse(
  agentId: string,
  workspaceId: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
  taskContext?: string,
  taskPlan?: TaskPlan,
  onComplete?: (fullText: string) => void,
): Promise<ReadableStream<Uint8Array>> {
  const { agentGraph, agentName, toolNames } = await createAgentGraph(agentId, workspaceId, taskContext, taskPlan)
  const encoder = new TextEncoder()

  // 转换消息格式
  const langchainMessages: BaseMessage[] = messages.map(m =>
    m.role === 'user' ? new HumanMessage(m.content) : new AIMessage(m.content),
  )

  return new ReadableStream({
    async start(controller) {
      // 发送工具调试信息（前端可显示）
      controller.enqueue(encoder.encode(
        `data: ${JSON.stringify({ type: 'tools_loaded', agentName, toolCount: toolNames.length, tools: toolNames })}\n\n`,
      ))

      try {
        const eventStream = await agentGraph.stream(
          { messages: langchainMessages },
        )

        let previousContent = ''
        for await (const event of eventStream) {
          const msgs = event?.agent?.messages || event?.messages || []
          const lastMsg = msgs[msgs.length - 1]
          if (!lastMsg || !lastMsg.content || typeof lastMsg.content !== 'string') continue

          // 只发送增量部分（diff）
          const newContent = lastMsg.content.slice(previousContent.length)
          if (newContent) {
            controller.enqueue(encoder.encode(
              `data: ${JSON.stringify({ type: 'text', content: newContent, agentName })}\n\n`,
            ))
          }
          previousContent = lastMsg.content
        }

        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'done', agentName })}\n\n`,
        ))
        if (onComplete) onComplete(previousContent)
        controller.close()
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '未知错误'
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'error', content: errorMsg, agentName })}\n\n`,
        ))
        if (onComplete) onComplete(`错误: ${errorMsg}`)
        controller.close()
      }
    },
  })
}

// ========== Phase 3: 指挥官汇总 ==========

/**
 * 指挥官收集所有 Agent 的执行结果，生成最终汇总
 * 返回 SSE 流，格式与 Agent 流式输出一致
 */
export async function orchestratorSynthesize(
  orchestratorId: string,
  workspaceId: string,
  userMessage: string,
  taskPlan: TaskPlan,
  agentResults: AgentResult[],
): Promise<ReadableStream<Uint8Array>> {
  const agent = readAgent(orchestratorId)
  if (!agent) throw new Error(`指挥官 ${orchestratorId} 不存在`)

  const orchestratorName = agent.name
  const encoder = new TextEncoder()

  const resultsSection = agentResults.map(r =>
    `### ${r.agentName} 的执行结果\n${r.result}`,
  ).join('\n\n')

  const tasksSection = taskPlan.tasks.map(t =>
    `- ${t.agentName}: ${t.task}`,
  ).join('\n')

  const systemPrompt = `你是团队的指挥官 ${orchestratorName}。你的团队成员已经完成了各自的任务，现在请你汇总他们的执行结果。

## 原始需求
${userMessage}

## 任务计划
${tasksSection}

## 团队执行结果
${resultsSection}

## 你的任务
请综合所有成员的执行结果，给出一个清晰、完整的最终回答。要求：
1. 先简要回顾需求
2. 汇总各成员的关键发现和成果
3. 如果成员之间有冲突或互补，指出并给出你的判断
4. 给出最终结论和建议`

  const llm = createLlm(agent.model)

  return new ReadableStream({
    async start(controller) {
      try {
        const response = await llm.stream([
          new SystemMessage(systemPrompt),
          new HumanMessage('请开始汇总。'),
        ])

        for await (const chunk of response) {
          const content = typeof chunk.content === 'string' ? chunk.content : ''
          if (content) {
            controller.enqueue(encoder.encode(
              `data: ${JSON.stringify({ type: 'text', content, agentName: orchestratorName })}\n\n`,
            ))
          }
        }

        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'done', agentName: orchestratorName })}\n\n`,
        ))
        controller.close()
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '未知错误'
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'error', content: errorMsg, agentName: orchestratorName })}\n\n`,
        ))
        controller.close()
      }
    },
  })
}
