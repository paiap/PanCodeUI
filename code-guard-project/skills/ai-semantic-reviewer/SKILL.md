---
name: ai-semantic-reviewer
description: "AI 语义审查器 - 使用 AI 分析代码逻辑、边界条件、空值异常、安全漏洞"
allowed-tools: Read, Grep, Glob, Bash, mcp__context7__resolve-library-id, mcp__context7__query-docs
---

# AI Semantic Reviewer

使用 AI 进行语义级别的代码审查，检测逻辑、边界、空值、安全问题。

## 职责

- 检测逻辑错误（条件判断、循环、状态管理、异步处理）
- 检测边界条件错误（数组越界、数值溢出、空集合）
- 检测空值异常（null/undefined 访问）
- 检测安全漏洞（XSS、注入、敏感信息）
- 提供修复建议和代码示例

## 输入参数

```yaml
inputs:
  diff_content: ""              # Diff 内容（来自 git-diff-extractor）
  changed_files: []             # 变更文件列表

  tech_stack:
    framework: "React"          # React | Vue | Angular | Next.js
    ui_library: "Ant Design"    # Ant Design | Material UI | Chakra UI
    state_management: "Zustand" # Zustand | Redux | Pinia

  context_files: []             # 相关上下文文件（如类型定义）
  max_tokens: 4000              # 最大 token 数

  # Token 管理 (v1.1.0 新增)
  token_management:
    max_input_tokens: 8000      # 输入最大 token
    max_output_tokens: 2000     # 输出最大 token
    chunk_enabled: true         # 启用分块处理
    max_chunk_size: 2000        # 每块最大 token
    chunk_overlap: 100          # 块重叠 token

  checks:
    logic: true                 # 逻辑错误检查
    boundary: true              # 边界条件检查
    null: true                  # 空值检查
    security: true              # 安全检查
```

## Token 管理策略 (v1.1.0)

### 大型 Diff 分块处理

当 diff 内容超过 `max_input_tokens` 时，自动进行分块处理：

```typescript
interface ChunkConfig {
  maxChunkSize: number;    // 每块最大 token（默认 2000）
  overlap: number;         // 块重叠（默认 100）
  priorityOrder: string[]; // 审查优先级
}

const DEFAULT_PRIORITY_ORDER = [
  'security_issues',   // 最高优先级：安全问题
  'null_errors',       // 其次：空值异常
  'logic_errors',      // 然后：逻辑错误
  'boundary_errors'    // 最低：边界条件
];

/**
 * 分块处理大型 diff
 */
async function processLargeDiff(
  diffContent: string,
  config: ChunkConfig
): Promise<ReviewResult[]> {
  // 1. 估算 token 数量（近似：4 字符 ≈ 1 token）
  const estimatedTokens = diffContent.length / 4;

  if (estimatedTokens <= config.maxChunkSize) {
    // 无需分块，直接处理
    return [await reviewChunk(diffContent)];
  }

  // 2. 按文件分块
  const fileChunks = splitByFile(diffContent);

  // 3. 按优先级排序
  const prioritized = prioritizeChunks(fileChunks, config.priorityOrder);

  // 4. 逐块处理
  const results: ReviewResult[] = [];
  for (const chunk of prioritized) {
    const result = await reviewChunk(chunk.content);
    results.push(result);

    // 如果发现 CRITICAL 问题，立即返回
    if (result.summary.critical > 0) {
      return results;
    }
  }

  return results;
}

/**
 * 按文件分割 diff
 */
function splitByFile(diffContent: string): FileChunk[] {
  const files: FileChunk[] = [];
  const filePattern = /^diff --git a\/(.+) b\/(.+)$/gm;
  let match;

  const lines = diffContent.split('\n');
  let currentFile: string | null = null;
  let currentContent: string[] = [];

  for (const line of lines) {
    if (line.startsWith('diff --git')) {
      if (currentFile && currentContent.length > 0) {
        files.push({
          path: currentFile,
          content: currentContent.join('\n')
        });
      }
      const pathMatch = line.match(/b\/(.+)$/);
      currentFile = pathMatch ? pathMatch[1] : null;
      currentContent = [line];
    } else if (currentFile) {
      currentContent.push(line);
    }
  }

  // 添加最后一个文件
  if (currentFile && currentContent.length > 0) {
    files.push({
      path: currentFile,
      content: currentContent.join('\n')
    });
  }

  return files;
}

/**
 * 按优先级排序文件块
 */
function prioritizeChunks(
  chunks: FileChunk[],
  priorityOrder: string[]
): FileChunk[] {
  return chunks.sort((a, b) => {
    // 安全相关文件优先
    const aIsSecurity = /security|auth|login|password|token/i.test(a.path);
    const bIsSecurity = /security|auth|login|password|token/i.test(b.path);
    if (aIsSecurity !== bIsSecurity) return aIsSecurity ? -1 : 1;

    // 配置文件其次
    const aIsConfig = /config|setting|env/i.test(a.path);
    const bIsConfig = /config|setting|env/i.test(b.path);
    if (aIsConfig !== bIsConfig) return aIsConfig ? -1 : 1;

    return 0;
  });
}
```

