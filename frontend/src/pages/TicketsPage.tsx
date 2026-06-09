import { useCallback, useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import { ticketApi } from "../services/api";
import type { Ticket } from "../types";
import { TICKET_PRIORITY_LABELS, TICKET_STATUS_LABELS } from "../types";

const PRIORITY_COLORS: Record<string, string> = {
  critical: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-slate-100 text-slate-600",
};

const TicketsPage = () => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMine, setViewMine] = useState(false);
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    pendingVerify: 0,
    overdue: 0,
    closed: 0,
    closeRate: 0,
  });
  const [comment, setComment] = useState("");

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { pageSize: "50" };
      if (statusFilter) params.status = statusFilter;
      if (viewMine) params.mine = "true";

      const [listRes, statsRes] = await Promise.all([
        ticketApi.list(params),
        ticketApi.stats(),
      ]);
      setTickets(listRes.data.data);
      setStats(statsRes.data.data);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, viewMine]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleSelect = async (id: string) => {
    const res = await ticketApi.getById(id);
    setSelected(res.data.data);
  };

  const handleStatusChange = async (status: string) => {
    if (!selected) return;
    await ticketApi.update(selected.id, { status });
    await handleSelect(selected.id);
    await loadList();
  };

  const handleVerify = async () => {
    if (!selected) return;
    await ticketApi.verify(selected.id);
    await handleSelect(selected.id);
    await loadList();
  };

  const handleAddComment = async () => {
    if (!selected || !comment.trim()) return;
    await ticketApi.addComment(selected.id, comment.trim());
    setComment("");
    await handleSelect(selected.id);
  };

  const formatDue = (dueAt?: string, isOverdue?: boolean) => {
    if (!dueAt) return null;
    const label = new Date(dueAt).toLocaleString("zh-CN");
    return (
      <span className={isOverdue ? "text-red-600 font-medium" : "text-slate-500"}>
        SLA 截止：{label}
        {isOverdue ? "（已逾期）" : ""}
      </span>
    );
  };

  return (
    <div>
      <PageHeader
        title="工单中心"
        description={`共 ${stats.total} 个工单，${stats.open} 个待处理，${stats.overdue} 个逾期，关闭率 ${stats.closeRate}%`}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {["", "open", "in_progress", "pending_verify", "closed"].map((s) => (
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
            {s ? TICKET_STATUS_LABELS[s] || s : "全部"}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setViewMine((v) => !v)}
          className={`rounded-lg px-3 py-1.5 text-sm ${
            viewMine
              ? "bg-slate-800 text-white"
              : "border border-slate-300 text-slate-600 hover:bg-slate-50"
          }`}
        >
          {viewMine ? "我负责的" : "全部工单"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          {loading ? (
            <p className="text-sm text-slate-400">加载中...</p>
          ) : tickets.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-400">
              暂无工单。可从告警或风险页面创建。
            </p>
          ) : (
            tickets.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                onClick={() => handleSelect(ticket.id)}
                className={`w-full rounded-xl border p-4 text-left shadow-sm transition hover:border-primary-200 ${
                  selected?.id === ticket.id
                    ? "border-primary-400 bg-primary-50"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-400">{ticket.ticketNo}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_COLORS[ticket.priority] || PRIORITY_COLORS.medium}`}
                  >
                    {TICKET_PRIORITY_LABELS[ticket.priority] || ticket.priority}
                  </span>
                  <StatusBadge status={ticket.status} labels={TICKET_STATUS_LABELS} />
                  {ticket.isOverdue && (
                    <span className="text-xs font-medium text-red-600">逾期</span>
                  )}
                </div>
                <h3 className="mt-2 font-medium text-slate-800">{ticket.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {ticket.assigneeName ? `负责人：${ticket.assigneeName}` : "未分配"}
                  {" · "}
                  {new Date(ticket.createdAt).toLocaleString("zh-CN")}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          {!selected ? (
            <p className="text-sm text-slate-400">选择左侧工单查看详情</p>
          ) : (
            <div>
              <div className="mb-4 border-b border-slate-100 pb-4">
                <p className="font-mono text-xs text-slate-400">{selected.ticketNo}</p>
                <h3 className="mt-1 text-lg font-semibold text-slate-800">{selected.title}</h3>
                {selected.description && (
                  <p className="mt-2 text-sm text-slate-600">{selected.description}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <StatusBadge status={selected.status} labels={TICKET_STATUS_LABELS} />
                  {formatDue(selected.dueAt, selected.isOverdue)}
                </div>
              </div>

              <div className="mb-4 flex flex-wrap gap-2">
                {selected.status === "open" && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange("in_progress")}
                    className="rounded-lg bg-primary-600 px-3 py-1.5 text-sm text-white hover:bg-primary-700"
                  >
                    开始处理
                  </button>
                )}
                {["open", "in_progress", "reopened"].includes(selected.status) && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange("pending_verify")}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    提交复验
                  </button>
                )}
                {selected.status === "pending_verify" && (
                  <button
                    type="button"
                    onClick={handleVerify}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-700"
                  >
                    执行复验
                  </button>
                )}
              </div>

              <div className="mb-4">
                <h4 className="text-sm font-medium text-slate-700">评论</h4>
                <div className="mt-2 max-h-40 space-y-2 overflow-y-auto">
                  {(selected.comments || []).map((c) => (
                    <div key={c.id} className="rounded-lg bg-slate-50 p-2 text-sm">
                      <p className="text-xs text-slate-400">
                        {c.userName} · {new Date(c.createdAt).toLocaleString("zh-CN")}
                      </p>
                      <p className="mt-1 text-slate-700">{c.content}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="添加评论..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    aria-label="工单评论"
                  />
                  <button
                    type="button"
                    onClick={handleAddComment}
                    className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-white hover:bg-slate-900"
                  >
                    发送
                  </button>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-slate-700">操作日志</h4>
                <ul className="mt-2 space-y-1 text-xs text-slate-500">
                  {(selected.logs || []).map((log) => (
                    <li key={log.id}>
                      {log.action} · {log.userName || "系统"} ·{" "}
                      {new Date(log.createdAt).toLocaleString("zh-CN")}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TicketsPage;
