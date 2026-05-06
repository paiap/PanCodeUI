/**
 * SSE Bridge：将 LangGraph stream() 事件转换为前端 SSE 格式
 *
 * 核心思路：
 * - 节点内通过 writer({ type, ...data }) 发出自定义事件
 * - graph.stream({ streamMode: ['custom'] }) 捕获这些事件
 * - 此模块将 custom 事件转为 `data: JSON\n\n` 格式的 ReadableStream
 *
 * 注意：LangGraph custom stream 实际格式为 [path[], "custom", payload]（3 元素数组）
 */

export interface SSEEvent {
  type: string
  [key: string]: unknown
}

const encoder = new TextEncoder()

/**
 * 将 LangGraph 的 custom stream 转为 SSE ReadableStream
 */
export function graphToSseStream(
  graphStream: AsyncIterable<unknown>,
): ReadableStream<Uint8Array> {
  return new ReadableStream({
    async start(controller) {
      try {
        for await (const event of graphStream) {
          // LangGraph custom stream 格式: [path[], "custom", payload]
          if (Array.isArray(event) && event.length >= 3 && event[1] === 'custom') {
            const payload = event[2]
            if (payload && typeof payload === 'object' && 'type' in payload) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
              )
            }
          }
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '未知错误'
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: 'error', content: errorMsg, agentName: 'system' })}\n\n`,
          ),
        )
      }
      controller.close()
    },
  })
}
