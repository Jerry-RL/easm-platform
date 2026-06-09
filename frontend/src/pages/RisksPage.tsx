import { useCallback, useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import { riskApi, ticketApi } from "../services/api";
import type { Risk } from "../types";
import { RISK_STATUS_LABELS, RISK_TYPE_LABELS } from "../types";

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-slate-100 text-slate-600",
};

const RisksPage = () => {
  const [risks, setRisks] = useState<Risk[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("open");
  const [severityFilter, setSeverityFilter] = useState("");
  const [stats, setStats] = useState({ total: 0, open: 0, critical: 0, high: 0 });
  const [recalculating, setRecalculating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { pageSize: "50" };
      if (statusFilter) params.status = statusFilter;
      if (severityFilter) params.severity = severityFilter;

      const [riskRes, statsRes] = await Promise.all([
        riskApi.list(params),
        riskApi.stats(),
      ]);
      setRisks(riskRes.data.data);
      setStats(statsRes.data.data);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, severityFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      await riskApi.recalculate();
      await loadData();
    } finally {
      setRecalculating(false);
    }
  };

  const handleAccept = async (id: string) => {
    await riskApi.update(id, { status: "accepted" });
    await loadData();
  };

  const handleCreateTicket = async (risk: Risk) => {
    await ticketApi.create({
      title: `[风险] ${risk.title}`,
      description: risk.description || risk.remediation,
      priority: risk.severity === "critical" ? "critical" : risk.severity === "high" ? "high" : "medium",
      relatedAssetIds: [risk.assetId],
      relatedRiskIds: [risk.id],
    });
    window.alert("工单已创建，请前往工单中心查看");
  };

  return (
    <div>
      <PageHeader
        title="风险管理"
        description={`共 ${stats.total} 项风险，${stats.open} 项待处理（严重 ${stats.critical} / 高危 ${stats.high}）`}
        action={
          <button
            type="button"
            onClick={handleRecalculate}
            disabled={recalculating}
            className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
          >
            {recalculating ? "重算中..." : "触发风险重算"}
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {["open", "accepted", "fixed", ""].map((s) => (
          <button
            key={s || "all-status"}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`rounded-lg px-3 py-1.5 text-sm ${
              statusFilter === s
                ? "bg-primary-600 text-white"
                : "border border-slate-300 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {s ? RISK_STATUS_LABELS[s] || s : "全部状态"}
          </button>
        ))}
        {["critical", "high", "medium", "low", ""].map((s) => (
          <button
            key={s || "all-severity"}
            type="button"
            onClick={() => setSeverityFilter(s)}
            className={`rounded-lg px-3 py-1.5 text-sm ${
              severityFilter === s
                ? "bg-slate-800 text-white"
                : "border border-slate-300 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {s ? s.toUpperCase() : "全部等级"}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {loading ? (
          <p className="text-sm text-slate-400">加载中...</p>
        ) : risks.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-400">
            暂无风险记录。请先完成资产测绘，再点击「触发风险重算」。
          </p>
        ) : (
          risks.map((risk) => (
            <div
              key={risk.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${SEVERITY_COLORS[risk.severity] || SEVERITY_COLORS.medium}`}
                    >
                      {risk.severity.toUpperCase()}
                    </span>
                    <StatusBadge status={risk.status} labels={RISK_STATUS_LABELS} />
                    <span className="text-xs text-slate-400">
                      {RISK_TYPE_LABELS[risk.type] || risk.type}
                    </span>
                    {risk.score != null && (
                      <span className="text-xs font-medium text-red-600">
                        评分 {risk.score}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-medium text-slate-800">{risk.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    资产：{risk.assetIdentifier || risk.assetId}
                    {risk.cveId && (
                      <>
                        {" · "}
                        <a
                          href={`https://nvd.nist.gov/vuln/detail/${risk.cveId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary-600 hover:underline"
                        >
                          {risk.cveId}
                        </a>
                      </>
                    )}
                  </p>
                  {risk.remediation && (
                    <p className="mt-2 text-sm text-slate-600">
                      修复建议：{risk.remediation}
                    </p>
                  )}
                </div>
                {risk.status === "open" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleAccept(risk.id)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      接受风险
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateTicket(risk)}
                      className="rounded-lg bg-primary-600 px-3 py-1.5 text-sm text-white hover:bg-primary-700"
                    >
                      创建工单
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

export default RisksPage;
