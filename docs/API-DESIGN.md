# API 接口设计

**Base URL**：`https://api.example.com/v1`  
**认证方式**：Bearer JWT / API Key（Header: `X-API-Key`）  
**数据格式**：JSON  
**版本**：v1.0-draft

---

## 1. 通用约定

### 1.1 响应结构

```json
{
  "code": 0,
  "message": "success",
  "data": {},
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 100
  }
}
```

### 1.2 错误码

| code | HTTP | 说明 |
|------|------|------|
| 0 | 200 | 成功 |
| 40001 | 400 | 参数校验失败 |
| 40101 | 401 | 未认证 |
| 40301 | 403 | 无权限 |
| 40401 | 404 | 资源不存在 |
| 40901 | 409 | 资源冲突 |
| 50001 | 500 | 服务器错误 |

### 1.3 分页参数

| 参数 | 类型 | 默认 | 说明 |
|------|------|------|------|
| page | int | 1 | 页码 |
| pageSize | int | 20 | 每页条数，最大 100 |
| sortBy | string | createdAt | 排序字段 |
| sortOrder | string | desc | asc / desc |

---

## 2. 认证模块

### POST /auth/login

用户登录。

**Request:**
```json
{
  "email": "admin@example.com",
  "password": "******"
}
```

**Response:**
```json
{
  "code": 0,
  "data": {
    "accessToken": "eyJhbG...",
    "refreshToken": "eyJhbG...",
    "expiresIn": 3600,
    "user": {
      "id": "usr_001",
      "name": "张三",
      "role": "security_admin",
      "orgId": "org_root"
    }
  }
}
```

### POST /auth/refresh

刷新 Token。

### POST /auth/logout

注销（可选黑名单 Token）。

---

## 3. 组织管理

### GET /organizations

获取组织树。

**Query:** `parentId`（可选，默认 root）

**Response:**
```json
{
  "code": 0,
  "data": [
    {
      "id": "org_001",
      "name": "集团总部",
      "code": "HQ",
      "parentId": null,
      "level": 1,
      "contactName": "李四",
      "contactEmail": "lisi@example.com",
      "childrenCount": 3,
      "assetCount": 1250,
      "createdAt": "2026-01-01T00:00:00Z"
    }
  ]
}
```

### POST /organizations

创建组织。

**Request:**
```json
{
  "name": "华东分公司",
  "code": "EAST",
  "parentId": "org_001",
  "contactName": "王五",
  "contactEmail": "wangwu@example.com"
}
```

### PUT /organizations/:id

更新组织。

### DELETE /organizations/:id

删除组织（需无子组织或强制迁移）。

---

## 4. 资产线索

### GET /clues

线索列表。

**Query:** `orgId`, `type`, `status`, `keyword`

| type 枚举 | 说明 |
|-----------|------|
| domain | 主域名 |
| ip_cidr | IP 段 |
| icp_name | ICP 备案主体 |
| cert_cn | 证书 CN |
| keyword | 关键词 |
| email_suffix | 邮箱后缀 |

### POST /clues

创建线索。

**Request:**
```json
{
  "orgId": "org_001",
  "type": "domain",
  "value": "example.com",
  "description": "集团主域",
  "authorized": true,
  "authorizedAt": "2026-06-01"
}
```

### PUT /clues/:id

更新线索。

### DELETE /clues/:id

删除线索。

---

## 5. 测绘任务

### GET /scan-tasks

任务列表。

**Query:** `orgId`, `status`, `startDate`, `endDate`

| status 枚举 | 说明 |
|-------------|------|
| pending | 待执行 |
| running | 执行中 |
| completed | 已完成 |
| failed | 失败 |
| cancelled | 已取消 |

### POST /scan-tasks

创建测绘任务。

**Request:**
```json
{
  "orgId": "org_001",
  "name": "2026-Q2 全网测绘",
  "clueIds": ["clue_001", "clue_002"],
  "scanTypes": ["subdomain", "port", "fingerprint", "cert"],
  "schedule": {
    "type": "once",
    "cron": null
  },
  "options": {
    "subdomainDepth": 3,
    "portRange": "top1000",
    "concurrency": 50,
    "timeout": 5000
  }
}
```

**Pseudocode — 创建任务业务逻辑:**
```
FUNCTION createScanTask(request, user):
  VALIDATE user has permission on request.orgId
  VALIDATE all clueIds belong to org and authorized = true
  task = INSERT scan_tasks (status=pending, createdBy=user.id)
  FOR EACH clueId IN request.clueIds:
    INSERT scan_task_clues (taskId, clueId)
  ENQUEUE scan_queue WITH taskId
  RETURN task
```

