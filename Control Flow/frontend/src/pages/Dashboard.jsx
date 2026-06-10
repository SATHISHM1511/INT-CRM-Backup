// src/pages/dashboard.jsx
import React, { useEffect, useMemo, useState } from "react";
import DashboardLayout from "../layouts/DashboardLayout";
import {
  DollarSign,
  Users,
  Layers,
  Clock,
  UserCheck,
  RefreshCw,
  BarChart3,
  Globe,
} from "lucide-react";
import Card from "../components/ui/Card";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import { socket } from "../services/socket";

const API_BASE = `${import.meta.env.VITE_CONTROL_FLOW_BACKEND_URL}/api`;

// Helper to fetch with token
const fetchWithAuth = async (endpoint) => {
  const token = localStorage.getItem("cf_token");
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return res.json();
};

/* --------------------------
   Small Reusable Components (Local to Dashboard)
   -------------------------- */

const StatCard = ({ title, value, unit = "", icon: Icon, percent }) => {
  const isPositive = percent >= 0;
  return (
    <Card glow className="hover:translate-y-[-4px] transition-transform duration-200">
      <div className="flex justify-between items-start">
        <div>
          <div className="text-sm text-text-muted mb-1">{title}</div>
          <div className="text-3xl font-extrabold text-text-primary">
            {value}
            <span className="text-lg ml-1.5 align-baseline">{unit}</span>
          </div>
        </div>
        <div className="text-right">
          {Icon && <Icon size={28} className="text-teal" />}
          <div className={`mt-1.5 text-sm font-bold ${isPositive ? "text-teal" : "text-red-500"}`}>
            {isPositive ? "▲" : "▼"} {Math.abs(percent)}%
          </div>
        </div>
      </div>
      <div className="mt-2 text-xs text-text-muted">vs last month</div>
    </Card>
  );
};

