import { useCallback, useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import { alertApi } from "../services/api";
import type { Alert } from "../types";
import { ALERT_STATUS_LABELS, ALERT_TYPE_LABELS } from "../types";

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-slate-100 text-slate-600",
};

const AlertsPage = () => {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("open");
  const [stats, setStats] = useState({ total: 0, open: 0 });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (statusFilter) params.status = statusFilter;
      const [alertRes, statsRes] = await Promise.all([
        alertApi.list({ ...params, pageSize: 50 }),
        alertApi.stats(),
      ]);
      setAlerts(alertRes.data.data);
      setStats(statsRes.data.data);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 10000);
    return () => clearInterval(timer);
  }, [loadData]);

  const handleAck = async (id: string) => {
    await alertApi.update(id, { status: "acknowledged" });
    await loadData();
  };

  const handleFalsePositive = async (id: string) => {
    const reason = window.prompt("误报原因：");
    if (!reason) return;
    await alertApi.falsePositive(id, reason);
    await loadData();
  };

  const handleCreateTicket = async (id: string) => {
    await alertApi.createTicket(id);
    await loadData();
    window.alert("工单已创建，请前往工单中心查看");
  };

  return (
    <div>
      <PageHeader
        title="告警中心"
        description={`共 ${stats.total} 条告警，${stats.open} 条待处理`}
      />

      <div className="mb-4 flex gap-2">
        {["open", "acknowledged", "false_positive", ""].map((s) => (
          <button
            key={s || "all"}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`rounded-lg px-3 py-1.5 text-sm ${
              statusFilter === s
                ? "bg-primary-600 text-white"
                : "border border-slate-300 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {s ? ALERT_STATUS_LABELS[s] || s : "全部"}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {loading ? (
          <p className="text-sm text-slate-400">加载中...</p>
        ) : alerts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-400">
            暂无告警
          </p>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${SEVERITY_COLORS[alert.severity] || SEVERITY_COLORS.medium}`}
                    >
                      {alert.severity}
                    </span>
                    <span className="text-xs text-slate-400">
                      {ALERT_TYPE_LABELS[alert.type] || alert.type}
                    </span>
                    <StatusBadge status={alert.status} labels={ALERT_STATUS_LABELS} />
                  </div>
                  <h3 className="mt-2 font-medium text-slate-800">{alert.title}</h3>
                  {alert.description && (
                    <p className="mt-1 text-sm text-slate-500">{alert.description}</p>
                  )}
                  {alert.assetIdentifier && (
                    <p className="mt-1 text-xs text-slate-400">资产: {alert.assetIdentifier}</p>
                  )}
                  <p className="mt-2 text-xs text-slate-400">
                    {new Date(alert.createdAt).toLocaleString("zh-CN")}
                  </p>
                </div>
                {alert.status === "open" && (
                  <div className="flex flex-shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => handleAck(alert.id)}
                      className="rounded-lg bg-primary-50 px-3 py-1.5 text-sm text-primary-700 hover:bg-primary-100"
                    >
                      确认
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateTicket(alert.id)}
                      className="rounded-lg bg-primary-600 px-3 py-1.5 text-sm text-white hover:bg-primary-700"
                    >
                      转工单
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFalsePositive(alert.id)}
                      className="rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100"
                    >
                      误报
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default AlertsPage;
