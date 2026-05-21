import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Users, MessageSquare, CheckSquare, AlertTriangle, TrendingUp,
  ArrowRight, Shield, FileText, Phone, Mail, Activity,
  Clock, Star, Zap, Target, BarChart2, UserCheck
} from "lucide-react";
import { isWithinInterval, subDays, parseISO, isValid, format, addDays, isPast, differenceInDays } from "date-fns";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip,
  PieChart, Pie, Cell, LineChart, Line, AreaChart, Area, CartesianGrid, Legend
} from "recharts";

const COLORS = ["#d4500a", "#7c3aed", "#059669", "#f59e0b", "#3b82f6", "#ec4899"];

export default function CRMDashboard({ clients, policies, commLogs, tasks, loaRecords, reports = [], navigateTo }) {
  const now = new Date();
  const last7 = subDays(now, 7);
  const last30 = subDays(now, 30);

  // --- KPIs ---
  const activePolicies = policies.filter(p => p.status === "Active");
  const pendingTasks = tasks.filter(t => t.status === "Open" || t.status === "In Progress");
  const urgentTasks = tasks.filter(t => t.priority === "Urgent" && (t.status === "Open" || t.status === "In Progress"));
  const recentComms7 = commLogs.filter(l => {
    const d = l.created_date ? parseISO(l.created_date) : null;
    return d && isValid(d) && d >= last7;
  });
  const recentComms30 = commLogs.filter(l => {
    const d = l.created_date ? parseISO(l.created_date) : null;
    return d && isValid(d) && d >= last30;
  });

  // --- LOA Stats ---
  const loaSigned = loaRecords.filter(l => l.loa_signed_at && !isPast(addDays(new Date(l.loa_signed_at), 365)));
  const loaExpired = loaRecords.filter(l => l.loa_signed_at && isPast(addDays(new Date(l.loa_signed_at), 365)));
  const loaExpiringSoon = loaRecords.filter(l => {
    if (!l.loa_signed_at) return false;
    const expiry = addDays(new Date(l.loa_signed_at), 365);
    return !isPast(expiry) && differenceInDays(expiry, now) <= 30;
  });

  // --- Churn risk ---
  const churnRisks = clients.filter(c => {
    const cPolicies = policies.filter(p => p.client_id === c.id);
    const hasLapsed = cPolicies.some(p => p.status === "Inactive");
    const hasActive = cPolicies.some(p => p.status === "Active");
    const recentContact = commLogs.some(l => {
      const d = l.created_date ? parseISO(l.created_date) : null;
      return l.client_id === c.id && d && isValid(d) && d >= last30;
    });
    return hasLapsed && !hasActive && !recentContact;
  });

  // --- Top clients by premium ---
  const clientPremiums = clients.map(c => {
    const cPolicies = policies.filter(p => p.client_id === c.id && p.status === "Active");
    const total = cPolicies.reduce((sum, p) => {
      const val = parseFloat((p.premium || "0").replace(/[^0-9.]/g, ""));
      return sum + (isNaN(val) ? 0 : val);
    }, 0);
    return { client: c, total, count: cPolicies.length };
  }).filter(x => x.total > 0).sort((a, b) => b.total - a.total).slice(0, 6);

  // --- 30-day activity chart ---
  const activityData = Array.from({ length: 14 }, (_, i) => {
    const day = subDays(now, 13 - i);
    const dayStr = day.toISOString().slice(0, 10);
    const messages = commLogs.filter(l => (l.created_date || "").slice(0, 10) === dayStr).length;
    const tasksDone = tasks.filter(t => t.status === "Done" && (t.updated_date || "").slice(0, 10) === dayStr).length;
    return {
      day: format(day, "dd MMM"),
      Messages: messages,
      Tasks: tasksDone,
    };
  });

  // --- Channel breakdown ---
  const channelData = ["WhatsApp", "SMS", "Email", "Call"].map(ch => ({
    name: ch,
    value: commLogs.filter(l => l.channel === ch).length,
  })).filter(d => d.value > 0);

  // --- Task breakdown ---
  const taskStatusData = [
    { name: "Open", value: tasks.filter(t => t.status === "Open").length, color: "#f59e0b" },
    { name: "In Progress", value: tasks.filter(t => t.status === "In Progress").length, color: "#3b82f6" },
    { name: "Done", value: tasks.filter(t => t.status === "Done").length, color: "#059669" },
    { name: "Cancelled", value: tasks.filter(t => t.status === "Cancelled").length, color: "#9ca3af" },
  ].filter(d => d.value > 0);

  // --- Clients not contacted in 60+ days ---
  const notContacted60 = clients.filter(c => {
    const lastContact = commLogs
      .filter(l => l.client_id === c.id && l.created_date)
      .map(l => new Date(l.created_date))
      .sort((a, b) => b - a)[0];
    return !lastContact || differenceInDays(now, lastContact) > 60;
  });

  // --- Recent activity feed ---
  const recentActivity = [
    ...commLogs.slice(0, 5).map(l => ({ type: "comm", label: `${l.channel} sent to ${l.client_name}`, time: l.created_date, color: "bg-emerald-100 text-emerald-700" })),
    ...tasks.filter(t => t.status === "Done").slice(0, 3).map(t => ({ type: "task", label: `Task completed: ${t.title}`, time: t.updated_date, color: "bg-blue-100 text-blue-700" })),
  ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 8);

  const totalPremiumValue = clientPremiums.reduce((s, x) => s + x.total, 0);

  const kpis = [
    { label: "Total Clients", value: clients.length, icon: Users, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200", sub: `${notContacted60.length} not contacted (60d)`, onClick: () => navigateTo("clients") },
    { label: "Active Policies", value: activePolicies.length, icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200", sub: `${policies.filter(p => p.status === "Inactive").length} inactive`, onClick: () => navigateTo("clients") },
    { label: "Messages (30d)", value: recentComms30.length, icon: MessageSquare, color: "text-violet-600", bg: "bg-violet-50", border: "border-violet-200", sub: `${recentComms7.length} this week`, onClick: () => navigateTo("comms") },
    { label: "Pending Tasks", value: pendingTasks.length, icon: CheckSquare, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200", sub: `${urgentTasks.length} urgent`, onClick: () => navigateTo("followups") },
    { label: "LOA Signed", value: loaSigned.length, icon: Shield, color: "text-teal-600", bg: "bg-teal-50", border: "border-teal-200", sub: `${loaExpiringSoon.length} expiring soon`, onClick: () => navigateTo("clients") },
    { label: "Churn Risk", value: churnRisks.length, icon: AlertTriangle, color: "text-red-600", bg: "bg-red-50", border: "border-red-200", sub: "Inactive + no contact", onClick: () => navigateTo("health") },
    { label: "Total Reports", value: reports.length, icon: FileText, color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-200", sub: "All generated reports", onClick: () => navigateTo("clients") },
    { label: "Portfolio Value", value: `R ${(totalPremiumValue / 1000).toFixed(0)}k`, icon: Target, color: "text-primary", bg: "bg-primary/5", border: "border-primary/20", sub: "Monthly premiums (active)", onClick: () => navigateTo("analytics") },
  ];

  return (
    <div className="space-y-6 max-w-7xl">

      {/* Urgent alerts bar */}
      {(urgentTasks.length > 0 || loaExpiringSoon.length > 0 || churnRisks.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {urgentTasks.length > 0 && (
            <button onClick={() => navigateTo("followups")} className="flex items-center gap-2 px-3 py-1.5 bg-red-50 border border-red-200 rounded-full text-xs text-red-700 hover:bg-red-100 transition-colors">
              <AlertTriangle className="w-3.5 h-3.5" /> {urgentTasks.length} urgent task{urgentTasks.length > 1 ? "s" : ""} pending
            </button>
          )}
          {loaExpiringSoon.length > 0 && (
            <button onClick={() => navigateTo("clients")} className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-full text-xs text-amber-700 hover:bg-amber-100 transition-colors">
              <Clock className="w-3.5 h-3.5" /> {loaExpiringSoon.length} LOA{loaExpiringSoon.length > 1 ? "s" : ""} expiring in 30 days
            </button>
          )}
          {churnRisks.length > 0 && (
            <button onClick={() => navigateTo("health")} className="flex items-center gap-2 px-3 py-1.5 bg-rose-50 border border-rose-200 rounded-full text-xs text-rose-700 hover:bg-rose-100 transition-colors">
              <UserCheck className="w-3.5 h-3.5" /> {churnRisks.length} client{churnRisks.length > 1 ? "s" : ""} at churn risk
            </button>
          )}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {kpis.map(k => (
          <Card key={k.label} className={`cursor-pointer hover:shadow-md transition-all border ${k.border}`} onClick={k.onClick}>
            <CardContent className="p-3">
              <div className={`p-1.5 rounded-lg ${k.bg} w-fit mb-2`}>
                <k.icon className={`w-4 h-4 ${k.color}`} />
              </div>
              <div className="text-xl font-bold">{k.value}</div>
              <div className="text-xs text-muted-foreground font-medium mt-0.5">{k.label}</div>
              <div className="text-[10px] text-muted-foreground/70 mt-0.5 leading-tight">{k.sub}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 14-day activity */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-heading flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" /> 14-Day Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={activityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0ece6" />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="Messages" stroke="#d4500a" fill="#d4500a20" strokeWidth={2} />
                <Area type="monotone" dataKey="Tasks" stroke="#7c3aed" fill="#7c3aed10" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Channel breakdown */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-heading flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-primary" /> By Channel
            </CardTitle>
          </CardHeader>
          <CardContent>
            {channelData.length === 0 ? (
              <div className="h-[180px] flex items-center justify-center text-sm text-muted-foreground">No data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={channelData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={65} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                    {channelData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Churn Risks */}
        <Card className="border-red-100">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-heading flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" /> Churn Risks ({churnRisks.length})
            </CardTitle>
            {churnRisks.length > 0 && (
              <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => navigateTo("health")}>
                View All <ArrowRight className="w-3 h-3" />
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {churnRisks.slice(0, 5).map(c => (
              <div key={c.id} className="flex items-center justify-between p-2 rounded-lg bg-red-50 border border-red-100">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{c.name} {c.surname}</div>
                  <div className="text-xs text-muted-foreground">{c.phone}</div>
                </div>
                <Button size="sm" variant="outline" className="h-6 text-xs shrink-0 ml-2" onClick={() => navigateTo("comms", c.id)}>Contact</Button>
              </div>
            ))}
            {churnRisks.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">🎉 No churn risks!</p>}
          </CardContent>
        </Card>

        {/* Top Clients */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-heading flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500" /> Top Clients by Premium
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {clientPremiums.map(({ client, total, count }, i) => (
              <div key={client.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 cursor-pointer" onClick={() => navigateTo("comms", client.id)}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs text-muted-foreground w-4 shrink-0">{i + 1}.</span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{client.name} {client.surname}</div>
                    <div className="text-xs text-muted-foreground">{count} active {count === 1 ? "policy" : "policies"}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-bold text-primary">R {total.toLocaleString()}</span>
                  <ArrowRight className="w-3 h-3 text-muted-foreground" />
                </div>
              </div>
            ))}
            {clientPremiums.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No premium data</p>}
          </CardContent>
        </Card>

        {/* Recent Activity Feed */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-heading flex items-center gap-2">
              <Zap className="w-4 h-4 text-violet-500" /> Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentActivity.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No recent activity</p>}
            {recentActivity.map((a, i) => (
              <div key={i} className="flex items-start gap-2 text-xs">
                <Badge className={`${a.color} text-[10px] py-0 shrink-0 mt-0.5`}>{a.type === "comm" ? "MSG" : "TASK"}</Badge>
                <div className="flex-1 min-w-0">
                  <div className="truncate text-foreground">{a.label}</div>
                  <div className="text-muted-foreground">{a.time ? format(parseISO(a.time), "dd MMM HH:mm") : ""}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Tasks overview */}
      {taskStatusData.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-heading flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-primary" /> Task Status Overview
              </CardTitle>
              <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => navigateTo("followups")}>
                Manage Tasks <ArrowRight className="w-3 h-3" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {taskStatusData.map(s => (
                <div key={s.name} className="rounded-lg p-3 text-center" style={{ background: s.color + "15", border: `1px solid ${s.color}30` }}>
                  <div className="text-2xl font-bold" style={{ color: s.color }}>{s.value}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{s.name}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          { label: "New Message", tab: "comms", icon: MessageSquare },
          { label: "Bulk Send", tab: "bulk", icon: Mail },
          { label: "Follow-ups", tab: "followups", icon: CheckSquare },
          { label: "Analytics", tab: "analytics", icon: BarChart2 },
          { label: "Calendar", tab: "calendar", icon: Clock },
          { label: "Automations", tab: "automations", icon: Zap },
        ].map(({ label, tab, icon: Icon }) => (
          <Button key={tab} variant="outline" size="sm" className="text-xs gap-1.5 h-9" onClick={() => navigateTo(tab)}>
            <Icon className="w-3.5 h-3.5" />{label}
          </Button>
        ))}
      </div>
    </div>
  );
}