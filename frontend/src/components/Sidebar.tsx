import { NavLink } from "react-router-dom";

const navItems = [
  { to: "/", label: "仪表盘", end: true },
  { to: "/clues", label: "资产线索" },
  { to: "/scans", label: "测绘任务" },
  { to: "/assets", label: "资产台账" },
  { to: "/alerts", label: "告警中心" },
  { to: "/monitor", label: "监测策略" },
  { to: "/changes", label: "变更历史" },
  { to: "/risks", label: "风险管理" },
  { to: "/tickets", label: "工单中心" },
  { to: "/attack-paths", label: "攻击路径" },
];

const Sidebar = () => {
  return (
    <aside className="flex w-56 flex-col border-r border-slate-200 bg-white">
      <div className="flex h-14 items-center gap-2 border-b border-slate-200 px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-sm font-bold text-white">
          E
        </div>
        <span className="font-semibold text-slate-800">EASM</span>
      </div>
      <nav className="flex-1 p-3" aria-label="主导航">
        <ul className="space-y-1">
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center rounded-md px-3 py-2 text-sm transition ${
                    isActive
                      ? "bg-primary-50 font-medium text-primary-700"
                      : "text-slate-600 hover:bg-slate-50"
                  }`
                }
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-slate-200 p-4 text-xs text-slate-400">
        MVP3 · v0.4.0
      </div>
    </aside>
  );
};

export default Sidebar;
