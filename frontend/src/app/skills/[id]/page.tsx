'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Card, Tag, Button, Space, Empty, Collapse, Input, message } from 'antd'
import {
  ArrowLeftOutlined, EditOutlined, SaveOutlined,
  ThunderboltOutlined, ToolOutlined,
} from '@ant-design/icons'
import { useAppStore } from '@/lib/stores'

const toolOptions = [
  'Read', 'Grep', 'Glob', 'Bash', 'Edit', 'Write', 'WebSearch', 'WebFetch',
]

export default function SkillDetailPage() {
  const params = useParams()
  const { skills, updateSkill } = useAppStore()
  const skill = skills.find((s) => s.id === params.id)

  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)

  // 编辑表单状态
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [editVersion, setEditVersion] = useState('')
  const [editContent, setEditContent] = useState('')

  if (!skill) {
    return <Empty description="Skill 不存在" style={{ marginTop: 80 }} />
  }

  const handleEdit = () => {
    setEditName(skill.name)
    setEditDescription(skill.description)
    setEditCategory(skill.category)
    setEditVersion(skill.version)
    setEditContent(skill.content)
    setEditing(true)
  }

  const handleSave = async () => {
    if (!editName.trim()) {
      message.warning('名称不能为空')
      return
    }
    setSaving(true)
    try {
      await updateSkill(skill.id, {
        name: editName,
        description: editDescription,
        category: editCategory,
        version: editVersion,
        content: editContent,
      })
      message.success('保存成功')
      setEditing(false)
    } catch {
      message.error('保存失败')
    } finally {
      setSaving(false)
    }
  }

  const sectionStyle = {
    background: 'var(--bg-hover)', border: '1px solid var(--border-primary)',
    borderRadius: 8, padding: 16,
  }

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards', maxWidth: 720, margin: '0 auto' }}>
      <Link href="/skills">
        <Button type="text" icon={<ArrowLeftOutlined />} style={{ color: 'var(--text-secondary)', marginBottom: 12 }}>
          返回列表
        </Button>
      </Link>

      {/* Skill 头部信息 */}
      <Card
        style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', marginBottom: 20 }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 16 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 14,
            background: 'linear-gradient(135deg, #06b6d4, #10b981)', color: 'white',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, fontWeight: 700, flexShrink: 0,
            boxShadow: '0 0 20px rgba(6,182,212,0.25)',
          }}>
            {skill.name[0]}
          </div>
          <div style={{ flex: 1 }}>
            {editing ? (
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} style={{ fontWeight: 600, fontSize: 18, marginBottom: 4 }} />
            ) : (
              <h1 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 4px', color: 'var(--text-primary)' }}>{skill.name}</h1>
            )}
            {editing ? (
              <Input.TextArea rows={2} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} style={{ marginBottom: 4 }} />
            ) : (
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{skill.description}</p>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <Tag style={{ background: 'rgba(6,182,212,0.1)', color: '#06b6d4', border: 'none' }}>{skill.source}</Tag>
              {editing ? (
                <Input size="small" value={editVersion} onChange={(e) => setEditVersion(e.target.value)} style={{ width: 80 }} />
              ) : (
                <Tag style={{ background: 'rgba(99,102,241,0.1)', color: '#6366f1', border: 'none', fontSize: 10 }}>
                  v{skill.version}
                </Tag>
              )}
              {!editing && (
                <Tag style={{ background: 'var(--bg-hover)', color: 'var(--text-muted)', border: 'none' }}>
                  {skill.category}
                </Tag>
              )}
            </div>
          </div>
          {editing ? (
            <Space>
              <Button onClick={() => setEditing(false)}>取消</Button>
              <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={saving}
                style={{ boxShadow: '0 0 10px rgba(99,102,241,0.25)' }}
              >
                保存
              </Button>
            </Space>
          ) : (
            <Button icon={<EditOutlined />} onClick={handleEdit}>编辑</Button>
          )}
        </div>
      </Card>

      {/* 详情折叠面板 */}
      <Collapse
        ghost
        items={[
          {
            key: 'tools',
            label: <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}><ToolOutlined style={{ marginRight: 8 }} />工具 ({skill.tools.length})</span>,
            children: skill.tools.length > 0 ? (
              <Space wrap>
                {skill.tools.map((t) => (
                  <Tag key={t} style={{ background: 'rgba(6,182,212,0.1)', color: '#06b6d4', border: 'none' }}>{t}</Tag>
                ))}
              </Space>
            ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>未配置工具</span>,
          },
          {
            key: 'keywords',
            label: <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}><ThunderboltOutlined style={{ marginRight: 8 }} />触发关键词 ({skill.triggerKeywords.length})</span>,
            children: skill.triggerKeywords.length > 0 ? (
              <Space wrap>
                {skill.triggerKeywords.map((kw) => (
                  <Tag key={kw} style={{ background: 'rgba(99,102,241,0.1)', color: '#6366f1', border: 'none' }}>{kw}</Tag>
                ))}
              </Space>
            ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>未设置触发关键词</span>,
          },
          {
            key: 'content',
            label: <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Prompt 模板</span>,
            children: editing ? (
              <Input.TextArea rows={16} value={editContent} onChange={(e) => setEditContent(e.target.value)}
                style={{ fontFamily: 'monospace', fontSize: 12, lineHeight: 1.6 }}
              />
            ) : skill.content ? (
              <pre style={{
                margin: 0, padding: 16, fontSize: 12, fontFamily: 'monospace',
                background: 'var(--bg-hover)', borderRadius: 8, border: '1px solid var(--border-primary)',
                whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: 'var(--text-primary)',
                lineHeight: 1.6, maxHeight: 400, overflow: 'auto',
              }}>
                {skill.content}
              </pre>
            ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>未设置</span>,
          },
        ]}
      />
    </div>
  )
}
