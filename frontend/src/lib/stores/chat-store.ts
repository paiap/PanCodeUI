import { create } from 'zustand'
import type { ChatMessage, TodoItem } from '@/lib/types/chat'

interface MentionResult {
  mentionedIds: string[]
  mentionAll: boolean
}

interface ConversationSummary {
  id: string
  workspaceId: string
  title: string
  status: 'active' | 'completed' | 'cancelled' | 'interrupted'
  createdAt: string
  updatedAt: string
}

interface ChatStore {
  messages: ChatMessage[]
  isProcessing: boolean
  processingAgentIds: string[]
  conversationId: string | null
  conversationStatus: 'active' | 'completed' | 'cancelled' | 'interrupted'

  addMessage: (msg: ChatMessage) => void
  updateMessage: (id: string, updates: Partial<ChatMessage>) => void
  sendMessage: (
    content: string,
    workspaceId: string,
    orchestratorId: string,
    allAgentIds: string[],
    parseMentions: (text: string) => MentionResult,
    getAgentName: (id: string) => string,
  ) => Promise<void>
  stopStreaming: () => void
  clearMessages: () => void
  loadConversation: (workspaceId: string) => Promise<void>
  loadConversationById: (id: string) => Promise<void>
  saveConversation: (workspaceId: string) => Promise<void>
  startNewConversation: (workspaceId?: string) => Promise<void>
  completeConversation: (workspaceId: string, status: 'completed' | 'cancelled' | 'interrupted') => Promise<void>
  listConversations: (workspaceId: string) => Promise<ConversationSummary[]>
  deleteConversation: (id: string) => Promise<void>
}

