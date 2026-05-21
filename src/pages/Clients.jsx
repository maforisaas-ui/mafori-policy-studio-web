import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search, Plus, Eye, Pencil, Trash2, Users, Download, Upload,
  Phone, Mail, Shield, CheckCircle, Clock, XCircle, ChevronLeft, ChevronRight,
  ChevronsLeft, ChevronsRight, Filter, FileSpreadsheet, FileDown
} from "lucide-react";
import { logAudit } from "@/lib/audit";
import { exportCSV, exportExcel, exportPDFTable } from "@/lib/exportUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import ClientFormModal from "@/components/clients/ClientFormModal";
import ClientImportModal from "@/components/clients/ClientImportModal";
import { format, addDays, isPast } from "date-fns";

const PAGE_SIZE_OPTIONS = [25, 50, 100, 250];

export default function Clients() {
  const [search, setSearch] = useState("");
  const [loaFilter, setLoaFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editClient, setEditClient] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients"],
    queryFn: () => base44.entities.Client.list("-created_date"),
  });

  const { data: policies = [] } = useQuery({
    queryKey: ["policies"],
    queryFn: () => base44.entities.Policy.list(),
  });

  const { data: loas = [] } = useQuery({
    queryKey: ["loas"],
    queryFn: () => base44.entities.ClientAuthorisation.list("-created_date"),
  });

  useEffect(() => {
    if (searchParams.get("action") === "add") setShowForm(true);
  }, [searchParams]);

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Client.create(data),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      setShowForm(false);
      logAudit("UPDATE_RECORD", "Client", `Created new client: ${vars.name} ${vars.surname}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Client.update(id, data),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      setEditClient(null);
      setShowForm(false);
      logAudit("UPDATE_RECORD", "Client", `Updated client: ${vars.data.name} ${vars.data.surname}`, vars.id);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Client.delete(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      setDeleteId(null);
      logAudit("DELETE_RECORD", "Client", `Deleted client ID: ${id}`, id);
    },
  });

  // Build lookup maps for performance
  const policyCountMap = useMemo(() => {
    const map = {};
    policies.forEach(p => { map[p.client_id] = (map[p.client_id] || 0) + 1; });
    return map;
  }, [policies]);

  const loaMap = useMemo(() => {
    const map = {};
    loas.forEach(l => { map[l.client_id] = l; });
    return map;
  }, [loas]);

  const getLOAStatus = (clientId) => {
    const loa = loaMap[clientId];
    if (!loa) return "none";
    if (loa.loa_signed_at) return isPast(addDays(new Date(loa.loa_signed_at), 365)) ? "expired" : "signed";
    return "pending";
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return clients.filter(c => {
      const matchSearch = !q || `${c.name} ${c.surname} ${c.id_number} ${c.phone || ""} ${c.email || ""}`.toLowerCase().includes(q);
      const loaStatus = getLOAStatus(c.id);
      const matchLOA = loaFilter === "all" || loaStatus === loaFilter;
      return matchSearch && matchLOA;
    });
  }, [clients, search, loaFilter, loaMap]);

  // Reset to page 1 when filters change
  useEffect(() => { setPage(1); }, [search, loaFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const EXPORT_HEADERS = ["Name", "Surname", "ID Number", "Phone", "Email", "Address", "Policies", "LOA Status"];
  const getExportRows = () => filtered.map(c => [
    c.name, c.surname, c.id_number, c.phone || "", c.email || "", c.address || "",
    policyCountMap[c.id] || 0, getLOAStatus(c.id)
  ]);

  const handleExport = (format) => {
    const fname = `clients_export_${new Date().toISOString().slice(0, 10)}`;
    const rows = getExportRows();
    if (format === "csv") exportCSV(fname, EXPORT_HEADERS, rows);
    else if (format === "excel") exportExcel(fname, "Clients", EXPORT_HEADERS, rows);
    else exportPDFTable(fname, "Mafori — Client Register", EXPORT_HEADERS, rows);
    logAudit("EXPORT_CSV", "Client", `Exported ${filtered.length} clients to ${format.toUpperCase()}`);
  };

  const handleSave = (formData) => {
    if (editClient) updateMutation.mutate({ id: editClient.id, data: formData });
    else createMutation.mutate(formData);
  };

  const loaBadge = (status) => {
    if (status === "signed") return <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium"><CheckCircle className="w-3 h-3" /> Signed</span>;
    if (status === "expired") return <span className="flex items-center gap-1 text-xs text-red-500 font-medium"><XCircle className="w-3 h-3" /> Expired</span>;
    if (status === "pending") return <span className="flex items-center gap-1 text-xs text-yellow-600 font-medium"><Clock className="w-3 h-3" /> Pending</span>;
    return <span className="text-xs text-muted-foreground">No LOA</span>;
  };

  const signedCount = useMemo(() => clients.filter(c => getLOAStatus(c.id) === "signed").length, [clients, loaMap]);
  const pendingCount = useMemo(() => clients.filter(c => ["pending", "none"].includes(getLOAStatus(c.id))).length, [clients, loaMap]);

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-5 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-heading font-bold">Clients</h1>
          <p className="text-muted-foreground text-sm mt-1">{clients.length.toLocaleString()} registered clients</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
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
          <Button variant="outline" size="sm" onClick={() => setShowImport(true)} className="gap-1.5">
            <Upload className="w-4 h-4" /> Import
          </Button>
          <Button onClick={() => { setEditClient(null); setShowForm(true); }} className="gap-2">
            <Plus className="w-4 h-4" /> Add Client
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-primary shrink-0" />
            <div>
              <div className="text-lg font-bold text-primary">{clients.length.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">Total Clients</div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <div className="text-lg font-bold text-emerald-700">{signedCount}</div>
              <div className="text-xs text-emerald-600">LOA Signed</div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-yellow-600 shrink-0" />
            <div>
              <div className="text-lg font-bold text-yellow-700">{pendingCount}</div>
              <div className="text-xs text-yellow-600">Awaiting LOA</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search + Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by name, ID, phone, email..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={loaFilter} onValueChange={setLoaFilter}>
          <SelectTrigger className="w-40">
            <Filter className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All LOA Status</SelectItem>
            <SelectItem value="signed">Signed</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="none">No LOA</SelectItem>
          </SelectContent>
        </Select>
        <Select value={String(pageSize)} onValueChange={v => setPageSize(Number(v))}>
          <SelectTrigger className="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZE_OPTIONS.map(n => <SelectItem key={n} value={String(n)}>{n} / page</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Results summary */}
      {search || loaFilter !== "all" ? (
        <p className="text-xs text-muted-foreground -mt-2">
          Showing <strong>{filtered.length.toLocaleString()}</strong> of {clients.length.toLocaleString()} clients
        </p>
      ) : null}

      {/* Table */}
      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground text-sm">Loading clients...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Users className="w-12 h-12 mx-auto text-muted-foreground/20 mb-3" />
          <p className="text-muted-foreground text-sm">No clients found</p>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40 border-b border-border">
                  <th className="text-left p-3 pl-4 font-semibold text-xs uppercase tracking-wide text-muted-foreground">Client</th>
                  <th className="text-left p-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground hidden md:table-cell">ID Number</th>
                  <th className="text-left p-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground hidden lg:table-cell">Contact</th>
                  <th className="text-center p-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground hidden sm:table-cell">Policies</th>
                  <th className="text-left p-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground">LOA</th>
                  <th className="text-right p-3 pr-4 font-semibold text-xs uppercase tracking-wide text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((client, idx) => {
                  const pCount = policyCountMap[client.id] || 0;
                  const loaStatus = getLOAStatus(client.id);
                  const initials = `${client.name?.[0] || ""}${client.surname?.[0] || ""}`.toUpperCase();

                  return (
                    <tr key={client.id} className={`border-b border-border/50 hover:bg-muted/30 transition-colors ${idx % 2 === 0 ? "" : "bg-muted/10"}`}>
                      {/* Client name + initials */}
                      <td className="p-3 pl-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <span className="text-xs font-bold text-primary">{initials}</span>
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-sm leading-tight">{client.name} {client.surname}</div>
                            <div className="text-xs text-muted-foreground font-mono md:hidden">{client.id_number}</div>
                          </div>
                        </div>
                      </td>
                      {/* ID */}
                      <td className="p-3 hidden md:table-cell">
                        <span className="font-mono text-xs text-muted-foreground">{client.id_number}</span>
                      </td>
                      {/* Contact */}
                      <td className="p-3 hidden lg:table-cell">
                        <div className="space-y-0.5">
                          {client.phone && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Phone className="w-3 h-3" />{client.phone}
                            </div>
                          )}
                          {client.email && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Mail className="w-3 h-3" /><span className="truncate max-w-[180px]">{client.email}</span>
                            </div>
                          )}
                        </div>
                      </td>
                      {/* Policy count */}
                      <td className="p-3 text-center hidden sm:table-cell">
                        <Badge variant="outline" className="text-xs">{pCount}</Badge>
                      </td>
                      {/* LOA */}
                      <td className="p-3">
                        {loaBadge(loaStatus)}
                      </td>
                      {/* Actions */}
                      <td className="p-3 pr-4">
                        <div className="flex items-center gap-1 justify-end">
                          <Link to={`/clients/${client.id}`} onClick={() => logAudit("VIEW_CLIENT", "Client", `Viewed client: ${client.name} ${client.surname}`, client.id)}>
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="View Profile">
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                          </Link>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditClient(client); setShowForm(true); }} title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(client.id)} title="Delete">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/20">
              <p className="text-xs text-muted-foreground">
                {((page - 1) * pageSize) + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length.toLocaleString()}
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

      <ClientFormModal
        open={showForm}
        onClose={() => { setShowForm(false); setEditClient(null); }}
        onSave={handleSave}
        client={editClient}
        isSaving={createMutation.isPending || updateMutation.isPending}
      />

      <ClientImportModal
        open={showImport}
        onClose={() => setShowImport(false)}
        onImported={() => {
          queryClient.invalidateQueries({ queryKey: ["clients"] });
          queryClient.invalidateQueries({ queryKey: ["loas"] });
        }}
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Client?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone. All associated policies and reports will also be deleted.</AlertDialogDescription>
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