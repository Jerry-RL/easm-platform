import { useCallback, useEffect, useState } from "react";
import AttackPathGraph from "../components/AttackPathGraph";
import PageHeader from "../components/PageHeader";
import { attackPathApi, vulnerabilityApi } from "../services/api";
import type { AttackPath } from "../types";

const AttackPathsPage = () => {
  const [paths, setPaths] = useState<AttackPath[]>([]);
  const [selected, setSelected] = useState<AttackPath | null>(null);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [cveStatus, setCveStatus] = useState<{
    total: number;
    lastSyncedAt?: string;
    nvdApiKeyConfigured: boolean;
    syncKeywords: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pathRes, cveRes] = await Promise.all([
        attackPathApi.list({ pageSize: 50 }),
        vulnerabilityApi.status(),
      ]);
      setPaths(pathRes.data.data);
      setCveStatus(cveRes.data.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelect = async (id: string) => {
    const res = await attackPathApi.getById(id);
    setSelected(res.data.data);
  };

  const handleCalculate = async () => {
    setCalculating(true);
    try {
      const res = await attackPathApi.calculate();
      const msg = res.data.message || "计算完成";
      window.alert(`${msg}\n生成 ${res.data.data?.pathsCreated ?? 0} 条路径`);
      await loadData();
    } finally {
      setCalculating(false);
    }
  };

  const handleSyncCve = async () => {
    const res = await vulnerabilityApi.sync(true);
    window.alert(
      `CVE 同步完成\n来源: ${res.data.data?.source}\n新增: ${res.data.data?.created} / 更新: ${res.data.data?.updated}`,
    );
    await loadData();
  };

  return (
    <div>
      <PageHeader
        title="攻击路径图谱"
        description={
          cveStatus
            ? `CVE 库 ${cveStatus.total} 条 · NVD ${cveStatus.nvdApiKeyConfigured ? "已配置 API Key" : "公开限速"} · 关键词: ${cveStatus.syncKeywords}`
            : "基于资产关联与风险评分计算潜在攻击路径"
        }
        action={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSyncCve}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
            >
              同步 NVD CVE
            </button>
            <button
              type="button"
              onClick={handleCalculate}
              disabled={calculating}
              className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {calculating ? "计算中..." : "计算攻击路径"}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-2">
          <h3 className="text-sm font-medium text-slate-700">
            路径列表 ({paths.length})
          </h3>
          {loading ? (
            <p className="text-sm text-slate-400">加载中...</p>
          ) : paths.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400">
              暂无攻击路径。请先完成资产测绘、风险重算，再点击「计算攻击路径」。
            </p>
          ) : (
            paths.map((path) => (
              <button
                key={path.id}
                type="button"
                onClick={() => handleSelect(path.id)}
                className={`w-full rounded-xl border p-4 text-left shadow-sm transition hover:border-primary-200 ${
                  selected?.id === path.id
                    ? "border-primary-400 bg-primary-50"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">
                    {path.pathNodes?.length || 0} 跳
                  </span>
                  {path.riskScore != null && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                      风险 {path.riskScore}
                    </span>
                  )}
                </div>
                <h4 className="mt-1 font-medium text-slate-800">
                  {path.name || `${path.entryIdentifier} → ${path.targetIdentifier}`}
                </h4>
                <p className="mt-1 text-xs text-slate-500">
                  {path.entryIdentifier} → {path.targetIdentifier}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {new Date(path.calculatedAt).toLocaleString("zh-CN")}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-3">
          {!selected ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50">
              <p className="text-sm text-slate-400">选择左侧路径查看图谱</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="font-semibold text-slate-800">{selected.name}</h3>
                <p className="mt-1 text-sm text-slate-500">
                  入口: {selected.entryIdentifier} · 目标: {selected.targetIdentifier}
                </p>
              </div>

              <AttackPathGraph path={selected} graph={selected.graph} />

              {selected.graph?.nodes?.some((n) => n.risks?.length) && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <h4 className="text-sm font-medium text-slate-700">节点风险</h4>
                  <ul className="mt-2 space-y-2">
                    {selected.graph.nodes
                      .filter((n) => n.risks && n.risks.length > 0)
                      .map((n) => (
                        <li key={n.id} className="text-sm">
                          <span className="font-medium text-slate-700">
                            {n.identifier}:
                          </span>{" "}
                          {n.risks?.map((r) => r.cveId || r.title).join(", ")}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AttackPathsPage;
