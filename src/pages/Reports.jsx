import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { Search, FileText, Download, Eye, Pencil, Send, Trash2 } from "lucide-react";
import { logAudit } from "@/lib/audit";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { format } from "date-fns";

const statusColors = {
  Processing: "bg-yellow-100 text-yellow-700 border-yellow-200",
  Complete: "bg-emerald-100 text-emerald-700 border-emerald-200",
  Sent: "bg-blue-100 text-blue-700 border-blue-200",
  Failed: "bg-red-100 text-red-700 border-red-200",
};

export default function Reports() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [deleteId, setDeleteId] = useState(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ["reports"],
    queryFn: () => base44.entities.Report.list("-created_date"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Report.delete(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      setDeleteId(null);
      logAudit("DELETE_RECORD", "Report", `Deleted report ID: ${id}`, id);
    },
  });

  const filtered = reports.filter(r => {
    const matchSearch = !search || `${r.client_name} ${r.client_id_number}`.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || r.status === statusFilter;
    const rDate = r.created_date ? new Date(r.created_date) : null;
    const matchFrom = !fromDate || (rDate && rDate >= new Date(fromDate));
    const matchTo = !toDate || (rDate && rDate <= new Date(toDate + "T23:59:59"));
    return matchSearch && matchStatus && matchFrom && matchTo;
  });

  const handleExportCSV = () => {
    logAudit("EXPORT_CSV", "Report", `Exported ${filtered.length} reports to CSV`);
    const rows = [["Date","Client","ID Number","Policies","Status","Source"]];
    filtered.forEach(r => {
      const snap = r.policies_snapshot ? JSON.parse(r.policies_snapshot) : [];
      const active = snap.filter(p => p.status === "Active").length;
      const inactive = snap.filter(p => p.status === "Inactive").length;
      rows.push([
        r.created_date ? format(new Date(r.created_date), "dd MMM yyyy") : "",
        r.client_name, r.client_id_number,
        `${active} active / ${inactive} inactive`,
        r.status, r.source || "Manual"
      ]);
    });
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "reports.csv"; a.click();
  };

  const handleView = (r) => {
    logAudit("VIEW_CLIENT", "Report", `Viewed report for ${r.client_name} (${r.client_id_number})`, r.id);
    const snap = r.policies_snapshot ? JSON.parse(r.policies_snapshot) : [];
    sessionStorage.setItem("importedReport", JSON.stringify({
      client_name: r.client_name,
      client_id_number: r.client_id_number,
      policies: snap,
      source: r.source,
    }));
    navigate("/simplified");
  };

  const handleSend = (r) => {
    logAudit("SEND_REPORT", "Report", `Initiated send of report for ${r.client_name} (${r.client_id_number})`, r.id);
    const snap = r.policies_snapshot ? JSON.parse(r.policies_snapshot) : [];
    sessionStorage.setItem("sendReport", JSON.stringify({
      clientName: r.client_name,
      clientIdNumber: r.client_id_number,
      policies: snap,
    }));
    navigate("/send");
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-4 max-w-7xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-heading font-bold">Reports</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{reports.length} total reports</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExportCSV} className="gap-2 shrink-0">
          <Download className="w-4 h-4" /> <span className="hidden sm:inline">Export CSV</span>
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-3 space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by name or ID number..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex gap-2">
          <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="flex-1 h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
          <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="flex-1 h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="Processing">Processing</SelectItem>
              <SelectItem value="Complete">Complete</SelectItem>
              <SelectItem value="Sent">Sent</SelectItem>
              <SelectItem value="Failed">Failed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Mobile card list */}
      <div className="md:hidden space-y-3">
        {isLoading ? (
          <p className="text-center text-muted-foreground py-10">Loading...</p>
        ) : filtered.length === 0 ? (
          <div className="text-center py-14">
            <FileText className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground">No reports found</p>
          </div>
        ) : filtered.map(r => {
          const snap = r.policies_snapshot ? (() => { try { return JSON.parse(r.policies_snapshot); } catch { return []; } })() : [];
          const active = snap.filter(p => p.status === "Active").length;
          const inactive = snap.filter(p => p.status === "Inactive").length;
          return (
            <Card key={r.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-base truncate">{r.client_name}</p>
                  <p className="font-mono text-xs text-muted-foreground mt-0.5">{r.client_id_number}</p>
                </div>
                <Badge variant="outline" className={`shrink-0 ${statusColors[r.status] || ""}`}>{r.status}</Badge>
              </div>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span>{r.created_date ? format(new Date(r.created_date), "dd MMM yyyy") : "—"}</span>
                <span className="text-emerald-600 font-medium">● {active} Active</span>
                <span>● {inactive} Inactive</span>
              </div>
              <div className="flex gap-2 pt-1 border-t border-border">
                <Button variant="outline" size="sm" className="flex-1 gap-1.5 h-9" onClick={() => handleView(r)}>
                  <Eye className="w-3.5 h-3.5" /> View
                </Button>
                <Button variant="outline" size="sm" className="flex-1 gap-1.5 h-9" onClick={() => handleSend(r)}>
                  <Send className="w-3.5 h-3.5" /> Send
                </Button>
                <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" onClick={() => setDeleteId(r.id)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Desktop table */}
      <Card className="hidden md:block overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-foreground hover:bg-foreground">
              <TableHead className="text-background font-semibold">Date</TableHead>
              <TableHead className="text-background font-semibold">Client</TableHead>
              <TableHead className="text-background font-semibold">ID Number</TableHead>
              <TableHead className="text-background font-semibold">Policies</TableHead>
              <TableHead className="text-background font-semibold">Status</TableHead>
              <TableHead className="text-background font-semibold">Source</TableHead>
              <TableHead className="text-background font-semibold">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-10">
                <FileText className="w-10 h-10 mx-auto text-muted-foreground/30 mb-2" />
                <p className="text-muted-foreground">No reports found</p>
              </TableCell></TableRow>
            ) : filtered.map(r => {
              const snap = r.policies_snapshot ? (() => { try { return JSON.parse(r.policies_snapshot); } catch { return []; } })() : [];
              const active = snap.filter(p => p.status === "Active").length;
              const inactive = snap.filter(p => p.status === "Inactive").length;
              return (
                <TableRow key={r.id} className="hover:bg-muted/30">
                  <TableCell className="text-sm">{r.created_date ? format(new Date(r.created_date), "dd MMM yyyy") : "—"}</TableCell>
                  <TableCell className="font-semibold">{r.client_name}</TableCell>
                  <TableCell className="font-mono text-sm">{r.client_id_number}</TableCell>
                  <TableCell className="text-sm">
                    <span className="text-emerald-600 font-medium">●{active}</span>
                    <span className="text-muted-foreground mx-1">/</span>
                    <span className="text-muted-foreground">●{inactive}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusColors[r.status] || ""}>{r.status}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.source || "Manual"}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleView(r)}><Eye className="w-3.5 h-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleView(r)}><Pencil className="w-3.5 h-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleSend(r)}><Send className="w-3.5 h-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteId(r.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Report?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteMutation.mutate(deleteId)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}