import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  MessageSquare, Phone, Mail, FileText, Send, Paperclip, X,
  Search, FileDown, Loader2, FolderOpen, BarChart2, AlertCircle,
  CheckCircle, Clock, XCircle, Shield, User, TrendingUp,
  ChevronDown, Hash, AtSign, Link, Calendar, ChevronRight
} from "lucide-react";
import SecureLinkButton from "@/components/crm/SecureLinkButton";
import SecureLinksTab from "@/components/crm/SecureLinksTab";
import WhatsAppPreview from "@/components/crm/WhatsAppPreview";
import { toast } from "sonner";
import { format, parseISO, isValid, addDays, isPast, differenceInDays } from "date-fns";
import ReportView from "@/components/report/ReportView";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { logAudit } from "@/lib/audit";

const CHANNELS = [
  { id: "WhatsApp", label: "WhatsApp", icon: MessageSquare, activeClass: "bg-emerald-500 text-white border-emerald-500", iconBg: "bg-emerald-500" },
  { id: "SMS", label: "SMS", icon: MessageSquare, activeClass: "bg-blue-500 text-white border-blue-500", iconBg: "bg-blue-500" },
  { id: "Email", label: "Email", icon: Mail, activeClass: "bg-slate-700 text-white border-slate-700", iconBg: "bg-slate-600" },
  { id: "Call", label: "Log Call", icon: Phone, activeClass: "bg-slate-700 text-white border-slate-700", iconBg: "bg-slate-600" },
];

const channelColors = {
  WhatsApp: "bg-emerald-100 text-emerald-700",
  SMS: "bg-blue-100 text-blue-700",
  Email: "bg-violet-100 text-violet-700",
  Call: "bg-slate-100 text-slate-700",
};

const CLIENT_TABS = ["Policies", "Comms History", "Secure Links", "Notes"];

function HiddenReportRenderer({ reportData, onRef }) {
  return (
    <div ref={onRef} style={{ position: "fixed", top: "-9999px", left: "-9999px", width: "794px", background: "#fff", zIndex: -1 }}>
      <ReportView clientName={reportData.clientName} clientIdNumber={reportData.clientIdNumber} policies={reportData.policies} reportDate={reportData.date} />
    </div>
  );
}

function LOAStatus({ loaRecords, clientId }) {
  const loa = loaRecords?.find(l => l.client_id === clientId);
  if (!loa) return <span className="text-xs text-muted-foreground">—</span>;
  if (loa.loa_signed_at) {
    const expiry = addDays(new Date(loa.loa_signed_at), 365);
    if (isPast(expiry)) return <span className="text-xs font-medium text-red-600">Expired</span>;
    return <span className="text-xs font-medium text-emerald-600">{format(expiry, "MMM dd, yy")}</span>;
  }
  return <span className="text-xs font-medium text-amber-600">Pending</span>;
}

