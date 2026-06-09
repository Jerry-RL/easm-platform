import { useCallback, useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import { assetApi, monitorApi } from "../services/api";
import type { Asset } from "../types";
import { ASSET_STATUS_LABELS } from "../types";

const AssetsPage = () => {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [fofaQuery, setFofaQuery] = useState("");
  const [searchMode, setSearchMode] = useState<"keyword" | "fofa">("keyword");
  const [syntaxHelp, setSyntaxHelp] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, pageSize };
      if (searchMode === "fofa" && fofaQuery) {
        params.q = fofaQuery;
      } else if (keyword) {
        params.keyword = keyword;
      }
      if (statusFilter) params.status = statusFilter;

      const res = await assetApi.list(params);
      setAssets(res.data.data);
      setTotal(res.data.meta?.total || 0);
    } finally {
      setLoading(false);
    }
  }, [page, keyword, fofaQuery, searchMode, statusFilter]);

  useEffect(() => {
    monitorApi.searchSyntax().then((res) => setSyntaxHelp(res.data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const handleSearch = () => {
    setPage(1);
    loadAssets();
  };

  const handleExport = async () => {
    const res = await assetApi.exportCsv(statusFilter ? { status: statusFilter } : {});
    const blob = new Blob([res.data], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `assets_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleViewDetail = async (id: string) => {
    const res = await assetApi.getById(id);
    setSelectedAsset(res.data.data);
  };

  const handleClaim = async (id: string) => {
    const businessSystem = window.prompt("请输入业务系统名称：");
    if (!businessSystem) return;
    await assetApi.claim(id, { businessSystem });
    await loadAssets();
    setSelectedAsset(null);
  };

  const handleIgnore = async (id: string) => {
    if (!window.confirm("确定忽略该资产？")) return;
    await assetApi.ignore(id);
    await loadAssets();
    setSelectedAsset(null);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div>
      <PageHeader
        title="资产台账"
        description="测绘发现的互联网暴露资产，支持确认、认领与导出"
        action={
          <button
            type="button"
            onClick={handleExport}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            导出 CSV
          </button>
        }
      />

      <div className="mb-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSearchMode("keyword")}
            className={`rounded-lg px-3 py-1.5 text-sm ${searchMode === "keyword" ? "bg-primary-600 text-white" : "border text-slate-600"}`}
          >
            关键词
          </button>
          <button
            type="button"
            onClick={() => setSearchMode("fofa")}
            className={`rounded-lg px-3 py-1.5 text-sm ${searchMode === "fofa" ? "bg-primary-600 text-white" : "border text-slate-600"}`}
          >
            FOFA 语法
          </button>
        </div>
        <div className="flex flex-wrap gap-3">
          {searchMode === "fofa" ? (
            <input
              type="text"
              value={fofaQuery}
              onChange={(e) => setFofaQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder='domain="example.com" && port="443"'
              className="min-w-[280px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              aria-label="FOFA 语法搜索"
            />
          ) : (
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="搜索域名、IP、Title..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              aria-label="搜索资产"
            />
          )}
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            aria-label="状态筛选"
          >
            <option value="">全部状态</option>
            {Object.entries(ASSET_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleSearch}
            className="rounded-lg bg-primary-600 px-4 py-2 text-sm text-white hover:bg-primary-700"
          >
            搜索
          </button>
        </div>
        {searchMode === "fofa" && syntaxHelp.length > 0 && (
          <div className="text-xs text-slate-400">
            语法示例：{syntaxHelp.slice(0, 3).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFofaQuery(s)}
                className="ml-2 font-mono text-primary-600 hover:underline"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">标识</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">类型</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">Title</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">状态</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">最后发现</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase text-slate-500">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">加载中...</td></tr>
            ) : assets.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">暂无资产，请先创建测绘任务</td></tr>
            ) : (
              assets.map((asset) => (
                <tr key={asset.id} className="hover:bg-slate-50">
                  <td className="max-w-xs truncate px-4 py-3 text-sm font-medium text-slate-800">{asset.identifier}</td>
                  <td className="px-4 py-3 text-sm">{asset.type}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-sm text-slate-600">{asset.title || "—"}</td>
                  <td className="px-4 py-3"><StatusBadge status={asset.status} labels={ASSET_STATUS_LABELS} /></td>
                  <td className="px-4 py-3 text-sm text-slate-500">{new Date(asset.lastSeenAt).toLocaleString("zh-CN")}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button type="button" onClick={() => handleViewDetail(asset.id)} className="text-sm text-primary-600 hover:underline">详情</button>
                    {asset.status === "pending_confirm" && (
                      <>
                        <button type="button" onClick={() => handleClaim(asset.id)} className="text-sm text-emerald-600 hover:underline">认领</button>
                        <button type="button" onClick={() => handleIgnore(asset.id)} className="text-sm text-slate-500 hover:underline">忽略</button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
          <span>共 {total} 条</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded border px-3 py-1 disabled:opacity-40">上一页</button>
            <span>{page} / {totalPages}</span>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="rounded border px-3 py-1 disabled:opacity-40">下一页</button>
          </div>
        </div>
      )}

      {selectedAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">资产详情</h3>
              <button type="button" onClick={() => setSelectedAsset(null)} className="text-slate-400">✕</button>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-slate-500">标识</dt><dd className="font-medium break-all">{selectedAsset.identifier}</dd></div>
              <div><dt className="text-slate-500">类型</dt><dd>{selectedAsset.type}</dd></div>
              <div><dt className="text-slate-500">域名</dt><dd>{selectedAsset.domain || "—"}</dd></div>
              <div><dt className="text-slate-500">IP</dt><dd>{selectedAsset.ip || "—"}</dd></div>
              <div><dt className="text-slate-500">端口</dt><dd>{selectedAsset.port || "—"}</dd></div>
              <div><dt className="text-slate-500">状态</dt><dd><StatusBadge status={selectedAsset.status} labels={ASSET_STATUS_LABELS} /></dd></div>
              <div className="col-span-2"><dt className="text-slate-500">Title</dt><dd>{selectedAsset.title || "—"}</dd></div>
              <div className="col-span-2"><dt className="text-slate-500">指纹</dt><dd className="mt-1 rounded bg-slate-50 p-2 font-mono text-xs">{JSON.stringify(selectedAsset.fingerprint, null, 2)}</dd></div>
            </dl>
            {selectedAsset.changes && selectedAsset.changes.length > 0 && (
              <div className="mt-4">
                <h4 className="mb-2 text-sm font-medium">变更历史</h4>
                <div className="space-y-1 text-xs text-slate-600">
                  {selectedAsset.changes.map((c) => (
                    <div key={c.id}>{new Date(c.createdAt).toLocaleString("zh-CN")} — {c.changeType}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AssetsPage;
