'use client'

import { useAppStore } from '@/lib/stores'
import { useParams } from 'next/navigation'
import { useState, useRef, useEffect, useCallback } from 'react'
import { Input, Button, Empty, Avatar, Spin, message } from 'antd'
import { SendOutlined, RobotOutlined, ArrowLeftOutlined, StopOutlined, HistoryOutlined, DeleteOutlined, PlusCircleOutlined } from '@ant-design/icons'
import Link from 'next/link'

interface ChatMsg {
  role: 'user' | 'agent'
  content: string
  isStreaming?: boolean
}

interface ConversationItem {
  id: string
  agentId: string
  title: string
  messages: ChatMsg[]
  createdAt: string
  updatedAt: string
}

const STORAGE_PREFIX = 'agent-chat-'

function loadConversations(agentId: string): ConversationItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + agentId)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

function saveConversations(agentId: string, items: ConversationItem[]) {
  try {
    // 只保留最近 20 条
    localStorage.setItem(STORAGE_PREFIX + agentId, JSON.stringify(items.slice(0, 20)))
  } catch { /* storage full */ }
}

export default function AgentChatPage() {
  const params = useParams()
  const { agents } = useAppStore()
  const agent = agents.find((a) => a.id === params.id)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [historyList, setHistoryList] = useState<ConversationItem[]>([])
  const abortRef = useRef<AbortController | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // 自动滚动
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // 加载最近对话
  useEffect(() => {
    if (!agent) return
    const convs = loadConversations(agent.id)
    if (convs.length > 0 && convs[0].messages.length > 0) {
      setMessages(convs[0].messages.map(m => ({ ...m, isStreaming: false })))
      setConversationId(convs[0].id)
    }
    setHistoryList(convs)
  }, [agent?.id]) // eslint-disable-line

  // 保存当前对话到 localStorage
  const persistMessages = useCallback((msgs: ChatMsg[], convId: string | null) => {
    if (!agent || msgs.length === 0) return
    const convs = loadConversations(agent.id)
    const nonStreamingMsgs = msgs.filter(m => !m.isStreaming)
    if (nonStreamingMsgs.length === 0) return

    const title = nonStreamingMsgs[0]?.content?.slice(0, 30) || '新对话'

    if (convId) {
      const idx = convs.findIndex(c => c.id === convId)
      if (idx >= 0) {
        convs[idx] = { ...convs[idx], messages: nonStreamingMsgs, title, updatedAt: new Date().toISOString() }
      } else {
        convs.unshift({ id: convId, agentId: agent.id, title, messages: nonStreamingMsgs, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
      }
    } else {
      const newId = `agent-conv-${Date.now()}`
      setConversationId(newId)
      convs.unshift({ id: newId, agentId: agent.id, title, messages: nonStreamingMsgs, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    }

    saveConversations(agent.id, convs)
    setHistoryList(loadConversations(agent.id))
  }, [agent]) // eslint-disable-line

  // 消息变化时自动保存（非 streaming 状态）
  useEffect(() => {
    if (!isStreaming && messages.length > 0 && messages.every(m => !m.isStreaming)) {
      persistMessages(messages, conversationId)
    }
  }, [messages, isStreaming, conversationId, persistMessages])

  if (!agent) {
    return <Empty description="Agent 不存在" style={{ marginTop: 80 }} />
  }

  const handleSend = async () => {
    if (!input.trim() || isStreaming) return
    const userMsg = input
    setInput('')

    const newHistory = [...messages, { role: 'user' as const, content: userMsg }]
    setMessages(newHistory)

    const agentMsgIndex = newHistory.length
    setMessages([...newHistory, { role: 'agent', content: '', isStreaming: true }])
    setIsStreaming(true)

    try {
      const abort = new AbortController()
      abortRef.current = abort

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: 'single-agent',
          userMessage: userMsg,
          mentionedAgentIds: [agent.id],
          mentionAll: false,
          agentId: agent.id,
          messages: newHistory.map(m => ({
            role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
            content: m.content,
          })),
        }),
        signal: abort.signal,
      })

      if (!response.ok) {
        let errorMsg = response.statusText
        try { const d = await response.json(); errorMsg = d.error || errorMsg } catch { /* */ }
        setMessages(prev => prev.map((m, i) => i === agentMsgIndex
          ? { role: 'agent', content: `请求失败: ${errorMsg}` }
          : m))
        setIsStreaming(false)
        return
      }

      const reader = response.body?.getReader()
      if (!reader) throw new Error('无法读取响应流')

      const decoder = new TextDecoder()
      let buffer = ''
      let fullContent = ''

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
            if (data.type === 'text') {
              fullContent += data.content
              const fc = fullContent
              setMessages(prev => prev.map((m, i) => i === agentMsgIndex
                ? { role: 'agent', content: fc, isStreaming: true }
                : m))
            }
          } catch { /* ignore parse errors */ }
        }
      }

      setMessages(prev => prev.map((m, i) => i === agentMsgIndex
        ? { role: 'agent', content: fullContent, isStreaming: false }
        : m))
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setMessages(prev => prev.map((m, i) => i === agentMsgIndex
          ? { role: 'agent', content: `连接失败: ${(err as Error).message}` }
          : m))
      }
    }
    setIsStreaming(false)
    abortRef.current = null
  }

  const handleStop = () => {
    abortRef.current?.abort()
    setIsStreaming(false)
    setMessages(prev => prev.map(m => m.isStreaming ? { ...m, isStreaming: false } : m))
  }

  const handleNewConversation = () => {
    setMessages([])
    setConversationId(null)
    message.success('已开始新对话')
  }

  const handleLoadConversation = (conv: ConversationItem) => {
    setMessages(conv.messages.map(m => ({ ...m, isStreaming: false })))
    setConversationId(conv.id)
    setShowHistory(false)
  }

  const handleDeleteConversation = (id: string) => {
    if (!agent) return
    const convs = loadConversations(agent.id).filter(c => c.id !== id)
    saveConversations(agent.id, convs)
    setHistoryList(convs)
    if (conversationId === id) {
      setMessages([])
      setConversationId(null)
    }
    message.success('已删除')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 7rem)', animation: 'fade-in 0.3s ease forwards' }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        paddingBottom: 12, marginBottom: 12, borderBottom: '1px solid var(--border-primary)',
      }}>
        <Link href="/agents">
          <Button type="text" icon={<ArrowLeftOutlined />} size="small" style={{ color: 'var(--text-secondary)' }} />
        </Link>
        <Avatar style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', flexShrink: 0 }} icon={<RobotOutlined />} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>{agent.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{agent.model}</div>
        </div>
        {isStreaming && <Spin size="small" />}
        {!isStreaming && messages.length > 0 && (
          <Button size="small" icon={<PlusCircleOutlined />} onClick={handleNewConversation}>新对话</Button>
        )}
        <Button size="small" type={showHistory ? 'primary' : 'default'} icon={<HistoryOutlined />}
          onClick={() => setShowHistory(!showHistory)}
        >
          历史
        </Button>
      </div>

      {/* 历史面板 */}
      {showHistory && (
        <div style={{
          marginBottom: 12, maxHeight: 200, overflowY: 'auto',
          padding: 8, background: 'var(--bg-hover)', borderRadius: 8,
          border: '1px solid var(--border-primary)',
        }}>
          {historyList.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12, padding: 16 }}>暂无历史</div>
          ) : (
            historyList.map(conv => (
              <div key={conv.id} style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px',
                borderRadius: 6, cursor: 'pointer', marginBottom: 2,
                background: conv.id === conversationId ? 'rgba(99,102,241,0.1)' : 'transparent',
              }}
                onClick={() => handleLoadConversation(conv)}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {conv.title}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {new Date(conv.updatedAt).toLocaleString('zh-CN')} · {conv.messages.length} 条消息
                  </div>
                </div>
                <Button type="text" size="small" danger icon={<DeleteOutlined />}
                  onClick={(e) => { e.stopPropagation(); handleDeleteConversation(conv.id) }}
                />
              </div>
            ))
          )}
        </div>
      )}

      {/* 消息区域 */}
      <div style={{ flex: 1, overflowY: 'auto', paddingRight: 8, marginBottom: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {messages.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', marginTop: 60 }}>
              <RobotOutlined style={{ fontSize: 28, marginBottom: 8 }} />
              <div style={{ fontSize: 13 }}>与 {agent.name} 开始对话</div>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
              <div style={{
                maxWidth: '70%', padding: '10px 14px', borderRadius: 12,
                fontSize: 13, whiteSpace: 'pre-wrap', lineHeight: 1.6,
                background: msg.role === 'user'
                  ? 'linear-gradient(135deg, #6366f1, #8b5cf6)'
                  : 'var(--bg-card)',
                color: msg.role === 'user' ? 'white' : 'var(--text-primary)',
                border: msg.role !== 'user' ? '1px solid var(--border-primary)' : 'none',
              }}>
                {msg.role === 'agent' && (
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#6366f1', marginBottom: 4 }}>{agent.name}</div>
                )}
                {msg.content}
                {msg.isStreaming && <span className="blinking-cursor">▌</span>}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* 输入框 */}
      <div style={{ display: 'flex', gap: 8 }}>
        <Input
          placeholder={`与 ${agent.name} 对话...`}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onPressEnter={handleSend}
          disabled={isStreaming}
          style={{ flex: 1 }}
        />
        {isStreaming ? (
          <Button danger icon={<StopOutlined />} onClick={handleStop}>停止</Button>
        ) : (
          <Button type="primary" icon={<SendOutlined />} onClick={handleSend}
            style={{ boxShadow: '0 0 10px rgba(99,102,241,0.25)' }}
          >
            发送
          </Button>
        )}
      </div>
    </div>
  )
}
