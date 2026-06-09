import axios from "axios";
import type {
  ApiResponse,
  Asset,
  AssetClue,
  HealthData,
  LoginResponse,
  Organization,
  ScanTask,
  User,
} from "../types";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      localStorage.getItem("refreshToken")
    ) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem("refreshToken");
        const res = await axios.post<
          ApiResponse<{ accessToken: string; refreshToken: string }>
        >(`${API_BASE_URL}/auth/refresh`, { refreshToken });

        const { accessToken, refreshToken: newRefresh } = res.data.data;
        localStorage.setItem("accessToken", accessToken);
        localStorage.setItem("refreshToken", newRefresh);
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;

        return api(originalRequest);
      } catch {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  },
);

export const authApi = {
  login: (email: string, password: string) =>
    api.post<ApiResponse<LoginResponse>>("/auth/login", { email, password }),
  logout: () => api.post("/auth/logout"),
  getProfile: () => api.get<ApiResponse<User>>("/auth/me"),
};

export const healthApi = {
  check: () => api.get<ApiResponse<HealthData>>("/health"),
};

export const orgApi = {
  list: () => api.get<ApiResponse<Organization[]>>("/organizations"),
  create: (data: Partial<Organization>) =>
    api.post<ApiResponse<Organization>>("/organizations", data),
};

export const clueApi = {
  list: (params?: Record<string, string | number>) =>
    api.get<ApiResponse<AssetClue[]>>("/clues", { params }),
  types: () => api.get<ApiResponse<string[]>>("/clues/types"),
  create: (data: Partial<AssetClue> & { authorized: boolean }) =>
    api.post<ApiResponse<AssetClue>>("/clues", data),
  remove: (id: string) => api.delete<ApiResponse<null>>(`/clues/${id}`),
};

export const scanTaskApi = {
  list: (params?: Record<string, string | number>) =>
    api.get<ApiResponse<ScanTask[]>>("/scan-tasks", { params }),
  getById: (id: string) => api.get<ApiResponse<ScanTask>>(`/scan-tasks/${id}`),
  create: (data: {
    orgId: string;
    name: string;
    clueIds: string[];
    scanTypes?: string[];
  }) => api.post<ApiResponse<ScanTask>>("/scan-tasks", data),
  cancel: (id: string) =>
    api.post<ApiResponse<ScanTask>>(`/scan-tasks/${id}/cancel`),
  retry: (id: string) =>
    api.post<ApiResponse<ScanTask>>(`/scan-tasks/${id}/retry`),
};

export const assetApi = {
  list: (params?: Record<string, string | number>) =>
    api.get<ApiResponse<Asset[]>>("/assets", { params }),
  getById: (id: string) => api.get<ApiResponse<Asset>>(`/assets/${id}`),
  claim: (id: string, data: { businessSystem: string; purpose?: string }) =>
    api.post<ApiResponse<Asset>>(`/assets/${id}/claim`, data),
  ignore: (id: string) =>
    api.post<ApiResponse<Asset>>(`/assets/${id}/ignore`),
  exportCsv: (filters?: Record<string, string>) =>
    api.post("/assets/export", { filters, format: "csv" }, { responseType: "blob" }),
};

export const monitorApi = {
  listPolicies: () => api.get<ApiResponse<import("../types").MonitorPolicy[]>>("/monitor/policies"),
  createPolicy: (data: Partial<import("../types").MonitorPolicy>) =>
    api.post("/monitor/policies", data),
  updatePolicy: (id: string, data: Partial<import("../types").MonitorPolicy>) =>
    api.put(`/monitor/policies/${id}`, data),
  deletePolicy: (id: string) => api.delete(`/monitor/policies/${id}`),
  runPolicy: (id: string) => api.post(`/monitor/policies/${id}/run`),
  listChanges: (params?: Record<string, string | number>) =>
    api.get<ApiResponse<import("../types").AssetChange[]>>("/monitor/changes", { params }),
  searchSyntax: () => api.get<ApiResponse<string[]>>("/monitor/search-syntax"),
};

