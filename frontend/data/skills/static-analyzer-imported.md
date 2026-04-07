---
name: static-analyzer
description: 静态代码分析器 - 执行 TypeScript 类型检查、ESLint 规范检查、导入检查
category: general
source: claude
version: 0.1.0
tools: []
triggerKeywords: []
createdAt: '2026-04-07'
---

# Static Analyzer

执行静态代码分析，检测语法、类型、规范问题。

## 职责

- 执行 TypeScript 类型检查
- 执行 ESLint 代码规范检查
- 检测未使用的导入和变量
- 检测循环依赖
- 生成结构化的检查报告

## 输入参数

```yaml
inputs:
  files: []                     # 待检查的文件列表（来自 git-diff-extractor）

  config:
    typescript:
      enabled: true
      strict: true
      noEmit: true
      config_file: "tsconfig.json"

    eslint:
      enabled: true
      max_warnings: 0
      fix: false
      config_file: ".eslintrc.js"

    imports:
      enabled: true
      check_unused: true
      check_circular: true

  fail_fast: true               # CRITICAL 问题立即停止
  timeout: 60000                # 超时时间（毫秒）
```

## 检查维度

### 1. TypeScript 类型检查 (CRITICAL)

**执行命令**:
```bash
tsc --noEmit --pretty false
```

**错误类型映射**:
| TypeScript 错误码 | 严重程度 | 说明 |
|------------------|---------|------|
| TS2339 | HIGH | 属性不存在 |
| TS2532 | HIGH | 对象可能为 undefined |
| TS2322 | HIGH | 类型不匹配 |
| TS2304 | CRITICAL | 找不到名称 |
| TS2307 | CRITICAL | 找不到模块 |
| TS2724 | MEDIUM | 重复标识符 |

**输出解析**:
```typescript
interface TypeScriptIssue {
  checker: 'typescript';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  file: string;
  line: number;
  column: number;
  message: string;
  code: string;           // TS 错误码
  suggestion?: string;
}
```

### 2. ESLint 检查 (HIGH/MEDIUM)

**执行命令**:
```bash
eslint {files} --format json --max-warnings 0
```

**规则严重程度映射**:
| ESLint 规则 | 严重程度 | 说明 |
|------------|---------|------|
| @typescript-eslint/no-explicit-any | MEDIUM | 使用 any 类型 |
| @typescript-eslint/no-unused-vars | HIGH | 未使用变量 |
| react-hooks/exhaustive-deps | CRITICAL | Hook 依赖缺失 |
| react-hooks/rules-of-hooks | CRITICAL | Hook 规则违反 |
| no-console | LOW | console 语句 |
| eqeqeq | HIGH | 应使用 === |
| no-var | MEDIUM | 应使用 let/const |

**输出解析**:
```typescript
interface ESLintIssue {
  checker: 'eslint';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  file: string;
  line: number;
  column: number;
  message: string;
  rule: string;          // ESLint 规则名
  suggestion?: string;
}
```

### 3. 导入检查 (MEDIUM)

#### 3.1 未使用的导入

**检测模式**:
```bash
# 使用 ESLint 规则
@typescript-eslint/no-unused-vars

# 或使用 grep 搜索
grep -r "import.*from" --include="*.ts" --include="*.tsx"
```

**示例问题**:
```typescript
// ❌ 未使用的导入
import { useState, useEffect, useCallback } from 'react';
// useCallback 未被使用

// ✅ 正确
import { useState, useEffect } from 'react';
```

#### 3.2 循环依赖

**检测命令**:
```bash
# 使用 madge 工具
npx madge --circular --extensions ts,tsx src/

# 或使用 dpdm 工具
npx dpdm src/index.ts --circular
```

**示例问题**:
```
// 循环依赖检测
src/services/user.ts -> src/store/userStore.ts -> src/services/user.ts
```

## 执行流程

### 步骤 1: 环境检测

```bash
# 检测 TypeScript
command -v tsc && tsc --version

# 检测 ESLint
command -v eslint && eslint --version

# 检测配置文件
ls tsconfig.json .eslintrc* package.json
```

### 步骤 2: TypeScript 检查

