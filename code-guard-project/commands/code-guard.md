---
name: code-guard
description: "前端代码自动化回归测试：Git Diff 检查 + 静态分析 + AI 语义审查 + 测试验证"
usage: "/code-guard [--base <branch>] [--skip-test] [--report-only] [--scope <scope>]"
aliases: ["cg", "guard", "code-review"]
---

# 代码守护者 - /code-guard

针对 Git 变更的前端代码进行全面自动化回归测试。

**重要：所有交流和文档必须使用中文**

## 参数说明

从 $ARGUMENTS 解析：

| 参数            | 类型    | 默认值 | 说明                                 |
| --------------- | ------- | ------ | ------------------------------------ |
| `--base`        | string  | HEAD~1 | 基准分支/提交（需验证，防止注入）    |
| `--target`      | string  | HEAD   | 目标分支/提交                        |
| `--skip-test`   | boolean | false  | 跳过测试验证阶段                     |
| `--report-only` | boolean | false  | 仅生成报告，不阻塞提交               |
| `--scope`       | string  | all    | 检查范围 (all/syntax/logic/security) |
| `--parallel`    | boolean | false  | 启用并行执行（AI审查与测试并行）     |
| `--redact`      | boolean | true   | 脱敏报告中的敏感信息                 |

## 执行流程

### 阶段 0: 初始化与参数验证

**安全检查**: 首先验证所有输入参数，

