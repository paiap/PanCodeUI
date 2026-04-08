/**
 * Synthesize Node：指挥官汇总所有 Agent 的执行结果
 */

import { writer } from '@langchain/langgraph'
import { SystemMessage, HumanMessage } from '@langchain/core/messages'
import { readAgent } from '@/lib/data-path'
import type { WorkflowStateType } from '../state'
import { createLlm } from '../shared-llm'

export async function synthesizeNode(
  state: WorkflowStateType,
): Promise<Partial<WorkflowStateType>> {
  const { orchestratorId, userMessage, taskPlan, agentResults } = state
  const agent = readAgent(orchestratorId)
  if (!agent) throw new Error(`指挥官 ${orchestratorId} 不存在`)

  const orchestratorName = agent.name

  // 发送 synthesis_start
  writer({ type: 'synthesis_start', agentName: orchestratorName })

  // 如果只有一个 Agent 结果，直接转发（无需额外汇总）
  if (agentResults.length <= 1) {
    const single = agentResults[0]
    if (single) {
      writer({ type: 'text', content: single.result, agentName: orchestratorName })
    }
    writer({ type: 'all_done' })
    return {}
  }

  // 多 Agent 结果 → LLM 汇总
  const resultsSection = agentResults.map(r =>
    `### ${r.agentName} 的执行结果\n${r.result}`,
  ).join('\n\n')

  const tasksSection = (taskPlan?.tasks || []).map(t =>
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

  const llm = createLlm(agent.model || 'sonnet')

  try {
    const response = await llm.stream([
      new SystemMessage(systemPrompt),
      new HumanMessage('请开始汇总。'),
    ])

    for await (const chunk of response) {
      const content = typeof chunk.content === 'string' ? chunk.content : ''
      if (content) {
        writer({ type: 'text', content, agentName: orchestratorName })
      }
    }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : '未知错误'
    writer({ type: 'error', content: errorMsg, agentName: orchestratorName })
  }

  writer({ type: 'all_done' })
  return {}
}
