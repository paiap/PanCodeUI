---
name: git-diff-extractor
description: Git Diff 提取器 - 提取代码变更内容，生成结构化的变更清单
category: general
source: claude
version: 0.1.0
tools: []
triggerKeywords: []
createdAt: '2026-04-07'
---

# Git Diff Extractor

提取 Git 变更内容，识别变更文件和变更范围。

## 职责

- 执行 Git 命令获取变更文件列表
- 提取每个文件的详细 diff 内容
- 解析 diff 内容，生成结构化数据
- 过滤不需要检查的文件

## 输入参数

```yaml
inputs:
  base: HEAD~1              # 基准分支/提交
  target: HEAD              # 目标分支/提交

  include_patterns:         # 包含的文件模式
    - "src/**/*.{ts,tsx,js,jsx}"
    - "apps/**/*.{ts,tsx}"
    - "packages/**/*.{ts,tsx}"

  exclude_patterns:         # 排除的文件模式
    - "**/*.test.{ts,tsx}"
    - "**/*.spec.{ts,tsx}"
    - "**/*.stories.{ts,tsx}"
    - "**/__tests__/**"
    - "**/node_modules/**"
    - "**/dist/**"
    - "**/.next/**"

  max_files: 50             # 最大文件数量限制
  max_diff_size: 100000     # 最大 diff 大小（字符数）
```

## 执行流程

### 步骤 1: 参数验证

**安全检查**: 对所有外部输入进行严格验证，防止命令注入。

```typescript
/**
 * 验证 Git 引用格式
 * 只允许有效的 Git 引用字符：字母、数字、下划线、连字符、点、斜杠、波浪号
 */
function validateGitRef(ref: string): boolean {
  // 长度限制
  if (ref.length > 256) return false;

  // 格式验证：只允许安全字符
  const validPattern = /^[a-zA-Z0-9_\-\.\/~]+$/;
  if (!validPattern.test(ref)) return false;

  // 阻止危险模式
  const dangerousPatterns = [
    /\.\./,           // 路径遍历
    /;|\||&|`|\$|\(|\)/,  // 命令注入字符
    /\$\(/,           // 命令替换
    /`/,              // 反引号
  ];

  for (const pattern of dangerousPatterns) {
    if (pattern.test(ref)) return false;
  }

  return true;
}

/**
 * 验证文件路径
 * 确保路径在项目目录内，防止路径遍历
 */
function validateFilePath(filePath: string, projectRoot: string): boolean {
  // 解析绝对路径
  const resolved = path.resolve(projectRoot, filePath);

  // 检查是否在项目目录内
  if (!resolved.startsWith(projectRoot)) {
    return false;
  }

  // 检查危险字符
  const dangerousChars = /[;|&`$()]/;
  if (dangerousChars.test(filePath)) {
    return false;
  }

  return true;
}

/**
 * 安全执行 Git 命令
 * 使用参数数组而非字符串拼接
 */
async function safeGitExec(command: string, args: string[]): Promise<string> {
  const { spawn } = require('child_process');

  return new Promise((resolve, reject) => {
    const result = spawn('git', [command, ...args], {
      cwd: projectRoot,
      timeout: 60000,
    });

    let stdout = '';
    let stderr = '';

    result.stdout.on('data', (data) => { stdout += data; });
    result.stderr.on('data', (data) => { stderr += data; });

    result.on('close', (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(stderr || `Git command failed with code ${code}`));
      }
    });
  });
}
```

### 步骤 2: 验证 Git 环境

```bash
# 检查是否为 Git 仓库
git rev-parse --is-inside-work-tree

# 检查基准提交是否存在（使用安全方式）
git rev-parse --verify {base}

# 检查目标提交是否存在
git rev-parse --verify {target}
```

### 步骤 2: 获取变更文件列表

```bash
# 获取变更文件状态
git diff --name-status {base}...{target}

# 输出格式:
# M       src/components/UserList.tsx
# A       src/hooks/useUser.ts
# D       src/utils/oldHelper.ts
```

**状态码说明**:
| 状态码 | 含义 |
|-------|------|
| A | 新增 (Added) |
| M | 修改 (Modified) |
| D | 删除 (Deleted) |
| R | 重命名 (Renamed) |
| C | 复制 (Copied) |

### 步骤 3: 获取详细 Diff

```bash
# 获取详细 diff（3 行上下文）
git diff --unified=3 {base}...{target} -- {files}