export const useChatStore = create<ChatStore>((set, get) => ({
  messages: [],
  isProcessing: false,
  processingAgentIds: [],
  conversationId: null,
  conversationStatus: 'active',

  addMessage: (msg) => set(s => ({ messages: [...s.messages, msg] })),

  updateMessage: (id, updates) =>
    set(s => ({
      messages: s.messages.map(m => (m.id === id ? { ...m, ...updates } : m)),
    })),

  sendMessage: async (content, workspaceId, orchestratorId, allAgentIds, parseMentions, getAgentName) => {
    // 1. 添加用户消息
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderId: 'user',
      senderName: '你',
      senderType: 'user',
      content,
      isStreaming: false,
      timestamp: new Date().toLocaleString('zh-CN'),
    }
    set(s => ({ messages: [...s.messages, userMsg] }))

    // 2. 确保有 conversationId
    if (!get().conversationId) {
      try {
        const res = await fetch('/api/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workspaceId, title: content.slice(0, 30) }),
        })
        const data = await res.json()
        set({ conversationId: data.conversation?.id })
      } catch { /* ignore */ }
    }

    // 3. 解析 @提及
    const { mentionedIds, mentionAll } = parseMentions(content)

    // 4. 构建消息历史
    const history = get().messages
      .filter(m => !m.isStreaming)
      .slice(-20)
      .map(m => ({
        role: (m.senderType === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.content,
      }))

    // 5. 标记处理中
    set({ isProcessing: true })

    // 6. 发送到后端
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          userMessage: content,
          mentionedAgentIds: mentionedIds,
          mentionAll,
          messages: history,
        }),
      })

      if (!response.ok) {
        let errorMsg = response.statusText
        try {
          const errData = await response.json()
          errorMsg = errData.error || errorMsg
        } catch { /* ignore */ }
        set(s => ({
          messages: [...s.messages, {
            id: `msg-${Date.now()}-err`,
            senderId: 'system',
            senderName: '系统',
            senderType: 'system',
            content: `请求失败: ${errorMsg}`,
            isStreaming: false,
            timestamp: new Date().toLocaleString('zh-CN'),
          }],
          isProcessing: false,
        }))
        return
      }

      // 7. 消费 SSE 流
      const reader = response.body?.getReader()
      if (!reader) throw new Error('无法读取响应流')

      const decoder = new TextDecoder()
      let buffer = ''
      const agentStreams: Record<string, { msgId: string; fullContent: string; toolCalls: any[] }> = {}

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const data = JSON.parse(line.slice(6))

            if (data.type === 'tools_loaded') {
              // 工具加载信息 — 在 UI 中展示为系统提示
              console.log(`[Chat] ${data.agentName}: ${data.toolCount} 个工具已加载`, data.tools)
              set(s => ({
                messages: [...s.messages, {
                  id: `msg-tools-${Date.now()}`,
                  senderId: 'system',
                  senderName: '系统',
                  senderType: 'system' as const,
                  content: `🔧 ${data.agentName}: 已加载 ${data.toolCount} 个工具`,
                  isStreaming: false,
                  timestamp: new Date().toLocaleString('zh-CN'),
                }],
              }))
            } else if (data.type === 'orchestrator_plan') {
              // Phase 1: 指挥官规划结果 — 添加系统消息展示任务计划
              const summary: string = data.summary
              const tasks: { agentId: string; agentName: string; task: string }[] = data.tasks
              const planContent = `📋 **任务规划**\n\n${summary}\n\n${tasks.map((t, i) => `${i + 1}. **${t.agentName}**: ${t.task}`).join('\n')}`
              set(s => ({
                messages: [...s.messages, {
                  id: `msg-plan-${Date.now()}`,
                  senderId: 'orchestrator',
                  senderName: '指挥官',
                  senderType: 'orchestrator',
                  content: planContent,
                  isStreaming: false,
                  timestamp: new Date().toLocaleString('zh-CN'),
                }],
              }))
            } else if (data.type === 'synthesis_start') {
              // Phase 3: 指挥官开始汇总 — 创建占位消息
              const orchName: string = data.agentName
              const msgId = `msg-synth-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
              agentStreams['__synthesis__'] = { msgId, fullContent: '', toolCalls: [] }
              set(s => ({
                messages: [...s.messages, {
                  id: msgId,
                  senderId: 'orchestrator',
                  senderName: orchName,
                  senderType: 'orchestrator',
                  content: '',
                  streamingContent: '',
                  isStreaming: true,
                  timestamp: new Date().toLocaleString('zh-CN'),
                }],
              }))
            } else if (data.type === 'interrupt') {
              // Human-in-the-loop: Agent 请求审批
              const agentName = data.agentName || 'system'
              const toolName = data.toolName
              const args = data.args
              set(s => ({
                messages: [...s.messages, {
                  id: `msg-interrupt-${Date.now()}`,
                  senderId: 'system',
                  senderName: '系统',
                  senderType: 'system' as const,
                  content: `⏸️ **${agentName}** 请求执行危险操作: \`${toolName}\`\n\n参数: \`${JSON.stringify(args)}\`\n\n等待审批中...`,
                  isStreaming: false,
                  timestamp: new Date().toLocaleString('zh-CN'),
                }],
                conversationStatus: 'interrupted' as const,
              }))
            } else if (data.type === 'interrupt_resolved') {
              // 审批通过，恢复执行
              const approved: boolean = data.approved
              set(s => ({
                messages: [...s.messages, {
                  id: `msg-resume-${Date.now()}`,
                  senderId: 'system',
                  senderName: '系统',
                  senderType: 'system' as const,
                  content: approved ? `✅ 操作已批准，继续执行...` : `❌ 操作已拒绝`,
                  isStreaming: false,
                  timestamp: new Date().toLocaleString('zh-CN'),
                }],
                conversationStatus: 'active' as const,
              }))
            } else if (data.type === 'agents_all_done') {
              // Phase 2: 所有 Agent 执行完毕
              // 不需要特殊处理，synthesis_start 会紧随其后
            } else if (data.type === 'agents_start') {
              const ids: string[] = data.agentIds
              const names: string[] = data.agentNames
              set(s => {
                const newMsgs = [...s.messages]
                const processingIds: string[] = []
                ids.forEach((id, i) => {
                  const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
                  agentStreams[id] = { msgId, fullContent: '', toolCalls: [] }
                  newMsgs.push({
                    id: msgId,
                    senderId: id,
                    senderName: names[i] || getAgentName(id),
                    senderType: 'agent',
                    content: '',
                    streamingContent: '',
                    isStreaming: true,
                    timestamp: new Date().toLocaleString('zh-CN'),
                  })
                  processingIds.push(id)
                })
                return { messages: newMsgs, processingAgentIds: processingIds }
              })
            } else if (data.type === 'text') {
              const agentName = data.agentName
              let agentId: string | null = findAgentIdByName(agentName, getAgentName, agentStreams)

              // 如果没有 agents_start 事件（单 Agent 模式），自动创建占位消息
              if (!agentId || !agentStreams[agentId]) {
                const effectiveId = agentName
                agentId = effectiveId
                const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
                agentStreams[effectiveId] = { msgId, fullContent: '', toolCalls: [] }
                set(s => ({
                  messages: [...s.messages, {
                    id: msgId,
                    senderId: effectiveId,
                    senderName: agentName,
                    senderType: 'agent',
                    content: '',
                    streamingContent: '',
                    isStreaming: true,
                    timestamp: new Date().toLocaleString('zh-CN'),
                  }],
                  processingAgentIds: [...new Set([...s.processingAgentIds, effectiveId])],
                }))
              }

              if (!agentId) continue
              agentStreams[agentId].fullContent += data.content
              const msgId = agentStreams[agentId].msgId
              const fc = agentStreams[agentId].fullContent
              set(s => ({
                messages: s.messages.map(m => m.id === msgId ? { ...m, streamingContent: fc } : m),
              }))
            } else if (data.type === 'tool_call') {
              const agentName = data.agentName
              const agentId = findAgentIdByName(agentName, getAgentName, agentStreams)
              if (!agentId || !agentStreams[agentId]) continue

              agentStreams[agentId].toolCalls.push({
                toolName: data.toolName,
                input: data.input,
                status: 'calling',
              })
              const msgId = agentStreams[agentId].msgId
              const tc = agentStreams[agentId].toolCalls
              set(s => ({
                messages: s.messages.map(m => m.id === msgId ? { ...m, toolCalls: [...tc] } : m),
              }))
            } else if (data.type === 'tool_result') {
              const agentName = data.agentName
              const agentId = findAgentIdByName(agentName, getAgentName, agentStreams)
              if (!agentId || !agentStreams[agentId]) continue

              const calls = agentStreams[agentId].toolCalls
              if (calls.length > 0) {
                calls[calls.length - 1].status = 'completed'
                calls[calls.length - 1].output = data.content
              }
              const msgId = agentStreams[agentId].msgId
              const tc = [...calls]
              set(s => ({
                messages: s.messages.map(m => m.id === msgId ? { ...m, toolCalls: tc } : m),
              }))
            } else if (data.type === 'done') {
              const agentName = data.agentName
              const agentId = findAgentIdByName(agentName, getAgentName, agentStreams)
              if (!agentId || !agentStreams[agentId]) continue

              const msgId = agentStreams[agentId].msgId
              const fc = agentStreams[agentId].fullContent
              const todos = parseTodos(fc)
              const tc = agentStreams[agentId].toolCalls
              set(s => ({
                messages: s.messages.map(m => m.id === msgId ? {
                  ...m,
                  content: fc,
                  streamingContent: undefined,
                  isStreaming: false,
                  todos: todos.length > 0 ? todos : undefined,
                  toolCalls: tc.length > 0 ? tc : undefined,
                } : m),
              }))
            } else if (data.type === 'error') {
              const agentName = data.agentName
              const agentId = findAgentIdByName(agentName, getAgentName, agentStreams)
              if (!agentId || !agentStreams[agentId]) {
                const errMsgId = `msg-${Date.now()}-err`
                set(s => ({
                  messages: [...s.messages, {
                    id: errMsgId,
                    senderId: agentName,
                    senderName: agentName,
                    senderType: 'agent',
                    content: `错误: ${data.content}`,
                    isStreaming: false,
                    timestamp: new Date().toLocaleString('zh-CN'),
                  }],
                }))
                continue
              }

              const msgId = agentStreams[agentId].msgId
              const fc = agentStreams[agentId].fullContent + `\n\n错误: ${data.content}`
              set(s => ({
                messages: s.messages.map(m => m.id === msgId ? {
                  ...m,
                  content: fc,
                  streamingContent: undefined,
                  isStreaming: false,
                } : m),
              }))
            }
          } catch { /* ignore SSE parse errors */ }
        }
      }

      // 完成后，确保所有仍 streaming 的消息都标记完成
      set(s => ({
        messages: s.messages.map(m => {
          if (!m.isStreaming) return m
          const stream = Object.values(agentStreams).find(as => as.msgId === m.id)
          if (stream) {
            const todos = parseTodos(stream.fullContent)
            return {
              ...m,
              content: stream.fullContent,
              streamingContent: undefined,
              isStreaming: false,
              todos: todos.length > 0 ? todos : undefined,
              toolCalls: stream.toolCalls.length > 0 ? stream.toolCalls : undefined,
            }
          }
          return m
        }),
        isProcessing: false,
        processingAgentIds: [],
      }))

    } catch (err) {
      set(s => ({
        messages: [...s.messages, {
          id: `msg-${Date.now()}-err`,
          senderId: 'system',
          senderName: '系统',
          senderType: 'system',
          content: `连接失败: ${(err as Error).message}`,
          isStreaming: false,
          timestamp: new Date().toLocaleString('zh-CN'),
        }],
        isProcessing: false,
        processingAgentIds: [],
      }))
    }

    // 自动保存
    get().saveConversation(workspaceId)
  },

  stopStreaming: () => {
    set(s => ({
      isProcessing: false,
      processingAgentIds: [],
      messages: s.messages.map(m => m.isStreaming ? {
        ...m,
        content: m.streamingContent || m.content,
        streamingContent: undefined,
        isStreaming: false,
      } : m),
    }))
  },

  clearMessages: () => set({ messages: [], conversationId: null, conversationStatus: 'active' }),

  loadConversation: async (workspaceId: string) => {
    try {
      const res = await fetch(`/api/conversations?workspaceId=${workspaceId}`)
      const data = await res.json()
      const conversations: ConversationSummary[] = data.conversations || []
      // 找最新的 active 对话
      const activeConv = conversations.find((c: ConversationSummary) => c.status === 'active')
      if (activeConv) {
        const detailRes = await fetch(`/api/conversations/${activeConv.id}`)
        if (detailRes.ok) {
          const detail = await detailRes.json()
          set({
            messages: detail.conversation?.messages || [],
            conversationId: activeConv.id,
            conversationStatus: 'active',
          })
          return
        }
      }
      // 没有 active 对话，状态清空
      set({ messages: [], conversationId: null, conversationStatus: 'active' })
    } catch {
      set({ messages: [], conversationId: null, conversationStatus: 'active' })
    }
  },

  loadConversationById: async (id: string) => {
    try {
      const res = await fetch(`/api/conversations/${id}`)
      if (!res.ok) return
      const data = await res.json()
      set({
        messages: data.conversation?.messages || [],
        conversationId: id,
        conversationStatus: data.conversation?.status || 'active',
      })
    } catch { /* ignore */ }
  },

  saveConversation: async (workspaceId: string) => {
    const { conversationId, messages, conversationStatus } = get()
    if (!conversationId) return
    try {
      await fetch('/api/conversations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: conversationId,
          messages: messages.filter(m => !m.isStreaming),
          status: conversationStatus,
        }),
      })
    } catch { /* ignore save errors */ }
  },

  startNewConversation: async (workspaceId?: string) => {
    const { messages, conversationId } = get()
    // 先保存当前对话
    if (workspaceId && conversationId && messages.length > 0) {
      await get().saveConversation(workspaceId)
    }
    set({ messages: [], conversationId: null, conversationStatus: 'active' })
  },

  completeConversation: async (workspaceId: string, status: 'completed' | 'cancelled' | 'interrupted') => {
    // 停止流式
    get().stopStreaming()
    // 添加系统消息
    const statusText: Record<string, string> = {
      completed: '任务已完成',
      cancelled: '任务已取消',
      interrupted: '任务已中断',
    }
    const sysMsg: ChatMessage = {
      id: `msg-${Date.now()}-sys`,
      senderId: 'system',
      senderName: '系统',
      senderType: 'system',
      content: statusText[status],
      isStreaming: false,
      timestamp: new Date().toLocaleString('zh-CN'),
    }
    set(s => ({
      messages: [...s.messages, sysMsg],
      conversationStatus: status,
    }))
    // 保存
    await get().saveConversation(workspaceId)
    // 重置
    set({ messages: [], conversationId: null, conversationStatus: 'active', isProcessing: false, processingAgentIds: [] })
  },

  listConversations: async (workspaceId: string) => {
    try {
      const res = await fetch(`/api/conversations?workspaceId=${workspaceId}`)
      const data = await res.json()
      return (data.conversations || []) as ConversationSummary[]
    } catch {
      return []
    }
  },

  deleteConversation: async (id: string) => {
    try {
      await fetch(`/api/conversations/${id}`, { method: 'DELETE' })
      // 如果删除的是当前对话，清空
      if (get().conversationId === id) {
        set({ messages: [], conversationId: null, conversationStatus: 'active' })
      }
    } catch { /* ignore */ }
  },
}))

