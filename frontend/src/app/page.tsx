'use client'

import { useAppStore } from '@/lib/stores'
import Link from 'next/link'
import { Card, Row, Col, Statistic, Tag, Button, Space } from 'antd'
import {
  RobotOutlined, ThunderboltOutlined, ApartmentOutlined, BookOutlined,
  PlusOutlined, RightOutlined, DashboardOutlined, ShopOutlined,
} from '@ant-design/icons'

const statCards = [
  { label: '活跃 Agent', key: 'agents', icon: <RobotOutlined />, color: '#6366f1', href: '/agents' },
  { label: 'Skills 总数', key: 'skills', icon: <ThunderboltOutlined />, color: '#06b6d4', href: '/skills' },
  { label: '工作区', key: 'workspaces', icon: <ApartmentOutlined />, color: '#10b981', href: '/workspaces' },
  { label: '知识库文档', key: 'knowledge', icon: <BookOutlined />, color: '#f59e0b', href: '/knowledge' },
]

export default function Dashboard() {
  const { agents, skills } = useAppStore()

  const counts: Record<string, number> = {
    agents: agents.filter(a => a.status === 'active').length,
    skills: skills.length,
    workspaces: 0,
    knowledge: 0,
  }

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards' }}>
      {/* 标题 */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>控制台</h1>
        <p style={{ fontSize: 13, marginTop: 4, color: 'var(--text-secondary)' }}>Agent 应用平台全局概览</p>
      </div>

      {/* 统计卡片 */}
      <Row gutter={16} style={{ marginBottom: 32 }}>
        {statCards.map((card) => (
          <Col key={card.key} span={6}>
            <Link href={card.href}>
              <Card
                hoverable
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-primary)',
                  backdropFilter: 'blur(16px)',
                }}
                styles={{ body: { padding: 20 } }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div style={{ fontSize: 28, color: card.color }}>{card.icon}</div>
                  <Tag style={{ background: `${card.color}15`, color: card.color, border: 'none', fontSize: 10, cursor: 'pointer' }}>
                    查看 <RightOutlined style={{ fontSize: 9 }} />
                  </Tag>
                </div>
                <Statistic
                  value={counts[card.key]}
                  valueStyle={{ color: card.color, fontSize: 30, fontWeight: 700 }}
                />
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{card.label}</div>
              </Card>
            </Link>
          </Col>
        ))}
      </Row>

      <Row gutter={24}>
        {/* 最近 Agent */}
        <Col span={12}>
          <Card
            title={<span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>最近 Agent</span>}
            extra={<Link href="/agents"><Button type="link" size="small">查看全部</Button></Link>}
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', backdropFilter: 'blur(16px)' }}
            styles={{ header: { borderBottom: '1px solid var(--border-primary)' } }}
          >
            <Space direction="vertical" style={{ width: '100%' }} size={8}>
              {agents.slice(0, 4).map((agent) => (
                <div key={agent.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px',
                  borderRadius: 10, background: 'var(--bg-hover)',
                }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 10,
                    background: agent.status === 'active'
                      ? 'linear-gradient(135deg, #6366f1, #8b5cf6)'
                      : 'rgba(85,85,119,0.3)',
                    color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, fontWeight: 700, flexShrink: 0,
                  }}>
                    {agent.name[0]}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{agent.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{agent.description}</div>
                  </div>
                  <Tag color={agent.status === 'active' ? 'green' : 'default'} style={{ fontSize: 10, margin: 0 }}>
                    {agent.status === 'active' ? '活跃' : '停用'}
                  </Tag>
                </div>
              ))}
            </Space>
          </Card>
        </Col>

        {/* 快速启动 */}
        <Col span={12}>
          <Card
            title={<span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>快速启动</span>}
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', backdropFilter: 'blur(16px)' }}
            styles={{ header: { borderBottom: '1px solid var(--border-primary)' } }}
          >
            <Row gutter={[12, 12]}>
              {[
                { label: '创建 Agent', href: '/agents/create', icon: <RobotOutlined />, desc: '新建一个 AI Agent', color: '#6366f1' },
                { label: '创建 Skill', href: '/skills/create', icon: <ThunderboltOutlined />, desc: '添加新的 Skill 能力', color: '#06b6d4' },
                { label: '开始 Workflow', href: '/workspaces', icon: <ApartmentOutlined />, desc: '启动群聊工作流', color: '#10b981' },
                { label: '浏览市场', href: '/market', icon: <ShopOutlined />, desc: '发现更多 Agent', color: '#f59e0b' },
              ].map((item) => (
                <Col key={item.href} span={12}>
                  <Link href={item.href}>
                    <Card
                      hoverable
                      size="small"
                      style={{
                        background: 'var(--bg-hover)',
                        border: '1px solid var(--border-primary)',
                        height: '100%',
                      }}
                    >
                      <div style={{ fontSize: 22, color: item.color, marginBottom: 8 }}>{item.icon}</div>
                      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', marginBottom: 4 }}>{item.label}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.desc}</div>
                    </Card>
                  </Link>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>
      </Row>
    </div>
  )
}
