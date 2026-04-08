/**
 * Workflow State Annotation
 * 定义整个多 Agent 工作流的状态结构
 */

import { Annotation, messagesStateReducer } from '@langchain/langgraph'
import { BaseMessage } from '@langchain/core/messages'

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

export const WorkflowState = Annotation.Root({
  // ===== 核心输入 =====
  userMessage: Annotation<string>,
  workspaceId: Annotation<string>,
  orchestratorId: Annotation<string>,
  mentionedAgentIds: Annotation<string[]>({
    reducer: (_, b) => b,
    default: () => [],
  }),
  mentionAll: Annotation<boolean>({
    reducer: (_, b) => b,
    default: () => false,
  }),

  // ===== 对话历史 =====
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer,
    default: () => [],
  }),

  // ===== 路由决策 =====
  route: Annotation<'single' | 'three_phase' | 'direct_parallel'>({
    reducer: (_, b) => b,
    default: () => 'single',
  }),

  // ===== Phase 1: 任务计划 =====
  taskPlan: Annotation<TaskPlan | null>({
    reducer: (_, b) => b,
    default: () => null,
  }),

  // ===== Phase 2: Agent 执行结果（reducer 自动合并并行 Send） =====
  agentResults: Annotation<AgentResult[]>({
    reducer: (a, b) => [...a, ...b],
    default: () => [],
  }),

  // ===== Phase 2: 当前任务（Send 传入） =====
  currentTask: Annotation<TaskAssignment | null>({
    reducer: (_, b) => b,
    default: () => null,
  }),
})

export type WorkflowStateType = typeof WorkflowState.State