### Token 预算分配

```typescript
interface TokenBudget {
  input: number;     // 输入 token
  output: number;    // 输出 token
  context: number;   // 上下文 token
  buffer: number;    // 缓冲 token
}

/**
 * 计算 token 预算
 */
function calculateTokenBudget(
  maxTokens: number,
  diffSize: number
): TokenBudget {
  // 上下文（Prompt 模板 + 系统指令）
  const context = 500;

  // 输出预留
  const output = Math.min(2000, maxTokens * 0.3);

  // 缓冲区
  const buffer = 200;

  // 剩余为输入
  const input = maxTokens - context - output - buffer;

  return { input, output, context, buffer };
}
```

## 审查维度

### 1. 逻辑错误检查 (HIGH)

#### 1.1 条件判断错误

**检测模式**:

```typescript
// ❌ 赋值而非比较
if (user.role = 'admin') { }

// ❌ 运算符优先级问题
if (a || b && c) { }

// ❌ 可能应为 ||
if (!a && !b) { }

// ❌ 比较错误
if (x = y) { }
```

**Prompt 模板**:
```
分析以下代码的条件判断逻辑，识别：
1. 是否使用了赋值运算符 (=) 而非比较运算符 (==, ===)
2. 逻辑运算符优先级是否正确
3. 条件是否覆盖所有必要情况
4. 是否存在永真/永假条件
```

#### 1.2 循环边界错误

**检测模式**:

```typescript
// ❌ 越界访问
for (let i = 0; i <= arr.length; i++) {
  arr[i]  // 当 i === arr.length 时越界
}

// ❌ 空数组未处理
while (arr[i]) { i++; }

// ❌ 无限循环风险
while (true) { if (condition) break; }  // 如果 condition 永不为 true
```

#### 1.3 状态管理错误 (React)

**检测模式**:

```typescript
// ❌ 直接修改 state
state.items.push(newItem);
setState(state);

// ❌ useEffect 依赖缺失
useEffect(() => {
  fetchUser(userId);
}, []);  // userId 未在依赖中

// ❌ 闭包陷阱
const handleClick = () => {
  setTimeout(() => {
    console.log(count);  // count 是旧值
  }, 1000);
};

// ❌ 在渲染时执行副作用
function Component() {
  fetchData();  // 应该在 useEffect 中
}
```

#### 1.4 异步处理错误

**检测模式**:

```typescript
// ❌ async 函数无 await
async function fetchUser() {
  return getUser();  // 应该 await
}

// ❌ Promise 无 catch 处理
fetch('/api/data').then(res => res.json());  // 缺少 .catch()

// ❌ 并发竞态
useEffect(() => {
  fetchData().then(setData);
}, [id]);  // 快速切换 id 时可能产生竞态
```

### 2. 边界条件检查 (MEDIUM)

#### 2.1 数组边界

**检测模式**:

```typescript
// ❌ 越界访问
const last = arr[arr.length];  // 应为 arr[arr.length - 1]

// ❌ 空数组访问
const first = arr[0].name;  // arr 可能为空

// ❌ find 结果未检查
const user = users.find(u => u.id === id);
console.log(user.name);  // user 可能为 undefined

// ❌ slice 结果未检查
const item = arr.slice(-1)[0];  // 空数组返回 undefined
```

#### 2.2 数值边界

**检测模式**:

```typescript
// ❌ parseInt 无 radix
const num = parseInt(str);  // 应为 parseInt(str, 10)

// ❌ 浮点精度
const result = 0.1 + 0.2;  // 0.30000000000000004

// ❌ 大数溢出
const big = Number.MAX_SAFE_INTEGER + 1;
```

#### 2.3 字符串边界

**检测模式**:

```typescript
// ❌ 空 string 未处理
const trimmed = str.trim();  // str 可能为 undefined 或 null

// ❌ 长字符串未截断
const truncated = str.substring(0, 100);  // str 可能为 undefined
```

### 3. 空值异常检查 (HIGH)

#### 3.1 Null/Undefined 访问

**检测模式**:

```typescript
// ❌ 可能为 undefined
const name = user.profile.name;

// ❌ 数组元素可能为 undefined
const item = items[index];

// ❌ Map.get 可能返回 undefined
const value = map.get(key);

// ❌ 对象属性可能为 undefined
const { address } = user;
```

#### 3.2 可选链检查

**推荐模式**:

```typescript
// ✅ 使用可选链
const name = user?.profile?.name;

// ✅ 数组安全访问
const item = items?.[index];

// ✅ 函数安全调用
const result = func?.();

// ✅ Map 安全访问
const value = map?.get(key);
```

#### 3.3 默认值检查

**推荐模式**:

```typescript
// ✅ 空值合并
const name = user?.name ?? 'Unknown';

// ✅ 函数默认参数
function greet(name = 'Guest') { }

// ✅ 解构默认值
const { name = 'Unknown' } = user;
```

### 4. 安全漏洞检查 (CRITICAL)

#### 4.1 XSS 风险

**检测模式**:

```typescript
// ❌ React dangerous HTML
<div dangerouslySetInnerHTML={{ __html: userInput }} />

// ❌ 原生 innerHTML
element.innerHTML = userInput;

// ❌ document.write
document.write(userContent);

// ❌ URL 跳转
window.location.href = userInput;  // 需要 URL 白名单验证
```

#### 4.2 敏感信息暴露

**检测模式**:

```typescript
// ❌ 硬编码密钥
const API_KEY = 'sk-xxxxx';

// ❌ 硬编码密码
const password = 'admin123';

// ❌ 日志泄露敏感信息
console.log('Token:', token);
console.log('User:', { password, ssn });

// ❌ 错误信息泄露
throw new Error(`Database error: ${dbPassword}`);
```

#### 4.3 注入风险

**检测模式**:

```typescript
// ❌ SQL 字符串拼接
const query = `SELECT * FROM users WHERE id = ${userId}`;

// ❌ eval 执行
eval(userInput);

// ❌ Function 构造
new Function('return ' + userInput)();

// ❌ 命令注入
exec(`ls ${userInput}`);
```

## Prompt 模板

> 📖 **完整的 Prompt 模板请参考**: [prompt-templates.md](../../references/prompt-templates.md)
>
> 本节仅提供快速参考，详细模板请查看上述链接。

### 基础审查 Prompt（精简版）

```
你是前端代码审查专家，分析以下 Git Diff 变更：

## 代码变更
${diff_content}

## 技术栈
- 框架: ${framework}
- UI库: ${ui_library}
- 状态管理: ${state_management}

## 审查清单

### 1. 逻辑错误 (HIGH)
- [ ] 条件判断是否正确？
- [ ] 循环边界是否安全？
- [ ] 状态更新是否正确？
- [ ] 异步操作是否正确处理？

### 2. 空值检查 (HIGH)
- [ ] 是否有可能访问 null/undefined？
- [ ] 可选链 `?.` 使用是否正确？
- [ ] 默认值是否设置？
- [ ] 数组访问前是否检查长度？

### 3. 边界条件 (MEDIUM)
- [ ] 空数组/空对象处理？
- [ ] 数值边界是否考虑？

### 4. 安全漏洞 (CRITICAL)
- [ ] XSS 风险？
- [ ] 敏感信息暴露？
- [ ] 注入风险？

## 输出格式

以 JSON 格式输出（详见 prompt-templates.md）：
{
  "issues": [...],
  "summary": {"critical": N, "high": N, "medium": N, "low": N},
  "passed": true/false
}
```

