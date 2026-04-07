'use client'

import { useAppStore, Agent } from '@/lib/stores'
import Link from 'next/link'
import { useState } from 'react'
import {
  Card, Button, Input, Tag, Row, Col, Space, Popconfirm, Empty, Statistic,
} from 'antd'
import {
  PlusOutlined, SearchOutlined, RobotOutlined, DeleteOutlined,
  MessageOutlined, EyeOutlined, ThunderboltOutlined, PauseCircleOutlined,
} from '@ant-design/icons'

const statusConfig = {
  active: { label: '活跃', color: '#10b981' },
  inactive: { label: '停用', color: '#555577' },
}

const avatarGradients = [
  'linear-gradient(135deg, #6366f1, #8b5cf6)',
  'linear-gradient(135deg, #06b6d4, #6366f1)',
  'linear-gradient(135deg, #8b5cf6, #ec4899)',
  'linear-gradient(135deg, #10b981, #06b6d4)',
  'linear-gradient(135deg, #f59e0b, #ef4444)',
  'linear-gradient(135deg, #3b82f6, #8b5cf6)',
]

export default function AgentsPage() {
  const { agents, deleteAgent } = useAppStore()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')

  const activeCount = agents.filter((a) => a.status === 'active').length
  const inactiveCount = agents.filter((a) => a.status === 'inactive').length

  const filtered = agents.filter((a) => {
    const matchSearch = a.name.includes(search) || a.description.includes(search)
    const matchStatus = statusFilter === 'all' || a.status === statusFilter
    return matchSearch && matchStatus
  })

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards' }}>
      {/* 页头 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
            Agent 管理
          </h1>
          <p style={{ fontSize: 13, marginTop: 4, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
            创建和管理你的 AI 智能体团队
          </p>
        </div>
        <Link href="/agents/create">
          <Button type="primary" icon={<PlusOutlined />} style={{ boxShadow: '0 0 15px rgba(99,102,241,0.3)' }}>
            创建 Agent
          </Button>
        </Link>
      </div>

      {/* 统计卡片 */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={8}>
          <Card size="small" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)' }}>
            <Statistic title="全部 Agent" value={agents.length} prefix={<RobotOutlined />}
              valueStyle={{ color: '#6366f1', fontSize: 28 }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)' }}>
            <Statistic title="活跃" value={activeCount} prefix={<ThunderboltOutlined />}
              valueStyle={{ color: '#10b981', fontSize: 28 }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)' }}>
            <Statistic title="停用" value={inactiveCount} prefix={<PauseCircleOutlined />}
              valueStyle={{ color: '#555577', fontSize: 28 }}
            />
          </Card>
        </Col>
      </Row>

      {/* 搜索和筛选 */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 20 }}>
        <Input
          placeholder="搜索 Agent 名称或描述..."
          prefix={<SearchOutlined style={{ color: '#555577' }} />}
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 320 }}
        />
        <Space>
          {(['all', 'active', 'inactive'] as const).map((s) => {
            const count = s === 'all' ? agents.length : s === 'active' ? activeCount : inactiveCount
            return (
              <Button
                key={s}
                size="small"
                type={statusFilter === s ? 'primary' : 'default'}
                ghost={statusFilter !== s}
                onClick={() => setStatusFilter(s)}
              >
                {s === 'all' ? '全部' : s === 'active' ? '活跃' : '停用'}
                <span style={{ opacity: 0.6, marginLeft: 4 }}>{count}</span>
              </Button>
            )
          })}
        </Space>
      </div>

      {/* Agent 卡片网格 */}
      {filtered.length > 0 ? (
        <Row gutter={[16, 16]}>
          {filtered.map((agent, idx) => (
            <Col key={agent.id} xs={24} md={12} xl={8}>
              <AgentCard agent={agent} index={idx} onDelete={() => deleteAgent(agent.id)} />
            </Col>
          ))}
        </Row>
      ) : (
        <Empty description="没有找到匹配的 Agent" style={{ marginTop: 60 }} />
      )}
    </div>
  )
}

function AgentCard({ agent, index, onDelete }: { agent: Agent; index: number; onDelete: () => void }) {
  const gradient = avatarGradients[index % avatarGradients.length]
  const status = statusConfig[agent.status]

  return (
    <Card
      hoverable
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-primary)',
        backdropFilter: 'blur(16px)',
      }}
      styles={{ body: { padding: 20 } }}
    >
      {/* 头部：头像 + 名称 + 状态 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <div
          style={{
            width: 44, height: 44, borderRadius: 12,
            background: gradient, color: 'white',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 16, fontWeight: 700, flexShrink: 0,
            boxShadow: '0 0 12px rgba(99,102,241,0.2)',
          }}
        >
          {agent.name[0]}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 14 }}>
              {agent.name}
            </span>
            <Tag
              color={status.color}
              style={{ margin: 0, fontSize: 10, lineHeight: '18px', padding: '0 6px' }}
            >
              {agent.status === 'active' && '● '}
              {status.label}
            </Tag>
          </div>
        </div>
      </div>

      {/* 描述 */}
      <p style={{ color: 'var(--text-secondary)', fontSize: 12, lineHeight: 1.6, margin: '0 0 12px', minHeight: 38 }}>
        {agent.description}
      </p>

      {/* 元信息 */}
      <Space size={6} style={{ marginBottom: 16 }}>
        <Tag style={{ background: 'rgba(6,182,212,0.1)', color: '#06b6d4', border: 'none', fontSize: 11 }}>
          {agent.model}
        </Tag>
        <Tag style={{ background: 'rgba(139,92,246,0.1)', color: '#8b5cf6', border: 'none', fontSize: 11 }}>
          {agent.skills.length} Skills
        </Tag>
      </Space>

      {/* 操作按钮 */}
      <div style={{ borderTop: '1px solid var(--border-primary)', paddingTop: 12, display: 'flex', gap: 8 }}>
        <Link href={`/agents/${agent.id}`} style={{ flex: 1 }}>
          <Button size="small" icon={<EyeOutlined />} block>详情</Button>
        </Link>
        <Link href={`/agents/${agent.id}/chat`} style={{ flex: 1 }}>
          <Button size="small" type="primary" icon={<MessageOutlined />} block
            style={{ boxShadow: '0 0 10px rgba(99,102,241,0.25)' }}
          >
            对话
          </Button>
        </Link>
        <Popconfirm title="确定删除该 Agent？" onConfirm={onDelete} okText="删除" cancelText="取消">
          <Button size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      </div>
    </Card>
  )
}
