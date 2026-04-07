/**
 * MCP 桥接器：将 MCP Server 的工具桥接为 LangChain tool
 *
 * 流程：
 * 1. 读取 data/mcp-tools.json 中已导入的 MCP 工具配置
 * 2. 对每个 MCP server，建立连接（stdio 或 http）
 * 3. 调用 tools/list 获取可用工具列表
 * 4. 将每个 MCP tool 包装为 LangChain DynamicTool
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { tool } from '@langchain/core/tools'
import { z } from 'zod'
import fs from 'fs'
import path from 'path'
import { spawn, type ChildProcess } from 'child_process'

// ========== 类型 ==========

interface MCPToolConfig {
  name: string
  type: string
  command?: string
  args?: string[]
  url?: string
  env?: Record<string, string>
}

interface CachedConnection {
  client: Client
  transport: StdioClientTransport | null
  process: ChildProcess | null
  tools: MCPToolInfo[]
  connectedAt: number
}

interface MCPToolInfo {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  serverName: string
}

// ========== 连接缓存 ==========

const connections = new Map<string, CachedConnection>()
const CONNECTION_TTL = 5 * 60 * 1000 // 5 分钟

function loadMCPConfigs(): MCPToolConfig[] {
  try {
    const filePath = path.join(process.cwd(), 'data', 'mcp-tools.json')
    if (!fs.existsSync(filePath)) return []
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
    return data.tools || []
  } catch {
    return []
  }
}

/**
 * 连接单个 MCP server 并获取工具列表
 */
async function connectServer(config: MCPToolConfig): Promise<CachedConnection | null> {
  try {
    console.log(`[MCP] 正在连接 ${config.name} (${config.type})...`)
    const client = new Client({ name: `pancode-agent-${config.name}`, version: '1.0.0' })

    let transport: StdioClientTransport | null = null
    let childProcess: ChildProcess | null = null

    if (config.type === 'stdio' && config.command) {
      transport = new StdioClientTransport({
        command: config.command,
        args: config.args || [],
        env: { ...process.env, ...(config.env || {}) } as Record<string, string>,
      })
      await client.connect(transport)
    } else if (config.type === 'http' && config.url) {
      // HTTP transport - 使用 SSE
      // MCP SDK 的 streamableHttp 连接
      const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js')
      const httpTransport = new StreamableHTTPClientTransport(new URL(config.url!))
      await client.connect(httpTransport)
    } else {
      return null
    }

    // 获取工具列表
    const toolsResult = await client.listTools()
    const tools: MCPToolInfo[] = (toolsResult.tools || []).map(t => ({
      name: t.name,
      description: t.description || '',
      inputSchema: (t.inputSchema as Record<string, unknown>) || {},
      serverName: config.name,
    }))

    const conn: CachedConnection = {
      client,
      transport,
      process: childProcess,
      tools,
      connectedAt: Date.now(),
    }
    connections.set(config.name, conn)
    return conn
  } catch (err) {
    console.error(`[MCP] 连接 ${config.name} 失败:`, err instanceof Error ? err.message : err)
    return null
  }
}

/**
 * 获取或建立连接（带缓存）
 */
async function getConnection(config: MCPToolConfig): Promise<CachedConnection | null> {
  const cached = connections.get(config.name)
  if (cached && Date.now() - cached.connectedAt < CONNECTION_TTL) {
    return cached
  }
  // 清理旧连接
  if (cached) {
    try { await cached.client.close() } catch { /* ignore */ }
    connections.delete(config.name)
  }
  return connectServer(config)
}

// ========== LangChain tool 包装 ==========

/**
 * 将 MCP tool 的 JSON Schema 转为 Zod schema
 */
function jsonSchemaToZod(schema: Record<string, unknown>): z.ZodTypeAny {
  if (!schema || !schema.properties) {
    return z.object({}).passthrough()
  }

  const shape: Record<string, z.ZodTypeAny> = {}
  const props = schema.properties as Record<string, Record<string, unknown>>
  const required = new Set(schema.required as string[] || [])

  for (const [key, prop] of Object.entries(props)) {
    let field: z.ZodTypeAny

    switch (prop.type) {
      case 'string':
        field = z.string()
        if (prop.description) field = field.describe(prop.description as string)
        break
      case 'number':
      case 'integer':
        field = z.number()
        if (prop.description) field = field.describe(prop.description as string)
        break
      case 'boolean':
        field = z.boolean()
        if (prop.description) field = field.describe(prop.description as string)
        break
      case 'array':
        field = z.array(z.any())
        if (prop.description) field = field.describe(prop.description as string)
        break
      default:
        field = z.any()
        if (prop.description) field = field.describe(prop.description as string)
    }

    if (!required.has(key)) {
      field = field.optional()
    }

    shape[key] = field
  }

  return z.object(shape)
}

