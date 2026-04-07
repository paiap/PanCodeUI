import { ChatAnthropic } from '@langchain/anthropic'
import { BaseChatModel } from '@langchain/core/language_models/chat_models'
import { listProviders } from '@/lib/data-path'

// model 别名 → 完整 model ID
const MODEL_MAP: Record<string, string> = {
  sonnet: 'claude-sonnet-4-20250514',
  opus: 'claude-opus-4-20250115',
  haiku: 'claude-haiku-4-5-20251001',
}

function resolveModelId(model: string): string {
  // "sonnet,opus" → 取第一个
  const first = model.split(',')[0].trim()
  // 已是完整 ID
  if (/-\d/.test(first)) return first
  return MODEL_MAP[first] || first
}

/**
 * 根据供应商配置创建 LLM 实例
 */
export function getLlmForAgent(agentModel: string): BaseChatModel {
  const providers = listProviders()
  const provider = providers.find(p => p.isDefault) || providers[0]
  if (!provider) throw new Error('未配置供应商，请在设置页面添加')

  const modelId = resolveModelId(agentModel)

  const llm = new ChatAnthropic({
    anthropicApiUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    model: modelId,
    temperature: 0.7,
    maxTokens: 4096,
  })

  return llm as unknown as BaseChatModel
}