```bash
# 执行类型检查
cd {project_root}
tsc --noEmit --pretty false 2>&1

# 解析输出
# 示例输出:
# src/components/UserList.tsx(45,12): error TS2532: Object is possibly 'undefined'.
```

### 步骤 3: ESLint 检查

```bash
# 执行 ESLint
eslint {changed_files} --format json --max-warnings 0 2>&1

# 解析 JSON 输出
```

### 步骤 4: 导入检查

```bash
# 检查未使用导入（已包含在 ESLint 中）
# 检查循环依赖
npx madge --circular --extensions ts,tsx src/ 2>&1
```

### 步骤 5: 合并结果

合并所有检查结果，按严重程度排序。

### 步骤 6: 快速失败检查

```yaml
if fail_fast and critical_count > 0:
  skip_remaining_stages = true
  reason = "发现 CRITICAL 问题，跳过后续阶段"
```

## 输出格式

```json
{
  "meta": {
    "analyzed_at": "2026-03-03T15:30:00Z",
    "project_root": "/path/to/project",
    "files_analyzed": 5
  },
  "check_results": [
    {
      "checker": "typescript",
      "status": "failed",
      "execution_time_ms": 1234,
      "issues": [
        {
          "severity": "HIGH",
          "file": "src/components/UserList.tsx",
          "line": 45,
          "column": 12,
          "message": "Object is possibly 'undefined'",
          "code": "TS2532",
          "code_snippet": "user.profile.name",
          "suggestion": "使用可选链: user?.profile?.name"
        }
      ]
    },
    {
      "checker": "eslint",
      "status": "passed",
      "execution_time_ms": 567,
      "issues": []
    },
    {
      "checker": "imports",
      "status": "warning",
      "execution_time_ms": 234,
      "issues": [
        {
          "severity": "MEDIUM",
          "file": "src/utils/helper.ts",
          "line": 1,
          "column": 10,
          "message": "'useCallback' is defined but never used",
          "code": "unused-import",
          "suggestion": "移除未使用的导入"
        }
      ]
    }
  ],
  "summary": {
    "critical": 0,
    "high": 1,
    "medium": 1,
    "low": 0,
    "total": 2,
    "by_checker": {
      "typescript": { "passed": false, "issue_count": 1 },
      "eslint": { "passed": true, "issue_count": 0 },
      "imports": { "passed": false, "issue_count": 1 }
    }
  },
  "fail_fast_triggered": false,
  "recommendations": [
    {
      "priority": "HIGH",
      "issue": "TypeScript 类型错误",
      "action": "修复 src/components/UserList.tsx:45 的类型问题"
    }
  ]
}
```

## 错误处理

### TypeScript 未安装
```json
{
  "error": "TYPESCRIPT_NOT_FOUND",
  "message": "未找到 TypeScript 编译器",
  "suggestion": "请运行 npm install -D typescript 安装"
}
```

### ESLint 未配置
```json
{
  "error": "ESLINT_NOT_CONFIGURED",
  "message": "未找到 ESLint 配置文件",
  "suggestion": "请创建 .eslintrc.js 或 .eslintrc.json 配置文件",
  "fallback": "将跳过 ESLint 检查"
}
```

### 检查超时
```json
{
  "error": "ANALYSIS_TIMEOUT",
  "message": "静态分析超时（>60s）",
  "suggestion": "文件过多，建议分批检查"
}
```

## 使用示例

### 基础用法
```bash
# 作为独立 Skill 使用
/static-analyzer

# 检查特定文件
/static-analyzer src/components/UserList.tsx src/hooks/useUser.ts
```

### 在 code-guard 中使用
```yaml
stages:
  - name: static-analysis
    skill: static-analyzer
    input: changeManifest.changed_files
    config:
      fail_fast: true
    output: staticReport
```

## 配置建议

### tsconfig.json 推荐配置
```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true
  }
}
```

### .eslintrc.js 推荐配置
```javascript
module.exports = {
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:@typescript-eslint/recommended-requiring-type-checking',
    'plugin:react-hooks/recommended'
  ],
  rules: {
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unused-vars': 'error',
    'react-hooks/exhaustive-deps': 'error',
    'react-hooks/rules-of-hooks': 'error'
  }
}
```

---
**版本:** 1.1.0
**最后更新:** 2026-03-04
