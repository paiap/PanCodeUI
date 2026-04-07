/**
 * Agent 工具定义
 * 使用 LangChain tool() 函数定义可供 Agent 调用的工具
 *
 * 注意：当前 Phase 这些工具的定义准备好供后续 LangGraph 集成使用
 * 真正的工具调用需要在 streamText/generateText 中传入 tools 参数
 * 当前 Phase Agent 通过 system prompt 指引来模拟使用这些能力
 */

import { tool, type DynamicStructuredTool } from '@langchain/core/tools'
import { z } from 'zod'
import fs from 'fs'
import path from 'path'
import { getMCPTools } from './mcp-bridge'

// ========== 文件系统工具 ==========

export const fileReadTool = tool(
  async ({ filePath: fp }) => {
    try {
      const content = fs.readFileSync(fp, 'utf-8')
      return content.slice(0, 50000)
    } catch (err) {
      return `读取文件失败: ${(err as Error).message}`
    }
  },
  {
    name: 'file_read',
    description: '读取指定路径的文件内容',
    schema: z.object({
      filePath: z.string().describe('文件绝对路径'),
    }),
  },
)

export const fileListTool = tool(
  async ({ dirPath: dp }) => {
    try {
      const items = fs.readdirSync(dp)
      return items.join('\n')
    } catch (err) {
      return `列出目录失败: ${(err as Error).message}`
    }
  },
  {
    name: 'file_list',
    description: '列出指定目录下的文件和子目录',
    schema: z.object({
      dirPath: z.string().describe('目录绝对路径'),
    }),
  },
)

export const fileWriteTool = tool(
  async ({ filePath: fp, content }) => {
    try {
      const dir = path.dirname(fp)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(fp, content, 'utf-8')
      return `文件已写入: ${fp}`
    } catch (err) {
      return `写入文件失败: ${(err as Error).message}`
    }
  },
  {
    name: 'file_write',
    description: '将内容写入指定文件',
    schema: z.object({
      filePath: z.string().describe('文件绝对路径'),
      content: z.string().describe('要写入的内容'),
    }),
  },
)

// ========== 记忆工具 ==========

const MEMORY_DIR = path.join(process.cwd(), 'data', 'memory')

export const memorySaveTool = tool(
  async ({ namespace, key, value }) => {
    try {
      const dir = path.join(MEMORY_DIR, namespace)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      const filePath = path.join(dir, `${key}.md`)
      fs.writeFileSync(filePath, value, 'utf-8')
      return `记忆已保存: ${namespace}/${key}`
    } catch (err) {
      return `保存记忆失败: ${(err as Error).message}`
    }
  },
  {
    name: 'memory_save',
    description: '保存信息到长期记忆，跨会话可用',
    schema: z.object({
      namespace: z.string().describe('命名空间，如项目名'),
      key: z.string().describe('记忆键名'),
      value: z.string().describe('要保存的内容'),
    }),
  },
)

export const memorySearchTool = tool(
  async ({ namespace, query }) => {
    try {
      const dir = path.join(MEMORY_DIR, namespace)
      if (!fs.existsSync(dir)) return '未找到相关记忆'
      const files = fs.readdirSync(dir).filter(f => f.endsWith('.md'))
      const results: string[] = []
      for (const file of files) {
        const content = fs.readFileSync(path.join(dir, file), 'utf-8')
        if (content.toLowerCase().includes(query.toLowerCase())) {
          results.push(`[${file.replace('.md', '')}]: ${content.slice(0, 200)}`)
        }
      }
      return results.length > 0 ? results.join('\n\n') : '未找到匹配的记忆'
    } catch (err) {
      return `搜索记忆失败: ${(err as Error).message}`
    }
  },
  {
    name: 'memory_search',
    description: '从长期记忆中搜索相关信息',
    schema: z.object({
      namespace: z.string().describe('命名空间'),
      query: z.string().describe('搜索关键词'),
    }),
  },
)

// ========== 知识库工具 ==========

const KNOWLEDGE_DIR = path.join(process.cwd(), 'data', 'knowledge')

export const knowledgeSearchTool = tool(
  async ({ query, category }) => {
    try {
      if (!fs.existsSync(KNOWLEDGE_DIR)) return '知识库为空'
      const files = fs.readdirSync(KNOWLEDGE_DIR).filter(f => f.endsWith('.json'))
      const results: string[] = []
      for (const file of files) {
        const raw = fs.readFileSync(path.join(KNOWLEDGE_DIR, file), 'utf-8')
        const item = JSON.parse(raw)
        if (category && item.category !== category) continue
        if (
          item.title?.toLowerCase().includes(query.toLowerCase()) ||
          item.content?.toLowerCase().includes(query.toLowerCase())
        ) {
          results.push(`[${item.title}](${item.category}): ${item.content.slice(0, 300)}`)
        }
      }
      return results.length > 0 ? results.join('\n\n') : '未找到匹配的知识'
    } catch (err) {
      return `搜索知识库失败: ${(err as Error).message}`
    }
  },
  {
    name: 'knowledge_search',
    description: '搜索知识库中的文档和代码片段',
    schema: z.object({
      query: z.string().describe('搜索关键词'),
      category: z.enum(['document', 'code', 'snippet']).optional().describe('分类过滤'),
    }),
  },
)

// ========== 工具注册：根据 Agent 配置动态组装 ==========

export function getToolsForAgent(agentTools: string[]) {
  const tools = []

  if (agentTools.includes('Read')) tools.push(fileReadTool)
  if (agentTools.includes('Write')) tools.push(fileWriteTool)
  if (agentTools.includes('Glob') || agentTools.includes('Grep')) tools.push(fileListTool)

  // 所有 Agent 都有记忆和知识库访问（始终可用）
  tools.push(memorySaveTool, memorySearchTool, knowledgeSearchTool)

  return tools
}

/**
 * 获取完整工具集（内置 + MCP）
 * 所有 Agent 都可以使用 MCP 工具、知识库和记忆
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getAllToolsForAgent(agentTools: string[]): Promise<any[]> {
  // 内置工具：所有 Agent 都有记忆和知识库
  const builtinTools = getToolsForAgent(agentTools)
  console.log(`[Tools] 内置工具 ${builtinTools.length} 个:`, builtinTools.map(t => t.name))

  // 加载 MCP 工具
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mcpTools: any[] = []
  try {
    console.log('[Tools] 开始加载 MCP 工具...')
    const loaded = await getMCPTools()
    console.log(`[Tools] MCP 工具加载完成: ${loaded.length} 个`, loaded.map(t => t.name).slice(0, 10))
    mcpTools.push(...loaded)
  } catch (err) {
    console.error('[Tools] MCP 工具加载失败:', err instanceof Error ? err.stack || err.message : err)
  }

  const all = [...builtinTools, ...mcpTools]
  console.log(`[Tools] 总计工具 ${all.length} 个`)
  return all
}