function findAgentIdByName(
  name: string,
  getAgentName: (id: string) => string,
  agentStreams: Record<string, { msgId: string; fullContent: string; toolCalls: any[] }>,
): string | null {
  for (const id of Object.keys(agentStreams)) {
    if (getAgentName(id) === name) return id
  }
  return null
}

function parseTodos(content: string): TodoItem[] {
  const todos: TodoItem[] = []
  const regex = /^- \[([ x~])\] (.+)$/gm
  let match
  while ((match = regex.exec(content)) !== null) {
    const status = match[1] === 'x' ? 'completed' : match[1] === '~' ? 'in_progress' : 'pending'
    todos.push({ id: `todo-${todos.length}`, content: match[2], status })
  }
  return todos
}

export function createMentionParser(
  orchestratorId: string,
  agents: { id: string; name: string }[],
) {
  return (text: string): MentionResult => {
    const mentionRegex = /@(\S+)/g
    const mentions: string[] = []
    let m
    while ((m = mentionRegex.exec(text)) !== null) {
      mentions.push(m[1])
    }

    if (mentions.includes('all')) {
      return { mentionedIds: [], mentionAll: true }
    }

    const mentionedIds = mentions
      .map(name => {
        const agent = agents.find(a => a.name === name || a.id === name)
        return agent?.id
      })
      .filter(Boolean) as string[]

    return { mentionedIds, mentionAll: false }
  }
}

export type { ConversationSummary }
