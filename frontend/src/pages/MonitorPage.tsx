import { useCallback, useEffect, useState, type FormEvent } from "react";
import PageHeader from "../components/PageHeader";
import { monitorApi, notificationApi, orgApi } from "../services/api";
import type { MonitorPolicy, NotificationChannel, Organization } from "../types";

const MonitorPage = () => {
  const [policies, setPolicies] = useState<MonitorPolicy[]>([]);
  const [channels, setChannels] = useState<NotificationChannel[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPolicyForm, setShowPolicyForm] = useState(false);
  const [showChannelForm, setShowChannelForm] = useState(false);
  const [policyForm, setPolicyForm] = useState({ orgId: "", name: "", intervalHours: 24 });
  const [channelForm, setChannelForm] = useState({
    orgId: "",
    type: "webhook",
    name: "",
    url: "",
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
      const [policyRes, channelRes, orgRes] = await Promise.all([
        monitorApi.listPolicies(),
        notificationApi.list(),
        orgApi.list(),
      ]);
      setPolicies(policyRes.data.data);
      setChannels(channelRes.data.data);
      const flat = flattenOrgs(orgRes.data.data);
      setOrgs(flat);
      if (flat.length) {
        setPolicyForm((f) => ({ ...f, orgId: f.orgId || flat[0].id }));
        setChannelForm((f) => ({ ...f, orgId: f.orgId || flat[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreatePolicy = async (e: FormEvent) => {
    e.preventDefault();
    await monitorApi.createPolicy({
      orgId: policyForm.orgId,
      name: policyForm.name,
      intervalHours: policyForm.intervalHours,
      enabled: true,
    });
    setShowPolicyForm(false);
    await loadData();
  };

  const handleRunNow = async (id: string) => {
    await monitorApi.runPolicy(id);
    alert("监测任务已入队");
  };

  const handleTogglePolicy = async (policy: MonitorPolicy) => {
    await monitorApi.updatePolicy(policy.id, { enabled: !policy.enabled });
    await loadData();
  };

  const handleCreateChannel = async (e: FormEvent) => {
    e.preventDefault();
    await notificationApi.create({
      orgId: channelForm.orgId,
      type: channelForm.type,
      name: channelForm.name,
      config: channelForm.type === "webhook" ? { url: channelForm.url } : { webhookUrl: channelForm.url },
      enabled: true,
    });
    setShowChannelForm(false);
    await loadData();
  };

  const handleTestChannel = async (id: string) => {
    try {
      await notificationApi.test(id);
      alert("测试通知已发送");
    } catch {
      alert("测试失败，请检查配置");
    }
  };

  return (
    <div>
      <PageHeader title="监测策略" description="配置增量监测周期与通知渠道" />

      <div className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-medium text-slate-800">监测策略</h3>
          <button
            type="button"
            onClick={() => setShowPolicyForm(true)}
            className="rounded-lg bg-primary-600 px-3 py-1.5 text-sm text-white hover:bg-primary-700"
          >
            + 新增策略
          </button>
        </div>

        {showPolicyForm && (
          <form onSubmit={handleCreatePolicy} className="mb-4 rounded-xl border bg-white p-4 space-y-3">
            <select
              value={policyForm.orgId}
              onChange={(e) => setPolicyForm({ ...policyForm, orgId: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <input
              type="text"
              placeholder="策略名称"
              value={policyForm.name}
              onChange={(e) => setPolicyForm({ ...policyForm, name: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              required
            />
            <div className="flex items-center gap-2">
              <label className="text-sm text-slate-600">间隔（小时）</label>
              <input
                type="number"
                min={1}
                max={168}
                value={policyForm.intervalHours}
                onChange={(e) => setPolicyForm({ ...policyForm, intervalHours: parseInt(e.target.value, 10) })}
                className="w-24 rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="rounded-lg bg-primary-600 px-4 py-2 text-sm text-white">保存</button>
              <button type="button" onClick={() => setShowPolicyForm(false)} className="rounded-lg border px-4 py-2 text-sm">取消</button>
            </div>
          </form>
        )}

        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">名称</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">间隔</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">状态</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-slate-500">上次运行</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-slate-500">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-sm text-slate-400">加载中...</td></tr>
              ) : policies.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-sm text-slate-400">暂无策略</td></tr>
              ) : (
                policies.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 text-sm font-medium">{p.name}</td>
                    <td className="px-4 py-3 text-sm">{p.intervalHours}h</td>
                    <td className="px-4 py-3 text-sm">{p.enabled ? "启用" : "禁用"}</td>
                    <td className="px-4 py-3 text-sm text-slate-500">
                      {p.lastRunAt ? new Date(p.lastRunAt).toLocaleString("zh-CN") : "从未运行"}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button type="button" onClick={() => handleRunNow(p.id)} className="text-sm text-primary-600 hover:underline">立即运行</button>
                      <button type="button" onClick={() => handleTogglePolicy(p)} className="text-sm text-slate-500 hover:underline">
                        {p.enabled ? "禁用" : "启用"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-medium text-slate-800">通知渠道</h3>
          <button
            type="button"
            onClick={() => setShowChannelForm(true)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
          >
            + 新增渠道
          </button>
        </div>

        {showChannelForm && (
          <form onSubmit={handleCreateChannel} className="mb-4 rounded-xl border bg-white p-4 space-y-3">
            <select
              value={channelForm.orgId}
              onChange={(e) => setChannelForm({ ...channelForm, orgId: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <select
              value={channelForm.type}
              onChange={(e) => setChannelForm({ ...channelForm, type: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="webhook">Webhook</option>
              <option value="dingtalk">钉钉机器人</option>
              <option value="feishu">飞书机器人</option>
              <option value="email">邮件（日志模拟）</option>
            </select>
            <input type="text" placeholder="渠道名称" value={channelForm.name} onChange={(e) => setChannelForm({ ...channelForm, name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" required />
            <input type="url" placeholder="Webhook URL" value={channelForm.url} onChange={(e) => setChannelForm({ ...channelForm, url: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" required />
            <div className="flex gap-2">
              <button type="submit" className="rounded-lg bg-primary-600 px-4 py-2 text-sm text-white">保存</button>
              <button type="button" onClick={() => setShowChannelForm(false)} className="rounded-lg border px-4 py-2 text-sm">取消</button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {channels.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-lg border bg-white px-4 py-3">
              <div>
                <span className="font-medium text-sm">{c.name}</span>
                <span className="ml-2 text-xs text-slate-400">{c.type}</span>
              </div>
              <div className="space-x-2">
                <button type="button" onClick={() => handleTestChannel(c.id)} className="text-sm text-primary-600 hover:underline">测试</button>
                <button type="button" onClick={async () => { await notificationApi.delete(c.id); await loadData(); }} className="text-sm text-red-500 hover:underline">删除</button>
              </div>
            </div>
          ))}
          {channels.length === 0 && !loading && (
            <p className="text-sm text-slate-400">暂无通知渠道</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default MonitorPage;
