import { useCallback, useEffect, useState, type FormEvent } from "react";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import { clueApi, orgApi, scanTaskApi } from "../services/api";
import type { AssetClue, Organization, ScanTask } from "../types";
import { TASK_STATUS_LABELS } from "../types";

const ScanTasksPage = () => {
  const [tasks, setTasks] = useState<ScanTask[]>([]);
  const [clues, setClues] = useState<AssetClue[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selectedTask, setSelectedTask] = useState<ScanTask | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    orgId: "",
    name: "",
    clueIds: [] as string[],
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

  const loadTasks = useCallback(async () => {
    const res = await scanTaskApi.list({ pageSize: 50 });
    setTasks(res.data.data);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [taskRes, clueRes, orgRes] = await Promise.all([
        scanTaskApi.list({ pageSize: 50 }),
        clueApi.list({ pageSize: 100 }),
        orgApi.list(),
      ]);
      setTasks(taskRes.data.data);
      setClues(clueRes.data.data.filter((c) => c.authorized));
      const flat = flattenOrgs(orgRes.data.data);
      setOrgs(flat);
      if (flat.length && !form.orgId) {
        setForm((f) => ({ ...f, orgId: flat[0].id }));
      }
    } catch {
      setError("加载失败");
    } finally {
      setLoading(false);
    }
  }, [form.orgId]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadTasks, 5000);
    return () => clearInterval(timer);
  }, [loadData, loadTasks]);

  const filteredClues = clues.filter((c) => c.orgId === form.orgId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.clueIds.length) {
      setError("请至少选择一条线索");
      return;
    }

    try {
      await scanTaskApi.create({
        orgId: form.orgId,
        name: form.name,
        clueIds: form.clueIds,
      });
      setShowForm(false);
      setForm({ orgId: form.orgId, name: "", clueIds: [] });
      await loadData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "创建失败";
      setError(msg);
    }
  };

  const handleViewDetail = async (id: string) => {
    const res = await scanTaskApi.getById(id);
    setSelectedTask(res.data.data);
  };

  const handleCancel = async (id: string) => {
    await scanTaskApi.cancel(id);
    await loadData();
  };

  const handleRetry = async (id: string) => {
    await scanTaskApi.retry(id);
    await loadData();
  };

  const toggleClue = (id: string) => {
    setForm((f) => ({
      ...f,
      clueIds: f.clueIds.includes(id)
        ? f.clueIds.filter((c) => c !== id)
        : [...f.clueIds, id],
    }));
  };

  return (
    <div>
      <PageHeader
        title="测绘任务"
        description="基于线索发起全网资产测绘，Worker 自动执行"
        action={
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
          >
            + 创建任务
          </button>
        }
      />

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {showForm && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 font-medium">创建测绘任务</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="taskOrg" className="mb-1 block text-sm text-slate-600">组织</label>
                <select
                  id="taskOrg"
                  value={form.orgId}
                  onChange={(e) => setForm({ ...form, orgId: e.target.value, clueIds: [] })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="taskName" className="mb-1 block text-sm text-slate-600">任务名称</label>
                <input
                  id="taskName"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="2026-Q2 全网测绘"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm text-slate-600">选择线索（已授权）</p>
              <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-slate-200 p-3">
                {filteredClues.length === 0 ? (
                  <p className="text-sm text-slate-400">该组织下无已授权线索</p>
                ) : (
                  filteredClues.map((clue) => (
                    <label key={clue.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={form.clueIds.includes(clue.id)}
                        onChange={() => toggleClue(clue.id)}
                      />
                      <span className="font-medium">{clue.value}</span>
                      <span className="text-slate-400">({clue.type})</span>
                    </label>
                  ))
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="rounded-lg bg-primary-600 px-4 py-2 text-sm text-white hover:bg-primary-700">创建并入队</button>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border px-4 py-2 text-sm text-slate-600">取消</button>
            </div>
          </form>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">任务名称</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">状态</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">进度</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">发现资产</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">创建时间</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase text-slate-500">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">加载中...</td></tr>
            ) : tasks.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">暂无任务</td></tr>
            ) : (
              tasks.map((task) => (
                <tr key={task.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm font-medium text-slate-800">{task.name}</td>
                  <td className="px-4 py-3"><StatusBadge status={task.status} labels={TASK_STATUS_LABELS} /></td>
                  <td className="px-4 py-3 text-sm">
                    {task.progress?.percent != null ? `${task.progress.percent}%` : "—"}
                    {task.progress?.currentStep && (
                      <span className="ml-1 text-slate-400">({task.progress.currentStep})</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm">{task.stats?.assetsDiscovered ?? "—"}</td>
                  <td className="px-4 py-3 text-sm text-slate-500">{new Date(task.createdAt).toLocaleString("zh-CN")}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button type="button" onClick={() => handleViewDetail(task.id)} className="text-sm text-primary-600 hover:underline">详情</button>
                    {["pending", "running"].includes(task.status) && (
                      <button type="button" onClick={() => handleCancel(task.id)} className="text-sm text-amber-600 hover:underline">取消</button>
                    )}
                    {task.status === "failed" && (
                      <button type="button" onClick={() => handleRetry(task.id)} className="text-sm text-emerald-600 hover:underline">重试</button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">{selectedTask.name}</h3>
              <button type="button" onClick={() => setSelectedTask(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>
            <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-slate-500">状态：</span><StatusBadge status={selectedTask.status} labels={TASK_STATUS_LABELS} /></div>
              <div><span className="text-slate-500">发现：</span>{selectedTask.stats?.assetsDiscovered ?? 0} 个</div>
              <div><span className="text-slate-500">新增：</span>{selectedTask.stats?.assetsNew ?? 0} 个</div>
              <div><span className="text-slate-500">更新：</span>{selectedTask.stats?.assetsUpdated ?? 0} 个</div>
            </div>
            {selectedTask.errorMessage && (
              <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{selectedTask.errorMessage}</div>
            )}
            <h4 className="mb-2 text-sm font-medium text-slate-700">执行日志</h4>
            <div className="space-y-2 rounded-lg bg-slate-50 p-3">
              {(selectedTask.logs || []).map((log) => (
                <div key={log.id} className="text-xs text-slate-600">
                  <span className="text-slate-400">{new Date(log.createdAt).toLocaleTimeString("zh-CN")}</span>
                  {" "}[{log.level}] {log.message}
                </div>
              ))}
              {!selectedTask.logs?.length && <p className="text-xs text-slate-400">暂无日志</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScanTasksPage;
