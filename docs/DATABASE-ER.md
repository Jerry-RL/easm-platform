# 数据库 ER 设计

**版本**：v1.0-draft  
**主库**：PostgreSQL（业务台账、关系型数据）  
**文档库**：MongoDB（测绘原始结果、指纹快照）  
**缓存/队列**：Redis

---

## 1. ER 关系总览

```mermaid
erDiagram
    organizations ||--o{ organizations : parent
    organizations ||--o{ asset_clues : has
    organizations ||--o{ assets : owns
    organizations ||--o{ users : belongs

    asset_clues ||--o{ scan_task_clues : used_in
    scan_tasks ||--o{ scan_task_clues : includes
    scan_tasks ||--o{ scan_task_logs : produces

    assets ||--o{ asset_changes : history
    assets ||--o{ asset_relations : graph
    assets ||--o{ asset_tags : tagged
    assets ||--o{ risks : has
    assets ||--o{ alerts : triggers

    risks ||--o{ tickets : resolves
    alerts ||--o{ tickets : creates
    users ||--o{ tickets : assigned
    users ||--o{ ticket_comments : writes

    monitor_policies ||--o{ alerts : generates
    organizations ||--o{ monitor_policies : configures
```

---

## 2. PostgreSQL 表结构

### 2.1 组织与用户

#### organizations — 组织表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 组织 ID |
| name | VARCHAR(128) | NOT NULL | 组织名称 |
| code | VARCHAR(64) | UNIQUE | 组织编码 |
| parent_id | UUID | FK → organizations.id | 父组织 |
| level | SMALLINT | NOT NULL DEFAULT 1 | 层级 |
| contact_name | VARCHAR(64) | | 联系人 |
| contact_email | VARCHAR(128) | | 联系邮箱 |
| status | VARCHAR(20) | DEFAULT 'active' | active / disabled |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**索引：** `idx_org_parent_id`, `idx_org_code`

#### users — 用户表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| email | VARCHAR(128) | UNIQUE NOT NULL | 登录邮箱 |
| password_hash | VARCHAR(255) | NOT NULL | bcrypt |
| name | VARCHAR(64) | NOT NULL | 姓名 |
| role | VARCHAR(32) | NOT NULL | 角色枚举 |
| org_id | UUID | FK → organizations.id | 所属组织 |
| data_scope | VARCHAR(32) | DEFAULT 'org_tree' | all / org_tree / org_only |
| status | VARCHAR(20) | DEFAULT 'active' | |
| last_login_at | TIMESTAMPTZ | | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**索引：** `idx_users_org_id`, `idx_users_email`

#### audit_logs — 审计日志

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGSERIAL | PK | |
| user_id | UUID | FK | |
| org_id | UUID | FK | |
| action | VARCHAR(64) | NOT NULL | 操作类型 |
| resource_type | VARCHAR(32) | | asset / ticket / ... |
| resource_id | VARCHAR(64) | | |
| ip_address | INET | | |
| user_agent | TEXT | | |
| detail | JSONB | | 变更详情 |
| result | VARCHAR(20) | | success / fail |
| created_at | TIMESTAMPTZ | NOT NULL | |

**索引：** `idx_audit_user_id`, `idx_audit_created_at`, `idx_audit_resource`

---

### 2.2 线索与测绘

#### asset_clues — 资产线索

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK NOT NULL | |
| type | VARCHAR(32) | NOT NULL | domain / ip_cidr / ... |
| value | VARCHAR(512) | NOT NULL | 线索值 |
| description | TEXT | | |
| authorized | BOOLEAN | DEFAULT false | 是否授权 |
| authorized_at | DATE | | 授权日期 |
| status | VARCHAR(20) | DEFAULT 'active' | |
| created_by | UUID | FK → users.id | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**索引：** `idx_clues_org_id`, `idx_clues_type_value` (UNIQUE per org)

#### scan_tasks — 测绘任务

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK NOT NULL | |
| name | VARCHAR(128) | NOT NULL | |
| status | VARCHAR(20) | NOT NULL | pending/running/... |
| scan_types | JSONB | | ["subdomain","port",...] |
| options | JSONB | | 扫描参数 |
| schedule_type | VARCHAR(20) | DEFAULT 'once' | once / cron |
| cron_expr | VARCHAR(64) | | |
| progress | JSONB | | 进度信息 |
| stats | JSONB | | 统计结果 |
| error_message | TEXT | | |
| started_at | TIMESTAMPTZ | | |
| finished_at | TIMESTAMPTZ | | |
| created_by | UUID | FK | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**索引：** `idx_scan_tasks_org_status`, `idx_scan_tasks_created_at`

