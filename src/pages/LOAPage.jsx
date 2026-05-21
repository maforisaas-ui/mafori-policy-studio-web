import React, { useState, useRef } from "react";
import { logAudit } from "@/lib/audit";
import { exportCSV, exportExcel, exportPDFTable } from "@/lib/exportUtils";
import ClientImportModal from "@/components/clients/ClientImportModal";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import {
  Shield, Plus, CheckCircle, Clock, Search, Send, XCircle,
  FileDown, Printer, Eye, CheckCheck, Loader2, Link, Copy, ExternalLink,
  PenLine, RotateCcw, Lock, AlertCircle, FileText, Download, Upload, FileSpreadsheet
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { addDays, isPast } from "date-fns";
import LOADocument from "@/components/loa/LOADocument";
import DigitalLOATab from "@/components/loa/DigitalLOATab";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

export default function LOAPage() {
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const signingUrl = `https://maforipolicystudio.site/loa-signing`;
  const [form, setForm] = useState({ client_id: "", delivery_method: "email" });
  const [viewClient, setViewClient] = useState(null); // client object for LOA preview
  const [viewLoa, setViewLoa] = useState(null);
  const [sending, setSending] = useState(null);
  const [marking, setMarking] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const loaRef = useRef(null);
  const queryClient = useQueryClient();

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => base44.entities.Client.list("-created_date"),
  });

  const { data: loas = [], isLoading, refetch: refetchLoas } = useQuery({
    queryKey: ["loas"],
    queryFn: () => base44.entities.ClientAuthorisation.list("-created_date"),
  });

  const clientMap = Object.fromEntries(clients.map(c => [c.id, c]));
  const getClientLOA = (clientId) => loas.find(l => l.client_id === clientId);

  const getStatus = (loa) => {
    if (!loa) return "none";
    if (loa.loa_signed_at) {
      const expiry = addDays(new Date(loa.loa_signed_at), 365);
      return isPast(expiry) ? "expired" : "signed";
    }
    return "pending";
  };

  const filtered = clients.filter(c => {
    const q = search.toLowerCase();
    return !q || `${c.name} ${c.surname} ${c.id_number}`.toLowerCase().includes(q);
  });

  const signed = clients.filter(c => getStatus(getClientLOA(c.id)) === "signed").length;
  const pending = clients.filter(c => ["pending", "none"].includes(getStatus(getClientLOA(c.id)))).length;
  const expired = clients.filter(c => getStatus(getClientLOA(c.id)) === "expired").length;

  const handleSendLOA = async (clientId) => {
    const client = clientMap[clientId];
    if (!client?.email && !client?.phone) { toast.error("Client has no email or phone number"); return; }
    setSending(clientId);

    const emailBody = `Dear ${client.name} ${client.surname},\n\nMafori Insurance Brokers requires your signed Letter of Authorisation before we can process your insurance portfolio information.\n\nPlease click the link below to sign your LOA digitally — it only takes 2 minutes:\n\n${signingUrl}\n\nThis authorisation will remain valid for 12 months (365 calendar days) from the date of your signature.\n\nKind regards,\nMafori Insurance Brokers\nP.M. Mphahlele — Director\n+27 86 1 (MAFORI) 62 3674\ninsurance@mafori.co.za\nFSP No: 51562 | Reg: 2020/856570/07`;

    const sends = [];

    if (client.email) {
      sends.push(base44.functions.invoke("sendMessage", {
        channel: "email",
        emailTo: client.email,
        clientName: `${client.name} ${client.surname}`,
        emailSubject: "Letter of Authorisation — Mafori Insurance Brokers",
        emailBody,
      }));
    }

    if (client.phone) {
      const phone = client.phone.replace(/[\s\-()]/g, "").replace(/^0/, "+27");
      const smsMessage = `Mafori Insurance: Hi ${client.name}, please sign your LOA here: ${signingUrl} — Use your ID number to access. +27861623674`;
      sends.push(base44.functions.invoke("sendMessage", {
        channel: "sms",
        phoneTo: phone,
        clientName: `${client.name} ${client.surname}`,
        clientIdNumber: client.id_number,
        activePolicies: 0,
        totalPolicies: 0,
        smsBody: smsMessage,
      }));
    }

    await Promise.all(sends);
    logAudit("LOA_SENT", "ClientAuthorisation", `LOA signing link sent to ${client.name} ${client.surname} via ${[client.email && "email", client.phone && "SMS"].filter(Boolean).join(" & ")}`, clientId);

    const existing = loas.find(l => l.client_id === clientId);
    if (existing) {
      await base44.entities.ClientAuthorisation.update(existing.id, { loa_sent_at: new Date().toISOString(), delivery_method: "email" });
    } else {
      await base44.entities.ClientAuthorisation.create({ client_id: clientId, loa_sent_at: new Date().toISOString(), delivery_method: "email" });
    }
    refetchLoas();
    setSending(null);
    const channels = [client.email && "email", client.phone && "SMS"].filter(Boolean).join(" & ");
    toast.success(`LOA signing link sent via ${channels}`);
  };

  const handleMarkSigned = async (clientId) => {
    setMarking(clientId);
    const existing = loas.find(l => l.client_id === clientId);
    const now = new Date().toISOString();
    if (existing) {
      await base44.entities.ClientAuthorisation.update(existing.id, { loa_signed_at: now });
    } else {
      await base44.entities.ClientAuthorisation.create({ client_id: clientId, loa_sent_at: now, loa_signed_at: now, delivery_method: "email" });
    }
    refetchLoas();
    setMarking(null);
    const markedClient = clientMap[clientId];
    logAudit("LOA_SIGNED", "ClientAuthorisation", `LOA manually marked as signed for ${markedClient?.name || ""} ${markedClient?.surname || ""}`, clientId);
    toast.success("LOA marked as signed");
  };

  const handleSubmitNew = async () => {
    if (!form.client_id) { toast.error("Please select a client"); return; }
    await handleSendLOA(form.client_id);
    setShowNew(false);
    setForm({ client_id: "", delivery_method: "email" });
  };

  const handleViewLOA = (client, loa) => {
    setViewClient(client);
    setViewLoa(loa);
    logAudit("VIEW_CLIENT", "ClientAuthorisation", `Viewed LOA document for ${client.name} ${client.surname}`, client.id);
  };

  const handleExportPDF = async () => {
    if (!loaRef.current) return;
    setIsExporting(true);
    const canvas = await html2canvas(loaRef.current, {
      scale: 3, useCORS: true, backgroundColor: "#ffffff", logging: false,
    });
    const imgData = canvas.toDataURL("image/png", 1.0);
    const pdf = new jsPDF("portrait", "mm", "a4");
    const imgW = 200;
    const imgH = imgW * (canvas.height / canvas.width);
    pdf.addImage(imgData, "PNG", 5, 5, imgW, imgH, undefined, "NONE");
    pdf.save(`LOA_${viewClient?.name}_${viewClient?.surname}.pdf`);
    setIsExporting(false);
    logAudit("EXPORT_PDF", "ClientAuthorisation", `Exported LOA PDF for ${viewClient?.name} ${viewClient?.surname}`, viewClient?.id);
    toast.success("LOA exported as PDF");
  };

  const handlePrint = () => {
    if (!loaRef.current) return;
    const win = window.open("", "_blank", "width=900,height=700");
    win.document.write(`<!DOCTYPE html><html><head>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
      <style>* { margin:0; padding:0; box-sizing:border-box; } body { background:white; } @page { size:A4; margin:10mm; }</style>
    </head><body>${loaRef.current.innerHTML}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 1200);
  };

  const LOA_HEADERS = ["Client Name", "ID Number", "Status", "Sent Date", "Signed Date", "Expiry Date", "Delivery Method"];
  const getLoaExportRows = () => filtered.map(c => {
    const loa = getClientLOA(c.id);
    const status = getStatus(loa);
    const signedDate = loa?.loa_signed_at ? new Date(loa.loa_signed_at) : null;
    const sentDate = loa?.loa_sent_at ? new Date(loa.loa_sent_at) : null;
    const expiryDate = signedDate ? addDays(signedDate, 365) : null;
    return [
      `${c.name} ${c.surname}`,
      c.id_number,
      status,
      sentDate ? format(sentDate, "dd MMM yyyy") : "",
      signedDate ? format(signedDate, "dd MMM yyyy") : "",
      expiryDate && status === "signed" ? format(expiryDate, "dd MMM yyyy") : "",
      loa?.delivery_method || "",
    ];
  });

  const handleExportLOA = (fmt) => {
    const fname = `loa_export_${new Date().toISOString().slice(0, 10)}`;
    const rows = getLoaExportRows();
    if (fmt === "csv") exportCSV(fname, LOA_HEADERS, rows);
    else if (fmt === "excel") exportExcel(fname, "LOA Records", LOA_HEADERS, rows);
    else exportPDFTable(fname, "Mafori — LOA Authorisation Records", LOA_HEADERS, rows);
    logAudit("EXPORT_CSV", "ClientAuthorisation", `Exported ${filtered.length} LOA records to ${fmt.toUpperCase()}`);
  };

  const statusBadge = (status) => {
    if (status === "signed") return <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1"><CheckCircle className="w-3 h-3" /> Signed</Badge>;
    if (status === "expired") return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 gap-1"><XCircle className="w-3 h-3" /> Expired</Badge>;
    if (status === "pending") return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200 gap-1"><Clock className="w-3 h-3" /> Pending</Badge>;
    return <Badge variant="outline" className="text-muted-foreground">No LOA</Badge>;
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-heading font-bold">Authorisations (LOA)</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage client Letters of Authorisation</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 border border-border rounded-lg overflow-hidden">
            <button onClick={() => handleExportLOA("csv")} className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs hover:bg-muted transition-colors border-r border-border" title="Export CSV">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button onClick={() => handleExportLOA("excel")} className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs hover:bg-muted transition-colors border-r border-border" title="Export Excel">
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
            </button>
            <button onClick={() => handleExportLOA("pdf")} className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs hover:bg-muted transition-colors" title="Export PDF">
              <FileDown className="w-3.5 h-3.5" /> PDF
            </button>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowImport(true)}>
            <Upload className="w-4 h-4" /> Import
          </Button>
          <Button className="gap-2" onClick={() => setShowNew(true)}>
            <Plus className="w-4 h-4" /> New LOA
          </Button>
        </div>
      </div>

      <Tabs defaultValue="records">
        <TabsList className="bg-muted/50 h-auto p-1 gap-1">
          <TabsTrigger value="records" className="flex items-center gap-1.5 data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <Shield className="w-3.5 h-3.5" /> Authorisation Records
          </TabsTrigger>
          <TabsTrigger value="digital" className="flex items-center gap-1.5 data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <FileText className="w-3.5 h-3.5" /> Digital LOA & Signing
          </TabsTrigger>
        </TabsList>

        <TabsContent value="digital" className="mt-6">
          <DigitalLOATab clients={clients} onRefresh={refetchLoas} />
        </TabsContent>

        <TabsContent value="records" className="mt-6 space-y-6">

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Verified", value: signed, icon: <CheckCircle className="w-5 h-5 text-emerald-600" />, color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" },
          { label: "Pending", value: pending, icon: <Clock className="w-5 h-5 text-blue-500" />, color: "text-blue-600", bg: "bg-blue-50 border-blue-200" },
          { label: "Expired", value: expired, icon: <XCircle className="w-5 h-5 text-red-500" />, color: "text-red-600", bg: "bg-red-50 border-red-200" },
        ].map(s => (
          <Card key={s.label} className={`border ${s.bg}`}>
            <CardContent className="flex items-center gap-3 pt-5 pb-4">
              {s.icon}
              <div>
                <div className={`text-2xl font-heading font-bold ${s.color}`}>{s.value}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search by name, ID, or reference..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <p className="font-semibold text-sm">Authorisation Records</p>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-foreground hover:bg-foreground">
              <TableHead className="text-background font-semibold">Client</TableHead>
              <TableHead className="text-background font-semibold">ID Number</TableHead>
              <TableHead className="text-background font-semibold">Status</TableHead>
              <TableHead className="text-background font-semibold hidden md:table-cell">Sent</TableHead>
              <TableHead className="text-background font-semibold hidden md:table-cell">Signed</TableHead>
              <TableHead className="text-background font-semibold hidden lg:table-cell">Expires</TableHead>
              <TableHead className="text-background font-semibold">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-12">
                <Shield className="w-10 h-10 mx-auto text-muted-foreground/30 mb-2" />
                <p className="text-muted-foreground text-sm">No authorisations yet. Click "New LOA" to get started.</p>
              </TableCell></TableRow>
            ) : filtered.map(client => {
              const loa = getClientLOA(client.id);
              const status = getStatus(loa);
              const signedDate = loa?.loa_signed_at ? new Date(loa.loa_signed_at) : null;
              const sentDate = loa?.loa_sent_at ? new Date(loa.loa_sent_at) : null;
              const expiryDate = signedDate ? addDays(signedDate, 365) : null;
              return (
                <TableRow key={client.id} className="hover:bg-muted/30">
                  <TableCell className="font-medium">{client.name} {client.surname}</TableCell>
                  <TableCell className="font-mono text-sm text-muted-foreground">{client.id_number}</TableCell>
                  <TableCell>{statusBadge(status)}</TableCell>
                  <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                    {sentDate ? format(sentDate, "dd MMM yyyy") : "—"}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                    {signedDate ? format(signedDate, "dd MMM yyyy") : "—"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                    {expiryDate && status === "signed" ? format(expiryDate, "dd MMM yyyy") : "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" className="gap-1 text-xs h-7 px-2" onClick={() => handleViewLOA(client, loa)}>
                        <Eye className="w-3 h-3" /> View
                      </Button>
                      <Button variant="ghost" size="sm" className="gap-1 text-xs h-7 px-2" onClick={() => handleSendLOA(client.id)} disabled={sending === client.id}>
                        {sending === client.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />} Send
                      </Button>
                      {status !== "signed" && (
                        <Button variant="ghost" size="sm" className="gap-1 text-xs h-7 px-2 text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50" onClick={() => handleMarkSigned(client.id)} disabled={marking === client.id}>
                          {marking === client.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCheck className="w-3 h-3" />} Sign
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

        </TabsContent>
      </Tabs>

      {/* New LOA Dialog */}
      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading">Send New LOA</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Select Client</Label>
              <Select value={form.client_id} onValueChange={v => setForm({ ...form, client_id: v })}>
                <SelectTrigger><SelectValue placeholder="Choose client..." /></SelectTrigger>
                <SelectContent>
                  {clients.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name} {c.surname} — {c.id_number}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Delivery Method</Label>
              <Select value={form.delivery_method} onValueChange={v => setForm({ ...form, delivery_method: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button onClick={handleSubmitNew} disabled={!form.client_id || !!sending} className="gap-2">
              <Send className="w-4 h-4" /> Send LOA
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ClientImportModal
        open={showImport}
        onClose={() => setShowImport(false)}
        onImported={() => { refetchLoas(); queryClient.invalidateQueries({ queryKey: ["clients"] }); }}
      />

      {/* View / Print LOA Dialog */}
      <Dialog open={!!viewClient} onOpenChange={() => { setViewClient(null); setViewLoa(null); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-heading">
              Letter of Authorisation — {viewClient?.name} {viewClient?.surname}
            </DialogTitle>
          </DialogHeader>
          <div className="flex gap-2 mb-4">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={handlePrint}>
              <Printer className="w-3.5 h-3.5" /> Print
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={handleExportPDF} disabled={isExporting}>
              {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />} Export PDF
            </Button>
            {viewClient && getStatus(viewLoa) !== "signed" && (
              <Button size="sm" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={async () => {
                await handleMarkSigned(viewClient.id);
                const updated = await base44.entities.ClientAuthorisation.list("-created_date");
                setViewLoa(updated.find(l => l.client_id === viewClient.id) || null);
              }}>
                <CheckCheck className="w-3.5 h-3.5" /> Mark as Signed
              </Button>
            )}
          </div>
          <div ref={loaRef}>
            {(() => {
              let sigData = null, selProviders = [], otherProv = "";
              try {
                const notes = viewLoa?.notes ? JSON.parse(viewLoa.notes) : null;
                sigData = notes?.signatureData || null;
                selProviders = notes?.providers || [];
                otherProv = notes?.otherProviders || "";
              } catch {}
              return (
                <LOADocument
                  client={viewClient}
                  signedDate={viewLoa?.loa_signed_at ? format(new Date(viewLoa.loa_signed_at), "dd MMMM yyyy") : null}
                  signatureData={sigData}
                  selectedProviders={selProviders}
                  otherProviders={otherProv}
                />
              );
            })()}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}