/**
 * 为单个 MCP tool 创建 LangChain DynamicTool
 */
function createToolWrapper(
  mcpTool: MCPToolInfo,
  config: MCPToolConfig,
): ReturnType<typeof tool> {
  const toolName = `mcp_${mcpTool.serverName}_${mcpTool.name}`
  const zodSchema = jsonSchemaToZod(mcpTool.inputSchema)

  return tool(
    async (input) => {
      try {
        const conn = await getConnection(config)
        if (!conn) return `MCP server ${config.name} 连接失败`

        const result = await conn.client.callTool({
          name: mcpTool.name,
          arguments: input,
        })

        // 提取文本内容
        if (result.content && Array.isArray(result.content)) {
          return result.content
            .map((c: { type: string; text?: string }) => c.text || '')
            .filter(Boolean)
            .join('\n')
        }
        return JSON.stringify(result.content)
      } catch (err) {
        return `MCP 工具调用失败: ${err instanceof Error ? err.message : '未知错误'}`
      }
    },
    {
      name: toolName,
      description: `[${mcpTool.serverName}] ${mcpTool.description}`,
      schema: zodSchema,
    },
  )
}

// ========== 主入口 ==========

/**
 * 获取所有已导入 MCP server 的 LangChain 工具
 * 会连接每个 server 并包装其工具
 */
export async function getMCPTools(): Promise<ReturnType<typeof tool>[]> {
  const configs = loadMCPConfigs()
  if (configs.length === 0) {
    console.log('[MCP] 没有已导入的 MCP 工具配置')
    return []
  }

  console.log(`[MCP] 开始加载 ${configs.length} 个 MCP server...`)
  const allTools: ReturnType<typeof tool>[] = []

  // 并行连接所有 server（带 15 秒超时）
  const results = await Promise.allSettled(
    configs.map(async (config) => {
      try {
        // 添加超时控制
        const conn = await Promise.race([
          connectServer(config),
          new Promise<null>((resolve) =>
            setTimeout(() => { console.warn(`[MCP] ${config.name}: 连接超时`); resolve(null) }, 15000)
          ),
        ])
        if (!conn) {
          console.warn(`[MCP] ${config.name}: 连接返回 null`)
          return []
        }

        console.log(`[MCP] ${config.name}: 已连接，${conn.tools.length} 个工具可用`)

        return conn.tools.map(mcpTool => createToolWrapper(mcpTool, config))
      } catch (err) {
        console.error(`[MCP] ${config.name}: 连接异常`, err instanceof Error ? err.message : err)
        return []
      }
    }),
  )

  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) {
      allTools.push(...result.value)
    } else if (result.status === 'rejected') {
      console.error('[MCP] 连接被拒绝:', result.reason)
    }
  }

  console.log(`[MCP] 加载完成，共 ${allTools.length} 个 MCP 工具`)
  return allTools
}

/**
 * 测试 MCP 连接
 * 返回每个 server 的连接状态和工具列表
 */
export async function testMCPConnections(): Promise<{
  server: string
  status: 'ok' | 'error'
  tools: string[]
  error?: string
}[]> {
  const configs = loadMCPConfigs()
  const results: { server: string; status: 'ok' | 'error'; tools: string[]; error?: string }[] = []

  for (const config of configs) {
    try {
      const conn = await connectServer(config)
      if (!conn) {
        results.push({ server: config.name, status: 'error', tools: [], error: '连接失败' })
        continue
      }
      const toolNames = conn.tools.map(t => t.name)
      // 测试完关闭
      try { await conn.client.close() } catch { /* ignore */ }
      connections.delete(config.name)
      results.push({ server: config.name, status: 'ok', tools: toolNames })
    } catch (err) {
      results.push({
        server: config.name,
        status: 'error',
        tools: [],
        error: err instanceof Error ? err.message : '未知错误',
      })
    }
  }

  return results
}

/**
 * 清理所有连接
 */
export async function cleanupMCPConnections(): Promise<void> {
  for (const [name, conn] of connections) {
    try {
      await conn.client.close()
    } catch { /* ignore */ }
  }
  connections.clear()
}