#### scan_task_clues — 任务-线索关联

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| task_id | UUID | FK → scan_tasks.id | |
| clue_id | UUID | FK → asset_clues.id | |

**UNIQUE:** `(task_id, clue_id)`

#### scan_task_logs — 任务日志

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGSERIAL | PK | |
| task_id | UUID | FK | |
| level | VARCHAR(10) | | info / warn / error |
| step | VARCHAR(32) | | subdomain / port / ... |
| message | TEXT | | |
| created_at | TIMESTAMPTZ | NOT NULL | |

---

### 2.3 资产台账

#### assets — 资产主表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK NOT NULL | |
| type | VARCHAR(32) | NOT NULL | ip/domain/web/api/... |
| identifier | VARCHAR(512) | NOT NULL | 唯一标识 URL/IP:port |
| domain | VARCHAR(256) | | |
| ip | INET | | |
| port | INTEGER | | |
| protocol | VARCHAR(16) | | http/https/tcp/... |
| title | VARCHAR(512) | | Web Title |
| fingerprint | JSONB | | 指纹快照 |
| ssl_cert | JSONB | | 证书信息 |
| status | VARCHAR(32) | NOT NULL | discovered/pending_confirm/... |
| category | VARCHAR(32) | | known/shadow/unmanaged/invalid |
| importance | VARCHAR(16) | DEFAULT 'medium' | critical/high/medium/low |
| owner_id | UUID | FK → users.id | 责任人 |
| business_system | VARCHAR(128) | | 业务系统名 |
| source_clue_id | UUID | FK → asset_clues.id | 来源线索 |
| source_task_id | UUID | FK → scan_tasks.id | 发现任务 |
| first_seen_at | TIMESTAMPTZ | NOT NULL | |
| last_seen_at | TIMESTAMPTZ | NOT NULL | |
| confirmed_at | TIMESTAMPTZ | | |
| confirmed_by | UUID | FK | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**索引：**
- `idx_assets_org_id`
- `idx_assets_type_status`
- `idx_assets_identifier` (UNIQUE per org)
- `idx_assets_ip_port`
- `idx_assets_domain`
- `idx_assets_last_seen`
- GIN: `idx_assets_fingerprint` on fingerprint

#### asset_tags — 资产标签

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| asset_id | UUID | FK → assets.id | |
| tag | VARCHAR(64) | NOT NULL | |

**UNIQUE:** `(asset_id, tag)`

#### asset_changes — 资产变更历史

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGSERIAL | PK | |
| asset_id | UUID | FK NOT NULL | |
| change_type | VARCHAR(32) | NOT NULL | new/port_change/fingerprint_change/... |
| field_name | VARCHAR(64) | | |
| old_value | JSONB | | |
| new_value | JSONB | | |
| detected_by | VARCHAR(32) | | scan / monitor |
| task_id | UUID | FK | |
| created_at | TIMESTAMPTZ | NOT NULL | |

**索引：** `idx_asset_changes_asset_id`, `idx_asset_changes_created_at`

#### asset_relations — 资产关联（图谱边）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| source_asset_id | UUID | FK → assets.id | |
| target_asset_id | UUID | FK → assets.id | |
| relation_type | VARCHAR(32) | NOT NULL | resolves_to/same_cert/same_ip/c_segment |
| weight | SMALLINT | DEFAULT 1 | 关联强度 |
| created_at | TIMESTAMPTZ | NOT NULL | |

**索引：** `idx_relations_source`, `idx_relations_target`  
**UNIQUE:** `(source_asset_id, target_asset_id, relation_type)`

---

### 2.4 监测与告警

#### monitor_policies — 监测策略

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK NOT NULL | |
| name | VARCHAR(128) | NOT NULL | |
| interval_hours | INTEGER | DEFAULT 24 | |
| enabled | BOOLEAN | DEFAULT true | |
| scope | JSONB | | 资产范围过滤 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

#### alert_rules — 告警规则

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK NOT NULL | |
| name | VARCHAR(128) | NOT NULL | |
| conditions | JSONB | NOT NULL | 触发条件 |
| severity | VARCHAR(16) | | |
| channels | JSONB | | 通知渠道 |
| enabled | BOOLEAN | DEFAULT true | |
| created_at | TIMESTAMPTZ | NOT NULL | |

