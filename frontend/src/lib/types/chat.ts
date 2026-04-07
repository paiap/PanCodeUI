export interface TodoItem {
  id: string
  content: string
  status: 'pending' | 'in_progress' | 'completed'
}

export interface ToolCallInfo {
  toolName: string
  input: Record<string, unknown>
  output?: string
  status: 'calling' | 'completed' | 'error'
}

export interface ChatMessage {
  id: string
  senderId: string
  senderName: string
  senderType: 'user' | 'orchestrator' | 'agent' | 'system'
  content: string
  streamingContent?: string
  isStreaming: boolean
  todos?: TodoItem[]
  timestamp: string
  model?: string
  toolCalls?: ToolCallInfo[]
}
