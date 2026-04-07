'use client'

import { useAppStore, Skill } from '@/lib/stores'
import Link from 'next/link'
import { useState } from 'react'
import { Card, Button, Input, Tag, Row, Col, Space, Popconfirm, Empty } from 'antd'
import { PlusOutlined, SearchOutlined, ImportOutlined, ThunderboltOutlined, DeleteOutlined } from '@ant-design/icons'

const categories = [
  { key: 'all', label: '全部' },
  { key: 'quality', label: '质量' },
  { key: 'testing', label: '测试' },
  { key: 'architecture', label: '架构' },
  { key: 'docs', label: '文档' },
  { key: 'security', label: '安全' },
  { key: 'performance', label: '性能' },
]

const sourceColors: Record<string, string> = {
  claude: '#6366f1',
  codex: '#10b981',
  openclaw: '#f59e0b',
  custom: '#06b6d4',
}

export default function SkillsPage() {
  const { skills, deleteSkill } = useAppStore()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')

  const filtered = skills.filter((s) => {
    const matchSearch = s.name.includes(search) || s.description.includes(search)
    const matchCat = category === 'all' || s.category === category
    return matchSearch && matchCat
  })

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards' }}>
      {/* 页头 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Skills</h1>
          <p style={{ fontSize: 13, marginTop: 4, color: 'var(--text-secondary)' }}>管理和发现 AI 技能</p>
        </div>
        <Space>
          <Link href="/skills/create">
            <Button type="primary" icon={<PlusOutlined />} style={{ boxShadow: '0 0 15px rgba(99,102,241,0.3)' }}>
              创建 Skill
            </Button>
          </Link>
        </Space>
      </div>

      {/* 搜索和分类 */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 20, flexWrap: 'wrap' }}>
        <Input
          placeholder="搜索 Skills..."
          prefix={<SearchOutlined style={{ color: '#555577' }} />}
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 280 }}
        />
        <Space size={4} wrap>
          {categories.map((c) => (
            <Button
              key={c.key}
              size="small"
              type={category === c.key ? 'primary' : 'default'}
              ghost={category !== c.key}
              onClick={() => setCategory(c.key)}
            >
              {c.label}
            </Button>
          ))}
        </Space>
      </div>

      {/* Skills 网格 */}
      {filtered.length > 0 ? (
        <Row gutter={[16, 16]}>
          {filtered.map((skill) => (
            <Col key={skill.id} xs={24} md={12} xl={8}>
              <Link href={`/skills/${skill.id}`} style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-primary)',
                    backdropFilter: 'blur(16px)',
                    cursor: 'pointer',
                    height: '100%',
                  }}
                  styles={{ body: { padding: 20, display: 'flex', flexDirection: 'column', height: '100%' } }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <ThunderboltOutlined style={{ fontSize: 18, color: sourceColors[skill.source] || '#6366f1' }} />
                    <Tag
                      style={{
                        background: `${sourceColors[skill.source] || '#6366f1'}15`,
                        color: sourceColors[skill.source] || '#6366f1',
                        border: 'none', fontSize: 10,
                      }}
                    >
                      {skill.source}
                    </Tag>
                  </div>

                  <h3 style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)', margin: '0 0 4px' }}>
                    {skill.name}
                  </h3>
                  <p style={{
                    fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12, lineHeight: 1.5,
                    flex: 1, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                  }}>
                    {skill.description}
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Tag style={{ background: 'var(--bg-hover)', color: 'var(--text-muted)', border: 'none', fontSize: 11 }}>
                      {categories.find((c) => c.key === skill.category)?.label || skill.category}
                    </Tag>
                    <Popconfirm title="确定删除该 Skill？" onConfirm={() => deleteSkill(skill.id)} okText="删除" cancelText="取消">
                      <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={(e) => e.preventDefault()} />
                    </Popconfirm>
                  </div>
                </Card>
              </Link>
            </Col>
          ))}
        </Row>
      ) : (
        <Empty description="没有找到匹配的 Skill" style={{ marginTop: 60 }} />
      )}
    </div>
  )
}
