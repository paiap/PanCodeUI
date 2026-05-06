# Code Guard - 前端代码守护者

前端代码自动化回归测试 Command，针对 Git 变更进行全面检查。

---

## 📁 项目结构

```
code-guard-project/
├── docs/
│   └── 技术方案.md              # 完整技术方案文档
│
├── commands/
│   └── code-guard.md            # 主命令定义
│
├── skills/
│   ├── git-diff-extractor/      # Skill 1: Git Diff 提取
│   │   └── SKILL.md
│   │
│   ├── static-analyzer/         # Skill 2: 静态分析
│   │   └── SKILL.md
│   │
│   ├── ai-semantic-reviewer/    # Skill 3: AI 语义审查
│   │   └── SKILL.md
│   │
│   └── test-impact-analyzer/    # Skill 4: 测试影响分析
│       └── SKILL.md
│
├── references/
│   ├── prompt-templates.md      # Prompt 模板集合
│   ├── check-rules.md           # 检查规则定义
│   └── severity-matrix.md       # 严重程度矩阵
│
└── assets/
    └── report-template.md       # 报告模板
```

---

## 🚀 快速开始

### 1. 安装

将文件复制到 Claude Code 配置目录：

```bash
# 复制 Command
cp commands/code-guard.md ~/.claude/commands/

# 复制 Skills
cp -r skills/* ~/.claude/skills/
```

### 2. 使用

```bash
# 基础用法
/code-guard

# 检查与 develop 分支的差异
/code-guard --base develop

# 跳过测试
/code-guard --skip-test
```

---

## 📋 检查维度

| 维度 | 说明 | 严重程度 |
|-----|------|---------|
| 语法错误 | TypeScript 编译错误 | CRITICAL |
| 类型错误 | 类型不匹配 | HIGH |
| 逻辑错误 | 条件判断、循环、状态管理 | HIGH |
| 边界错误 | 数组越界、空集合 | MEDIUM |
| 空值异常 | null/undefined 访问 | HIGH |
| 安全漏洞 | XSS、注入、敏感信息 | CRITICAL |
| 回归问题 | 测试失败 | HIGH |

---

## 🛡️ 决策规则

| 严重程度 | 数量 | 决策 |
|---------|------|------|
| CRITICAL | ≥ 1 | ❌ COMMIT: NO |
| HIGH | ≥ 3 | ❌ COMMIT: NO |
| HIGH | 1-2 | ⚠️ COMMIT: WARN |
| MEDIUM/LOW | 任意 | ✅ COMMIT: YES |

---

## 📖 文档

- [技术方案](./docs/技术方案.md) - 完整的架构设计和实现计划
- [检查规则](./references/check-rules.md) - 详细的检查规则定义
- [严重程度矩阵](./references/severity-matrix.md) - 决策逻辑说明
- [Prompt 模板](./references/prompt-templates.md) - AI 审查模板

---

## 🔧 配置

在项目根目录创建 `.codeguard.yml`，或复制示例配置：

```bash
cp .codeguard.example.yml .codeguard.yml
```

### 常用配置示例

```yaml
# 基础配置
base_branch: main

# 文件过滤
include:
  - "src/**/*.{ts,tsx,js,jsx}"
exclude:
  - "**/*.test.{ts,tsx}"
  - "**/*.spec.{ts,tsx}"
  - "**/node_modules/**"

# 规则配置
rules:
  typescript:
    enabled: true
    strict: true
  eslint:
    enabled: true
    max_warnings: 0
  security:
    enabled: true

# 严重程度覆盖（可选）
severity_overrides:
  NL-001: HIGH      # 空值检查
  ES-006: LOW       # console 语句降级

# 阈值配置
thresholds:
  critical: 0       # >= 1 阻塞
  high: 3           # >= 3 阻塞
  medium: 5         # >= 5 警告

# 测试配置
test:
  enabled: true
  framework: auto   # auto | vitest | jest | mocha
  coverage_threshold:
    lines: 80
    branches: 70
    functions: 80

# 报告配置
report:
  redact_secrets: true  # 脱敏敏感信息
  retention_days: 7
```

> 📖 完整配置选项请参考 [.codeguard.example.yml](./.codeguard.example.yml)

---

## 📊 架构图

```
┌─────────────────────────────────────────────────────────────────┐
│                    /code-guard                                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   │
│   │ Git Diff │ → │  Static  │ → │    AI    │ → │   Test   │   │
│   │ Extractor│   │ Analyzer │   │ Semantic │   │ Verifier │   │
│   └──────────┘   └──────────┘   └──────────┘   └──────────┘   │
│         │              │              │              │         │
│         ▼              ▼              ▼              ▼         │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │                   Report Aggregator                      │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📝 版本

- **版本**: 1.1.0
- **日期**: 2026-03-04
- **作者**: Claude Code
- **变更日志**:
  - v1.1.0: 安全增强、参数验证、并行执行、规则映射、报告脱敏
  - v1.0.0: 初始版本