#### alerts — 告警

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK NOT NULL | |
| asset_id | UUID | FK → assets.id | |
| type | VARCHAR(32) | NOT NULL | new_asset/port_change/... |
| severity | VARCHAR(16) | NOT NULL | |
| status | VARCHAR(20) | DEFAULT 'open' | |
| title | VARCHAR(256) | NOT NULL | |
| description | TEXT | | |
| detail | JSONB | | |
| rule_id | UUID | FK | |
| acknowledged_by | UUID | FK | |
| acknowledged_at | TIMESTAMPTZ | | |
| ticket_id | UUID | FK → tickets.id | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**索引：** `idx_alerts_org_status`, `idx_alerts_asset_id`, `idx_alerts_created_at`

---

### 2.5 风险

#### vulnerabilities — 漏洞库（同步 NVD 等）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| cve_id | VARCHAR(32) | UNIQUE | CVE-2024-xxxxx |
| title | VARCHAR(512) | | |
| description | TEXT | | |
| cvss_score | DECIMAL(3,1) | | |
| severity | VARCHAR(16) | | |
| affected_products | JSONB | | CPE 列表 |
| references | JSONB | | 参考链接 |
| published_at | TIMESTAMPTZ | | |
| updated_at | TIMESTAMPTZ | | |

#### risks — 资产风险

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK NOT NULL | |
| asset_id | UUID | FK → assets.id | |
| type | VARCHAR(32) | NOT NULL | cve/misconfig/exposure/leak |
| title | VARCHAR(256) | NOT NULL | |
| description | TEXT | | |
| severity | VARCHAR(16) | NOT NULL | |
| score | DECIMAL(5,2) | | 综合评分 |
| cve_id | VARCHAR(32) | FK → vulnerabilities.cve_id | |
| status | VARCHAR(20) | DEFAULT 'open' | open/fixed/accepted/false_positive |
| evidence | JSONB | | 检测证据 |
| remediation | TEXT | | 修复建议 |
| detected_at | TIMESTAMPTZ | NOT NULL | |
| fixed_at | TIMESTAMPTZ | | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**索引：** `idx_risks_org_severity`, `idx_risks_asset_id`, `idx_risks_status`

#### attack_paths — 攻击路径

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK NOT NULL | |
| name | VARCHAR(128) | | |
| entry_asset_id | UUID | FK | 入口资产 |
| target_asset_id | UUID | FK | 目标资产 |
| path_nodes | JSONB | NOT NULL | 节点序列 |
| path_edges | JSONB | NOT NULL | 边序列 |
| risk_score | DECIMAL(5,2) | | |
| calculated_at | TIMESTAMPTZ | NOT NULL | |

---

### 2.6 工单

#### tickets — 工单

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK NOT NULL | |
| ticket_no | VARCHAR(32) | UNIQUE | TKT-20260609-001 |
| title | VARCHAR(256) | NOT NULL | |
| description | TEXT | | |
| priority | VARCHAR(16) | NOT NULL | critical/high/medium/low |
| status | VARCHAR(20) | DEFAULT 'open' | |
| assignee_id | UUID | FK → users.id | |
| creator_id | UUID | FK → users.id | |
| sla_hours | INTEGER | | |
| due_at | TIMESTAMPTZ | | |
| closed_at | TIMESTAMPTZ | | |
| verify_result | JSONB | | 复验结果 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**索引：** `idx_tickets_org_status`, `idx_tickets_assignee`, `idx_tickets_due_at`

#### ticket_relations — 工单关联

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| ticket_id | UUID | FK → tickets.id | |
| relation_type | VARCHAR(32) | | asset / risk / alert |
| relation_id | UUID | NOT NULL | |

#### ticket_comments — 工单评论

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| ticket_id | UUID | FK NOT NULL | |
| user_id | UUID | FK NOT NULL | |
| content | TEXT | NOT NULL | |
| attachments | JSONB | | |
| created_at | TIMESTAMPTZ | NOT NULL | |

#### ticket_logs — 工单操作日志

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGSERIAL | PK | |
| ticket_id | UUID | FK | |
| user_id | UUID | FK | |
| action | VARCHAR(32) | | status_change / assign / comment |
| old_value | JSONB | | |
| new_value | JSONB | | |
| created_at | TIMESTAMPTZ | NOT NULL | |

---

### 2.7 报表与配置

#### reports — 报告

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK | |
| type | VARCHAR(32) | | compliance / asset / risk |
| template | VARCHAR(64) | | |
| status | VARCHAR(20) | | pending/generating/ready/failed |
| file_url | VARCHAR(512) | | |
| params | JSONB | | 生成参数 |
| created_by | UUID | FK | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| finished_at | TIMESTAMPTZ | | |