export default function CommsCenter({
  clients, policies, templates, commLogs, reports = [], loaRecords = [],
  selectedClientId, setSelectedClientId,
  activeChannel, setActiveChannel,
  createLog,
}) {
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [msgBody, setMsgBody] = useState("");
  const [msgSubject, setMsgSubject] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [generatingDoc, setGeneratingDoc] = useState(false);
  const [sending, setSending] = useState(false);
  const [showDocPicker, setShowDocPicker] = useState(false);
  const [generatingReportId, setGeneratingReportId] = useState(null);
  const [renderTarget, setRenderTarget] = useState(null);
  const [clientTab, setClientTab] = useState("Policies");
  const [advisorNote, setAdvisorNote] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [secureLinks, setSecureLinks] = useState([]); // links generated this session
  const [generatingSecureLink, setGeneratingSecureLink] = useState(false);
  const [fromEmail, setFromEmail] = useState("noreply@maforiinsurance.co.za");

  const selectedClient = clients.find(c => c.id === selectedClientId);
  const clientPolicies = policies.filter(p => p.client_id === selectedClientId);
  const clientLogs = commLogs
    .filter(l => l.client_id === selectedClientId)
    .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  const channelTemplates = templates.filter(t => t.channel === activeChannel);
  const clientReports = reports.filter(r =>
    r.client_id === selectedClientId ||
    (selectedClient && r.client_id_number === selectedClient.id_number)
  );
  const activePoliciesCount = clientPolicies.filter(p => p.status === "Active").length;
  const totalPremium = clientPolicies.filter(p => p.status === "Active").reduce((s, p) => {
    const v = parseFloat((p.premium || "0").replace(/[^0-9.]/g, ""));
    return s + (isNaN(v) ? 0 : v);
  }, 0);
  const lastContact = clientLogs[0];

  const filteredClients = clients.filter(c =>
    !search || `${c.name} ${c.surname} ${c.phone} ${c.id_number}`.toLowerCase().includes(search.toLowerCase())
  );

  // LOA badge for client card header
  const getLoaBadge = (clientId) => {
    const loa = loaRecords?.find(l => l.client_id === clientId);
    if (!loa) return null;
    if (loa.loa_signed_at) {
      if (isPast(addDays(new Date(loa.loa_signed_at), 365)))
        return <Badge className="bg-red-500 text-white border-0 text-xs gap-1"><XCircle className="w-3 h-3" />LOA Expired</Badge>;
      return <Badge className="bg-emerald-500 text-white border-0 text-xs gap-1"><CheckCircle className="w-3 h-3" />LOA Active</Badge>;
    }
    return <Badge className="bg-amber-500 text-white border-0 text-xs gap-1"><Clock className="w-3 h-3" />LOA Pending</Badge>;
  };

  const getClientStatusBadge = () => (
    <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-xs">active</Badge>
  );

  const fillTemplate = (tplId) => {
    const tpl = templates.find(t => t.id === tplId);
    if (!tpl) return;
    setSelectedTemplate(tplId);
    let body = tpl.body || "";
    if (selectedClient) {
      body = body
        .replace(/{client_name}/g, `${selectedClient.name} ${selectedClient.surname}`)
        .replace(/{phone}/g, selectedClient.phone || "")
        .replace(/{email}/g, selectedClient.email || "")
        .replace(/{id_number}/g, selectedClient.id_number || "");
    }
    setMsgBody(body);
    if (tpl.subject) setMsgSubject(tpl.subject);
  };

  const attachReportAsPDF = (report) => {
    setGeneratingReportId(report.id);
    const pols = (() => { try { return JSON.parse(report.policies_snapshot || "[]"); } catch { return []; } })();
    setRenderTarget({
      id: report.id,
      clientName: report.client_name,
      clientIdNumber: report.client_id_number,
      policies: pols,
      date: report.report_date || format(new Date(report.created_date || new Date()), "dd MMMM yyyy"),
    });
  };

  const handleHiddenRef = async (el) => {
    if (!el || !renderTarget) return;
    await new Promise(r => setTimeout(r, 600));
    try {
      const canvas = await html2canvas(el, { scale: 3, useCORS: true, backgroundColor: "#ffffff", logging: false });
      const imgData = canvas.toDataURL("image/png", 1.0);
      const pdf = new jsPDF("portrait", "mm", "a4");
      pdf.addImage(imgData, "PNG", 5, 5, 200, 200 * (canvas.height / canvas.width), undefined, "FAST");
      const pdfBlob = pdf.output("blob");
      const file = new File([pdfBlob], `Report_${renderTarget.clientName?.replace(/\s+/g, "_")}.pdf`, { type: "application/pdf" });
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setAttachment({ url: file_url, name: `Policy Report — ${renderTarget.clientName}.pdf` });
      toast.success("Report attached");
    } catch {
      toast.error("Failed to attach report");
    }
    setRenderTarget(null);
    setGeneratingReportId(null);
    setShowDocPicker(false);
  };

  const generateSecureLink = async (docUrl, docName, docType = "Policy Summary") => {
    if (!selectedClient || !docUrl) return null;
    setGeneratingSecureLink(true);
    try {
      // Create a secure document link record directly (no backend function needed)
      const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
      const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();
      await base44.entities.SecureDocumentLink.create({
        token,
        client_id: selectedClient.id,
        client_name: `${selectedClient.name} ${selectedClient.surname}`,
        client_id_number: selectedClient.id_number,
        document_url: docUrl,
        document_type: docType,
        document_name: docName || `${docType} — ${selectedClient.name} ${selectedClient.surname}`,
        expires_at: expiresAt,
        allow_download: false,
        allow_print: false,
        watermark: true,
        status: "active",
      });
      const secureUrl = `${window.location.origin}/secure-doc?token=${token}`;
      const newLink = { url: secureUrl, name: docName, type: docType, token };
      setSecureLinks(prev => [newLink, ...prev]);
      return secureUrl;
    } catch (e) {
      toast.error("Failed to generate secure link: " + e.message);
    } finally {
      setGeneratingSecureLink(false);
    }
    return null;
  };

  const handleAttachAndSecure = async () => {
    if (!attachment) return;
    return await generateSecureLink(attachment.url, attachment.name, "Policy Summary");
  };

  const generateDoc = async () => {
    if (!selectedClient) return;
    setGeneratingDoc(true);
    try {
      const cPolicies = policies.filter(p => p.client_id === selectedClient.id);
      const reportDate = new Date().toLocaleDateString("en-ZA", { day: "2-digit", month: "long", year: "numeric" });
      // Render report in a hidden iframe, capture as PDF, upload
      const reportHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"/>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet"/>
        </head><body style="font-family:Inter,sans-serif;padding:24px">
        <h2 style="color:#c2440a">Mafori Insurance Brokers</h2>
        <p><strong>Client:</strong> ${selectedClient.name} ${selectedClient.surname}</p>
        <p><strong>ID:</strong> ${selectedClient.id_number}</p>
        <p><strong>Date:</strong> ${reportDate}</p>
        <table border="1" cellpadding="6" style="width:100%;border-collapse:collapse;margin-top:12px">
          <tr style="background:#1a1a1a;color:#fff"><th>Provider</th><th>Type</th><th>Status</th><th>Premium</th></tr>
          ${cPolicies.map(p => `<tr><td>${p.product_provider}</td><td>${p.product_type}</td><td>${p.status}</td><td>${p.premium || "—"}</td></tr>`).join("")}
        </table>
        </body></html>`;
      const iframe = document.createElement("iframe");
      iframe.style.cssText = "position:fixed;top:-9999px;left:-9999px;width:794px;height:100px;border:none;";
      document.body.appendChild(iframe);
      iframe.contentDocument.open();
      iframe.contentDocument.write(reportHtml);
      iframe.contentDocument.close();
      await new Promise(r => setTimeout(r, 1200));
      const canvas = await (await import("html2canvas")).default(iframe.contentDocument.body, { scale: 2, backgroundColor: "#fff" });
      document.body.removeChild(iframe);
      const imgData = canvas.toDataURL("image/png", 1.0);
      const { default: jsPDF } = await import("jspdf");
      const pdf = new jsPDF("portrait", "mm", "a4");
      pdf.addImage(imgData, "PNG", 5, 5, 200, 200 * canvas.height / canvas.width, undefined, "FAST");
      const blob = pdf.output("blob");
      const file = new File([blob], `Policy_Summary_${selectedClient.name}_${selectedClient.surname}.pdf`, { type: "application/pdf" });
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setAttachment({ url: file_url, name: `Policy Summary — ${selectedClient.name} ${selectedClient.surname}.pdf` });
      toast.success("Document ready");
      setShowDocPicker(false);
    } catch (e) {
      toast.error("Failed to generate document: " + e.message);
    } finally {
      setGeneratingDoc(false);
    }
  };

  const handleSend = async () => {
    if (!selectedClient || !msgBody.trim()) return;
    setSending(true);
    const clientFullName = `${selectedClient.name} ${selectedClient.surname}`;
    try {
      const MAFORI_WA_SMS_NUMBER = "+27704400837";
      if (activeChannel === "Email") {
        if (!selectedClient.email) { toast.error("Client has no email address"); setSending(false); return; }
        await base44.functions.invoke("sendMessage", {
          channel: "email",
          emailTo: selectedClient.email,
          emailSubject: msgSubject || "Message from Mafori Insurance Brokers",
          emailBody: msgBody,
          clientName: clientFullName,
          fromEmail,
          attachmentUrl: attachment?.url,
          attachmentName: attachment?.name,
        });
      } else if (activeChannel === "WhatsApp") {
        // Open WhatsApp Web — no backend API needed
        if (!selectedClient.phone) { toast.error("Client has no phone number"); setSending(false); return; }
        const phone = selectedClient.phone.replace(/[\s\-()]/g, "").replace(/^0/, "+27");
        const cleanPhone = phone.replace(/\+/, "");
        window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msgBody)}`, "_blank");
        toast.info(`WhatsApp opened — send from ${MAFORI_WA_SMS_NUMBER}`);
      } else if (activeChannel === "SMS") {
        // Open native SMS as fallback
        if (!selectedClient.phone) { toast.error("Client has no phone number"); setSending(false); return; }
        const phone = selectedClient.phone.replace(/[\s\-()]/g, "").replace(/^0/, "+27");
        window.open(`sms:${phone}?body=${encodeURIComponent(msgBody)}`, "_blank");
        toast.info(`SMS opened — send from ${MAFORI_WA_SMS_NUMBER}`);
      }
      // Always log the communication
      await createLog.mutateAsync({
        client_id: selectedClient.id,
        client_name: clientFullName,
        channel: activeChannel,
        body: msgBody,
        subject: msgSubject,
        status: activeChannel === "Call" ? "logged" : "sent",
        attachment_url: attachment?.url,
        attachment_name: attachment?.name,
        sent_by: "",
      });
      if (activeChannel === "Call") {
        logAudit("CALL_LOGGED", "CommunicationLog", `Call logged for ${clientFullName}: ${msgBody.slice(0, 80)}`, selectedClient.id);
      } else {
        logAudit("MESSAGE_SENT", "CommunicationLog", `${activeChannel} sent to ${clientFullName} (${selectedClient.phone || selectedClient.email})`, selectedClient.id);
      }
      toast.success(activeChannel === "Call" ? "Call logged" : `${activeChannel} sent`);
      setMsgBody("");
      setMsgSubject("");
      setAttachment(null);
      setSelectedTemplate("");
    } catch (e) {
      toast.error("Failed: " + e.message);
    } finally {
      setSending(false);
    }
  };

  const ch = CHANNELS.find(c => c.id === activeChannel) || CHANNELS[0];
  const smsCharCount = msgBody.length;

  return (
    <div className="flex gap-6 max-w-7xl">

      {/* ── LEFT: Client Selector + Dossier ── */}
      <div className="w-96 shrink-0 space-y-4">

        {/* Client dropdown selector */}
        <div>
          <Label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Select Client</Label>
          <button
            onClick={() => setShowSearch(v => !v)}
            className="w-full flex items-center justify-between px-3 py-2.5 border border-border rounded-lg bg-card hover:border-primary/50 transition-colors text-sm"
          >
            <span className={selectedClient ? "text-foreground" : "text-muted-foreground"}>
              {selectedClient
                ? `${selectedClient.name} ${selectedClient.surname} · ${selectedClient.id_number} · ${selectedClient.phone}`
                : "Select a client..."}
            </span>
            <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0 ml-2" />
          </button>
          {showSearch && (
            <div className="mt-1 border border-border rounded-lg bg-card shadow-lg z-20 relative">
              <div className="p-2 border-b border-border">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input className="pl-8 h-8 text-sm" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} autoFocus />
                </div>
              </div>
              <div className="max-h-52 overflow-y-auto">
                {filteredClients.slice(0, 10).map(c => (
                  <button key={c.id}
                    onClick={() => { setSelectedClientId(c.id); setShowSearch(false); setSearch(""); }}
                    className="w-full text-left px-3 py-2.5 text-sm hover:bg-muted/60 transition-colors border-b border-border/40 last:border-0">
                    <div className="font-medium">{c.name} {c.surname}</div>
                    <div className="text-xs text-muted-foreground">{c.id_number} · {c.phone}</div>
                  </button>
                ))}
                {filteredClients.length === 0 && <div className="text-center py-4 text-sm text-muted-foreground">No clients found</div>}
              </div>
            </div>
          )}
        </div>

        {/* Client Dossier Card */}
        {selectedClient && (
          <Card className="overflow-hidden border-border">
            {/* Dark header */}
            <div className="bg-slate-900 text-white p-4">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-slate-600 flex items-center justify-center text-sm font-bold shrink-0">
                  <User className="w-5 h-5 text-slate-300" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-base">{selectedClient.name} {selectedClient.surname}</span>
                    {getLoaBadge(selectedClient.id)}
                    {getClientStatusBadge()}
                  </div>
                  <div className="text-sm text-slate-400 mt-0.5 font-mono">ID: {selectedClient.id_number}</div>
                  {selectedClient.phone && <div className="text-sm text-slate-300 mt-0.5">{selectedClient.phone}</div>}
                  {selectedClient.email && <div className="text-sm text-slate-400 mt-0.5">{selectedClient.email}</div>}
                </div>
              </div>

              {/* Stats grid */}
              <div className="grid grid-cols-4 gap-2 mt-3">
                {[
                  { label: "Active Policies", value: activePoliciesCount },
                  { label: "Monthly Premium", value: totalPremium > 0 ? `R ${Math.round(totalPremium)}` : "R 0" },
                  { label: "Last Contact", value: lastContact ? format(parseISO(lastContact.created_date), "dd MMM yy") : "Never" },
                  { label: "LOA Expiry", value: <LOAStatus loaRecords={loaRecords} clientId={selectedClient.id} /> },
                ].map(s => (
                  <div key={s.label} className="bg-slate-800 rounded-lg p-2 text-center">
                    <div className="text-sm font-bold text-white">{s.value}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5 leading-tight">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Client tabs */}
            <div className="border-b border-border bg-card">
              <div className="flex overflow-x-auto">
                {CLIENT_TABS.map(tab => (
                  <button key={tab}
                    onClick={() => setClientTab(tab)}
                    className={`px-3 py-2.5 text-xs whitespace-nowrap border-b-2 transition-colors shrink-0 ${clientTab === tab ? "border-primary text-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab content */}
            <CardContent className="p-3 min-h-[120px]">
              {clientTab === "Policies" && (
                <div className="space-y-2">
                  {clientPolicies.length === 0 ? (
                    <p className="text-center text-sm text-muted-foreground py-6">No policies on record</p>
                  ) : clientPolicies.map(p => (
                    <div key={p.id} className="flex items-center justify-between p-2 rounded-lg border text-xs">
                      <div>
                        <div className="font-medium">{p.product_provider}</div>
                        <div className="text-muted-foreground">{p.product_type}{p.policy_number ? ` · ${p.policy_number}` : ""}</div>
                      </div>
                      <div className="text-right">
                        <Badge className={p.status === "Active" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}>{p.status}</Badge>
                        {p.premium && <div className="text-muted-foreground mt-0.5">R {p.premium}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {clientTab === "Comms History" && (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {clientLogs.length === 0 ? (
                    <p className="text-center text-sm text-muted-foreground py-6">No communication history yet</p>
                  ) : clientLogs.map(l => (
                    <div key={l.id} className="flex gap-2 p-2 rounded-lg bg-muted/30 text-xs">
                      <div className={`p-1 rounded shrink-0 ${channelColors[l.channel]}`}>
                        {l.channel === "Email" ? <Mail className="w-3 h-3" /> : l.channel === "Call" ? <Phone className="w-3 h-3" /> : <MessageSquare className="w-3 h-3" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between">
                          <Badge className={`text-[10px] py-0 ${channelColors[l.channel]}`}>{l.channel}</Badge>
                          <span className="text-muted-foreground">{l.created_date ? format(parseISO(l.created_date), "dd MMM HH:mm") : "—"}</span>
                        </div>
                        <p className="mt-0.5 text-muted-foreground line-clamp-2">{l.body}</p>
                        {l.attachment_name && <div className="mt-0.5 flex items-center gap-1 text-primary"><Paperclip className="w-3 h-3" />{l.attachment_name}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {clientTab === "Notes" && (
                <div>
                  <Textarea value={advisorNote} onChange={e => setAdvisorNote(e.target.value)} rows={4} placeholder="Private advisor notes..." className="text-sm" />
                  <Button size="sm" className="mt-2 w-full" onClick={() => {
                    createLog.mutate({ client_id: selectedClient.id, client_name: `${selectedClient.name} ${selectedClient.surname}`, channel: "Call", body: advisorNote, status: "logged" });
                    setAdvisorNote(""); toast.success("Note saved");
                  }} disabled={!advisorNote.trim()}>Save Note</Button>
                </div>
              )}
              {clientTab === "Secure Links" && (
                <SecureLinksTab clientId={selectedClientId} sessionLinks={secureLinks} />
              )}
            </CardContent>
          </Card>
        )}

        {!selectedClient && (
          <div className="text-center py-12 text-muted-foreground border-2 border-dashed border-border rounded-xl">
            <User className="w-10 h-10 mx-auto mb-2 opacity-20" />
            <p className="text-sm">Select a client to begin</p>
          </div>
        )}
      </div>

      {/* ── RIGHT: Compose Panel + History ── */}
      <div className="flex-1 min-w-0 space-y-4">

        {/* Channel tabs */}
        <div className="flex gap-2">
          {CHANNELS.map(c => {
            const isActive = activeChannel === c.id;
            return (
              <button key={c.id}
                onClick={() => setActiveChannel(c.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-all ${isActive ? c.activeClass : "bg-card border-border text-muted-foreground hover:bg-muted/50"}`}>
                <c.icon className="w-4 h-4" />
                {c.label}
              </button>
            );
          })}
        </div>

        {/* Compose card */}
        <Card>
          <CardContent className="p-5 space-y-4">
            {/* Channel header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-full ${ch.iconBg} flex items-center justify-center`}>
                  <ch.icon className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="font-semibold text-sm">
                    {activeChannel === "WhatsApp" ? "WhatsApp Message" :
                     activeChannel === "SMS" ? "SMS Message" :
                     activeChannel === "Email" ? "Email Message" : "Log a Call"}
                     </div>
                     <div className="text-xs text-muted-foreground">
                     {activeChannel === "WhatsApp" ? "Opens WhatsApp Web with your message" :
                     activeChannel === "SMS" ? "Opens SMS app on your device" :
                     activeChannel === "Email" ? "Sent by Mafori Policy Studio" : "Record call details & notes"}
                  </div>
                </div>
              </div>
              {activeChannel === "SMS" && (
                <span className="text-xs font-medium text-muted-foreground">R 0.30 per SMS</span>
              )}
              {activeChannel === "WhatsApp" && (
                <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 border text-xs">Number verified</Badge>
              )}
            </div>

            {/* Email subject + sender */}
            {activeChannel === "Email" && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium">From</Label>
                  <Select value={fromEmail} onValueChange={setFromEmail}>
                    <SelectTrigger className="bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="noreply@maforiinsurance.co.za">noreply@maforiinsurance.co.za</SelectItem>
                      <SelectItem value="info@maforiinsurance.co.za">info@maforiinsurance.co.za</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium">Subject</Label>
                  <Input value={msgSubject} onChange={e => setMsgSubject(e.target.value)} placeholder="e.g. Your Policy Portfolio Update" />
                </div>
              </div>
            )}

            {/* Template selector */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">
                {activeChannel === "WhatsApp" ? "* Select Template" : "Select Template"}
              </Label>
              <Select value={selectedTemplate} onValueChange={fillTemplate}>
                <SelectTrigger className="bg-card">
                  <SelectValue placeholder="Choose a template..." />
                </SelectTrigger>
                <SelectContent>
                  {channelTemplates.length === 0 && (
                    <SelectItem value="none" disabled>No templates for {activeChannel}</SelectItem>
                  )}
                  {channelTemplates.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Message body */}
            {activeChannel !== "WhatsApp" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Message</Label>
                  {activeChannel === "SMS" && (
                    <span className={`text-xs ${smsCharCount > 160 ? "text-red-500 font-semibold" : "text-muted-foreground"}`}>
                      {smsCharCount}/160 characters
                    </span>
                  )}
                </div>
                <Textarea
                  value={msgBody}
                  onChange={e => setMsgBody(e.target.value)}
                  rows={activeChannel === "Email" ? 7 : 5}
                  placeholder={
                    activeChannel === "SMS" ? "Type your SMS message..." :
                    activeChannel === "Call" ? "What was discussed, agreed actions, follow-up notes..." :
                    "Type your message..."
                  }
                  className="resize-none"
                />
              </div>
            )}

            {/* WhatsApp body (shown after template selected) */}
            {activeChannel === "WhatsApp" && msgBody && (
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Message Preview</Label>
                <WhatsAppPreview msgBody={msgBody} />
              </div>
            )}

            {/* Action buttons row */}
            <div className="flex flex-wrap gap-2">
              {activeChannel !== "Call" && (
                <Button variant="outline" size="sm" className="gap-2 text-xs" onClick={() => {
                  if (!selectedClient) { toast.info("Select a client first"); return; }
                  setShowDocPicker(true);
                }}>
                  <Paperclip className="w-3.5 h-3.5" />
                  {attachment ? attachment.name.slice(0, 20) + "…" : "Attach Document"}
                </Button>
              )}
              {activeChannel !== "Call" && attachment && (
                <>
                  <Button variant="ghost" size="sm" className="gap-1 text-xs text-destructive" onClick={() => setAttachment(null)}>
                    <X className="w-3.5 h-3.5" /> Remove
                  </Button>
                  <Button
                    size="sm"
                    className="gap-1.5 text-xs bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20"
                    variant="ghost"
                    onClick={handleAttachAndSecure}
                    disabled={generatingSecureLink}
                  >
                    {generatingSecureLink ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Shield className="w-3.5 h-3.5" />}
                    {generatingSecureLink ? "Generating…" : "Embed Secure Link"}
                  </Button>
                </>
              )}
              {activeChannel !== "Call" && selectedClient && attachment && (
                <SecureLinkButton
                  client={selectedClient}
                  documentUrl={attachment.url}
                  documentName={attachment.name}
                  documentType="Policy Summary"
                  onLinkCreated={(url) => {
                    setSecureLinks(prev => [{ url, name: attachment.name, type: "Policy Summary" }, ...prev]);
                  }}
                />
              )}
            </div>

            {/* Send button */}
            <div className="flex gap-2">
              <Button
                className={`flex-1 gap-2 h-11 text-sm font-semibold ${activeChannel === "WhatsApp" ? "bg-emerald-500 hover:bg-emerald-600" : activeChannel === "SMS" ? "bg-blue-500 hover:bg-blue-600" : ""}`}
                onClick={handleSend}
                disabled={!selectedClient || (!msgBody.trim()) || sending}
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <ch.icon className="w-4 h-4" />}
                {sending ? "Sending…" :
                  activeChannel === "Call" ? "Log Call" :
                  `Send ${activeChannel}`}
              </Button>
              {activeChannel !== "Call" && attachment && selectedClient && (
               <Button
                 variant="outline"
                 className="gap-1.5 h-11 text-xs border-primary text-primary hover:bg-primary/5 shrink-0"
                 onClick={async () => {
                   setGeneratingSecureLink(true);
                   try {
                     const secureUrl = await handleAttachAndSecure();
                     if (secureUrl) {
                       const clientName = `${selectedClient.name} ${selectedClient.surname}`;
                       const linkBlock = `\n\n🔒 *Secure Document Access*\nClick the link below to view your document. You will need your SA ID number to verify your identity.\n\n${secureUrl}\n\n_This link expires in 72 hours and is unique to ${clientName}._`;
                       const finalMsg = msgBody ? msgBody + linkBlock : linkBlock.trim();
                       await createLog.mutateAsync({
                         client_id: selectedClient.id,
                         client_name: clientName,
                         channel: activeChannel,
                         body: finalMsg,
                         subject: msgSubject,
                         status: "sent",
                         attachment_url: attachment?.url,
                         attachment_name: attachment?.name,
                         sent_by: "",
                       });
                       if (activeChannel === "Email") {
                         await base44.functions.invoke("sendMessage", {
                           channel: "email",
                           emailTo: selectedClient.email,
                           emailSubject: msgSubject || "Message from Mafori Insurance Brokers",
                           emailBody: finalMsg,
                           clientName: `${selectedClient.name} ${selectedClient.surname}`,
                           fromEmail,
                         });
                         } else if (activeChannel === "WhatsApp") {
                           const phone = (selectedClient.phone || "").replace(/[\s\-()]/g, "").replace(/^0/, "+27").replace(/\+/, "");
                           window.open(`https://wa.me/${phone}?text=${encodeURIComponent(finalMsg)}`, "_blank");
                         } else if (activeChannel === "SMS") {
                           const phone = (selectedClient.phone || "").replace(/[\s\-()]/g, "").replace(/^0/, "+27");
                           window.open(`sms:${phone}?body=${encodeURIComponent(finalMsg)}`, "_blank");
                         }
                       logAudit("MESSAGE_SENT", "CommunicationLog", `${activeChannel} sent to ${clientName} with secure link`, selectedClient.id);
                       toast.success(`${activeChannel} sent with secure link`);
                       setMsgBody("");
                       setMsgSubject("");
                       setAttachment(null);
                       setSelectedTemplate("");
                     }
                   } finally {
                     setGeneratingSecureLink(false);
                   }
                 }}
                 disabled={sending || generatingSecureLink}
                 title="Generate secure link & send"
               >
                 {generatingSecureLink ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                 {generatingSecureLink ? "Generating…" : "Send Secure"}
               </Button>
              )}
            </div>

            {!selectedClient && (
              <p className="text-xs text-center text-muted-foreground">Select a client above to send</p>
            )}
          </CardContent>
        </Card>

        {/* Communication History */}
        <Card>
          <CardContent className="p-5">
            <h3 className="font-semibold text-sm mb-4">Client Communication History</h3>
            {!selectedClient || clientLogs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-20" />
                <p className="text-sm">No communication history yet</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto">
                {clientLogs.map(l => (
                  <div key={l.id} className="flex gap-3 p-3 rounded-lg border border-border hover:bg-muted/30 transition-colors">
                    <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center ${channelColors[l.channel]}`}>
                      {l.channel === "Email" ? <Mail className="w-3.5 h-3.5" /> : l.channel === "Call" ? <Phone className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <Badge className={`text-[10px] py-0 ${channelColors[l.channel]}`}>{l.channel}</Badge>
                        <span className="text-xs text-muted-foreground">{l.created_date ? format(parseISO(l.created_date), "dd MMM yyyy · HH:mm") : "—"}</span>
                      </div>
                      {l.subject && <div className="text-xs font-semibold text-foreground">{l.subject}</div>}
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5">{l.body}</p>
                      {l.attachment_name && (
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-primary">
                          <Paperclip className="w-3 h-3" />{l.attachment_name}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0">
                      <span className={`inline-block w-2 h-2 rounded-full mt-1 ${l.status === "sent" || l.status === "delivered" ? "bg-emerald-500" : l.status === "logged" ? "bg-blue-400" : "bg-slate-300"}`} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Document Picker Dialog */}
      <Dialog open={showDocPicker} onOpenChange={setShowDocPicker}>
        <DialogContent className="sm:max-w-md max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-primary" /> Attach Document
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                <BarChart2 className="w-3.5 h-3.5" /> Saved Reports ({clientReports.length})
              </div>
              {clientReports.length === 0 ? (
                <div className="text-center py-5 border rounded-xl text-sm text-muted-foreground bg-muted/20">
                  <AlertCircle className="w-6 h-6 mx-auto mb-1 opacity-30" />
                  No saved reports for this client
                </div>
              ) : clientReports.map(r => {
                const snap = (() => { try { return JSON.parse(r.policies_snapshot || "[]"); } catch { return []; } })();
                const activeCount = snap.filter(p => p.status === "Active" && p.row_type !== "total").length;
                const isGen = generatingReportId === r.id;
                return (
                  <div key={r.id} className="flex items-center gap-3 p-3 border rounded-xl hover:bg-muted/30 transition-colors mb-2">
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">Policy Report</div>
                      <div className="text-xs text-muted-foreground">
                        {r.report_date || (r.created_date ? format(new Date(r.created_date), "dd MMM yyyy") : "—")}
                        {" · "}<span className="text-emerald-600 font-semibold">{activeCount}</span> active
                      </div>
                    </div>
                    <Button size="sm" className="gap-1 text-xs shrink-0" onClick={() => attachReportAsPDF(r)} disabled={isGen}>
                      {isGen ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Paperclip className="w-3.5 h-3.5" />}
                      {isGen ? "…" : "Attach"}
                    </Button>
                  </div>
                );
              })}
            </div>
            <div className="border-t border-border pt-4">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                <FileDown className="w-3.5 h-3.5" /> Generate New
              </div>
              <Button variant="outline" className="w-full justify-start gap-3" onClick={generateDoc} disabled={generatingDoc}>
                {generatingDoc ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4 text-primary" />}
                Generate Policy Summary PDF
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {renderTarget && <HiddenReportRenderer reportData={renderTarget} onRef={handleHiddenRef} />}
    </div>
  );
}