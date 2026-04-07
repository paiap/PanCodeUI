'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAppStore, Agent } from '@/lib/stores'
import {
  Card,
  Form,
  Input,
  Select,
  Checkbox,
  Button,
  Space,
  Steps,
  Tag,
  message,
  Row,
  Col,
} from 'antd'
import { ArrowLeftOutlined, PlusOutlined, MinusCircleOutlined } from '@ant-design/icons'
import Link from 'next/link'

const models = [
  { value: 'sonnet', label: 'Claude Sonnet' },
  { value: 'opus', label: 'Claude Opus' },
  { value: 'haiku', label: 'Claude Haiku' },
  { value: 'glm-4', label: 'GLM-4' },
  { value: 'gpt-4o', label: 'GPT-4o' },
]

const toolOptions = [
  { value: 'Read', label: 'Read - 读取文件' },
  { value: 'Grep', label: 'Grep - 搜索内容' },
  { value: 'Glob', label: 'Glob - 文件匹配' },
  { value: 'Bash', label: 'Bash - 执行命令' },
  { value: 'Edit', label: 'Edit - 编辑文件' },
  { value: 'Write', label: 'Write - 写入文件' },
  { value: 'WebSearch', label: 'WebSearch - 网络搜索' },
  { value: 'WebFetch', label: 'WebFetch - 获取网页' },
]

interface FormData {
  name: string
  description: string
  version: string
  model: string
  tools: string[]
  focusAreas: string[]
  systemPrompt: string
  approach: string
  output: string
}

