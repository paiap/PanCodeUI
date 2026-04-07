'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAppStore } from '@/lib/stores'
import { Card, Form, Input, Button, Space, Steps, message, Tag, Checkbox, Select } from 'antd'
import { PlusOutlined, ArrowLeftOutlined } from '@ant-design/icons'
import Link from 'next/link'

const categories = [
  { value: 'quality', label: '质量' },
  { value: 'testing', label: '测试' },
  { value: 'architecture', label: '架构' },
  { value: 'docs', label: '文档' },
  { value: 'security', label: '安全' },
  { value: 'performance', label: '性能' },
]

const toolOptions = [
  { label: 'Read', value: 'Read' },
  { label: 'Grep', value: 'Grep' },
  { label: 'Glob', value: 'Glob' },
  { label: 'Bash', value: 'Bash' },
  { label: 'Edit', value: 'Edit' },
  { label: 'Write', value: 'Write' },
  { label: 'WebSearch', value: 'WebSearch' },
  { label: 'WebFetch', value: 'WebFetch' },
]

export default function CreateSkillPage() {
  const router = useRouter()
  const { addSkill } = useAppStore()
  const [step, setStep] = useState(0)
  const [form] = Form.useForm()

  // Step 1 state
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('quality')
  const [version, setVersion] = useState('0.1.0')

  // Step 2 state
  const [tools, setTools] = useState<string[]>([])
  const [keywords, setKeywords] = useState<string[]>([])
  const [keywordInput, setKeywordInput] = useState('')

  // Step 3 state
  const [content, setContent] = useState('')

  const addKeyword = () => {
    if (keywordInput.trim() && !keywords.includes(keywordInput.trim())) {
      setKeywords([...keywords, keywordInput.trim()])
      setKeywordInput('')
    }
  }

  const removeKeyword = (kw: string) => {
    setKeywords(keywords.filter(k => k !== kw))
  }

  const steps = [
    { title: '基本信息' },
    { title: '触发与工具' },
    { title: 'Prompt 模板' },
    { title: '预览确认' },
  ]

  const handleNext = () => {
    if (step === 0 && (!name.trim() || !description.trim())) {
      message.warning('请填写名称和描述')
      return
    }
    setStep(step + 1)
  }

  const handleCreate = async () => {
    const id = `skill-${Date.now()}`
    await addSkill({
      id,
      name,
      description,
      category,
      source: 'custom',
      version,
      tools,
      triggerKeywords: keywords,
      content,
      createdAt: new Date().toISOString().split('T')[0],
    })
    message.success('Skill 已创建')
    router.push('/skills')
  }

  // 生成预览 Markdown
  const previewContent = `---
name: ${name || '未命名'}
description: ${description || '无描述'}
category: ${category}
source: custom
version: ${version}
tools: [${tools.join(', ')}]
triggerKeywords: [${keywords.join(', ')}]
createdAt: ${new Date().toISOString().split('T')[0]}
---

${content || '# ' + (name || '未命名') + '\\n\\n待编写 Prompt 模板...'}`

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards', maxWidth: 640, margin: '0 auto' }}>
      <Link href="/skills">
        <Button type="text" icon={<ArrowLeftOutlined />} style={{ color: 'var(--text-secondary)', marginBottom: 8 }}>
          返回广场
        </Button>
      </Link>

      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>创建 Skill</h1>
        <p style={{ fontSize: 13, marginTop: 4, color: 'var(--text-secondary)' }}>定义一个新的 AI 技能，参考 Claude Code 原生格式</p>
      </div>

      <Steps current={step} size="small" items={steps.map(s => ({ title: s.title }))} style={{ marginBottom: 24 }} />

      <Card style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', backdropFilter: 'blur(16px)' }}>
        {/* Step 1: 基本信息 */}
        {step === 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>Skill 名称 *</label>
              <Input placeholder="例如：代码审查" value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>描述 *</label>
              <Input.TextArea rows={3} placeholder="描述该 Skill 的能力，包含触发关键词以便自动激活..." value={description} onChange={e => setDescription(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>分类</label>
              <Space wrap>
                {categories.map(c => (
                  <Button key={c.value} size="small" type={category === c.value ? 'primary' : 'default'} ghost={category !== c.value} onClick={() => setCategory(c.value)}>
                    {c.label}
                  </Button>
                ))}
              </Space>
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>版本</label>
              <Input placeholder="0.1.0" value={version} onChange={e => setVersion(e.target.value)} style={{ width: 160 }} />
            </div>
          </div>
        )}

        {/* Step 2: 触发与工具 */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>所需工具</label>
              <Checkbox.Group options={toolOptions} value={tools} onChange={v => setTools(v as string[])} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>触发关键词</label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <Input placeholder="输入关键词后按 Enter 添加" value={keywordInput} onChange={e => setKeywordInput(e.target.value)} onPressEnter={addKeyword} style={{ flex: 1 }} />
                <Button size="small" onClick={addKeyword}>添加</Button>
              </div>
              <Space size={[4, 8]} wrap>
                {keywords.map(kw => (
                  <Tag key={kw} closable onClose={() => removeKeyword(kw)} style={{ background: 'rgba(99,102,241,0.1)', color: 'var(--accent-primary)', border: 'none' }}>
                    {kw}
                  </Tag>
                ))}
                {keywords.length === 0 && <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>暂无关键词</span>}
              </Space>
            </div>
          </div>
        )}

        {/* Step 3: Prompt 模板 */}
        {step === 2 && (
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>Prompt 模板（Markdown 格式）</label>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>
              建议包含以下结构：## 使用场景 / ## 核心流程 / ## 参考文件 / ## 注意事项
            </p>
            <Input.TextArea
              rows={12}
              placeholder={`## 使用场景\n当用户需要...时使用此技能\n\n## 核心流程\n1. 分析需求\n2. 制定方案\n3. 执行实施\n\n## 参考文件\n- 参考项目已有代码风格\n\n## 注意事项\n- 保持代码简洁`}
              value={content}
              onChange={e => setContent(e.target.value)}
              style={{ fontFamily: 'monospace', fontSize: 12, lineHeight: 1.6 }}
            />
          </div>
        )}

        {/* Step 4: 预览确认 */}
        {step === 3 && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>文件预览</span>
              <Space size={8}>
                <Tag>{category}</Tag>
                <Tag>v{version}</Tag>
                <Tag>{tools.length} 工具</Tag>
              </Space>
            </div>
            <pre style={{
              margin: 0, padding: 16, fontSize: 12, fontFamily: 'monospace',
              background: 'var(--bg-hover)', borderRadius: 8, border: '1px solid var(--border-primary)',
              whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: 'var(--text-primary)',
              lineHeight: 1.6, maxHeight: 400, overflow: 'auto',
            }}>
              {previewContent}
            </pre>
          </div>
        )}

        {/* Navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-primary)' }}>
          <Button onClick={() => step === 0 ? router.push('/skills') : setStep(step - 1)}>
            {step === 0 ? '取消' : '上一步'}
          </Button>
          {step < 3 ? (
            <Button type="primary" onClick={handleNext} style={{ boxShadow: '0 0 15px rgba(99,102,241,0.3)' }}>
              下一步
            </Button>
          ) : (
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}
              style={{ boxShadow: '0 0 15px rgba(99,102,241,0.3)' }}>
              创建 Skill
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