### GET /scan-tasks/:id

任务详情（含进度）。

**Response:**
```json
{
  "code": 0,
  "data": {
    "id": "task_001",
    "name": "2026-Q2 全网测绘",
    "status": "running",
    "progress": {
      "totalSteps": 4,
      "completedSteps": 2,
      "percent": 50,
      "currentStep": "fingerprint"
    },
    "stats": {
      "assetsDiscovered": 320,
      "assetsUpdated": 45,
      "assetsNew": 275
    },
    "startedAt": "2026-06-09T08:00:00Z",
    "estimatedFinishAt": "2026-06-09T09:30:00Z"
  }
}
```

### POST /scan-tasks/:id/cancel

取消任务。

### POST /scan-tasks/:id/retry

失败任务重试。

---

## 6. 资产管理

### GET /assets

资产列表 / 搜索。

**Query:**
- 普通过滤：`orgId`, `type`, `status`, `tag`, `ownerId`
- 高级搜索：`q`（FOFA 语法，如 `domain="example.com" && port="443"`）

**Response:**
```json
{
  "code": 0,
  "data": [
    {
      "id": "ast_001",
      "type": "web",
      "identifier": "https://www.example.com:443",
      "domain": "www.example.com",
      "ip": "203.0.113.10",
      "port": 443,
      "protocol": "https",
      "title": "Example Corp",
      "fingerprint": {
        "server": "nginx/1.24",
        "app": "Vue.js",
        "framework": null
      },
      "status": "confirmed",
      "category": "known",
      "importance": "high",
      "orgId": "org_001",
      "ownerId": "usr_002",
      "tags": ["production", "external"],
      "firstSeenAt": "2026-01-15T00:00:00Z",
      "lastSeenAt": "2026-06-09T07:00:00Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 1250 }
}
```

### GET /assets/:id

资产详情。

### PUT /assets/:id

更新资产（状态、标签、重要性、责任人）。

**Request:**
```json
{
  "status": "confirmed",
  "category": "known",
  "importance": "high",
  "ownerId": "usr_002",
  "businessSystem": "官网",
  "tags": ["production"]
}
```

### POST /assets/:id/claim

资产认领。

**Request:**
```json
{
  "businessSystem": "营销官网",
  "purpose": "对外品牌展示",
  "ownerId": "usr_002"
}
```

### POST /assets/:id/ignore

标记忽略。

### GET /assets/:id/changes

变更历史。

### GET /assets/:id/relations

关联资产（图谱数据）。

**Response:**
```json
{
  "code": 0,
  "data": {
    "nodes": [
      { "id": "ast_001", "type": "web", "label": "www.example.com" },
      { "id": "ast_002", "type": "ip", "label": "203.0.113.10" }
    ],
    "edges": [
      { "source": "ast_001", "target": "ast_002", "relation": "resolves_to" }
    ]
  }
}
```

### POST /assets/export

批量导出。

**Request:**
```json
{
  "filters": { "orgId": "org_001", "status": "confirmed" },
  "format": "csv",
  "fields": ["identifier", "type", "ip", "port", "owner", "lastSeenAt"]
}
```

### POST /assets/expand

拓线查询。

**Request:**
```json
{
  "seedType": "ip",
  "seedValue": "203.0.113.10",
  "depth": 2,
  "methods": ["c_segment", "cert", "icp"]
}
```

---

## 7. 监测与告警

### GET /monitor/policies

监测策略列表。

### POST /monitor/policies

创建监测策略。

**Request:**
```json
{
  "orgId": "org_001",
  "name": "默认 24h 监测",
  "interval": "24h",
  "enabled": true,
  "scope": {
    "assetStatus": ["confirmed", "pending_confirm"],
    "assetTypes": ["web", "ip", "api"]
  }
}
```

### GET /alerts

告警列表。

**Query:** `orgId`, `status`, `severity`, `type`, `startDate`, `endDate`

| type 枚举 | 说明 |
|-----------|------|
| new_asset | 新资产 |
| port_change | 端口变化 |
| fingerprint_change | 指纹变化 |
| cert_change | 证书变化 |
| re_exposed | 重新暴露 |
| risk_detected | 风险检出 |

### GET /alerts/:id

告警详情。

### PUT /alerts/:id

更新告警状态。

**Request:**
```json
{
  "status": "acknowledged",
  "comment": "已确认，准备建工单"
}
```

### POST /alerts/:id/false-positive

标记误报。

### POST /alerts/:id/create-ticket

