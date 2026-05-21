import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format, subMonths, startOfMonth, endOfMonth, addDays, isPast, parseISO } from "date-fns";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";
import { Shield, FileText, Users, TrendingUp, AlertTriangle, CheckCircle, Clock } from "lucide-react";

const COLORS = ["#d95f02", "#7b4f2e", "#e6a817", "#2d8a55", "#888"];

export default function AnalyticsDashboard() {
  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: () => base44.entities.Client.list() });
  const { data: policies = [] } = useQuery({ queryKey: ["policies"], queryFn: () => base44.entities.Policy.list() });
  const { data: reports = [] } = useQuery({ queryKey: ["reports"], queryFn: () => base44.entities.Report.list("-created_date") });
  const { data: loas = [] } = useQuery({ queryKey: ["loas"], queryFn: () => base44.entities.ClientAuthorisation.list() });

  // LOA stats
  const loaStats = useMemo(() => {
    let signed = 0, pending = 0, expired = 0, expiringSoon = 0;
    clients.forEach(c => {
      const loa = loas.find(l => l.client_id === c.id);
      if (!loa) { pending++; return; }
      if (loa.loa_signed_at) {
        const expiry = addDays(new Date(loa.loa_signed_at), 365);
        if (isPast(expiry)) { expired++; return; }
        const thirtyDaysOut = addDays(new Date(), 30);
        if (expiry <= thirtyDaysOut) expiringSoon++;
        signed++;
      } else {
        pending++;
      }
    });
    return { signed, pending, expired, expiringSoon };
  }, [clients, loas]);

  // Policies by provider
  const byProvider = useMemo(() => {
    const map = {};
    policies.filter(p => p.status === "Active").forEach(p => {
      map[p.product_provider] = (map[p.product_provider] || 0) + 1;
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({ name: name.length > 20 ? name.slice(0, 18) + "…" : name, count }));
  }, [policies]);

  // LOA pie
  const loaPieData = [
    { name: "Signed", value: loaStats.signed },
    { name: "Pending", value: loaStats.pending },
    { name: "Expired", value: loaStats.expired },
  ].filter(d => d.value > 0);

  // Monthly report trend — last 6 months
  const monthlyTrend = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = subMonths(new Date(), 5 - i);
      return { label: format(d, "MMM yy"), start: startOfMonth(d), end: endOfMonth(d), count: 0 };
    });
    reports.forEach(r => {
      const d = r.created_date ? new Date(r.created_date) : null;
      if (!d) return;
      months.forEach(m => { if (d >= m.start && d <= m.end) m.count++; });
    });
    return months.map(m => ({ month: m.label, reports: m.count }));
  }, [reports]);

  const activePolicies = policies.filter(p => p.status === "Active").length;
  const loaPercent = clients.length > 0 ? Math.round((loaStats.signed / clients.length) * 100) : 0;

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl">
      <div>
        <h1 className="text-2xl lg:text-3xl font-heading font-bold">Analytics Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Live overview of policies, LOAs, and report activity</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active Policies", value: activePolicies, icon: <TrendingUp className="w-5 h-5 text-emerald-600" />, bg: "bg-emerald-50 border-emerald-200", val: "text-emerald-700" },
          { label: "LOA Signed", value: `${loaStats.signed} (${loaPercent}%)`, icon: <CheckCircle className="w-5 h-5 text-blue-600" />, bg: "bg-blue-50 border-blue-200", val: "text-blue-700" },
          { label: "Expiring in 30 days", value: loaStats.expiringSoon, icon: <AlertTriangle className="w-5 h-5 text-orange-500" />, bg: "bg-orange-50 border-orange-200", val: "text-orange-700" },
          { label: "Total Clients", value: clients.length, icon: <Users className="w-5 h-5 text-primary" />, bg: "bg-primary/5 border-primary/20", val: "text-primary" },
        ].map(k => (
          <Card key={k.label} className={`border ${k.bg}`}>
            <CardContent className="pt-5 pb-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-white shadow-sm border border-border/40">{k.icon}</div>
              <div>
                <div className={`text-2xl font-heading font-bold ${k.val}`}>{k.value}</div>
                <div className="text-xs text-muted-foreground">{k.label}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Monthly report trend */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" /> Monthly Reports Processed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyTrend} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0ebe4" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="reports" fill="hsl(20,100%,42%)" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* LOA pie */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" /> LOA Status Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loaPieData.length === 0 ? (
              <div className="flex items-center justify-center h-[220px] text-muted-foreground text-sm">No data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={loaPieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                    {loaPieData.map((_, i) => <Cell key={i} fill={["#2d8a55","#e6a817","#d94f4f"][i]} />)}
                  </Pie>
                  <Legend />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Active policies by provider */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-heading flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" /> Active Policies by Provider
          </CardTitle>
        </CardHeader>
        <CardContent>
          {byProvider.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">No active policies yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={byProvider} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0ebe4" />
                <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={130} />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(25,38%,39%)" radius={[0,4,4,0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Expiring LOAs alert */}
      {loaStats.expiringSoon > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-orange-500 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-orange-800">{loaStats.expiringSoon} client{loaStats.expiringSoon > 1 ? "s" : ""} with LOA expiring within 30 days</p>
              <p className="text-xs text-orange-600 mt-0.5">Automated reminders are sent 30 days before expiry. Check the Authorisations page to manage manually.</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}