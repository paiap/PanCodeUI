/**
 * Shared LLM 工厂：供所有节点使用
 */

import { ChatAnthropic } from '@langchain/anthropic'
import { listProviders } from '@/lib/data-path'

const MODEL_MAP: Record<string, string> = {
  sonnet: 'claude-sonnet-4-20250514',
  opus: 'claude-opus-4-20250115',
  haiku: 'claude-haiku-4-5-20251001',
}

function resolveModelId(model: string): string {
  const first = model.split(',')[0].trim()
  if (/-\d/.test(first)) return first
  return MODEL_MAP[first] || first
}

const llmCache = new Map<string, ChatAnthropic>()

export function createLlm(model: string) {
  const resolvedModel = resolveModelId(model)
  const cached = llmCache.get(resolvedModel)
  if (cached) return cached

  const providers = listProviders()
  const provider = providers.find(p => p.isDefault) || providers[0]
  if (!provider) throw new Error('未配置供应商')

  const llm = new ChatAnthropic({
    anthropicApiUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    model: resolvedModel,
    temperature: 0.7,
    maxTokens: 4096,
  })

  llmCache.set(resolvedModel, llm)
  return llm
}
