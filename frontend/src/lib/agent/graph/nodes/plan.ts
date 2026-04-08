/**
 * Plan Node：指挥官 LLM 生成结构化任务计划
 */

import { writer } from '@langchain/langgraph'
import { SystemMessage, HumanMessage } from '@langchain/core/messages'
import { readAgent, listWorkspaces } from '@/lib/data-path'
import type { WorkflowStateType, TaskAssignment, TaskPlan } from '../state'
import { createLlm } from '../shared-llm'

export async function planNode(
  state: WorkflowStateType,
): Promise<Partial<WorkflowStateType>> {
  const { orchestratorId, workspaceId, userMessage } = state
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
  }).filter(Boolean) as { id: string; name: string; description: string; isOrchestrator: boolean }[]

  const systemPrompt = `你是一个任务分派专家。根据用户需求，分析并制定任务计划。

## 团队成员
${agentInfos.map(a => `- ${a.isOrchestrator ? '指挥官' : '成员'}: ${a.name} (${a.id}) — ${a.description}`).join('\n')}

## 输出格式
请用以下 JSON 格式输出（不要包含其他内容）：
{
  "summary": "你对需求的理解和整体方案概述",
  "tasks": [
    { "agentId": "agent-id", "agentName": "Agent名称", "task": "具体任务描述" }
  ]
}

要求：
1. summary 要简洁清晰
2. 每个 task 要具体、可执行
3. 只分配真正需要参与的 Agent
4. 如果只有一个 Agent 能处理，就只分配一个`

  const llm = createLlm(agent.model)

  const response = await llm.invoke([
    new SystemMessage(systemPrompt),
    new HumanMessage(`用户需求: ${userMessage}`),
  ])

  const content = typeof response.content === 'string' ? response.content : ''
  const jsonMatch = content.match(/\{[\s\S]*\}/)

  let taskPlan: TaskPlan

  if (!jsonMatch) {
    taskPlan = {
      summary: `直接由指挥官 ${agent.name} 处理`,
      tasks: [{ agentId: orchestratorId, agentName: agent.name, task: userMessage }],
    }
  } else {
    try {
      const parsed = JSON.parse(jsonMatch[0])
      const validTasks = (parsed.tasks || []).filter(
        (t: TaskAssignment) => uniqueIds.includes(t.agentId),
      )
      taskPlan = {
        summary: parsed.summary || userMessage,
        tasks: validTasks.length > 0 ? validTasks : [{ agentId: orchestratorId, agentName: agent.name, task: userMessage }],
      }
    } catch {
      taskPlan = {
        summary: userMessage,
        tasks: [{ agentId: orchestratorId, agentName: agent.name, task: userMessage }],
      }
    }
  }

  // 发送 orchestrator_plan SSE 事件
  writer({
    type: 'orchestrator_plan',
    summary: taskPlan.summary,
    tasks: taskPlan.tasks,
  })

  return { taskPlan }
}