# 获取统计信息
git diff --stat {base}...{target}
```

### 步骤 4: 解析 Diff 内容

解析每个文件的 diff，提取：

```typescript
interface DiffHunk {
  old_start: number;      // 旧文件起始行
  old_lines: number;      // 旧文件行数
  new_start: number;      // 新文件起始行
  new_lines: number;      // 新文件行数
  content: string;        // diff 内容
}

interface ChangedFile {
  path: string;           // 文件路径
  change_type: 'added' | 'modified' | 'deleted' | 'renamed';
  additions: number;      // 新增行数
  deletions: number;      // 删除行数
  diff_content: string;   // 完整 diff 内容
  hunks: DiffHunk[];      // diff 块列表
  language: string;       // 文件语言 (typescript, javascript, etc.)
}
```

### 步骤 5: 过滤文件

应用 include/exclude 规则：

```bash
# 只保留匹配 include_patterns 的文件
# 排除匹配 exclude_patterns 的文件

# 示例过滤逻辑:
include_filter = any(match(pattern) for pattern in include_patterns)
exclude_filter = not any(match(pattern) for pattern in exclude_patterns)
final_files = files.filter(include_filter).filter(exclude_filter)
```

### 步骤 6: 生成输出

## 输出格式

```json
{
  "meta": {
    "base": "HEAD~1",
    "target": "HEAD",
    "extracted_at": "2026-03-03T15:30:00Z",
    "repository": "my-project"
  },
  "changed_files": [
    {
      "path": "src/components/UserList.tsx",
      "change_type": "modified",
      "additions": 45,
      "deletions": 12,
      "diff_content": "@@ -1,5 +1,8 @@\n import React from 'react';\n+import { useMemo } from 'react';\n import { User } from '../types';\n...",
      "hunks": [
        {
          "old_start": 1,
          "old_lines": 5,
          "new_start": 1,
          "new_lines": 8,
          "header": "@@ -1,5 +1,8 @@"
        }
      ],
      "language": "typescript",
      "is_new_file": false,
      "is_deleted": false
    }
  ],
  "summary": {
    "total_files": 5,
    "total_additions": 120,
    "total_deletions": 30,
    "by_type": {
      "added": 1,
      "modified": 3,
      "deleted": 1
    },
    "by_language": {
      "typescript": 4,
      "javascript": 1
    }
  },
  "truncated": false,
  "truncation_reason": null
}
```

## 错误处理

### 非 Git 仓库
```json
{
  "error": "NOT_GIT_REPOSITORY",
  "message": "当前目录不是 Git 仓库",
  "suggestion": "请先执行 git init 初始化仓库"
}
```

### 基准提交不存在
```json
{
  "error": "INVALID_BASE_COMMIT",
  "message": "基准提交 '{base}' 不存在",
  "suggestion": "请检查提交哈希或分支名称是否正确"
}
```

### 无变更
```json
{
  "error": "NO_CHANGES",
  "message": "没有发现代码变更",
  "suggestion": "请先提交代码变更"
}
```

### 变更过大
```json
{
  "error": "DIFF_TOO_LARGE",
  "message": "变更文件过多或 diff 过大",
  "details": {
    "file_count": 150,
    "max_files": 50,
    "diff_size": 500000,
    "max_diff_size": 100000
  },
  "suggestion": "建议分批检查或缩小检查范围"
}
```

## 使用示例

### 基础用法
```bash
# 检查最近一次提交
code-guard --base HEAD~1

# 检查与 develop 分支的差异
code-guard --base develop

# 检查特定提交范围
code-guard --base abc123 --target def456
```

### 与其他 Skill 集成
```yaml
# 在 code-guard 中的调用方式
stages:
  - name: git-diff
    skill: git-diff-extractor
    config:
      base: "${args.base || 'HEAD~1'}"
      target: "${args.target || 'HEAD'}"
    output: changeManifest
```

## 注意事项

1. **性能考虑**:
   - 大型 diff 可能导致处理时间过长
   - 建议设置 max_files 和 max_diff_size 限制

2. **文件编码**:
   - 假设所有文件使用 UTF-8 编码
   - 二进制文件自动跳过

3. **符号链接**:
   - 自动解析符号链接
   - 忽略指向 node_modules 的链接

4. **子模块**:
   - 默认不处理子模块内的变更
   - 可通过配置启用子模块检查

---
**版本:** 1.1.0
**最后更新:** 2026-03-04
