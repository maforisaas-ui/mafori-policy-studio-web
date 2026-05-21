import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { FileText, Clock, Upload, Sparkles, Send, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import StatsCard from "@/components/dashboard/StatsCard";
import RecentActivity from "@/components/dashboard/RecentActivity";

export default function UserDashboard({ user }) {
  const { data: reports = [] } = useQuery({ queryKey: ["reports"], queryFn: () => base44.entities.Report.list("-created_date", 30) });

  // Filter to only this user's reports
  const myReports = reports.filter(r => r.created_by === user?.email);
  const pending = myReports.filter(r => r.status === "Processing").length;
  const sent = myReports.filter(r => r.status === "Sent").length;
  const thisMonth = myReports.filter(r => {
    if (!r.created_date) return false;
    const d = new Date(r.created_date);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  const quickActions = [
    { icon: Upload, label: "Import Astute", path: "/import" },
    { icon: Sparkles, label: "Generate Report", path: "/simplified" },
    { icon: Send, label: "Send Reports", path: "/send" },
  ];

  // Simple task list based on report statuses
  const tasks = myReports.filter(r => r.status === "Processing").slice(0, 5).map(r => ({
    id: r.id,
    label: `Follow up: ${r.client_name}`,
    sub: "Report still processing",
  }));

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-5 w-full">
      <div className="hidden md:block">
        <h1 className="text-2xl lg:text-3xl font-heading font-bold">My Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Welcome back, <span className="font-semibold text-foreground">{user?.full_name || user?.email}</span>
        </p>
      </div>
      <div className="md:hidden rounded-2xl bg-primary px-5 py-4 text-primary-foreground">
        <p className="text-xs font-medium opacity-80 tracking-wider uppercase mb-1">Welcome back</p>
        <h2 className="text-xl font-heading font-bold">{user?.full_name || "My Dashboard"}</h2>
        <p className="text-xs opacity-70 mt-0.5">{new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>

      {/* My Stats */}
      <div className="grid grid-cols-3 gap-3">
        <StatsCard title="My Reports" value={myReports.length} icon={FileText} />
        <StatsCard title="This Month" value={thisMonth} icon={Clock} />
        <StatsCard title="Sent" value={sent} icon={CheckCircle2} />
      </div>

      {/* Quick Actions */}
      <div>
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Quick Actions</h3>
        <div className="grid grid-cols-3 gap-3">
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
        {/* My Tasks */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading">My Tasks</CardTitle>
          </CardHeader>
          <CardContent>
            {tasks.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle2 className="w-8 h-8 mx-auto text-green-500 mb-2" />
                <p className="text-sm text-muted-foreground">All caught up!</p>
              </div>
            ) : (
              <div className="space-y-2">
                {tasks.map(t => (
                  <div key={t.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/40">
                    <Clock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">{t.label}</p>
                      <p className="text-xs text-muted-foreground">{t.sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <div className="lg:col-span-2">
          <RecentActivity reports={myReports} />
        </div>
      </div>
    </div>
  );
}