const ActivityList = ({ activities = [] }) => {
  return (
    <Card>
      <h3 className="text-lg font-bold text-text-primary mb-4">
        Recent Activity
      </h3>

      <div className="flex flex-col gap-3">
        {activities.map((a, idx) => (
          <div key={idx} className="flex gap-3 items-start p-3 rounded-xl bg-white/5 border border-white/10">
            <div className="w-2.5 h-2.5 rounded-full bg-gold shadow-[0_0_8px_rgba(224,180,69,0.3)] mt-1.5" />
            <div className="flex-1">
              <div className="font-bold text-text-primary">{a.description}</div>
              <div className="text-sm text-text-muted mt-1 flex gap-3 items-center">
                <span className="flex items-center gap-1"><UserCheck size={14} /> {a.actor}</span>
                <span className="flex items-center gap-1"><Clock size={14} /> {a.timestamp}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
};

const ProgressBar = ({ label, value = 0, color = "bg-teal" }) => {
  return (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <div className="text-sm text-text-muted">{label}</div>
        <div className="text-sm font-bold text-text-primary">{value}%</div>
      </div>
      <div className="h-2.5 bg-teal/10 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
};

const ServerHealthCard = ({ health }) => {
  return (
    <Card>
      <h3 className="text-lg font-bold text-text-primary mb-4">Infrastructure Health</h3>

      <div className="grid grid-cols-2 gap-3 mb-4">
        {health.status.map((s, i) => (
          <div key={i} className="p-3 rounded-xl bg-white/5 border border-white/10 flex justify-between items-center">
            <div className="font-bold text-text-primary">{s.name}</div>
            <Badge variant={s.status === "Online" ? "default" : s.status === "Degraded" ? "warning" : "error"}>
              {s.status}
            </Badge>
          </div>
        ))}
      </div>

      <div className="mt-2">
        <h4 className="text-sm font-bold text-text-primary mb-3">Resource Utilization</h4>
        <div className="space-y-3">
          <ProgressBar label="API Server CPU" value={health.usage.cpu} color="bg-teal" />
          <ProgressBar label="Database Memory" value={health.usage.memory} color="bg-gold" />
          <ProgressBar label="Storage Usage" value={health.usage.storage} color="bg-navy" />
        </div>
        <div className="mt-4 text-sm text-text-muted">DB Query Speed: <strong className="text-teal">{health.usage.querySpeed} ms</strong></div>
      </div>
    </Card>
  );
};

const RevenueCard = ({ title, value, icon: Icon, description }) => (
  <Card className="hover:translate-y-[-4px] transition-transform duration-200">
    <div className="flex justify-between items-center">
      <div>
        <div className="text-sm text-text-muted">{title}</div>
        <div className="text-2xl font-extrabold text-text-primary">{value}</div>
      </div>
      {Icon && <Icon size={28} className="text-gold" />}
    </div>
    {description && <div className="text-sm text-text-muted mt-2">{description}</div>}
  </Card>
);

const ChartPlaceholder = ({ title, height = 200 }) => (
  <Card style={{ minHeight: height }}>
    <div className="font-bold text-text-primary mb-3">{title}</div>
    <div className="w-full rounded-xl bg-gradient-to-r from-white/10 to-white/5 flex items-center justify-center text-text-muted italic" style={{ height: height - 60 }}>
      [Chart placeholder — integrate chart library (Recharts / Chart.js / Apex) here]
    </div>
  </Card>
);

const SubscriptionPlanOverview = ({ plans = [] }) => (
  <Card>
    <h3 className="text-lg font-bold text-text-primary mb-4">Subscription Plans Overview</h3>

    <div className="flex flex-col gap-3">
      {plans.map((p) => (
        <div key={p.id} className="flex justify-between items-center p-3 rounded-xl bg-white/5">
          <div>
            <div className="font-extrabold text-text-primary">{p.name}</div>
            <div className="text-sm text-text-muted">Key: {p.keyFeature}</div>
          </div>
          <div className="text-right">
            <div className="font-extrabold text-text-primary">{p.price}</div>
            <div className="text-sm text-text-muted">{p.activeCompanies} companies</div>
          </div>
        </div>
      ))}
    </div>
  </Card>
);

/* --------------------------
   Mock data (kept inside page)
   -------------------------- */
const initialData = {
  kpis: [
    { id: 1, title: "Total Companies", value: "0", percent: 0, icon: Globe },
    { id: 2, title: "Active Users", value: "0", percent: 0, icon: Users },
    { id: 3, title: "Total Users", value: "0", percent: 0, icon: Users },
    { id: 4, title: "Storage Usage", value: "0 GB", percent: 0, icon: Layers },
  ],
  activities: [],
  health: {
    status: [
      { name: "API Server", status: "Online" },
      { name: "Auth Server", status: "Online" },
      { name: "Database", status: "Online" },
      { name: "Storage", status: "Online" },
    ],
    usage: { cpu: 0, memory: 0, storage: 0, querySpeed: 0 },
  },
  revenue: {
    mrr: "$0",
    annual: "$0",
    newSubs: 0,
    churn: "0%",
  },
  plans: [],
};

export default function DashboardPage() {
  const [data, setData] = useState(initialData);

  // simple memoized KPIs for render
  const kpis = useMemo(() => data.kpis, [data]);
  const activities = useMemo(() => data.activities, [data]);
  const health = useMemo(() => data.health, [data]);
  const revenue = useMemo(() => data.revenue, [data]);
  const plans = useMemo(() => data.plans, [data]);

  // small animated counters
  const [counters, setCounters] = useState(() => kpis.map(() => 0));

  useEffect(() => {
    const loadData = async () => {
      try {
        const stats = await fetchWithAuth("/dashboard/stats");
        if (stats) {
          setData(prev => ({
            ...prev,
            kpis: [
              { id: 1, title: "Total Companies", value: (stats.total_companies || 0).toLocaleString(), percent: 0, icon: Globe },
              { id: 2, title: "Active Users", value: (stats.active_users || 0).toLocaleString(), percent: 0, icon: Users },
              { id: 3, title: "Total Users", value: (stats.total_users || 0).toLocaleString(), percent: 0, icon: Users },
              { id: 4, title: "Storage Usage", value: stats.storage_usage_gb + " GB", percent: 0, icon: Layers },
            ],
            // Use real activities if available in stats or fetch separately
            // For now, if stats doesn't return activities, we keep empty array or fetch separate
          }));
        }
      } catch (e) {
        console.error("Failed to load stats", e);
      }
    };

    loadData();

    // Socket Listeners
    socket.connect();

    // Listen for ANY change that affects dashboard
    const events = ["company_added", "company_deleted", "user_updated", "dashboard_stats_updated"];
    events.forEach(evt => socket.on(evt, loadData));

    return () => {
      events.forEach(evt => socket.off(evt));
      socket.disconnect();
    };
  }, []);
  useEffect(() => {
    const targets = kpis.map(k => {
      // remove commas if numeric-like
      const num = Number(String(k.value).replace(/[^0-9.-]+/g, ""));
      return isNaN(num) ? 0 : num;
    });

    const duration = 700;
    const start = performance.now();
    const raf = (t) => {
      const p = Math.min((t - start) / duration, 1);
      setCounters(targets.map(tgt => Math.floor(tgt * p)));
      if (p < 1) requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
    return () => { };
  }, [kpis]);

  return (
    <DashboardLayout
      title="Control Center"
      subtitle="Overview of platform health, activity & business metrics"
    >
      <div className="dashboard-page space-y-6" role="main">

        <div className="flex justify-end items-center mb-6">
          <div className="flex gap-3 items-center">
            <Button variant="ghost" className="flex items-center gap-2 bg-white/5 border border-white/10" >
              <RefreshCw size={16} /> <span className="text-sm">Refresh</span>
            </Button>


          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((k, idx) => (
            <StatCard
              key={k.id}
              title={k.title}
              value={counters[idx].toLocaleString()}
              unit={k.unit || ""}
              icon={k.icon}
              percent={k.percent}
            />
          ))}
        </div>

        {/* Activities & Health */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <ActivityList activities={activities} />
          </div>
          <div>
            <ServerHealthCard health={health} />
          </div>
        </div>

        {/* Revenue */}
        <Card>
          <h3 className="text-lg font-bold text-text-primary mb-4">Revenue Analytics & Subscriptions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
            <RevenueCard title="Monthly Recurring Revenue (MRR)" value={revenue.mrr} icon={DollarSign} description="Target: $650K" />
            <RevenueCard title="Annual Run Rate (ARR)" value={revenue.annual} icon={BarChart3} description="Projected for 2025" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <ChartPlaceholder title="Monthly Revenue Growth (YTD)" height={220} />
            <ChartPlaceholder title="Subscription Plan Breakdown" height={220} />
          </div>
        </Card>

        {/* Plans */}
        <div className="mt-4">
          <SubscriptionPlanOverview plans={plans} />
        </div>
      </div>
    </DashboardLayout>
  );
}
