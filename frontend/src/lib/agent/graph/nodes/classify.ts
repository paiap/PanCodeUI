/**
 * Classify Node：分析请求，决定路由 + 构建 taskPlan
 */

import { writer } from '@langchain/langgraph'
import { readAgent, listWorkspaces } from '@/lib/data-path'
import type { WorkflowStateType, TaskAssignment, TaskPlan } from '../state'

export async function classifyNode(
  state: WorkflowStateType,
): Promise<Partial<WorkflowStateType>> {
  const { mentionedAgentIds, mentionAll, workspaceId, orchestratorId } = state
  const workspaces = listWorkspaces()
  const ws = workspaces.find(w => w.id === workspaceId)
  const allAgentIds = [orchestratorId, ...(ws?.agents || [])]
  const uniqueIds = [...new Set(allAgentIds)]

  // 确定路由和任务
  let route: 'single' | 'three_phase' | 'direct_parallel'
  let taskPlan: TaskPlan | null = null

  if (mentionedAgentIds.length === 0 && !mentionAll) {
    // 无 @mention → 三阶段
    route = 'three_phase'
    // taskPlan 由 plan 节点填充
  } else if (mentionedAgentIds.length === 1) {
    // 单个 @mention → 单 Agent
    route = 'single'
    const agentId = mentionedAgentIds[0]
    const agent = readAgent(agentId)
    taskPlan = {
      summary: state.userMessage,
      tasks: [{
        agentId,
        agentName: agent?.name || agentId,
        task: state.userMessage,
      }],
    }
  } else {
    // 多个 @mention 或 @all → 直接并行
    route = 'direct_parallel'
    const targetIds = mentionAll ? uniqueIds : mentionedAgentIds
    const tasks: TaskAssignment[] = targetIds.map(id => {
      const agent = readAgent(id)
      return { agentId: id, agentName: agent?.name || id, task: state.userMessage }
    })
    taskPlan = { summary: state.userMessage, tasks }
  }

  return { route, taskPlan }
}
