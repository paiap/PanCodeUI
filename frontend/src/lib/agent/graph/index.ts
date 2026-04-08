/**
 * LangGraph StateGraph 工作流 — 全能力集成
 *
 * 替换手写三阶段流程为 LangGraph 原生图：
 * classify → plan → fan_out(Send) → agent_execute → collect → synthesize
 */

import { StateGraph, START, END, Send } from '@langchain/langgraph'
import { MemorySaver } from '@langchain/langgraph'
import type { CompiledStateGraph } from '@langchain/langgraph'
import { WorkflowState } from './state'
import { classifyNode } from './nodes/classify'
import { planNode } from './nodes/plan'
import { synthesizeNode } from './nodes/synthesize'
import { agentExecuteNode, singleAgentNode } from './nodes/agent-execute'

// ========== 条件路由 ==========

function routeAfterClassify(state: typeof WorkflowState.State): string {
  return state.route
}

function fanOutToAgents(state: typeof WorkflowState.State): Send[] {
  if (!state.taskPlan?.tasks?.length) return []
  return state.taskPlan.tasks.map(
    (task) =>
      new Send('agent_execute', {
        ...state,
        currentTask: task,
      }),
  )
}

// ========== 组装图 ==========

let _compiledGraph: CompiledStateGraph<
  typeof WorkflowState.State,
  Record<string, unknown>,
  string
> | null = null

export function getWorkflowGraph() {
  if (_compiledGraph) return _compiledGraph

  const checkpointer = new MemorySaver()

  const graph = new StateGraph(WorkflowState)
    // 节点
    .addNode('classify', classifyNode)
    .addNode('plan', planNode)
    .addNode('agent_execute', agentExecuteNode)
    .addNode('synthesize', synthesizeNode)
    .addNode('single_agent', singleAgentNode)

    // 入口
    .addEdge(START, 'classify')

    // 条件路由：classify 后分流
    .addConditionalEdges('classify', routeAfterClassify, {
      single: 'single_agent',
      three_phase: 'plan',
      direct_parallel: 'agent_execute', // 直接并行，taskPlan 在 classify 中已构建
    })

    // plan → fan_out（Send 并行）
    .addConditionalEdges('plan', fanOutToAgents, ['agent_execute'])

    // agent_execute → synthesize
    .addEdge('agent_execute', 'synthesize')

    // 终止
    .addEdge('synthesize', END)
    .addEdge('single_agent', END)

  _compiledGraph = graph.compile({
    checkpointer,
    name: 'PanCode-Agent-Graph',
  })

  return _compiledGraph
}
