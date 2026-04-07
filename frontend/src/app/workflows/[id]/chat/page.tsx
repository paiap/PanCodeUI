'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams } from 'next/navigation'
import { Button, Input, Tag, Space, Avatar, Spin, Modal, Checkbox, message, Card, Progress, Tooltip, Popconfirm } from 'antd'
import {
  SendOutlined, ThunderboltOutlined, MenuFoldOutlined, MenuUnfoldOutlined,
  RobotOutlined, TeamOutlined, PlusOutlined, StopOutlined,
  CheckCircleOutlined, CloseCircleOutlined, PauseCircleOutlined,
  HistoryOutlined, DeleteOutlined, PlusCircleOutlined,
} from '@ant-design/icons'
import { useChatStore, createMentionParser } from '@/lib/stores/chat-store'
import type { ChatMessage, TodoItem } from '@/lib/types/chat'
import type { ConversationSummary } from '@/lib/stores/chat-store'
import MentionInput from '@/components/chat/MentionInput'

const senderColors: Record<string, string> = {
  user: '#6366f1',
  orchestrator: '#f59e0b',
  agent: '#06b6d4',
  system: '#555577',
}

interface Agent {
  id: string
  name: string
  description: string
  model: string
  tools: string[]
  skills: string[]
  status: 'active' | 'inactive'
  source: string
  version: string
  focusAreas: string[]
  approach: string
  output: string
  systemPrompt: string
  createdAt: string
}

interface WorkspaceConfig {
  id: string
  name: string
  path: string
  description: string
  orchestratorId: string
  agents: string[]
  status: 'active' | 'archived'
  createdAt: string
}