### React 专项检查

```
## React 特定检查

### useEffect 依赖检查
- 所有在 effect 中使用的外部变量是否都在依赖数组中？

### 状态更新检查
- 是否直接修改了 state？
- 是否在渲染时执行了状态更新？

### Hooks 规则检查
- Hooks 是否在组件顶层调用？
- 自定义 Hooks 是否以 use 开头？

### 性能检查
- 是否缺少 useCallback/useMemo？
- 是否有不必要的重渲染？
- 列表是否缺少 key 属性？
```

## 执行流程

### 步骤 1: 解析输入

```yaml
1. 解析 diff_content
2. 提取变更的代码块
3. 识别技术栈
4. 加载上下文文件（类型定义等）
```

### 步骤 2: 获取文档支持

```yaml
# 使用 Context7 MCP 获取最新文档
1. resolve-library-id: framework (React/Vue/etc.)
2. query-docs: 最佳实践和常见错误
3. resolve-library-id: state_management
4. query-docs: 状态管理最佳实践
```

### 步骤 3: 执行审查

```yaml
1. 构建审查 Prompt
2. 调用 LLM 进行分析
3. 解析审查结果
4. 验证问题有效性（减少误报）
```

### 步骤 4: 生成报告

```yaml
1. 汇总所有问题
2. 按严重程度排序
3. 生成修复建议
4. 估算修复工作量
```

## 输出格式

```json
{
  "meta": {
    "reviewed_at": "2026-03-03T15:30:00Z",
    "framework": "React",
    "files_reviewed": 5,
    "tokens_used": 3500
  },
  "review_results": {
    "logic_errors": [
      {
        "severity": "HIGH",
        "category": "状态管理错误",
        "location": "src/components/UserList.tsx:78",
        "code_snippet": "useEffect(() => { fetchUser(userId); }, [])",
        "issue": "useEffect 缺少 userId 依赖",
        "recommendation": "将 userId 添加到依赖数组: [userId]",
        "effort": "S",
        "references": ["https://react.dev/reference/react/useEffect"]
      }
    ],
    "boundary_errors": [],
    "null_errors": [
      {
        "severity": "HIGH",
        "category": "空值异常",
        "location": "src/components/UserList.tsx:45",
        "code_snippet": "user.profile.name",
        "issue": "user 或 profile 可能为 undefined",
        "recommendation": "使用可选链: user?.profile?.name",
        "effort": "S"
      }
    ],
    "security_issues": []
  },
  "summary": {
    "critical": 0,
    "high": 2,
    "medium": 0,
    "low": 0,
    "total": 2,
    "by_category": {
      "logic_errors": 1,
      "boundary_errors": 0,
      "null_errors": 1,
      "security_issues": 0
    }
  },
  "passed": false,
  "recommendations": [
    {
      "priority": 1,
      "severity": "HIGH",
      "action": "修复 useEffect 依赖缺失",
      "location": "src/components/UserList.tsx:78"
    },
    {
      "priority": 2,
      "severity": "HIGH",
      "action": "添加可选链防止空值异常",
      "location": "src/components/UserList.tsx:45"
    }
  ]
}
```

## 使用示例

### 在 code-guard 中使用
```yaml
stages:
  - name: semantic-review
    skill: ai-semantic-reviewer
    input:
      diff_content: "${changeManifest.diff_content}"
      tech_stack:
        framework: "React"
        ui_library: "Ant Design"
    output: semanticReport
```

---
**版本:** 1.1.0
**最后更新:** 2026-03-04