从告警创建工单。

---

## 8. 风险管理

### GET /risks

风险列表。

**Query:** `orgId`, `severity`, `status`, `assetId`, `cveId`

### GET /risks/:id

风险详情。

### PUT /risks/:id

更新风险状态。

**Request:**
```json
{
  "status": "accepted",
  "reason": "内网隔离，外部不可利用"
}
```

### GET /attack-paths

攻击路径列表。

### GET /attack-paths/:id

攻击路径详情（图谱）。

### POST /risks/recalculate

触发组织风险重算。

---

## 9. 工单

### GET /tickets

工单列表。

**Query:** `orgId`, `status`, `assigneeId`, `priority`

### POST /tickets

创建工单。

**Request:**
```json
{
  "title": "修复 www.example.com Apache 漏洞",
  "description": "CVE-2024-xxxx，需升级至 2.4.60",
  "priority": "high",
  "assigneeId": "usr_002",
  "orgId": "org_001",
  "relatedAssetIds": ["ast_001"],
  "relatedRiskIds": ["risk_001"],
  "relatedAlertIds": ["alert_001"],
  "slaHours": 72
}
```

### GET /tickets/:id

工单详情（含评论、操作记录）。

### PUT /tickets/:id

更新工单。

### POST /tickets/:id/comments

添加评论。

### POST /tickets/:id/verify

触发复验。

**Pseudocode — 工单复验:**
```
FUNCTION verifyTicket(ticketId, user):
  ticket = GET ticket BY id
  VALIDATE ticket.status == pending_verify
  results = RUN rescan ON ticket.relatedAssetIds
  IF all risks resolved:
    UPDATE ticket.status = closed, closedAt = now()
    UPDATE related risks.status = fixed
  ELSE:
    UPDATE ticket.status = reopened
    NOTIFY assignee
  RETURN results
```

### GET /tickets/stats

工单统计（开放/逾期/关闭率）。

---

## 10. 报表

### GET /dashboard/overview

仪表盘概览。

**Query:** `orgId`, `dateRange`

**Response:**
```json
{
  "code": 0,
  "data": {
    "assets": {
      "total": 1250,
      "newThisWeek": 32,
      "shadow": 18,
      "unmanaged": 7
    },
    "risks": {
      "critical": 3,
      "high": 15,
      "medium": 42,
      "low": 88
    },
    "tickets": {
      "open": 12,
      "overdue": 2,
      "closedThisMonth": 45,
      "mttrHours": 36
    },
    "trends": {
      "assetGrowth": [{ "date": "2026-06-01", "count": 1200 }],
      "riskTrend": [{ "date": "2026-06-01", "critical": 5 }]
    }
  }
}
```

### POST /reports/generate

生成报告。

**Request:**
```json
{
  "type": "compliance",
  "template": "djbh_level2",
  "orgId": "org_001",
  "dateRange": { "start": "2026-01-01", "end": "2026-06-09" },
  "format": "pdf"
}
```

### GET /reports/:id

报告状态 / 下载链接。

### GET /report-subscriptions

报告订阅列表。

### POST /report-subscriptions

创建订阅。

---

## 11. 系统管理

### GET /users

用户列表。

### POST /users

创建用户。

### PUT /users/:id

更新用户。

### GET /audit-logs

审计日志。

**Query:** `userId`, `action`, `startDate`, `endDate`

### GET /settings/scan

扫描全局配置。

### PUT /settings/scan

更新扫描配置。

### GET /settings/notifications

通知渠道配置。

### POST /settings/notifications/test

测试通知发送。

---

## 12. Webhook 事件

系统可向客户配置的 Webhook URL 推送事件。

| 事件 | 说明 |
|------|------|
| asset.discovered | 发现新资产 |
| asset.changed | 资产变更 |
| alert.created | 新告警 |
| risk.detected | 新风险 |
| ticket.overdue | 工单逾期 |
| scan.completed | 测绘完成 |

**Payload 示例:**
```json
{
  "event": "alert.created",
  "timestamp": "2026-06-09T08:00:00Z",
  "data": {
    "alertId": "alert_001",
    "type": "new_asset",
    "severity": "medium",
    "orgId": "org_001",
    "summary": "发现新子域 api.example.com"
  }
}
```

---

## 13. 速率限制

| 级别 | 限制 |
|------|------|
| 普通 API | 100 req/min |
| 搜索 API | 30 req/min |
| 导出 API | 5 req/hour |
| 测绘任务创建 | 10 req/day per org |

响应 Header：`X-RateLimit-Remaining`, `X-RateLimit-Reset`