export default function WorkflowChatPage() {
  const params = useParams()
  const [input, setInput] = useState('')
  const [showSidebar, setShowSidebar] = useState(true)
  const [showHistory, setShowHistory] = useState(false)
  const [conversationHistory, setConversationHistory] = useState<ConversationSummary[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const {
    messages, isProcessing, processingAgentIds, conversationStatus,
    sendMessage, stopStreaming, updateMessage,
    completeConversation, startNewConversation, loadConversation,
    listConversations, loadConversationById, deleteConversation,
  } = useChatStore()

  const [workspace, setWorkspace] = useState<WorkspaceConfig | null>(null)
  const [orchestrator, setOrchestrator] = useState<Agent | null>(null)
  const [participatingAgents, setParticipatingAgents] = useState<Agent[]>([])
  const [loading, setLoading] = useState(true)
  const [addAgentModalOpen, setAddAgentModalOpen] = useState(false)
  const [allAgents, setAllAgents] = useState<Agent[]>([])
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>([])

  // 加载工作区和 Agent 数据
  useEffect(() => {
    const loadData = async () => {
      setLoading(true)
      try {
        const wsRes = await fetch('/api/data/workspaces')
        const wsData = await wsRes.json()
        const currentWorkspace = wsData.workspaces?.find((w: WorkspaceConfig) => w.id === params.id)
        if (currentWorkspace) setWorkspace(currentWorkspace)

        const agentsRes = await fetch('/api/data/agents')
        const agentsData = await agentsRes.json()
        const agentsList: Agent[] = agentsData.agents || []
        setAllAgents(agentsList)

        if (currentWorkspace?.orchestratorId) {
          const orch = agentsList.find(a => a.id === currentWorkspace.orchestratorId)
          if (orch) setOrchestrator(orch)
        }

        if (currentWorkspace?.agents) {
          const participants = agentsList.filter(a => currentWorkspace.agents.includes(a.id))
          setParticipatingAgents(participants)
        }

        // 加载最近对话
        if (currentWorkspace) {
          await loadConversation(currentWorkspace.id)
        }
      } catch (error) {
        console.error('Failed to load workspace data:', error)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [params.id]) // eslint-disable-line

  // 加载历史记录
  useEffect(() => {
    if (workspace && showHistory) {
      listConversations(workspace.id).then(setConversationHistory)
    }
  }, [workspace, showHistory]) // eslint-disable-line

  // 自动滚动
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const getAgentName = (id: string) => {
    const a = allAgents.find(ag => ag.id === id)
    return a?.name || id
  }

  const handleSend = async () => {
    if (!input.trim() || !workspace) return
    if (isProcessing) return

    const allWorkspaceAgentIds = [
      ...(workspace.orchestratorId ? [workspace.orchestratorId] : []),
      ...(workspace.agents || []),
    ]
    const agentNameList = [
      ...(orchestrator ? [{ id: orchestrator.id, name: orchestrator.name }] : []),
      ...participatingAgents.map(a => ({ id: a.id, name: a.name })),
    ]

    const parseMentions = createMentionParser(
      workspace.orchestratorId || '',
      agentNameList,
    )

    const msgContent = input
    setInput('')
    await sendMessage(msgContent, workspace.id, workspace.orchestratorId, allWorkspaceAgentIds, parseMentions, getAgentName)
  }

  const handleNewTask = async () => {
    if (!workspace) return
    await startNewConversation(workspace.id)
    message.success('已开始新需求')
    // 刷新历史
    listConversations(workspace.id).then(setConversationHistory)
  }

  const handleComplete = async () => {
    if (!workspace) return
    await completeConversation(workspace.id, 'completed')
    message.success('任务已完成')
    listConversations(workspace.id).then(setConversationHistory)
  }

  const handleCancel = async () => {
    if (!workspace) return
    await completeConversation(workspace.id, 'cancelled')
    message.info('任务已取消')
    listConversations(workspace.id).then(setConversationHistory)
  }

  const handleInterrupt = async () => {
    if (!workspace) return
    await completeConversation(workspace.id, 'interrupted')
    message.info('任务已中断')
    listConversations(workspace.id).then(setConversationHistory)
  }

  const handleLoadHistory = async (id: string) => {
    await loadConversationById(id)
    setShowHistory(false)
  }

  const handleDeleteConversation = async (id: string) => {
    await deleteConversation(id)
    listConversations(workspace!.id).then(setConversationHistory)
    message.success('已删除')
  }

  const handleAddAgents = async () => {
    if (selectedAgentIds.length === 0) {
      message.warning('请选择至少一个 Agent')
      return
    }
    try {
      const updatedAgents = [...(workspace?.agents || []), ...selectedAgentIds]
      await fetch('/api/data/workspaces', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: workspace?.id, agents: updatedAgents }),
      })
      const wsRes = await fetch('/api/data/workspaces')
      const wsData = await wsRes.json()
      const currentWs = wsData.workspaces?.find((w: WorkspaceConfig) => w.id === params.id)
      if (currentWs) setWorkspace(currentWs)
      const participants = allAgents.filter(a => updatedAgents.includes(a.id))
      setParticipatingAgents(participants)
      setAddAgentModalOpen(false)
      setSelectedAgentIds([])
      message.success('Agent 已添加')
    } catch {
      message.error('添加失败')
    }
  }

  const availableAgents = allAgents.filter(
    agent => !workspace?.agents?.includes(agent.id) && agent.id !== workspace?.orchestratorId,
  )

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 'calc(100vh - 7rem)' }}>
        <Spin size="large" />
      </div>
    )
  }

  const hasMessages = messages.length > 0

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 7rem)', gap: 0, animation: 'fade-in 0.3s ease forwards' }}>
      {/* 左侧：聊天区域 */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* 头部 */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12,
          paddingBottom: 12, marginBottom: 12, borderBottom: '1px solid var(--border-primary)',
        }}>
          <Avatar
            style={{
              background: orchestrator
                ? 'linear-gradient(135deg, #10b981, #06b6d4)'
                : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            }}
            icon={orchestrator ? <RobotOutlined /> : <ThunderboltOutlined />}
            size={40}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--text-primary)' }}>
              {workspace?.name || 'AI-Workflow 工作区'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
              {orchestrator && (
                <>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>指挥官:</span>
                  <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>
                    {orchestrator.name}
                  </span>
                  <Tag color="blue">{orchestrator.model}</Tag>
                </>
              )}
              {processingAgentIds.length > 0 && (
                <Tag color="processing" style={{ fontSize: 10 }}>
                  {processingAgentIds.length} 个 Agent 思考中...
                </Tag>
              )}
            </div>
          </div>
          {/* 头部右侧按钮 */}
          <Space size={4}>
            {!isProcessing && hasMessages && (
              <Button size="small" icon={<PlusCircleOutlined />} onClick={handleNewTask}>
                新需求
              </Button>
            )}
            {hasMessages && (
              <Button size="small" type={showHistory ? 'primary' : 'default'} icon={<HistoryOutlined />}
                onClick={() => setShowHistory(!showHistory)}
              >
                历史
              </Button>
            )}
          </Space>
        </div>

        {/* 消息流 */}
        <div style={{ flex: 1, overflowY: 'auto', paddingRight: 8, marginBottom: 12 }}>
          <Space direction="vertical" style={{ width: '100%' }} size={12}>
            {messages.length === 0 && (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', marginTop: 80 }}>
                <ThunderboltOutlined style={{ fontSize: 32, marginBottom: 12 }} />
                <div style={{ fontSize: 13 }}>输入需求开始对话，使用 @agent 定向回复，@all 全员回复</div>
              </div>
            )}
            {messages.map((msg) => (
              <MessageBubble key={msg.id} msg={msg} />
            ))}
            <div ref={messagesEndRef} />
          </Space>
        </div>

        {/* 输入框 + 操作按钮 */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <MentionInput
            value={input}
            onChange={setInput}
            onPressEnter={handleSend}
            disabled={isProcessing}
            orchestrator={orchestrator ? { id: orchestrator.id, name: orchestrator.name, description: orchestrator.description } : null}
            agents={participatingAgents.map(a => ({ id: a.id, name: a.name, description: a.description }))}
          />

          {/* 动态按钮组 */}
          {isProcessing ? (
            <Space size={4}>
              <Button danger icon={<StopOutlined />} onClick={stopStreaming} size="middle">
                停止
              </Button>
              <Button
                icon={<CheckCircleOutlined />}
                onClick={handleComplete}
                style={{ background: '#10b981', borderColor: '#10b981', color: 'white' }}
                size="middle"
              >
                完成
              </Button>
              <Button icon={<CloseCircleOutlined />} onClick={handleCancel} danger size="middle">
                取消
              </Button>
            </Space>
          ) : (
            <Button type="primary" icon={<SendOutlined />} onClick={handleSend}
              style={{ boxShadow: '0 0 10px rgba(99,102,241,0.25)' }}
            >
              发送
            </Button>
          )}
        </div>
      </div>

      {/* 右侧面板 */}
      {showSidebar ? (
        <div style={{
          width: 280, borderLeft: '1px solid var(--border-primary)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden', flexShrink: 0,
        }}>
          <div style={{ padding: 16, borderBottom: '1px solid var(--border-primary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>工作流团队</span>
              <Button type="text" size="small" icon={<MenuFoldOutlined />}
                onClick={() => setShowSidebar(false)}
                style={{ color: 'var(--text-muted)' }}
              />
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
            {/* 历史记录面板 */}
            {showHistory && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <HistoryOutlined style={{ color: '#6366f1' }} />
                  聊天历史 ({conversationHistory.length})
                </div>
                <div style={{ maxHeight: 240, overflowY: 'auto' }}>
                  {conversationHistory.length === 0 ? (
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12, padding: 16 }}>
                      暂无历史记录
                    </div>
                  ) : (
                    conversationHistory.map(conv => (
                      <div
                        key={conv.id}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 6,
                          padding: '6px 8px', borderRadius: 6, cursor: 'pointer',
                          background: conv.id === useChatStore.getState().conversationId ? 'rgba(99,102,241,0.1)' : 'transparent',
                          marginBottom: 2, transition: 'background 0.1s',
                        }}
                        onClick={() => handleLoadHistory(conv.id)}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)' }}
                        onMouseLeave={e => {
                          (e.currentTarget as HTMLElement).style.background = conv.id === useChatStore.getState().conversationId ? 'rgba(99,102,241,0.1)' : 'transparent'
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {conv.title}
                          </div>
                          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                            {new Date(conv.updatedAt).toLocaleString('zh-CN')}
                          </div>
                        </div>
                        <StatusTag status={conv.status} />
                        <Popconfirm title="确定删除？" onConfirm={(e) => { e?.stopPropagation(); handleDeleteConversation(conv.id) }}>
                          <Button type="text" size="small" icon={<DeleteOutlined />}
                            onClick={(e) => e.stopPropagation()}
                            style={{ color: 'var(--text-muted)', fontSize: 10 }}
                          />
                        </Popconfirm>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 指挥官卡片 */}
            {orchestrator && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <ThunderboltOutlined style={{ color: '#f59e0b' }} />
                  指挥官
                </div>
                <AgentCard agent={orchestrator} type="orchestrator" />
              </div>
            )}

            {/* 参与 Agent */}
            {participatingAgents.length > 0 && (
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <TeamOutlined style={{ color: '#8b5cf6' }} />
                  参与 Agent ({participatingAgents.length})
                </div>
                <Space direction="vertical" style={{ width: '100%' }} size={8}>
                  {participatingAgents.map(agent => (
                    <AgentCard key={agent.id} agent={agent} type="agent"
                      isActive={processingAgentIds.includes(agent.id)}
                    />
                  ))}
                </Space>
              </div>
            )}

            <Button
              type="dashed"
              icon={<PlusOutlined />}
              onClick={() => setAddAgentModalOpen(true)}
              style={{ width: '100%', marginTop: 12 }}
            >
              添加 Agent
            </Button>
          </div>
        </div>
      ) : (
        <Button type="text" size="small" icon={<MenuUnfoldOutlined />}
          onClick={() => setShowSidebar(true)}
          style={{ borderLeft: '1px solid var(--border-primary)', color: 'var(--text-muted)', width: 32 }}
        />
      )}

      {/* 添加 Agent Modal */}
      <Modal
        title="添加 Agent 到工作流"
        open={addAgentModalOpen}
        onCancel={() => { setAddAgentModalOpen(false); setSelectedAgentIds([]) }}
        onOk={handleAddAgents}
        width={600}
      >
        <div style={{ maxHeight: 400, overflowY: 'auto' }}>
          {availableAgents.length > 0 ? (
            <Space direction="vertical" style={{ width: '100%' }} size={8}>
              {availableAgents.map(agent => (
                <Card
                  key={agent.id}
                  size="small"
                  style={{ cursor: 'pointer' }}
                  styles={{ body: { padding: 12 } }}
                  onClick={() => {
                    setSelectedAgentIds(prev =>
                      prev.includes(agent.id) ? prev.filter(id => id !== agent.id) : [...prev, agent.id],
                    )
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Checkbox checked={selectedAgentIds.includes(agent.id)} />
                    <Avatar size={36} style={{ background: 'linear-gradient(135deg, #8b5cf6, #ec4899)', fontSize: 14 }}>
                      {agent.name[0]}
                    </Avatar>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>{agent.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{agent.description}</div>
                    </div>
                  </div>
                </Card>
              ))}
            </Space>
          ) : (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>没有可用的 Agent</div>
          )}
        </div>
      </Modal>
    </div>
  )
}

// 状态标签
function StatusTag({ status }: { status: string }) {
  const config: Record<string, { color: string; text: string }> = {
    active: { color: 'blue', text: '进行中' },
    completed: { color: 'green', text: '已完成' },
    cancelled: { color: 'red', text: '已取消' },
    interrupted: { color: 'orange', text: '已中断' },
  }
  const c = config[status] || config.active
  return <Tag color={c.color} style={{ fontSize: 10, lineHeight: '16px', padding: '0 4px' }}>{c.text}</Tag>
}

// Agent 卡片组件
function AgentCard({ agent, type, isActive }: { agent: Agent; type: 'orchestrator' | 'agent'; isActive?: boolean }) {
  const bg = type === 'orchestrator'
    ? 'linear-gradient(135deg, rgba(16,185,129,0.1), rgba(6,182,212,0.1))'
    : 'var(--bg-card)'
  const border = type === 'orchestrator' ? '1px solid var(--accent-primary)' : '1px solid var(--border-primary)'
  return (
    <Card
      size="small"
      style={{
        background: bg,
        border: isActive ? '2px solid #6366f1' : border,
        transition: 'border-color 0.3s',
      }}
      styles={{ body: { padding: type === 'orchestrator' ? 12 : 10 } }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Avatar
          size={type === 'orchestrator' ? 36 : 32}
          style={{
            background: type === 'orchestrator'
              ? 'linear-gradient(135deg, #10b981, #06b6d4)'
              : 'linear-gradient(135deg, #8b5cf6, #ec4899)',
            fontSize: type === 'orchestrator' ? 14 : 12,
          }}
        >
          {agent.name[0]}
        </Avatar>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: type === 'orchestrator' ? 13 : 12, color: 'var(--text-primary)' }}>
            {agent.name}
            {isActive && <span style={{ color: '#6366f1', marginLeft: 6, fontSize: 10 }}>● 思考中</span>}
          </div>
          <div style={{ fontSize: type === 'orchestrator' ? 11 : 10, color: 'var(--text-muted)', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {agent.description}
          </div>
        </div>
      </div>
    </Card>
  )
}

// 消息气泡
function MessageBubble({ msg }: { msg: ChatMessage }) {
  const color = senderColors[msg.senderType] || '#555577'
  const displayContent = msg.streamingContent || msg.content
  const showTodos = msg.todos && msg.todos.length > 0
  const isOrchestrator = msg.senderType === 'orchestrator'
  const isPlan = isOrchestrator && displayContent.startsWith('📋 **任务规划**')

  return (
    <div style={{ display: 'flex', gap: 10, animation: 'fade-in 0.3s ease forwards' }}>
      <Avatar size={28} style={{ background: `${color}20`, color, fontSize: 12, flexShrink: 0 }}>
        {msg.senderName[0]}
      </Avatar>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color }}>{msg.senderName}</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{msg.timestamp}</span>
          {msg.isStreaming && (
            <span style={{ fontSize: 10, color: '#6366f1' }}>● 输出中...</span>
          )}
          {isOrchestrator && (
            <Tag color="gold" style={{ fontSize: 10 }}>指挥官</Tag>
          )}
          {msg.senderType === 'system' && (
            <Tag color="default" style={{ fontSize: 10 }}>系统</Tag>
          )}
        </div>
        <div style={{
          fontSize: 13, padding: '10px 14px', borderRadius: 12, borderTopLeftRadius: 2,
          background: isPlan ? 'linear-gradient(135deg, rgba(245,158,11,0.08), rgba(99,102,241,0.08))'
            : isOrchestrator ? 'linear-gradient(135deg, rgba(245,158,11,0.06), rgba(16,185,129,0.06))'
            : 'var(--bg-card)',
          border: isPlan ? '1px solid rgba(245,158,11,0.3)'
            : isOrchestrator ? '1px solid rgba(245,158,11,0.2)'
            : '1px solid var(--border-primary)',
          color: 'var(--text-primary)', whiteSpace: 'pre-wrap', lineHeight: 1.6,
        }}>
          {displayContent}
          {msg.isStreaming && <span className="blinking-cursor">▌</span>}
        </div>

        {/* 工具调用展示 */}
        {msg.toolCalls && msg.toolCalls.length > 0 && (
          <div style={{ marginTop: 4 }}>
            {msg.toolCalls.map((tc, i) => (
              <Tag key={i} color={tc.status === 'completed' ? 'green' : 'blue'} style={{ fontSize: 10, marginBottom: 2 }}>
                {tc.status === 'completed' ? '✓' : '⟳'} {tc.toolName}
              </Tag>
            ))}
          </div>
        )}

        {/* TODO 进度 */}
        {showTodos && <TodoProgress todos={msg.todos!} />}
      </div>
    </div>
  )
}

// TODO 进度条
function TodoProgress({ todos }: { todos: TodoItem[] }) {
  const completed = todos.filter(t => t.status === 'completed').length
  const percent = Math.round((completed / todos.length) * 100)

  return (
    <Card
      size="small"
      style={{
        marginTop: 8,
        background: 'var(--bg-hover)',
        border: '1px solid var(--border-primary)',
      }}
      styles={{ body: { padding: 10 } }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
          任务进度 ({completed}/{todos.length})
        </span>
        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{percent}%</span>
      </div>
      <Progress
        percent={percent}
        showInfo={false}
        size="small"
        strokeColor={percent === 100 ? '#10b981' : '#6366f1'}
        style={{ marginBottom: 8 }}
      />
      {todos.map(todo => (
        <div key={todo.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
          <span style={{ fontSize: 12 }}>
            {todo.status === 'completed' ? '✅' : todo.status === 'in_progress' ? '🔄' : '⬜'}
          </span>
          <span style={{
            fontSize: 12,
            color: todo.status === 'completed' ? 'var(--text-muted)' : 'var(--text-primary)',
            textDecoration: todo.status === 'completed' ? 'line-through' : 'none',
          }}>
            {todo.content}
          </span>
        </div>
      ))}
    </Card>
  )
}
