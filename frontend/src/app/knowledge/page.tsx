'use client'

import { useState } from 'react'
import { Card, Button, Input, Tag, Space, Empty, Modal, Form, Row, Col, Select } from 'antd'
import { PlusOutlined, SearchOutlined, BookOutlined, CodeOutlined, SnippetsOutlined } from '@ant-design/icons'

interface KnowledgeItem {
  id: string
  title: string
  content: string
  type: 'document' | 'code' | 'snippet'
  tags: string[]
  createdAt: string
}

const typeIcons: Record<string, React.ReactNode> = {
  document: <BookOutlined />,
  code: <CodeOutlined />,
  snippet: <SnippetsOutlined />,
}

const typeColors: Record<string, string> = {
  document: '#6366f1',
  code: '#10b981',
  snippet: '#f59e0b',
}

export default function KnowledgePage() {
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([])
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)

  const filtered = knowledge.filter((k) =>
    k.title.includes(search) || k.content.includes(search) || k.tags.some((t) => t.includes(search))
  )

  const handleCreate = (values: { title: string; content: string; type: string; tags: string }) => {
    const item: KnowledgeItem = {
      id: `kb-${Date.now()}`,
      title: values.title,
      content: values.content,
      type: values.type as 'document' | 'code' | 'snippet',
      tags: values.tags.split(',').map((t) => t.trim()).filter(Boolean),
      createdAt: new Date().toISOString().split('T')[0],
    }
    setKnowledge([...knowledge, item])
    setShowCreate(false)
  }

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>知识库</h1>
          <p style={{ fontSize: 13, marginTop: 4, color: 'var(--text-secondary)' }}>保存文档和代码片段，支持搜索</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setShowCreate(true)}
          style={{ boxShadow: '0 0 15px rgba(99,102,241,0.3)' }}
        >
          新增文档
        </Button>
      </div>

      <Modal
        title="新增文档"
        open={showCreate}
        onCancel={() => setShowCreate(false)}
        footer={null}
        style={{ top: 20 }}
      >
        <Form layout="vertical" onFinish={handleCreate} requiredMark={false}
          initialValues={{ type: 'document' }}
        >
          <Form.Item label="标题" name="title" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item label="内容" name="content" rules={[{ required: true }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="类型" name="type">
                <Select options={[
                  { value: 'document', label: '文档' },
                  { value: 'code', label: '代码' },
                  { value: 'snippet', label: '片段' },
                ]} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="标签（逗号分隔）" name="tags">
                <Input placeholder="标签1, 标签2" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item style={{ marginBottom: 0 }}>
            <Space>
              <Button type="primary" htmlType="submit">保存</Button>
              <Button onClick={() => setShowCreate(false)}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Input
        placeholder="搜索知识库..."
        prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
        allowClear
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ maxWidth: 320, marginBottom: 20 }}
      />

      {filtered.length > 0 ? (
        <Space direction="vertical" style={{ width: '100%' }} size={12}>
          {filtered.map((item) => (
            <Card
              key={item.id}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-primary)',
              }}
            >
              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 10,
                  background: `${typeColors[item.type]}15`, color: typeColors[item.type],
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 16, flexShrink: 0,
                }}>
                  {typeIcons[item.type]}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)', marginBottom: 4 }}>{item.title}</div>
                  <div style={{
                    fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6,
                    maxHeight: 60, overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>
                    {item.content}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    {item.tags.map((tag) => (
                      <Tag key={tag} style={{ background: 'rgba(99,102,241,0.1)', color: '#6366f1', border: 'none', fontSize: 10, padding: '0 6px' }}>
                        {tag}
                      </Tag>
                    ))}
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 'auto' }}>{item.createdAt}</span>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </Space>
      ) : (
        <Empty description="没有找到匹配的知识条目" style={{ marginTop: 60 }} />
      )}
    </div>
  )
}
