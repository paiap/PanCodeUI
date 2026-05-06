# 代码守护报告模板

代码守护者生成的报告模板。

---

```markdown
# 代码守护报告

> 生成时间: ${timestamp}
> 检查范围: ${base}...${target}
> 项目: ${project_name}

---

## 📊 执行摘要

| 指标 | 值 |
|-----|---|
| 检查文件数 | ${files_checked} |
| 发现问题数 | ${total_issues} |
| 🔴 严重 (CRITICAL) | ${critical_count} |
| 🟠 高危 (HIGH) | ${high_count} |
| 🟡 中等 (MEDIUM) | ${medium_count} |
| 🟢 低危 (LOW) | ${low_count} |
| 健康分数 | ${health_score}/100 |
| 测试通过率 | ${test_pass_rate}% |
| 代码覆盖率 | ${code_coverage}% |
| 检查耗时 | ${duration}s |

---

## 🎯 决策

${decision_icon} **COMMIT: ${decision}**

> ${decision_reason}

${if blocking_issues.length > 0}
### 阻塞问题

| # | 类别 | 位置 | 问题 | 建议 |
|---|-----|------|------|------|
${for issue in blocking_issues}
| ${issue.id} | ${issue.category} | ${issue.location} | ${issue.message} | ${issue.recommendation} |
${endfor}
${endif}

---

## 📂 变更文件

### 检查的文件 (${files_checked})

${for file in changed_files}
- ${file.change_type_icon} \`${file.path}\` (+${file.additions}/-${file.deletions})
${endfor}

### 文件类型分布

| 类型 | 数量 |
|-----|------|
${for type in file_types}
| ${type.name} | ${type.count} |
${endfor}

---

## 🔬 静态分析结果

### TypeScript 检查

状态: ${typescript_status}

${if typescript_issues.length > 0}
| 严重程度 | 位置 | 错误码 | 信息 | 建议 |
|---------|------|--------|------|------|
${for issue in typescript_issues}
| ${issue.severity_icon} | ${issue.location} | ${issue.code} | ${issue.message} | ${issue.suggestion} |
${endfor}
${else}
✅ 无 TypeScript 错误
${endif}

### ESLint 检查

状态: ${eslint_status}

${if eslint_issues.length > 0}
| 严重程度 | 位置 | 规则 | 信息 | 建议 |
|---------|------|------|------|------|
${for issue in eslint_issues}
| ${issue.severity_icon} | ${issue.location} | ${issue.rule} | ${issue.message} | ${issue.suggestion} |
${endfor}
${else}
✅ 无 ESLint 错误
${endif}

---

## 🤖 AI 语义审查结果

### 逻辑错误 (HIGH)

${if logic_errors.length > 0}
| # | 位置 | 问题类型 | 代码片段 | 建议 | 工作量 |
|---|------|---------|---------|------|-------|
${for issue in logic_errors}
| ${issue.id} | ${issue.location} | ${issue.type} | \`${issue.code_snippet}\` | ${issue.recommendation} | ${issue.effort} |
${endfor}
${else}
✅ 未发现逻辑错误
${endif}

### 边界条件 (MEDIUM)

${if boundary_errors.length > 0}
| # | 位置 | 问题类型 | 代码片段 | 建议 | 工作量 |
|---|------|---------|---------|------|-------|
${for issue in boundary_errors}
| ${issue.id} | ${issue.location} | ${issue.type} | \`${issue.code_snippet}\` | ${issue.recommendation} | ${issue.effort} |
${endfor}
${else}
✅ 未发现边界问题
${endif}

### 空值异常 (HIGH)

${if null_errors.length > 0}
| # | 位置 | 代码片段 | 问题 | 建议 | 工作量 |
|---|------|---------|------|------|-------|
${for issue in null_errors}
| ${issue.id} | ${issue.location} | \`${issue.code_snippet}\` | ${issue.message} | ${issue.recommendation} | ${issue.effort} |
${endfor}
${else}
✅ 未发现空值异常
${endif}

### 安全漏洞 (CRITICAL)

${if security_issues.length > 0}
| # | 位置 | 漏洞类型 | 代码片段 | 建议 | 工作量 |
|---|------|---------|---------|------|-------|
${for issue in security_issues}
| ${issue.id} | ${issue.location} | ${issue.type} | \`${issue.code_snippet}\` | ${issue.recommendation} | ${issue.effort} |
${endfor}
${else}
✅ 未发现安全漏洞
${endif}

---

## 🧪 测试结果

### 单元测试

| 指标 | 值 |
|-----|---|
| 总测试数 | ${test_total} |
| 通过 | ${test_passed} ✅ |
| 失败 | ${test_failed} ❌ |
| 跳过 | ${test_skipped} ⏭️ |
| 通过率 | ${test_pass_rate}% |
| 执行时间 | ${test_duration}s |

${if test_failures.length > 0}
### 失败的测试

| 测试文件 | 测试名称 | 错误信息 | 相关源码 |
|---------|---------|---------|---------|
${for failure in test_failures}
| ${failure.file} | ${failure.name} | ${failure.error} | ${failure.related_source} |
${endfor}
${endif}

### 代码覆盖率

| 类型 | 覆盖率 | 状态 |
|-----|--------|------|
| 行覆盖率 | ${line_coverage}% | ${line_coverage_status} |
| 分支覆盖率 | ${branch_coverage}% | ${branch_coverage_status} |
| 函数覆盖率 | ${function_coverage}% | ${function_coverage_status} |
| 语句覆盖率 | ${statement_coverage}% | ${statement_coverage_status} |

覆盖率阈值: ${coverage_threshold}%

### 受影响的测试文件

${for test in affected_tests}
- \`${test}\`
${endfor}

---

## 📋 问题详情

### 🔴 CRITICAL (${critical_count})

${if critical_issues.length > 0}
| # | 类别 | 位置 | 问题描述 | 建议 | 工作量 |
|---|-----|------|---------|------|-------|
${for issue in critical_issues}
| ${issue.id} | ${issue.category} | ${issue.location} | ${issue.message} | ${issue.recommendation} | ${issue.effort} |
${endfor}
${else}
✅ 无严重问题
${endif}

### 🟠 HIGH (${high_count})

${if high_issues.length > 0}
| # | 类别 | 位置 | 问题描述 | 建议 | 工作量 |
|---|-----|------|---------|------|-------|
${for issue in high_issues}
| ${issue.id} | ${issue.category} | ${issue.location} | ${issue.message} | ${issue.recommendation} | ${issue.effort} |
${endfor}
${else}
✅ 无高危问题
${endif}

### 🟡 MEDIUM (${medium_count})

${if medium_issues.length > 0}
| # | 类别 | 位置 | 问题描述 | 建议 | 工作量 |
|---|-----|------|---------|------|-------|
${for issue in medium_issues}
| ${issue.id} | ${issue.category} | ${issue.location} | ${issue.message} | ${issue.recommendation} | ${issue.effort} |
${endfor}
${else}
✅ 无中等问题
${endif}

### 🟢 LOW (${low_count})

${if low_issues.length > 0}
| # | 类别 | 位置 | 问题描述 | 建议 | 工作量 |
|---|-----|------|---------|------|-------|
${for issue in low_issues}
| ${issue.id} | ${issue.category} | ${issue.location} | ${issue.message} | ${issue.recommendation} | ${issue.effort} |
${endfor}
${else}
✅ 无低危问题
${endif}

---

## ✅ 建议操作

按优先级排序的修复建议：

${for action in recommendations}
${action.priority}. **[${action.severity}]** ${action.action}
   - 位置: \`${action.location}\`
   ${if action.related_source}
   - 相关源码: \`${action.related_source}\`
   ${endif}
${endfor}

---

## 📈 检查阶段耗时

| 阶段 | 耗时 | 状态 |
|-----|------|------|
| Git Diff 提取 | ${git_diff_time}ms | ✅ |
| 静态分析 | ${static_analysis_time}ms | ${static_analysis_status} |
| AI 语义审查 | ${semantic_review_time}ms | ${semantic_review_status} |
| 测试验证 | ${test_verification_time}ms | ${test_verification_status} |
| 报告生成 | ${report_generation_time}ms | ✅ |
| **总计** | **${total_time}ms** | - |

---

## 🔗 相关链接

- [检查规则说明](../references/check-rules.md)
- [严重程度矩阵](../references/severity-matrix.md)
- [规则 ID 映射](../references/rule-id-mapping.md)
- [报告脱敏指南](../references/report-sanitizer.md)
- [示例配置](../.codeguard.example.yml)

---

*报告由代码守护者自动生成*
*版本: ${version}*
```

---

## 模板变量说明

| 变量 | 类型 | 说明 |
|-----|------|------|
| `${timestamp}` | string | 报告生成时间 |
| `${base}` | string | 基准分支/提交 |
| `${target}` | string | 目标分支/提交 |
| `${project_name}` | string | 项目名称 |
| `${files_checked}` | number | 检查的文件数量 |
| `${total_issues}` | number | 问题总数 |
| `${critical_count}` | number | 严重问题数量 |
| `${high_count}` | number | 高危问题数量 |
| `${medium_count}` | number | 中等问题数量 |
| `${low_count}` | number | 低危问题数量 |
| `${health_score}` | number | 健康分数 (0-100) |
| `${test_pass_rate}` | number | 测试通过率 (%) |
| `${code_coverage}` | number | 代码覆盖率 (%) |
| `${duration}` | number | 检查耗时 (秒) |
| `${decision}` | string | 决策结果 (YES/NO/WARN) |
| `${decision_reason}` | string | 决策原因 |
| `${decision_icon}` | string | 决策图标 (✅/❌/⚠️) |
