'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Input, Avatar } from 'antd'
import { TeamOutlined } from '@ant-design/icons'

interface AgentOption {
  id: string
  name: string
  description: string
}

interface MentionInputProps {
  value: string
  onChange: (val: string) => void
  onPressEnter: () => void
  placeholder?: string
  disabled?: boolean
  orchestrator: AgentOption | null
  agents: AgentOption[]
}

export default function MentionInput({
  value, onChange, onPressEnter, placeholder, disabled,
  orchestrator, agents,
}: MentionInputProps) {
  const [showDropdown, setShowDropdown] = useState(false)
  const [filter, setFilter] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [atPosition, setAtPosition] = useState(-1) // @符号在文本中的位置
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])

  // 所有可 @ 的选项
  const options: AgentOption[] = [
    { id: 'all', name: 'all', description: '通知所有 Agent 回复' },
    ...(orchestrator ? [{ ...orchestrator, description: `指挥官 · ${orchestrator.description}` }] : []),
    ...agents.filter(a => a.id !== orchestrator?.id),
  ]

  const filtered = filter
    ? options.filter(o =>
        o.name.toLowerCase().includes(filter.toLowerCase()) ||
        o.description.toLowerCase().includes(filter.toLowerCase()),
      )
    : options

  // 重置高亮
  useEffect(() => {
    setActiveIndex(0)
  }, [filter])

  // 点击外部关闭
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // 自动滚动高亮项到可见区域
  useEffect(() => {
    const el = itemRefs.current[activeIndex]
    if (el) el.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value
    onChange(val)

    const cursorPos = e.target.selectionStart || 0
    const textBeforeCursor = val.slice(0, cursorPos)
    const atMatch = textBeforeCursor.match(/@(\S*)$/)

    if (atMatch) {
      setShowDropdown(true)
      setFilter(atMatch[1])
      setAtPosition(textBeforeCursor.lastIndexOf('@'))
    } else {
      setShowDropdown(false)
      setFilter('')
      setAtPosition(-1)
    }
  }

  // 获取原生 textarea 元素（Ant Design Input.TextArea ref 需要深入一层）
  const getNativeTextarea = useCallback((): HTMLTextAreaElement | null => {
    const ref = textareaRef.current as any
    return ref?.resizableTextArea?.textArea || ref?.nativeElement || ref
  }, [])

  const handleSelect = useCallback((option: AgentOption) => {
    const textarea = getNativeTextarea()
    if (!textarea) return

    const cursorPos = textarea.selectionStart || 0
    const textBeforeCursor = value.slice(0, cursorPos)
    const textAfterCursor = value.slice(cursorPos)

    const before = textBeforeCursor.replace(/@\S*$/, `@${option.name} `)
    const newText = before + textAfterCursor
    onChange(newText)
    setShowDropdown(false)
    setFilter('')
    setAtPosition(-1)

    setTimeout(() => {
      textarea.focus()
      textarea.setSelectionRange(before.length, before.length)
    }, 0)
  }, [value, onChange, getNativeTextarea])

  // 键盘导航
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showDropdown || filtered.length === 0) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex(i => (i + 1) % filtered.length)
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex(i => (i - 1 + filtered.length) % filtered.length)
      return
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      if (showDropdown) {
        e.preventDefault()
        handleSelect(filtered[activeIndex])
        return
      }
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      setShowDropdown(false)
      return
    }
  }

  // 高亮匹配文字
  const highlightText = (text: string, query: string) => {
    if (!query) return text
    const idx = text.toLowerCase().indexOf(query.toLowerCase())
    if (idx === -1) return text
    return (
      <>
        {text.slice(0, idx)}
        <span style={{ color: '#6366f1', fontWeight: 700 }}>{text.slice(idx, idx + query.length)}</span>
        {text.slice(idx + query.length)}
      </>
    )
  }

  // 解析输入中的 @mention 并渲染高亮
  const renderDisplayValue = () => {
    if (!value) return null
    const parts: React.ReactNode[] = []
    const regex = /@(\S+)/g
    let lastIndex = 0
    let match
    let partIdx = 0

    while ((match = regex.exec(value)) !== null) {
      // @之前的文字
      if (match.index > lastIndex) {
        parts.push(<span key={partIdx++}>{value.slice(lastIndex, match.index)}</span>)
      }
      // @mention 高亮
      const mentionName = match[1]
      const isKnown = options.some(o => o.name === mentionName || o.id === mentionName)
      parts.push(
        <span
          key={partIdx++}
          style={{
            color: isKnown ? '#6366f1' : '#ef4444',
            background: isKnown ? 'rgba(99,102,241,0.12)' : 'rgba(239,68,68,0.12)',
            borderRadius: 3,
            padding: '0 2px',
            fontWeight: 600,
          }}
        >
          @{mentionName}
        </span>,
      )
      lastIndex = match.index + match[0].length
    }
    // 剩余文字
    if (lastIndex < value.length) {
      parts.push(<span key={partIdx++}>{value.slice(lastIndex)}</span>)
    }
    return parts
  }

  return (
    <div style={{ flex: 1, position: 'relative' }}>
      {/* 高亮显示层 */}
      {value && (
        <div
          aria-hidden
          style={{
            position: 'absolute',
            top: 0, left: 0, right: 0,
            padding: '8px 12px',
            fontSize: 14,
            fontFamily: 'inherit',
            lineHeight: 1.5715,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            pointerEvents: 'none',
            color: 'transparent',
            overflow: 'hidden',
          }}
        >
          {renderDisplayValue()}
        </div>
      )}

      <Input.TextArea
        ref={textareaRef as any}
        value={value}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        onPressEnter={(e) => {
          if (!e.shiftKey && !showDropdown) {
            e.preventDefault()
            onPressEnter()
          }
        }}
        placeholder={placeholder || '输入需求... 输入 @ 提及 Agent'}
        disabled={disabled}
        autoSize={{ minRows: 1, maxRows: 4 }}
        style={{
          background: 'var(--bg-input)',
          border: '1px solid var(--border-primary)',
          color: 'var(--text-primary)',
          borderRadius: 8,
          padding: '8px 12px',
          caretColor: '#6366f1',
        }}
      />

      {/* @提及下拉 - 飞书风格 */}
      {showDropdown && filtered.length > 0 && (
        <div
          ref={dropdownRef}
          style={{
            position: 'absolute',
            bottom: '100%',
            left: 0,
            marginBottom: 6,
            width: 300,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-primary)',
            borderRadius: 10,
            boxShadow: '0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(99,102,241,0.1)',
            zIndex: 1000,
            overflow: 'hidden',
          }}
        >
          {/* 标题 */}
          <div style={{
            padding: '8px 12px 4px',
            fontSize: 11,
            color: 'var(--text-muted)',
            fontWeight: 500,
            borderBottom: '1px solid var(--border-primary)',
          }}>
            选择要提及的 Agent · ↑↓ 导航 · Enter 确认
          </div>

          {/* 选项列表 */}
          <div style={{ maxHeight: 220, overflowY: 'auto', padding: '4px 4px' }}>
            {filtered.map((option, idx) => {
              const isActive = idx === activeIndex
              const isAll = option.id === 'all'
              const isOrch = option.id === orchestrator?.id

              return (
                <div
                  key={option.id}
                  ref={el => { itemRefs.current[idx] = el }}
                  onClick={() => handleSelect(option)}
                  onMouseEnter={() => setActiveIndex(idx)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 8,
                    cursor: 'pointer',
                    transition: 'all 0.12s ease',
                    background: isActive
                      ? 'rgba(99,102,241,0.12)'
                      : 'transparent',
                    borderLeft: isActive
                      ? '3px solid #6366f1'
                      : '3px solid transparent',
                  }}
                >
                  {/* 头像 */}
                  {isAll ? (
                    <div style={{
                      width: 32, height: 32, borderRadius: 8,
                      background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                      color: 'white', display: 'flex', alignItems: 'center',
                      justifyContent: 'center', fontSize: 14, fontWeight: 700,
                      boxShadow: isActive ? '0 0 12px rgba(99,102,241,0.4)' : 'none',
                      transition: 'box-shadow 0.15s',
                    }}>
                      <TeamOutlined />
                    </div>
                  ) : (
                    <Avatar
                      size={32}
                      style={{
                        background: isOrch
                          ? 'linear-gradient(135deg, #10b981, #06b6d4)'
                          : 'linear-gradient(135deg, #8b5cf6, #ec4899)',
                        fontSize: 13,
                        fontWeight: 600,
                        boxShadow: isActive
                          ? isOrch
                            ? '0 0 12px rgba(16,185,129,0.4)'
                            : '0 0 12px rgba(139,92,246,0.4)'
                          : 'none',
                        transition: 'box-shadow 0.15s',
                      }}
                    >
                      {option.name[0]}
                    </Avatar>
                  )}

                  {/* 名称 + 描述 */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      fontSize: 13, fontWeight: 600,
                      color: isActive ? '#6366f1' : 'var(--text-primary)',
                      transition: 'color 0.12s',
                    }}>
                      {filter ? highlightText(option.name, filter) : option.name}
                    </div>
                    <div style={{
                      fontSize: 11, color: 'var(--text-muted)',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>
                      {isOrch && <span style={{ color: '#f59e0b', marginRight: 4 }}>★</span>}
                      {option.description}
                    </div>
                  </div>

                  {/* 右侧标签 */}
                  {isAll && (
                    <span style={{
                      fontSize: 10, padding: '2px 6px', borderRadius: 4,
                      background: 'rgba(99,102,241,0.15)', color: '#6366f1',
                      fontWeight: 600,
                    }}>
                      全员
                    </span>
                  )}
                  {isOrch && (
                    <span style={{
                      fontSize: 10, padding: '2px 6px', borderRadius: 4,
                      background: 'rgba(245,158,11,0.15)', color: '#f59e0b',
                      fontWeight: 600,
                    }}>
                      指挥官
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