#### report_subscriptions — 报告订阅

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK | |
| name | VARCHAR(128) | | |
| cron_expr | VARCHAR(64) | | |
| template | VARCHAR(64) | | |
| recipients | JSONB | | 邮箱列表 |
| enabled | BOOLEAN | DEFAULT true | |
| last_run_at | TIMESTAMPTZ | | |
| created_at | TIMESTAMPTZ | NOT NULL | |

#### notification_channels — 通知渠道

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK | |
| type | VARCHAR(32) | | email / webhook / dingtalk / feishu |
| name | VARCHAR(128) | | |
| config | JSONB | | 加密存储的配置 |
| enabled | BOOLEAN | DEFAULT true | |
| created_at | TIMESTAMPTZ | NOT NULL | |

#### api_keys — API 密钥

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | |
| org_id | UUID | FK | |
| name | VARCHAR(128) | | |
| key_hash | VARCHAR(255) | | 仅存 hash |
| key_prefix | VARCHAR(16) | | 展示用前缀 |
| permissions | JSONB | | |
| rate_limit | INTEGER | | req/min |
| expires_at | TIMESTAMPTZ | | |
| last_used_at | TIMESTAMPTZ | | |
| created_by | UUID | FK | |
| created_at | TIMESTAMPTZ | NOT NULL | |

---

## 3. MongoDB 集合设计

### scan_raw_results — 测绘原始结果

```json
{
  "_id": "ObjectId",
  "taskId": "uuid",
  "clueId": "uuid",
  "step": "subdomain",
  "target": "example.com",
  "results": [
    {
      "subdomain": "api.example.com",
      "records": [{ "type": "A", "value": "203.0.113.10" }],
      "source": "cert_transparency"
    }
  ],
  "createdAt": "ISODate"
}
```

**索引：** `{ taskId: 1 }`, `{ target: 1, step: 1 }`

### fingerprint_snapshots — 指纹快照

```json
{
  "_id": "ObjectId",
  "assetId": "uuid",
  "taskId": "uuid",
  "data": {
    "headers": {},
    "body_hash": "sha256...",
    "technologies": ["nginx", "vue"],
    "ssl": {}
  },
  "capturedAt": "ISODate"
}
```

**索引：** `{ assetId: 1, capturedAt: -1 }`

### threat_intel_cache — 威胁情报缓存

```json
{
  "_id": "ObjectId",
  "iocType": "cve",
  "iocValue": "CVE-2024-1234",
  "data": {},
  "source": "nvd",
  "expiresAt": "ISODate"
}
```

---

## 4. Redis 数据结构

| Key 模式 | 类型 | 用途 | TTL |
|----------|------|------|-----|
| `session:{userId}` | Hash | 用户会话 | 24h |
| `jwt:blacklist:{jti}` | String | Token 黑名单 | token 剩余有效期 |
| `scan:queue` | List | 测绘任务队列 | - |
| `scan:task:{id}:progress` | Hash | 任务实时进度 | 7d |
| `monitor:schedule` | Sorted Set | 监测调度（score=下次执行时间） | - |
| `rate:api:{keyId}` | String | API 速率计数 | 1min |
| `search:cache:{hash}` | String | 搜索结果缓存 | 5min |
| `dashboard:{orgId}` | String | 仪表盘缓存 JSON | 10min |

---

## 5. 枚举值汇总

### assets.status
`discovered` | `pending_confirm` | `confirmed` | `ignored` | `offline`

### assets.category
`known` | `shadow` | `unmanaged` | `invalid`

### assets.type
`ip` | `domain` | `subdomain` | `web` | `api` | `app` | `miniprogram` | `cloud` | `email`

### users.role
`super_admin` | `security_admin` | `analyst` | `owner` | `viewer`

### risks.severity / alerts.severity
`critical` | `high` | `medium` | `low` | `info`

### tickets.status
`open` | `in_progress` | `pending_verify` | `closed` | `reopened`

---

## 6. 数据迁移与分区建议

| 表 | 策略 |
|----|------|
| audit_logs | 按月分区，>180 天归档 |
| asset_changes | 按月分区，>1 年归档 |
| scan_task_logs | 任务完成后 30 天归档至冷存储 |
| assets | 按 org_id 逻辑分片（超大规模租户） |

---

## 7. 初始化 SQL 示例

```sql
-- 创建扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- 根组织
INSERT INTO organizations (id, name, code, parent_id, level)
VALUES (uuid_generate_v4(), '默认集团', 'ROOT', NULL, 1);

-- 超级管理员（密码需在应用层 bcrypt）
-- INSERT INTO users ...
```