export default function CreateAgentPage() {
  const router = useRouter()
  const { addAgent, skills } = useAppStore()
  const [form] = Form.useForm<FormData>()
  const [currentStep, setCurrentStep] = useState(0)
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [inputVisible, setInputVisible] = useState(false)
  const [inputValue, setInputValue] = useState('')

  const steps = [
    { title: '基本信息', description: '配置基本属性' },
    { title: '能力配置', description: '选择工具和领域' },
    { title: '绑定 Skills', description: '关联技能模块' },
    { title: 'System Prompt', description: '配置提示词' },
    { title: '预览确认', description: '确认并创建' },
  ]

  const handleNext = async () => {
    try {
      if (currentStep === 4) {
        await handleSubmit()
      } else {
        await form.validateFields()
        setCurrentStep(currentStep + 1)
      }
    } catch (error) {
      message.warning('请完成必填项')
    }
  }

  const handlePrev = () => {
    setCurrentStep(currentStep - 1)
  }

  const handleSubmit = async () => {
    try {
      setLoading(true)
      const values = await form.getFieldsValue()

      const agent: Agent = {
        id: `agent-${Date.now()}`,
        name: values.name,
        description: values.description,
        model: values.model,
        tools: values.tools || [],
        skills: selectedSkills,
        status: 'active',
        source: 'custom',
        version: values.version || '1.0.0',
        focusAreas: values.focusAreas || [],
        approach: values.approach || '',
        output: values.output || '',
        systemPrompt: values.systemPrompt || '',
        createdAt: new Date().toISOString().split('T')[0],
      }

      await addAgent(agent)
      message.success('Agent 创建成功！')
      router.push('/agents')
    } catch (error) {
      message.error('创建失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  const handleAddFocusArea = () => {
    if (inputValue && !form.getFieldValue('focusAreas')?.includes(inputValue)) {
      const current = form.getFieldValue('focusAreas') || []
      form.setFieldValue('focusAreas', [...current, inputValue])
      setInputValue('')
      setInputVisible(false)
    }
  }

  const handleRemoveFocusArea = (removed: string) => {
    const current = form.getFieldValue('focusAreas') || []
    form.setFieldValue('focusAreas', current.filter((item: string) => item !== removed))
  }

  const generatePreview = () => {
    const values = form.getFieldsValue()
    const yaml = `---
id: agent-${Date.now()}
name: ${values.name}
description: ${values.description}
model: ${values.model}
version: ${values.version || '1.0.0'}
tools: ${(values.tools || []).join(', ')}
focusAreas: ${(values.focusAreas || []).join(', ')}
skills: ${selectedSkills.join(', ')}
status: active
source: custom
createdAt: ${new Date().toISOString().split('T')[0]}
---

# ${values.name}

${values.description}

## 工作方法

${values.approach || '暂无'}

## 输出格式

${values.output || '暂无'}

## 系统提示词

${values.systemPrompt || '暂无'}
`
    return yaml
  }

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <div>
            <Form.Item
              label="Agent 名称"
              name="name"
              rules={[{ required: true, message: '请输入名称' }]}
            >
              <Input placeholder="例如：代码审查专家" style={{ color: 'var(--text-primary)' }} />
            </Form.Item>

            <Form.Item
              label="描述"
              name="description"
              rules={[{ required: true, message: '请输入描述' }]}
            >
              <Input.TextArea
                rows={3}
                placeholder="描述该 Agent 的职责和能力..."
                style={{ color: 'var(--text-primary)' }}
              />
            </Form.Item>

            <Form.Item
              label="版本"
              name="version"
              initialValue="1.0.0"
            >
              <Input placeholder="1.0.0" style={{ color: 'var(--text-primary)' }} />
            </Form.Item>

            <Form.Item
              label="模型"
              name="model"
              initialValue="sonnet"
              rules={[{ required: true, message: '请选择模型' }]}
            >
              <Select
                options={models}
                style={{ color: 'var(--text-primary)' }}
              />
            </Form.Item>
          </div>
        )

      case 1:
        return (
          <div>
            <Form.Item
              label="工具选择"
              name="tools"
              initialValue={['Read', 'Write', 'Edit']}
            >
              <Checkbox.Group style={{ width: '100%' }}>
                <Row gutter={[16, 16]}>
                  {toolOptions.map((tool) => (
                    <Col span={12} key={tool.value}>
                      <Checkbox
                        value={tool.value}
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {tool.label}
                      </Checkbox>
                    </Col>
                  ))}
                </Row>
              </Checkbox.Group>
            </Form.Item>

            <Form.Item label="关注领域">
              <div>
                <Space size={[8, 8]} wrap>
                  {(form.getFieldValue('focusAreas') || []).map((area: string) => (
                    <Tag
                      key={area}
                      closable
                      onClose={() => handleRemoveFocusArea(area)}
                      style={{
                        background: 'var(--bg-hover)',
                        borderColor: 'var(--border-primary)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {area}
                    </Tag>
                  ))}
                  {inputVisible ? (
                    <Input
                      type="text"
                      size="small"
                      style={{ width: 120 }}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onBlur={handleAddFocusArea}
                      onPressEnter={handleAddFocusArea}
                    />
                  ) : (
                    <Tag
                      onClick={() => setInputVisible(true)}
                      style={{
                        background: 'var(--bg-hover)',
                        borderColor: 'var(--border-primary)',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                      }}
                    >
                      <PlusOutlined /> 添加标签
                    </Tag>
                  )}
                </Space>
              </div>
            </Form.Item>
          </div>
        )

      case 2:
        return (
          <div>
            <Form.Item label="绑定 Skills">
              <Row gutter={[16, 16]}>
                {skills.map((sk) => (
                  <Col span={12} key={sk.id}>
                    <Card
                      size="small"
                      hoverable
                      style={{
                        background: selectedSkills.includes(sk.id)
                          ? 'rgba(99,102,241,0.12)'
                          : 'var(--bg-hover)',
                        border: `1px solid ${
                          selectedSkills.includes(sk.id)
                            ? 'rgba(99,102,241,0.4)'
                            : 'var(--border-primary)'
                        }`,
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        setSelectedSkills((prev) =>
                          prev.includes(sk.id)
                            ? prev.filter((s) => s !== sk.id)
                            : [...prev, sk.id]
                        )
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                        <Checkbox
                          checked={selectedSkills.includes(sk.id)}
                          style={{ marginTop: 2 }}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 500 }}>
                            {sk.name}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                            {sk.description}
                          </div>
                          <div style={{ marginTop: 6 }}>
                            <Tag
                              style={{
                                fontSize: 11,
                                background: 'var(--bg-hover)',
                                borderColor: 'var(--border-primary)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              {sk.category}
                            </Tag>
                          </div>
                        </div>
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            </Form.Item>
          </div>
        )

      case 3:
        return (
          <div>
            <Form.Item
              label="系统提示词"
              name="systemPrompt"
              tooltip="Agent 的核心行为指令"
            >
              <Input.TextArea
                rows={4}
                placeholder="定义 Agent 的角色、职责和行为准则..."
                style={{ color: 'var(--text-primary)' }}
              />
            </Form.Item>

            <Form.Item
              label="工作方法"
              name="approach"
              tooltip="Agent 执行任务时的方法论"
            >
              <Input.TextArea
                rows={4}
                placeholder="描述 Agent 的工作流程和思考方式..."
                style={{ color: 'var(--text-primary)' }}
              />
            </Form.Item>

            <Form.Item
              label="输出格式"
              name="output"
              tooltip="定义输出内容的格式和结构"
            >
              <Input.TextArea
                rows={4}
                placeholder="说明 Agent 应该如何组织和呈现输出结果..."
                style={{ color: 'var(--text-primary)' }}
              />
            </Form.Item>
          </div>
        )

      case 4:
        return (
          <div>
            <Card
              size="small"
              style={{
                background: 'var(--bg-hover)',
                border: '1px solid var(--border-primary)',
              }}
            >
              <pre
                style={{
                  fontSize: 12,
                  color: 'var(--text-primary)',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  margin: 0,
                }}
              >
                {generatePreview()}
              </pre>
            </Card>
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div
      style={{
        animation: 'fade-in 0.3s ease forwards',
        maxWidth: 900,
        margin: '0 auto',
        padding: '0 16px',
      }}
    >
      <div style={{ marginBottom: 24 }}>
        <Link href="/agents">
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            style={{ color: 'var(--text-secondary)', marginBottom: 8 }}
          >
            返回列表
          </Button>
        </Link>
        <h1
          style={{ fontSize: 24, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}
        >
          创建 Agent
        </h1>
        <p style={{ fontSize: 14, marginTop: 4, color: 'var(--text-secondary)' }}>
          配置一个新的 AI 智能体
        </p>
      </div>

      <Card
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-primary)',
          backdropFilter: 'blur(16px)',
        }}
      >
        <Steps
          current={currentStep}
          size="small"
          style={{ marginBottom: 32 }}
          items={steps.map((step) => ({
            title: step.title,
            description: step.description,
          }))}
        />

        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          initialValues={{
            version: '1.0.0',
            model: 'sonnet',
            tools: ['Read', 'Write', 'Edit'],
            focusAreas: [],
          }}
        >
          {renderStepContent()}

          <div
            style={{
              marginTop: 32,
              paddingTop: 24,
              borderTop: '1px solid var(--border-primary)',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <Button
              onClick={handlePrev}
              disabled={currentStep === 0}
              style={{
                visibility: currentStep === 0 ? 'hidden' : 'visible',
                color: 'var(--text-primary)',
              }}
            >
              上一步
            </Button>

            <Space>
              <Button
                onClick={() => router.back()}
                style={{ color: 'var(--text-secondary)' }}
              >
                取消
              </Button>
              <Button
                type="primary"
                onClick={handleNext}
                loading={loading}
                style={{
                  boxShadow: '0 0 15px rgba(99,102,241,0.3)',
                  minWidth: 120,
                }}
              >
                {currentStep === 4 ? '创建 Agent' : '下一步'}
              </Button>
            </Space>
          </div>
        </Form>
      </Card>
    </div>
  )
}
