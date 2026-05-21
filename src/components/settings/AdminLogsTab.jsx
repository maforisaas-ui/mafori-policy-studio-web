import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Shield, Download } from "lucide-react";
import { format } from "date-fns";
import { logAudit } from "@/lib/audit";

const ACTION_COLORS = {
  EXPORT_PDF: "bg-blue-100 text-blue-800",
  EXPORT_CSV: "bg-cyan-100 text-cyan-800",
  VIEW_CLIENT: "bg-green-100 text-green-700",
  PRINT_REPORT: "bg-purple-100 text-purple-800",
  UPDATE_RECORD: "bg-amber-100 text-amber-800",
  DELETE_RECORD: "bg-red-100 text-red-800",
  LOGIN: "bg-slate-100 text-slate-700",
  MESSAGE_SENT: "bg-emerald-100 text-emerald-800",
  CALL_LOGGED: "bg-teal-100 text-teal-800",
  SEND_REPORT: "bg-violet-100 text-violet-800",
  LOA_SENT: "bg-orange-100 text-orange-800",
  LOA_SIGNED: "bg-emerald-100 text-emerald-800",
};

export default function AdminLogsTab() {
  const [search, setSearch] = useState("");
  const [filterAction, setFilterAction] = useState("all");

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: () => base44.entities.AuditLog.list("-created_date", 200),
  });

  const filtered = logs.filter(l => {
    const matchSearch = !search ||
      (l.user_email || "").toLowerCase().includes(search.toLowerCase()) ||
      (l.user_name || "").toLowerCase().includes(search.toLowerCase()) ||
      (l.details || "").toLowerCase().includes(search.toLowerCase());
    const matchAction = filterAction === "all" || l.action === filterAction;
    return matchSearch && matchAction;
  });

  const uniqueActions = [...new Set(logs.map(l => l.action).filter(Boolean))];

  const exportCSV = () => {
    const headers = ["Date", "User", "Email", "Role", "Action", "Resource", "Details"];
    const rows = filtered.map(l => [
      l.created_date ? format(new Date(l.created_date), "dd/MM/yyyy HH:mm") : "",
      l.user_name || "",
      l.user_email || "",
      l.user_role || "",
      l.action || "",
      l.resource || "",
      `"${(l.details || "").replace(/"/g, '""')}"`
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url;
    a.download = `audit_log_${format(new Date(), "yyyyMMdd")}.csv`;
    a.click(); URL.revokeObjectURL(url);
    logAudit("EXPORT_CSV", "AuditLog", `Exported ${filtered.length} audit log entries to CSV`);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" /> Activity Audit Trail
            </CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input placeholder="Search logs..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 w-44 text-sm" />
              </div>
              <Select value={filterAction} onValueChange={setFilterAction}>
                <SelectTrigger className="h-8 w-36 text-xs">
                  <SelectValue placeholder="All actions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  {uniqueActions.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={exportCSV}>
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="text-center py-10 text-muted-foreground text-sm">Loading logs…</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">No audit entries found</div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/50 border-b">
                      <th className="text-left py-2.5 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Date/Time</th>
                      <th className="text-left py-2.5 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">User</th>
                      <th className="text-left py-2.5 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Action</th>
                      <th className="text-left py-2.5 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map(l => (
                      <tr key={l.id} className="hover:bg-muted/20 transition-colors">
                        <td className="py-2.5 px-4 text-xs text-muted-foreground whitespace-nowrap">
                          {l.created_date ? format(new Date(l.created_date), "dd MMM yy HH:mm") : "—"}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-sm">{l.user_name || l.user_email || "—"}</div>
                          <div className="text-xs text-muted-foreground">{l.user_role}</div>
                        </td>
                        <td className="py-2.5 px-4">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ACTION_COLORS[l.action] || "bg-muted text-muted-foreground"}`}>
                            {l.action}
                          </span>
                          {l.resource && <div className="text-xs text-muted-foreground mt-0.5">{l.resource}</div>}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-muted-foreground hidden md:table-cell max-w-xs truncate">{l.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-3">Showing {filtered.length} of {logs.length} entries</p>
        </CardContent>
      </Card>
    </div>
  );
}