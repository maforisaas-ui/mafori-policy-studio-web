import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import {
  FolderOpen, Search, FileDown, Loader2, Send, Shield, FileText,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  CheckCircle, Clock, XCircle, User, BarChart2, Upload, Download,
  FolderClosed, ChevronDown, ChevronUp, Phone, Mail, Filter, FileSpreadsheet
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, addDays, isPast } from "date-fns";
import { useNavigate } from "react-router-dom";
import ReportView from "@/components/report/ReportView";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { toast } from "sonner";
import ClientImportModal from "@/components/clients/ClientImportModal";
import { logAudit } from "@/lib/audit";
import { exportCSV, exportExcel, exportPDFTable } from "@/lib/exportUtils";

function HiddenReportRenderer({ reportData, onRef }) {
  return (
    <div ref={onRef} style={{ position: "fixed", top: "-9999px", left: "-9999px", width: "794px", background: "#fff", zIndex: -1 }}>
      <ReportView
        clientName={reportData.clientName}
        clientIdNumber={reportData.clientIdNumber}
        policies={reportData.policies}
        reportDate={reportData.date}
      />
    </div>
  );
}

const PAGE_SIZE = 50;

export default function DocumentsPage() {
  const [search, setSearch] = useState("");
  const [loaFilter, setLoaFilter] = useState("all");
  const [openFolder, setOpenFolder] = useState(null);
  const [generatingId, setGeneratingId] = useState(null);
  const [renderTarget, setRenderTarget] = useState(null);
  const [showImport, setShowImport] = useState(false);
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: clients = [], isLoading: loadingClients } = useQuery({
    queryKey: ["clients"],
    queryFn: () => base44.entities.Client.list("-created_date"),
  });

  const { data: reports = [], isLoading: loadingReports } = useQuery({
    queryKey: ["reports"],
    queryFn: () => base44.entities.Report.list("-created_date"),
  });

  const { data: loas = [] } = useQuery({
    queryKey: ["loas"],
    queryFn: () => base44.entities.ClientAuthorisation.list("-created_date"),
  });

  // Build lookup maps
  const loaMap = useMemo(() => {
    const m = {};
    loas.forEach(l => { m[l.client_id] = l; });
    return m;
  }, [loas]);

  const reportsByClient = useMemo(() => {
    const m = {};
    const idMap = {};
    clients.forEach(c => { if (c.id_number) idMap[c.id_number] = c.id; });
    reports.forEach(r => {
      const cid = r.client_id || (r.client_id_number && idMap[r.client_id_number]);
      if (!cid) return;
      if (!m[cid]) m[cid] = [];
      m[cid].push(r);
    });
    return m;
  }, [reports, clients]);

  const getLOAStatus = (clientId) => {
    const loa = loaMap[clientId];
    if (!loa) return "none";
    if (loa.loa_signed_at) return isPast(addDays(new Date(loa.loa_signed_at), 365)) ? "expired" : "signed";
    return "pending";
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return clients.filter(c => {
      const matchSearch = !q || `${c.name} ${c.surname} ${c.id_number} ${c.phone || ""}`.toLowerCase().includes(q);
      const loaStatus = getLOAStatus(c.id);
      const matchLOA = loaFilter === "all" || loaStatus === loaFilter;
      return matchSearch && matchLOA;
    });
  }, [clients, search, loaFilter, loaMap]);

  useEffect(() => { setPage(1); }, [search, loaFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleGeneratePDF = (report) => {
    setGeneratingId(report.id);
    const policies = (() => { try { return JSON.parse(report.policies_snapshot || "[]"); } catch { return []; } })();
    setRenderTarget({
      id: report.id,
      clientName: report.client_name,
      clientIdNumber: report.client_id_number,
      policies,
      date: report.report_date || format(new Date(report.created_date || new Date()), "dd MMMM yyyy"),
    });
  };

  const handleHiddenRef = async (el) => {
    if (!el || !renderTarget) return;
    await new Promise(r => setTimeout(r, 600));
    const canvas = await html2canvas(el, { scale: 3, useCORS: true, backgroundColor: "#ffffff", logging: false });
    const imgData = canvas.toDataURL("image/png", 1.0);
    const pdf = new jsPDF("portrait", "mm", "a4");
    const imgW = 200;
    const imgH = imgW * (canvas.height / canvas.width);
    pdf.addImage(imgData, "PNG", 5, 5, imgW, imgH, undefined, "FAST");
    pdf.save(`Mafori_Report_${renderTarget.clientName?.replace(/\s+/g, "_")}.pdf`);
    logAudit("EXPORT_PDF", "Report", `Downloaded PDF for ${renderTarget.clientName}`);
    setRenderTarget(null);
    setGeneratingId(null);
    toast.success("PDF downloaded");
  };

  const handleSend = (r) => {
    const policies = (() => { try { return JSON.parse(r.policies_snapshot || "[]"); } catch { return []; } })();
    sessionStorage.setItem("sendReport", JSON.stringify({ clientName: r.client_name, clientIdNumber: r.client_id_number, policies }));
    navigate("/send");
  };

  const DOC_EXPORT_HEADERS = ["Name", "Surname", "ID Number", "Phone", "Email", "LOA Status", "Reports"];
  const getDocExportRows = () => filtered.map(c => [
    c.name, c.surname, c.id_number, c.phone || "", c.email || "",
    getLOAStatus(c.id), (reportsByClient[c.id] || []).length
  ]);

  const handleExport = (format) => {
    const fname = `client_folders_${new Date().toISOString().slice(0, 10)}`;
    const rows = getDocExportRows();
    if (format === "csv") exportCSV(fname, DOC_EXPORT_HEADERS, rows);
    else if (format === "excel") exportExcel(fname, "Client Folders", DOC_EXPORT_HEADERS, rows);
    else exportPDFTable(fname, "Mafori — Client Folders", DOC_EXPORT_HEADERS, rows);
    logAudit("EXPORT_CSV", "Client", `Exported ${filtered.length} client folders to ${format.toUpperCase()}`);
  };

  const loaBadge = (status) => {
    if (status === "signed") return <Badge className="gap-1 bg-emerald-50 text-emerald-700 border-emerald-200 border text-xs"><CheckCircle className="w-3 h-3" /> LOA Signed</Badge>;
    if (status === "expired") return <Badge className="gap-1 bg-red-50 text-red-700 border-red-200 border text-xs"><XCircle className="w-3 h-3" /> Expired</Badge>;
    if (status === "pending") return <Badge className="gap-1 bg-yellow-50 text-yellow-700 border-yellow-200 border text-xs"><Clock className="w-3 h-3" /> Pending</Badge>;
    return <Badge variant="outline" className="text-xs text-muted-foreground">No LOA</Badge>;
  };

  const isLoading = loadingClients || loadingReports;

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-heading font-bold">Client Folders</h1>
          <p className="text-muted-foreground text-sm mt-1">Reports, LOAs and documents per client</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <div className="flex items-center gap-1 border border-border rounded-lg overflow-hidden">
            <button onClick={() => handleExport("csv")} className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs hover:bg-muted transition-colors border-r border-border" title="Export CSV">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button onClick={() => handleExport("excel")} className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs hover:bg-muted transition-colors border-r border-border" title="Export Excel">
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
            </button>
            <button onClick={() => handleExport("pdf")} className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs hover:bg-muted transition-colors" title="Export PDF">
              <FileDown className="w-3.5 h-3.5" /> PDF
            </button>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowImport(true)}>
            <Upload className="w-4 h-4" /> Import
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <div className="text-lg font-bold text-emerald-700">{clients.filter(c => getLOAStatus(c.id) === "signed").length}</div>
              <div className="text-xs text-emerald-600">LOA Signed</div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-blue-600 shrink-0" />
            <div>
              <div className="text-lg font-bold text-blue-700">{clients.length.toLocaleString()}</div>
              <div className="text-xs text-blue-600">Total Clients</div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <FileText className="w-4 h-4 text-orange-600 shrink-0" />
            <div>
              <div className="text-lg font-bold text-orange-700">{reports.length}</div>
              <div className="text-xs text-orange-600">Total Reports</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search + Filter */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by name or ID..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={loaFilter} onValueChange={setLoaFilter}>
          <SelectTrigger className="w-40">
            <Filter className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All LOA Status</SelectItem>
            <SelectItem value="signed">LOA Signed</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="none">No LOA</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {(search || loaFilter !== "all") && (
        <p className="text-xs text-muted-foreground -mt-2">
          Showing <strong>{filtered.length.toLocaleString()}</strong> of {clients.length.toLocaleString()} clients
        </p>
      )}

      {/* Client folders as table rows */}
      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 opacity-40" />
          <p className="text-sm">Loading client folders...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <FolderOpen className="w-12 h-12 mx-auto text-muted-foreground/20 mb-3" />
          <p className="text-muted-foreground text-sm">No clients found</p>
        </div>
      ) : (
        <Card className="overflow-hidden">
          {/* Table header */}
          <div className="grid grid-cols-[1fr_auto_auto_auto] sm:grid-cols-[1fr_180px_100px_120px] items-center gap-2 px-4 py-2.5 bg-muted/40 border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <span>Client</span>
            <span className="hidden sm:block">ID Number</span>
            <span className="hidden sm:block text-center">Reports</span>
            <span>LOA</span>
          </div>

          <div className="divide-y divide-border/50">
            {paginated.map(client => {
              const loa = loaMap[client.id];
              const loaStatus = getLOAStatus(client.id);
              const clientReports = reportsByClient[client.id] || [];
              const isOpen = openFolder === client.id;
              const initials = `${client.name?.[0] || ""}${client.surname?.[0] || ""}`.toUpperCase();

              return (
                <div key={client.id} className={`transition-colors ${isOpen ? "bg-primary/5" : "hover:bg-muted/20"}`}>
                  {/* Row */}
                  <button
                    className="w-full text-left"
                    onClick={() => setOpenFolder(isOpen ? null : client.id)}
                  >
                    <div className="grid grid-cols-[1fr_auto_auto_auto] sm:grid-cols-[1fr_180px_100px_120px] items-center gap-2 px-4 py-3">
                      {/* Name */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold transition-colors ${isOpen ? "bg-primary text-white" : "bg-muted text-muted-foreground"}`}>
                          {isOpen ? <FolderOpen className="w-4 h-4" /> : initials}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-sm truncate">{client.name} {client.surname}</div>
                          <div className="text-xs text-muted-foreground font-mono sm:hidden">{client.id_number}</div>
                          {(client.phone || client.email) && (
                            <div className="text-xs text-muted-foreground hidden lg:flex items-center gap-3 mt-0.5">
                              {client.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{client.phone}</span>}
                              {client.email && <span className="flex items-center gap-1 truncate max-w-[200px]"><Mail className="w-3 h-3" />{client.email}</span>}
                            </div>
                          )}
                        </div>
                      </div>
                      {/* ID */}
                      <div className="hidden sm:block font-mono text-xs text-muted-foreground">{client.id_number}</div>
                      {/* Report count */}
                      <div className="hidden sm:flex justify-center">
                        <Badge variant="outline" className="text-xs">{clientReports.length}</Badge>
                      </div>
                      {/* LOA */}
                      <div className="flex items-center gap-2 justify-end sm:justify-start">
                        {loaBadge(loaStatus)}
                        {isOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
                      </div>
                    </div>
                  </button>

                  {/* Expanded folder */}
                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 space-y-4 border-t border-border/50 bg-muted/10">
                      {/* Client details */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                          { label: "Full Name", value: `${client.name} ${client.surname}` },
                          { label: "ID Number", value: client.id_number, mono: true },
                          { label: "Phone", value: client.phone || "—" },
                          { label: "Email", value: client.email || "—" },
                        ].map(f => (
                          <div key={f.label} className="bg-card rounded-lg p-2.5 border border-border">
                            <div className="text-xs text-muted-foreground mb-0.5">{f.label}</div>
                            <div className={`text-xs font-medium truncate ${f.mono ? "font-mono" : ""}`}>{f.value}</div>
                          </div>
                        ))}
                      </div>

                      {/* LOA section */}
                      <div className="bg-card rounded-lg border border-border p-3 flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <Shield className="w-4 h-4 text-muted-foreground" />
                          <div>
                            <div className="text-xs font-semibold">Letter of Authorisation</div>
                            {loaStatus === "signed" && loa?.loa_signed_at && (
                              <div className="text-xs text-muted-foreground">
                                Signed {format(new Date(loa.loa_signed_at), "dd MMM yyyy")} · 
                                Expires {format(addDays(new Date(loa.loa_signed_at), 365), "dd MMM yyyy")}
                              </div>
                            )}
                            {loaStatus === "pending" && <div className="text-xs text-muted-foreground">Awaiting signature</div>}
                            {loaStatus === "none" && <div className="text-xs text-muted-foreground">No LOA on record</div>}
                            {loaStatus === "expired" && <div className="text-xs text-red-600">Expired — please renew</div>}
                          </div>
                        </div>
                        <Button size="sm" variant="outline" className="gap-1.5 h-7 text-xs" onClick={() => navigate("/loa")}>
                          <Shield className="w-3 h-3" /> Manage LOA
                        </Button>
                      </div>

                      {/* Reports */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                            <BarChart2 className="w-3.5 h-3.5" /> Reports ({clientReports.length})
                          </span>
                          <Button size="sm" variant="ghost" className="h-6 text-xs gap-1" onClick={() => navigate("/import")}>
                            <FileText className="w-3 h-3" /> Import New
                          </Button>
                        </div>
                        {clientReports.length === 0 ? (
                          <div className="bg-card rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                            No reports yet
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {clientReports.map(r => {
                              const snap = (() => { try { return JSON.parse(r.policies_snapshot || "[]"); } catch { return []; } })();
                              const active = snap.filter(p => p.status === "Active").length;
                              return (
                                <div key={r.id} className="bg-card rounded-lg border border-border px-3 py-2 flex items-center gap-3 flex-wrap">
                                  <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <span className="text-xs font-medium">{r.report_date || (r.created_date ? format(new Date(r.created_date), "dd MMM yyyy") : "—")}</span>
                                    <span className="text-xs text-muted-foreground ml-2">{active} active policies</span>
                                    {r.source && <span className="text-xs text-muted-foreground/60 ml-1">· {r.source}</span>}
                                  </div>
                                  <Badge variant="outline" className={`text-xs shrink-0 ${
                                    r.status === "Complete" ? "text-emerald-700 border-emerald-200" :
                                    r.status === "Sent" ? "text-blue-700 border-blue-200" : "text-yellow-700 border-yellow-200"
                                  }`}>{r.status}</Badge>
                                  <div className="flex gap-1 shrink-0">
                                    <Button variant="outline" size="sm" className="gap-1 h-6 text-xs" onClick={() => handleGeneratePDF(r)} disabled={generatingId === r.id}>
                                      {generatingId === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileDown className="w-3 h-3" />} PDF
                                    </Button>
                                    <Button variant="outline" size="sm" className="gap-1 h-6 text-xs" onClick={() => handleSend(r)}>
                                      <Send className="w-3 h-3" /> Send
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Quick actions */}
                      <div className="flex gap-2 pt-1 border-t border-border/50 flex-wrap">
                        <Button size="sm" variant="ghost" className="gap-1.5 h-7 text-xs" onClick={() => navigate(`/clients/${client.id}`)}>
                          <User className="w-3 h-3" /> View Full Profile
                        </Button>
                        <Button size="sm" variant="ghost" className="gap-1.5 h-7 text-xs" onClick={() => navigate("/crm")}>
                          <Send className="w-3 h-3" /> Send Message
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/20">
              <p className="text-xs text-muted-foreground">
                {((page - 1) * PAGE_SIZE) + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length.toLocaleString()}
              </p>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setPage(1)} disabled={page === 1}>
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </Button>
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setPage(p => p - 1)} disabled={page === 1}>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Button>
                <span className="text-xs px-2 font-medium">Page {page} of {totalPages}</span>
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setPage(p => p + 1)} disabled={page === totalPages}>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setPage(totalPages)} disabled={page === totalPages}>
                  <ChevronsRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <ClientImportModal
        open={showImport}
        onClose={() => setShowImport(false)}
        onImported={() => {
          queryClient.invalidateQueries({ queryKey: ["clients"] });
          queryClient.invalidateQueries({ queryKey: ["loas"] });
        }}
      />

      {renderTarget && <HiddenReportRenderer reportData={renderTarget} onRef={handleHiddenRef} />}
    </div>
  );
}