```typescript
// 验证 Git 引用参数（防止命令注入）
function validateGitRef(ref: string): boolean {
  if (ref.length > 256) return false;
  const validPattern = /^[a-zA-Z0-9_\-\.\/~]+$/;
  const dangerousPatterns = [/\.\./, /;|\||&|`|\$|\(|\)/, /\$\(/, /`/];
  return validPattern.test(ref) && !dangerousPatterns.some((p) => p.test(ref));
}

// 验证 scope 参数
function validateScope(scope: string): boolean {
  const validScopes = [
    "all",
    "syntax",
    "logic",
    "security",
    "syntax,logic",
    "syntax,security",
    "logic,security",
  ];
  return validScopes.includes(scope.toLowerCase());
}
```

显示启动信息：

```
🛡️ 代码守护者启动 (v1.1.0)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 检查范围: {base}...{target}
⚙️  检查模式: {scope}
🧪 测试验证: {skip-test ? '跳过' : '启用'}
🔗 并行执行: {parallel ? '启用' : '禁用'}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### 阶段 1: Git Diff 提取

调用 `git-diff-extractor` skill:

```
📂 阶段 1/5: Git Diff 提取
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔍 正在分析代码变更...
```

**执行步骤**:

1. 执行 `git diff --name-status {base}...{target}` 获取变更文件列表
2. 执行 `git diff --unified=3 {base}...{target}` 获取详细 diff
3. 过滤文件（只保留 .ts, .tsx, .js, .jsx）
4. 生成 `changeManifest`

**输出**: `changeManifest.json`

```
✅ 发现 {n} 个变更文件
   - 新增: {added}
   - 修改: {modified}
   - 删除: {deleted}
```

### 阶段 2: 静态分析

调用 `static-analyzer` skill:

```
🔬 阶段 2/5: 静态分析
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏳ 正在执行静态代码分析...
```

**执行步骤**:

1. **TypeScript 检查**: `tsc --noEmit`
2. **ESLint 检查**: `eslint {changed_files} --max-warnings=0`
3. **导入检查**: 未使用导入、循环依赖

**严重程度判定**:
| 问题类型 | 严重程度 | 处理方式 |
|---------|---------|---------|
| TypeScript 编译错误 | 🔴 CRITICAL | 立即停止 |
| TypeScript 类型错误 | 🔴 CRITICAL | 立即停止 |
| ESLint 错误 | 🟠 HIGH | 继续执行 |
| ESLint 警告 | 🟡 MEDIUM | 继续执行 |

**输出**: `staticReport.json`

```
✅ 静态分析完成
   - CRITICAL: {critical}
   - HIGH: {high}
   - MEDIUM: {medium}
   - LOW: {low}
```

**快速失败检查**:

- 如果 `CRITICAL > 0`，跳过后续阶段，直接生成报告

### 阶段 3: AI 语义审查与测试验证（可并行）

调用 `ai-semantic-reviewer` skill:

```
🤖 阶段 3/5: AI 语义审查与测试验证
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🧠 正在进行 AI 语义分析...
```

**审查维度**:

1. **逻辑错误 (HIGH)**
   - 条件判断错误
   - 循环边界错误
   - 状态管理错误
   - 异步处理错误

2. **边界错误 (MEDIUM)**
   - 数组越界访问
   - 数值边界溢出
   - 空集合处理

3. **空值异常 (HIGH)**
   - null/undefined 访问
   - 可选链缺失
   - 默认值缺失

4. **安全漏洞 (CRITICAL)**
   - XSS 风险
   - 敏感信息暴露
   - 注入风险

**输出**: `semanticReport.json`

```
✅ AI 语义审查完成
   - CRITICAL: {critical}
   - HIGH: {high}
   - MEDIUM: {medium}
   - LOW: {low}
```

### 阶段 4: 测试验证

调用 `test-impact-analyzer` skill:

```
🧪 阶段 4/5: 测试验证（与阶段 3 可并行）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 正在执行受影响的测试...
```

**执行步骤**:

1. 识别变更文件关联的测试
2. 执行受影响的单元测试
3. 执行关联的 E2E 测试（如有）
4. 收集测试结果和覆盖率

**输出**: `testReport.json`

```
✅ 测试验证完成
   - 总测试数: {total}
   - 通过: {passed}
   - 失败: {failed}
   - 覆盖率: {coverage}%
```

### 阶段 5: 报告汇总

生成最终报告：

```
📊 阶段 5/5: 报告汇总与脱敏
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📝 正在生成报告...
```

## 决策规则

| 严重程度 | 数量阈值 | 决策            | 说明         |
| -------- | -------- | --------------- | ------------ |
| CRITICAL | ≥ 1      | ❌ COMMIT: NO   | 必须修复     |
| HIGH     | ≥ 3      | ❌ COMMIT: NO   | 建议修复     |
| HIGH     | 1-2      | ⚠️ COMMIT: WARN | 警告但可提交 |
| MEDIUM   | ≥ 5      | ⚠️ COMMIT: WARN | 建议修复     |
| LOW      | 任意     | ✅ COMMIT: YES  | 可选修复     |

**特殊情况**:

- `--report-only` 模式下，始终输出 `✅ COMMIT: YES`，仅作参考
- `--skip-test` 模式下，不执行测试相关决策

## 输出报告

报告保存至: `code-guard-report-{timestamp}.md`

```markdown
# 代码守护报告

## 执行摘要

| 指标            | 值  |
| --------------- | --- |
| 检查文件数      | X   |
| 发现问题数      | Y   |
| 严重 (CRITICAL) | A   |
| 高危 (HIGH)     | B   |
| 中等 (MEDIUM)   | C   |
| 低危 (LOW)      | D   |
| 测试通过率      | Z%  |

## 决策

[决策结果]

## 问题详情

### 🔴 CRITICAL (A)

[问题列表]

### 🟠 HIGH (B)

[问题列表]

### 🟡 MEDIUM (C)

[问题列表]

### 🟢 LOW (D)

[问题列表]

## 测试结果

[测试结果摘要]

## 建议操作

[按优先级排序的修复建议]
```

## 使用示例

```bash
# 基础用法：检查最近一次提交
/code-guard

# 检查与 develop 分支的差异
/code-guard --base develop

# 检查与特定提交的差异
/code-guard --base abc123

# 仅生成报告，不阻塞
/code-guard --report-only

# 跳过测试（快速检查）
/code-guard --skip-test

# 仅检查语法和逻辑
/code-guard --scope syntax,logic

# 完整检查并指定基准分支
/code-guard --base origin/main
```

## 退出码

| 退出码 | 含义               |
| ------ | ------------------ |
| 0      | 检查通过，可以提交 |
| 1      | 存在 CRITICAL 问题 |
| 2      | 存在过多 HIGH 问题 |
| 3      | 测试失败           |

## 配置文件

可在项目根目录创建 `.codeguard.yml` 进行配置：

```yaml
# 基础配置
base_branch: main

# 文件过滤
include:
  - "src/**/*.{ts,tsx}"
exclude:
  - "**/*.test.{ts,tsx}"
  - "**/*.stories.{ts,tsx}"

# 严重程度阈值
thresholds:
  critical: 0
  high: 2
  medium: 5

# 测试配置
test:
  enabled: true
  framework: vitest
  coverage_threshold: 80

# AI 审查配置
ai_review:
  enabled: true
  check_logic: true
  check_boundary: true
  check_null: true
  check_security: true
```

## 成功标准

- [ ] 无 CRITICAL 问题
- [ ] HIGH 问题 < 3
- [ ] 测试通过率 100%
- [ ] 无未处理的空值异常

## 错误处理

### Git 相关错误

- 非 Git 仓库：提示用户初始化 Git
- 无变更：提示当前没有待检查的变更

### 依赖缺失

- TypeScript 未安装：提示安装 TypeScript
- ESLint 未配置：使用默认配置或提示配置

### 超时处理

- 静态分析超时（>60s）：提示文件过多，建议分批
- AI 审查超时（>120s）：提示 diff 过大，建议拆分

收到命令后立即执行此工作流程。
