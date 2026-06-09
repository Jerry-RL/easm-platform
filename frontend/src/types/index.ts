export type UserRole =
  | "super_admin"
  | "security_admin"
  | "analyst"
  | "owner"
  | "viewer";

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  orgId: string;
  orgName?: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: User;
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages?: number;
}

export interface Organization {
  id: string;
  name: string;
  code: string;
  parentId?: string | null;
  level: number;
  contactName?: string;
  contactEmail?: string;
  status: string;
  childrenCount?: number;
  assetCount?: number;
  children?: Organization[];
  createdAt?: string;
}

export interface AssetClue {
  id: string;
  orgId: string;
  orgName?: string;
  type: string;
  value: string;
  description?: string;
  authorized: boolean;
  authorizedAt?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScanTask {
  id: string;
  orgId: string;
  orgName?: string;
  name: string;
  status: string;
  scanTypes: string[];
  options: Record<string, unknown>;
  progress: { percent?: number; currentStep?: string };
  stats: {
    assetsDiscovered?: number;
    assetsNew?: number;
    assetsUpdated?: number;
  };
  errorMessage?: string;
  clues?: { id: string; type: string; value: string }[];
  logs?: { id: number; level: string; step?: string; message: string; createdAt: string }[];
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
}

export interface Asset {
  id: string;
  orgId: string;
  orgName?: string;
  type: string;
  identifier: string;
  domain?: string;
  ip?: string;
  port?: number;
  protocol?: string;
  title?: string;
  fingerprint?: Record<string, unknown>;
  status: string;
  category: string;
  importance: string;
  ownerId?: string;
  ownerName?: string;
  businessSystem?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  confirmedAt?: string;
  changes?: {
    id: number;
    changeType: string;
    fieldName?: string;
    oldValue?: unknown;
    newValue?: unknown;
    createdAt: string;
  }[];
}

export interface HealthChecks {
  api: string;
  postgres: string;
  mongodb: string;
  redis: string;
}

export interface HealthData {
  status: string;
  checks: HealthChecks;
  timestamp: string;
}

export const CLUE_TYPE_LABELS: Record<string, string> = {
  domain: "主域名",
  ip_cidr: "IP 段",
  icp_name: "ICP 备案主体",
  cert_cn: "证书 CN",
  keyword: "关键词",
  email_suffix: "邮箱后缀",
};

export const TASK_STATUS_LABELS: Record<string, string> = {
  pending: "待执行",
  running: "执行中",
  completed: "已完成",
  failed: "失败",
  cancelled: "已取消",
};

export const ALERT_STATUS_LABELS: Record<string, string> = {
  open: "待处理",
  acknowledged: "已确认",
  false_positive: "误报",
  ticket_created: "已转工单",
  closed: "已关闭",
};

export const ALERT_TYPE_LABELS: Record<string, string> = {
  new_asset: "新资产",
  port_change: "端口变化",
  fingerprint_change: "指纹变化",
  title_change: "Title变化",
  cert_change: "证书变化",
  re_exposed: "重新暴露",
};

export const CHANGE_TYPE_LABELS: Record<string, string> = {
  new_asset: "新增",
  port_change: "端口变化",
  fingerprint_change: "指纹变化",
  title_change: "Title变化",
  re_exposed: "重新暴露",
};

export interface MonitorPolicy {
  id: string;
  orgId: string;
  name: string;
  intervalHours: number;
  enabled: boolean;
  scope: Record<string, unknown>;
  lastRunAt?: string;
  createdAt: string;
}

export interface Alert {
  id: string;
  orgId: string;
  orgName?: string;
  assetId?: string;
  assetIdentifier?: string;
  type: string;
  severity: string;
  status: string;
  title: string;
  description?: string;
  detail?: Record<string, unknown>;
  createdAt: string;
}

export interface AlertRule {
  id: string;
  orgId: string;
  name: string;
  conditions: Record<string, unknown>;
  severity: string;
  enabled: boolean;
}

export interface NotificationChannel {
  id: string;
  orgId: string;
  type: string;
  name: string;
  config: Record<string, unknown>;
  enabled: boolean;
}

export interface AssetChange {
  id: number;
  assetId: string;
  assetIdentifier?: string;
  assetDomain?: string;
  orgName?: string;
  changeType: string;
  fieldName?: string;
  oldValue?: unknown;
  newValue?: unknown;
  detectedBy?: string;
  createdAt: string;
}

export const ASSET_STATUS_LABELS: Record<string, string> = {
  discovered: "已发现",
  pending_confirm: "待确认",
  confirmed: "已确认",
  ignored: "已忽略",
  offline: "已下线",
};

export const RISK_STATUS_LABELS: Record<string, string> = {
  open: "待处理",
  fixed: "已修复",
  accepted: "已接受",
  false_positive: "误报",
};

export const RISK_TYPE_LABELS: Record<string, string> = {
  cve: "CVE 漏洞",
  misconfig: "配置风险",
  exposure: "暴露面",
  leak: "信息泄露",
};

export const TICKET_STATUS_LABELS: Record<string, string> = {
  open: "待处理",
  in_progress: "处理中",
  pending_verify: "待复验",
  reopened: "已重开",
  closed: "已关闭",
  cancelled: "已取消",
};

export const TICKET_PRIORITY_LABELS: Record<string, string> = {
  critical: "紧急",
  high: "高",
  medium: "中",
  low: "低",
};

export interface Risk {
  id: string;
  orgId: string;
  orgName?: string;
  assetId: string;
  assetIdentifier?: string;
  assetDomain?: string;
  type: string;
  title: string;
  description?: string;
  severity: string;
  score?: number | null;
  cveId?: string;
  status: string;
  evidence?: Record<string, unknown>;
  remediation?: string;
  detectedAt: string;
  fixedAt?: string;
  createdAt: string;
  vulnerability?: {
    cveId: string;
    title?: string;
    cvssScore?: number | null;
    references?: { url: string }[];
  };
}

export interface Ticket {
  id: string;
  orgId: string;
  orgName?: string;
  ticketNo: string;
  title: string;
  description?: string;
  priority: string;
  status: string;
  assigneeId?: string;
  assigneeName?: string;
  creatorId?: string;
  creatorName?: string;
  slaHours?: number;
  dueAt?: string;
  closedAt?: string;
  verifyResult?: Record<string, unknown>;
  relations?: { id: string; relationType: string; relationId: string }[];
  comments?: {
    id: string;
    userId: string;
    userName?: string;
    content: string;
    createdAt: string;
  }[];
  logs?: {
    id: number;
    action: string;
    userName?: string;
    oldValue?: unknown;
    newValue?: unknown;
    createdAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
  isOverdue?: boolean;
}

export interface AssetRelationGraph {
  centerAssetId: string;
  nodes: {
    id: string;
    identifier: string;
    domain?: string;
    ip?: string;
    port?: number;
    type: string;
    isCenter?: boolean;
  }[];
  edges: {
    id: string;
    source: string;
    target: string;
    relationType: string;
    weight: number;
    direction: string;
  }[];
}

export interface AttackPath {
  id: string;
  orgId: string;
  orgName?: string;
  name?: string;
  entryAssetId: string;
  targetAssetId: string;
  entryIdentifier?: string;
  targetIdentifier?: string;
  pathNodes: { id: string; identifier?: string; category?: string; importance?: string }[];
  pathEdges: {
    source: string;
    target: string;
    relationType: string;
    weight?: number;
  }[];
  riskScore?: number | null;
  calculatedAt: string;
  graph?: AttackPathGraph;
}

export interface AttackPathGraph {
  nodes: {
    id: string;
    identifier: string;
    domain?: string;
    ip?: string;
    port?: number;
    importance?: string;
    category?: string;
    risks?: { assetId: string; severity: string; score?: number; title: string; cveId?: string }[];
  }[];
  edges: {
    source: string;
    target: string;
    relationType: string;
    weight?: number;
  }[];
}

export interface VulnerabilitySyncStatus {
  total: number;
  lastSyncedAt?: string;
  nvdApiKeyConfigured: boolean;
  syncKeywords: string;
}
