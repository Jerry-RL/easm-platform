import { useCallback, useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import { monitorApi } from "../services/api";
import type { AssetChange } from "../types";
import { CHANGE_TYPE_LABELS } from "../types";

const ChangesPage = () => {
  const [changes, setChanges] = useState<AssetChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [changeType, setChangeType] = useState("");
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, pageSize: 20 };
      if (changeType) params.changeType = changeType;
      const res = await monitorApi.listChanges(params);
      setChanges(res.data.data);
      setTotal(res.data.meta?.total || 0);
    } finally {
      setLoading(false);
    }
  }, [page, changeType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalPages = Math.ceil(total / 20);

  return (
    <div>
      <PageHeader
        title="变更历史"
        description="资产指纹、Title、端口等变更记录"
      />

      <div className="mb-4">
        <select
          value={changeType}
          onChange={(e) => { setChangeType(e.target.value); setPage(1); }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          aria-label="变更类型筛选"
        >
          <option value="">全部类型</option>
          {Object.entries(CHANGE_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">时间</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">资产</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">变更类型</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">字段</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">来源</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-400">加载中...</td></tr>
            ) : changes.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-400">暂无变更记录</td></tr>
            ) : (
              changes.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm text-slate-500 whitespace-nowrap">
                    {new Date(c.createdAt).toLocaleString("zh-CN")}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <div className="font-medium text-slate-800 truncate max-w-xs">{c.assetIdentifier}</div>
                    {c.orgName && <div className="text-xs text-slate-400">{c.orgName}</div>}
                  </td>
                  <td className="px-4 py-3 text-sm">{CHANGE_TYPE_LABELS[c.changeType] || c.changeType}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{c.fieldName || "—"}</td>
                  <td className="px-4 py-3 text-sm text-slate-400">{c.detectedBy || "—"}</td>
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
    </div>
  );
};

export default ChangesPage;
