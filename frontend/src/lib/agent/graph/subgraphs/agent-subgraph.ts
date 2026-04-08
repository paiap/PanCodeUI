/**
 * Agent Subgraph：每个 Agent 的执行子图
 *
 * 替代 createReactAgent，使用 StateGraph + ToolNode + toolsCondition
 * 获得：结构化工具调用事件流、interrupt 支持、RetryPolicy
 */

import { StateGraph, START, END, Annotation, MemorySaver } from '@langchain/langgraph'
import { ToolNode, toolsCondition } from '@langchain/langgraph/prebuilt'
import { MessagesAnnotation, messagesStateReducer } from '@langchain/langgraph'
import { BaseMessage, AIMessage } from '@langchain/core/messages'
import { writer } from '@langchain/langgraph'
import { createLlm } from '../shared-llm'

/**
 * 创建单个 Agent 的 React 循环子图
 * @param tools 工具列表
 * @param model 模型名称
 * @param systemPrompt 系统提示词
 * @param dangerousTools 需要人工审批的工具名列表
 */
export function createAgentSubgraph(
  tools: any[],
  model: string,
  systemPrompt: string,
  dangerousTools: string[] = [],
) {
  const llm = createLlm(model)
  const llmWithTools = tools.length > 0 ? llm.bindTools(tools) : llm

  // Agent 节点：调用 LLM
  async function agentNode(state: typeof MessagesAnnotation.State) {
    const response = await llmWithTools.invoke(state.messages)
    return { messages: [response] }
  }

  // 包装 ToolNode，添加 SSE 事件 + interrupt 支持
  const wrappedToolNode = async (state: typeof MessagesAnnotation.State) => {
    const lastMsg = state.messages[state.messages.length - 1]
    if (!(lastMsg instanceof AIMessage) || !lastMsg.tool_calls?.length) {
      return { messages: [] }
    }

    // 发出 tool_call SSE 事件
    for (const tc of lastMsg.tool_calls) {
      writer({ type: 'tool_call', toolName: tc.name, input: tc.args })

      // 对危险工具检查是否需要 interrupt
      // Note: interrupt 在 LangGraph JS 中需要 checkpointer + Command resume
      // 暂时通过 writer 发出标记，后续增量3实现完整 interrupt
      if (dangerousTools.includes(tc.name)) {
        writer({ type: 'interrupt', toolName: tc.name, args: tc.args })
      }
    }

    // 执行工具
    const toolNode = new ToolNode(tools)
    const result = await toolNode.invoke(state)

    // 发出 tool_result SSE 事件
    const resultMsgs = result?.messages || []
    for (let i = 0; i < resultMsgs.length; i++) {
      const tc = lastMsg.tool_calls[i]
      const rm = resultMsgs[i]
      if (tc && rm) {
        writer({
          type: 'tool_result',
          toolName: tc.name,
          content: typeof rm.content === 'string' ? rm.content : JSON.stringify(rm.content),
        })
      }
    }

    return result
  }

  // 路由：有工具调用 → tools，否则 → END
  function shouldUseTools(state: typeof MessagesAnnotation.State) {
    const lastMsg = state.messages[state.messages.length - 1]
    if (lastMsg instanceof AIMessage && lastMsg.tool_calls?.length) {
      return 'tools'
    }
    return END
  }

  // 构建子图
  const subgraph = new StateGraph(MessagesAnnotation)
    .addNode('agent', agentNode)
    .addNode('tools', wrappedToolNode)
    .addEdge(START, 'agent')
    .addConditionalEdges('agent', shouldUseTools, {
      tools: 'tools',
      [END]: END,
    })
    .addEdge('tools', 'agent')

  return subgraph.compile({
    name: 'AgentReactSubgraph',
  })
}

/**
 * 流式运行 Agent 子图，发出 SSE 事件
 */
export async function runAgentSubgraph(
  tools: any[],
  model: string,
  systemPrompt: string,
  messages: BaseMessage[],
  dangerousTools: string[] = [],
): Promise<string> {
  const subgraph = createAgentSubgraph(tools, model, systemPrompt, dangerousTools)

  // 构建完整消息：system prompt + 历史
  const fullMessages: BaseMessage[] = [
    { role: 'system', content: systemPrompt } as any,
    ...messages,
  ]

  let fullText = ''
  const eventStream = await subgraph.stream({ messages: fullMessages })

  for await (const event of eventStream) {
    // 提取 agent 节点的输出
    const agentMsgs = event?.agent?.messages || []
    const lastMsg = agentMsgs[agentMsgs.length - 1]
    if (lastMsg?.content && typeof lastMsg.content === 'string') {
      const newContent = lastMsg.content.slice(fullText.length)
      if (newContent) {
        fullText = lastMsg.content
        // 注意：子图内的 writer() 不直接对外传播
        // 这里由 agent-execute.ts 的 runAgent 处理 SSE 发送
      }
    }
  }

  return fullText
}
