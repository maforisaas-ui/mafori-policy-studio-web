import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { Users, Shield, FileText, Clock, Upload, UserPlus, Sparkles, Send, TrendingUp, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import StatsCard from "@/components/dashboard/StatsCard";
import RecentActivity from "@/components/dashboard/RecentActivity";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { subMonths, format } from "date-fns";

export default function AdminDashboard({ user }) {
  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: () => base44.entities.Client.list() });
  const { data: policies = [] } = useQuery({ queryKey: ["policies"], queryFn: () => base44.entities.Policy.list() });
  const { data: reports = [] } = useQuery({ queryKey: ["reports"], queryFn: () => base44.entities.Report.list("-created_date", 50) });
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: () => base44.entities.User.list() });
  const { data: auditLogs = [] } = useQuery({ queryKey: ["audit-logs"], queryFn: () => base44.entities.AuditLog.list("-created_date", 100) });

  const activePolicies = policies.filter(p => p.status === "Active").length;
  const thisMonth = reports.filter(r => {
    if (!r.created_date) return false;
    const d = new Date(r.created_date);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  const pieData = [
    { name: "Active", value: activePolicies, color: "hsl(20, 100%, 42%)" },
    { name: "Inactive", value: policies.length - activePolicies, color: "hsl(0, 0%, 75%)" },
  ].filter(d => d.value > 0);

  const monthlyReports = Array.from({ length: 6 }, (_, i) => {
    const month = subMonths(new Date(), 5 - i);
    const label = format(month, "MMM");
    const count = reports.filter(r => {
      if (!r.created_date) return false;
      const d = new Date(r.created_date);
      return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
    }).length;
    return { label, Reports: count };
  });

  const quickActions = [
    { icon: Upload, label: "Import Astute", path: "/import" },
    { icon: UserPlus, label: "Add Client", path: "/clients?action=add" },
    { icon: Sparkles, label: "Generate Report", path: "/simplified" },
    { icon: Send, label: "Send Reports", path: "/send" },
  ];

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-5 w-full">
      <div className="hidden md:block">
        <h1 className="text-2xl lg:text-3xl font-heading font-bold">System Overview</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Welcome back, <span className="font-semibold text-foreground">{user?.full_name || user?.email}</span> · {user?.role}
        </p>
      </div>
      <div className="md:hidden rounded-2xl bg-primary px-5 py-4 text-primary-foreground">
        <p className="text-xs font-medium opacity-80 tracking-wider uppercase mb-1">System Overview</p>
        <h2 className="text-xl font-heading font-bold">{user?.full_name || "Admin"}</h2>
        <p className="text-xs opacity-70 mt-0.5">{new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>

      {/* System Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatsCard title="Total Users" value={users.length} icon={Users} />
        <StatsCard title="Total Clients" value={clients.length} icon={Shield} />
        <StatsCard title="Total Reports" value={reports.length} icon={FileText} />
        <StatsCard title="Reports This Month" value={thisMonth} icon={TrendingUp} />
      </div>

      {/* Quick Actions */}
      <div>
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {quickActions.map(action => (
            <Link key={action.path} to={action.path}>
              <div className="flex flex-col items-center gap-2.5 p-4 rounded-2xl border border-border bg-card hover:bg-primary/5 hover:border-primary/30 transition-all active:scale-95">
                <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
                  <action.icon className="w-5 h-5 text-primary" />
                </div>
                <span className="text-xs font-semibold text-center leading-tight">{action.label}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        {/* Monthly trend */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading">Reports — Last 6 Months</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={monthlyReports} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="Reports" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Policy status pie */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading">Policy Status</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={72} paddingAngle={4} dataKey="value">
                    {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[180px] flex items-center justify-center text-sm text-muted-foreground">No data</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Audit Activity */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-heading flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" /> Recent System Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No activity recorded yet</p>
          ) : (
            <div className="space-y-2">
              {auditLogs.slice(0, 8).map(l => (
                <div key={l.id} className="flex items-start justify-between gap-3 py-2 border-b border-border/50 last:border-0">
                  <div>
                    <span className="text-xs font-semibold bg-primary/10 text-primary px-1.5 py-0.5 rounded mr-2">{l.action}</span>
                    <span className="text-sm">{l.details}</span>
                    <div className="text-xs text-muted-foreground mt-0.5">{l.user_name || l.user_email}</div>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {l.created_date ? new Date(l.created_date).toLocaleDateString("en-ZA") : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}