export const alertApi = {
  list: (params?: Record<string, string | number>) =>
    api.get<ApiResponse<import("../types").Alert[]>>("/alerts", { params }),
  stats: () => api.get<ApiResponse<{ total: number; open: number }>>("/alerts/stats"),
  update: (id: string, data: { status: string }) => api.put(`/alerts/${id}`, data),
  falsePositive: (id: string, reason: string) =>
    api.post(`/alerts/${id}/false-positive`, { reason }),
  createTicket: (id: string) => api.post(`/alerts/${id}/create-ticket`),
  listRules: () => api.get<ApiResponse<import("../types").AlertRule[]>>("/alerts/rules"),
};

export const notificationApi = {
  list: () => api.get<ApiResponse<import("../types").NotificationChannel[]>>("/notifications"),
  create: (data: Partial<import("../types").NotificationChannel>) =>
    api.post("/notifications", data),
  delete: (id: string) => api.delete(`/notifications/${id}`),
  test: (id: string) => api.post(`/notifications/${id}/test`),
};

export const riskApi = {
  list: (params?: Record<string, string | number>) =>
    api.get<ApiResponse<import("../types").Risk[]>>("/risks", { params }),
  getById: (id: string) => api.get<ApiResponse<import("../types").Risk>>(`/risks/${id}`),
  update: (id: string, data: { status: string; reason?: string }) =>
    api.put(`/risks/${id}`, data),
  recalculate: (orgId?: string) =>
    api.post("/risks/recalculate", orgId ? { orgId } : {}),
  stats: () => api.get<ApiResponse<{ total: number; open: number; critical: number; high: number }>>("/risks/stats"),
};

export const ticketApi = {
  list: (params?: Record<string, string | number>) =>
    api.get<ApiResponse<import("../types").Ticket[]>>("/tickets", { params }),
  getById: (id: string) => api.get<ApiResponse<import("../types").Ticket>>(`/tickets/${id}`),
  create: (data: Partial<import("../types").Ticket> & {
    relatedAssetIds?: string[];
    relatedRiskIds?: string[];
    relatedAlertIds?: string[];
  }) => api.post("/tickets", data),
  update: (id: string, data: Partial<import("../types").Ticket>) =>
    api.put(`/tickets/${id}`, data),
  addComment: (id: string, content: string) =>
    api.post(`/tickets/${id}/comments`, { content }),
  verify: (id: string) => api.post(`/tickets/${id}/verify`),
  stats: () =>
    api.get<ApiResponse<{
      total: number;
      open: number;
      pendingVerify: number;
      overdue: number;
      closed: number;
      closeRate: number;
    }>>("/tickets/stats"),
};

export const assetRelationApi = {
  getGraph: (assetId: string) =>
    api.get<ApiResponse<import("../types").AssetRelationGraph>>(`/assets/${assetId}/relations`),
  build: (assetId: string) => api.post(`/assets/${assetId}/relations/build`),
};

export const attackPathApi = {
  list: (params?: Record<string, string | number>) =>
    api.get<ApiResponse<import("../types").AttackPath[]>>("/attack-paths", { params }),
  getById: (id: string) =>
    api.get<ApiResponse<import("../types").AttackPath>>(`/attack-paths/${id}`),
  calculate: (orgId?: string) =>
    api.post("/attack-paths/calculate", orgId ? { orgId } : {}),
};

export const vulnerabilityApi = {
  list: (params?: Record<string, string | number>) =>
    api.get<ApiResponse<import("../types").VulnerabilitySyncStatus[]>>("/vulnerabilities", { params }),
  status: () =>
    api.get<ApiResponse<import("../types").VulnerabilitySyncStatus>>("/vulnerabilities/status"),
  sync: (useNvd = true) =>
    api.post<ApiResponse<{ created: number; updated: number; total: number; source: string }>>(
      "/vulnerabilities/sync",
      { useNvd },
    ),
};

export default api;
