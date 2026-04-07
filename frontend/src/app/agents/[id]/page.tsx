'use client'

import { useState } from 'react'
import { useAppStore } from '@/lib/stores'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Card, Tag, Button, Space, Empty, Descriptions, Collapse, Input, message } from 'antd'
import { ArrowLeftOutlined, MessageOutlined, ToolOutlined, ThunderboltOutlined, AppstoreOutlined, FileTextOutlined, EditOutlined, SaveOutlined } from '@ant-design/icons'

export default function AgentDetailPage() {
  const params = useParams()
  const { agents, skills, updateAgent } = useAppStore()
  const agent = agents.find((a) => a.id === params.id)

  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editSystemPrompt, setEditSystemPrompt] = useState('')
  const [editApproach, setEditApproach] = useState('')
  const [editOutput, setEditOutput] = useState('')

  if (!agent) {
    return <Empty description="Agent 不存在" style={{ marginTop: 80 }} />
  }

  const agentSkills = skills.filter((s) => agent.skills.includes(s.id))

  const handleEdit = () => {
    setEditSystemPrompt(agent.systemPrompt)
    setEditApproach(agent.approach)
    setEditOutput(agent.output)
    setEditing(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateAgent(agent.id, { systemPrompt: editSystemPrompt, approach: editApproach, output: editOutput })
      message.success('保存成功')
      setEditing(false)
    } catch {
      message.error('保存失败')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setEditing(false)
  }

  const sectionStyle = {
    background: 'var(--bg-hover)', border: '1px solid var(--border-primary)',
    borderRadius: 8, padding: 16,
  }

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards', maxWidth: 720, margin: '0 auto' }}>
      <Link href="/agents">
        <Button type="text" icon={<ArrowLeftOutlined />} style={{ color: 'var(--text-secondary)', marginBottom: 12 }}>
          返回列表
        </Button>
      </Link>

      {/* Agent 头部信息 */}
      <Card
        style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', marginBottom: 20 }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 16 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 14,
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', color: 'white',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, fontWeight: 700, flexShrink: 0,
            boxShadow: '0 0 20px rgba(99,102,241,0.25)',
          }}>
            {agent.name[0]}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>{agent.name}</h1>
              <Tag color={agent.status === 'active' ? 'green' : 'default'}>
                {agent.status === 'active' ? '活跃' : '停用'}
              </Tag>
              <Tag style={{ background: 'rgba(99,102,241,0.1)', color: '#6366f1', border: 'none', fontSize: 10 }}>
                v{agent.version}
              </Tag>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{agent.description}</p>
          </div>
          <Space>
            <Link href={`/agents/${agent.id}/chat`}>
              <Button type="primary" icon={<MessageOutlined />}>开始对话</Button>
            </Link>
            {editing ? (
              <Space>
                <Button icon={<SaveOutlined />} loading={saving} onClick={handleSave}>保存</Button>
                <Button onClick={handleCancel}>取消</Button>
              </Space>
            ) : (
              <Button icon={<EditOutlined />} onClick={handleEdit}>编辑</Button>
            )}
          </Space>
        </div>

        <Descriptions size="small" column={3}
          styles={{ label: { color: 'var(--text-muted)' }, content: { color: 'var(--text-primary)' } }}
        >
          <Descriptions.Item label="模型">{agent.model}</Descriptions.Item>
          <Descriptions.Item label="来源">{agent.source}</Descriptions.Item>
          <Descriptions.Item label="创建日期">{agent.createdAt}</Descriptions.Item>
        </Descriptions>
      </Card>

      {/* 详情折叠面板 */}
      <Collapse
        ghost
        items={[
          {
            key: 'tools',
            label: <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}><ToolOutlined style={{ marginRight: 8 }} />工具 ({agent.tools.length})</span>,
            children: agent.tools.length > 0 ? (
              <Space wrap>
                {agent.tools.map(t => (
                  <Tag key={t} style={{ background: 'rgba(6,182,212,0.1)', color: '#06b6d4', border: 'none' }}>{t}</Tag>
                ))}
              </Space>
            ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>未配置工具</span>,
          },
          {
            key: 'focus',
            label: <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}><AppstoreOutlined style={{ marginRight: 8 }} />关注领域 ({agent.focusAreas.length})</span>,
            children: agent.focusAreas.length > 0 ? (
              <Space wrap>
                {agent.focusAreas.map(f => (
                  <Tag key={f} style={{ background: 'rgba(139,92,246,0.1)', color: '#8b5cf6', border: 'none' }}>{f}</Tag>
                ))}
              </Space>
            ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>未设置</span>,
          },
          {
            key: 'skills',
            label: <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}><ThunderboltOutlined style={{ marginRight: 8 }} />绑定 Skills ({agentSkills.length})</span>,
            children: agentSkills.length > 0 ? (
              <Space direction="vertical" style={{ width: '100%' }} size={8}>
                {agentSkills.map(sk => (
                  <div key={sk.id} style={{ ...sectionStyle, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ThunderboltOutlined style={{ color: '#06b6d4' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{sk.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{sk.description}</div>
                    </div>
                    <Tag style={{ background: 'rgba(6,182,212,0.1)', color: '#06b6d4', border: 'none' }}>{sk.source}</Tag>
                  </div>
                ))}
              </Space>
            ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>未绑定任何 Skill</span>,
          },
          {
            key: 'prompt',
            label: <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}><FileTextOutlined style={{ marginRight: 8 }} />System Prompt</span>,
            children: editing ? (
              <Input.TextArea
                rows={8}
                value={editSystemPrompt}
                onChange={e => setEditSystemPrompt(e.target.value)}
                placeholder="输入 System Prompt"
              />
            ) : agent.systemPrompt ? (
              <pre style={{
                margin: 0, padding: 16, fontSize: 12, fontFamily: 'monospace',
                background: 'var(--bg-hover)', borderRadius: 8, border: '1px solid var(--border-primary)',
                whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: 'var(--text-primary)',
                lineHeight: 1.6, maxHeight: 300, overflow: 'auto',
              }}>
                {agent.systemPrompt}
              </pre>
            ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>未设置</span>,
          },
          {
            key: 'approach',
            label: <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>工作方法</span>,
            children: editing ? (
              <Input.TextArea
                rows={4}
                value={editApproach}
                onChange={e => setEditApproach(e.target.value)}
                placeholder="输入工作方法"
              />
            ) : agent.approach ? (
              <div style={{ ...sectionStyle, whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: 13, color: 'var(--text-primary)' }}>
                {agent.approach}
              </div>
            ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>未设置</span>,
          },
          {
            key: 'output',
            label: <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>输出格式</span>,
            children: editing ? (
              <Input.TextArea
                rows={4}
                value={editOutput}
                onChange={e => setEditOutput(e.target.value)}
                placeholder="输入输出格式"
              />
            ) : agent.output ? (
              <div style={{ ...sectionStyle, whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: 13, color: 'var(--text-primary)' }}>
                {agent.output}
              </div>
            ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>未设置</span>,
          },
        ]}
      />
    </div>
  )
}
