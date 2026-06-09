import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { alertApi, assetApi, clueApi, healthApi, riskApi, scanTaskApi, ticketApi } from "../services/api";
import type { HealthData } from "../types";

const StatusBadge = ({ status }: { status: string }) => {
  const colorMap: Record<string, string> = {
    ok: "bg-emerald-100 text-emerald-700",
    error: "bg-red-100 text-red-700",
    skipped: "bg-slate-100 text-slate-500",
    unknown: "bg-amber-100 text-amber-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${colorMap[status] || colorMap.unknown}`}
    >
      {status}
    </span>
  );
};

const DashboardPage = () => {
  const { user } = useAuth();
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    clues: 0,
    tasks: 0,
    assets: 0,
    pendingAssets: 0,
    openAlerts: 0,
    openRisks: 0,
    openTickets: 0,
  });

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [healthRes, clueRes, taskRes, assetRes, pendingRes, alertStatsRes, riskStatsRes, ticketStatsRes] = await Promise.all([
          healthApi.check(),
          clueApi.list({ pageSize: 1 }),
          scanTaskApi.list({ pageSize: 1 }),
          assetApi.list({ pageSize: 1 }),
          assetApi.list({ pageSize: 1, status: "pending_confirm" }),
          alertApi.stats(),
          riskApi.stats(),
          ticketApi.stats(),
        ]);
        setHealth(healthRes.data.data);
        setStats({
          clues: clueRes.data.meta?.total || 0,
          tasks: taskRes.data.meta?.total || 0,
          assets: assetRes.data.meta?.total || 0,
          pendingAssets: pendingRes.data.meta?.total || 0,
          openAlerts: alertStatsRes.data.data.open || 0,
          openRisks: riskStatsRes.data.data.open || 0,
          openTickets: ticketStatsRes.data.data.open || 0,
        });
      } catch {
        setHealth(null);
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, []);

  const cards = [
    { label: "资产线索", value: stats.clues, sub: "已录入线索", link: "/clues" },
    { label: "测绘任务", value: stats.tasks, sub: "历史任务数", link: "/scans" },
    { label: "互联网资产", value: stats.assets, sub: "已发现资产", link: "/assets" },
    { label: "待确认资产", value: stats.pendingAssets, sub: "需人工认领", link: "/assets" },
    { label: "待处理告警", value: stats.openAlerts, sub: "变更告警", link: "/alerts" },
    { label: "待处理风险", value: stats.openRisks, sub: "CVE/配置风险", link: "/risks" },
    { label: "待处理工单", value: stats.openTickets, sub: "处置工单", link: "/tickets" },
  ];

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-slate-800">
          欢迎回来，{user?.name}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {user?.orgName || "默认集团"} · MVP3 已就绪
        </p>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Link
            key={card.label}
            to={card.link}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-primary-200 hover:shadow-md"
          >
            <p className="text-sm text-slate-500">{card.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-800">
              {loading ? "..." : card.value}
            </p>
            <p className="mt-1 text-xs text-slate-400">{card.sub}</p>
          </Link>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="mb-4 text-base font-semibold text-slate-800">
          系统健康状态
        </h3>

        {loading ? (
          <p className="text-sm text-slate-400">检测中...</p>
        ) : health ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-24 text-sm text-slate-600">整体状态</span>
              <StatusBadge status={health.status === "healthy" ? "ok" : "error"} />
            </div>
            {Object.entries(health.checks).map(([key, status]) => (
              <div key={key} className="flex items-center gap-3">
                <span className="w-24 text-sm capitalize text-slate-600">
                  {key}
                </span>
                <StatusBadge status={status} />
              </div>
            ))}
            <p className="pt-2 text-xs text-slate-400">
              最后检测：{new Date(health.timestamp).toLocaleString("zh-CN")}
            </p>
          </div>
        ) : (
          <p className="text-sm text-red-500">无法连接 API 服务</p>
        )}
      </div>

      <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6">
        <h3 className="text-sm font-medium text-slate-700">快速开始</h3>
        <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-slate-500">
          <li><Link to="/clues" className="text-primary-600 hover:underline">录入资产线索</Link> 并确认测绘授权</li>
          <li><Link to="/scans" className="text-primary-600 hover:underline">创建测绘任务</Link>，Worker 自动扫描</li>
          <li>在 <Link to="/assets" className="text-primary-600 hover:underline">资产台账</Link> 中确认、认领或导出</li>
        </ol>
      </div>
    </div>
  );
};

export default DashboardPage;
