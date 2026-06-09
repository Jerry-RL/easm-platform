import { useCallback, useEffect, useState, type FormEvent } from "react";
import PageHeader from "../components/PageHeader";
import { clueApi, orgApi } from "../services/api";
import type { AssetClue, Organization } from "../types";
import { CLUE_TYPE_LABELS } from "../types";

const CluesPage = () => {
  const [clues, setClues] = useState<AssetClue[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [clueTypes, setClueTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    orgId: "",
    type: "domain",
    value: "",
    description: "",
    authorized: false,
  });

  const flattenOrgs = (items: Organization[]): Organization[] => {
    const result: Organization[] = [];
    const walk = (list: Organization[]) => {
      for (const item of list) {
        result.push(item);
        if (item.children?.length) walk(item.children);
      }
    };
    walk(items);
    return result;
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [clueRes, orgRes, typeRes] = await Promise.all([
        clueApi.list({ pageSize: 50 }),
        orgApi.list(),
        clueApi.types(),
      ]);
      setClues(clueRes.data.data);
      const flat = flattenOrgs(orgRes.data.data);
      setOrgs(flat);
      setClueTypes(typeRes.data.data);
      if (flat.length && !form.orgId) {
        setForm((f) => ({ ...f, orgId: flat[0].id }));
      }
    } catch {
      setError("加载数据失败");
    } finally {
      setLoading(false);
    }
  }, [form.orgId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.authorized) {
      setError("请确认已获得测绘授权");
      return;
    }

    try {
      await clueApi.create(form);
      setShowForm(false);
      setForm({ orgId: form.orgId, type: "domain", value: "", description: "", authorized: false });
      await loadData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "创建失败";
      setError(msg);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("确定删除该线索？")) return;
    await clueApi.remove(id);
    await loadData();
  };

  return (
    <div>
      <PageHeader
        title="资产线索"
        description="录入测绘线索，作为全网资产发现的起点"
        action={
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
          >
            + 新增线索
          </button>
        }
      />

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600" role="alert">
          {error}
        </div>
      )}

      {showForm && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 font-medium text-slate-800">新增线索</h3>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="orgId" className="mb-1 block text-sm text-slate-600">所属组织</label>
              <select
                id="orgId"
                value={form.orgId}
                onChange={(e) => setForm({ ...form, orgId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              >
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="type" className="mb-1 block text-sm text-slate-600">线索类型</label>
              <select
                id="type"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {clueTypes.map((t) => (
                  <option key={t} value={t}>{CLUE_TYPE_LABELS[t] || t}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="value" className="mb-1 block text-sm text-slate-600">线索值</label>
              <input
                id="value"
                type="text"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                placeholder="example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="description" className="mb-1 block text-sm text-slate-600">说明</label>
              <input
                id="description"
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.authorized}
                  onChange={(e) => setForm({ ...form, authorized: e.target.checked })}
                />
                我已获得合法测绘授权
              </label>
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" className="rounded-lg bg-primary-600 px-4 py-2 text-sm text-white hover:bg-primary-700">
                保存
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
                取消
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">类型</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">线索值</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">组织</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">授权</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">创建时间</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase text-slate-500">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">加载中...</td></tr>
            ) : clues.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">暂无线索，点击上方按钮新增</td></tr>
            ) : (
              clues.map((clue) => (
                <tr key={clue.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm">{CLUE_TYPE_LABELS[clue.type] || clue.type}</td>
                  <td className="px-4 py-3 text-sm font-medium text-slate-800">{clue.value}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{clue.orgName}</td>
                  <td className="px-4 py-3 text-sm">{clue.authorized ? "✓ 已授权" : "未授权"}</td>
                  <td className="px-4 py-3 text-sm text-slate-500">{new Date(clue.createdAt).toLocaleString("zh-CN")}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => handleDelete(clue.id)} className="text-sm text-red-500 hover:text-red-700">删除</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CluesPage;
