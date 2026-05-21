import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  FileDown, Mail, MessageSquare, Printer, Loader2, CheckCircle,
  Phone, ExternalLink, AlertCircle, Info, User, Clock, CheckCheck,
  XCircle, Send, Sparkles, ArrowRight, Shield, Paperclip, X as XIcon, ChevronDown
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import ReportView from "@/components/report/ReportView";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { format, parseISO } from "date-fns";


export default function SendReport() {
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [emailTo, setEmailTo] = useState("");
  const [phoneTo, setPhoneTo] = useState("");
  const [sending, setSending] = useState(null);
  const [sent, setSent] = useState({});
  const reportRef = useRef(null);
  const navigate = useNavigate();

  const [confirmDialog, setConfirmDialog] = useState(null);
  const [confirmValue, setConfirmValue] = useState("");

  // Compose panel state
  const [composeChannel, setComposeChannel] = useState("WhatsApp");
  const [composeBody, setComposeBody] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeAttachment, setComposeAttachment] = useState(null);
  const [composeSending, setComposeSending] = useState(false);
  const [searchClient, setSearchClient] = useState("");
  const [showClientSearch, setShowClientSearch] = useState(false);
  const [selectedComposeClientId, setSelectedComposeClientId] = useState(null);

  const { data: reports = [] } = useQuery({
    queryKey: ["reports"],
    queryFn: () => base44.entities.Report.list("-created_date"),
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => base44.entities.Client.list(),
  });

  const { data: apiSettings = [] } = useQuery({
    queryKey: ["app-settings"],
    queryFn: () => base44.entities.AppSetting.list(),
  });

  const hasWatiConfigured = apiSettings.some(s => s.key === "wati_api_key" && s.value);
  const hasTwilioConfigured = true;

  const { data: deliveryLogs = [] } = useQuery({
    queryKey: ["delivery-logs", selectedReportId],
    queryFn: () => selectedReportId
      ? base44.entities.DeliveryLog.filter({ report_id: selectedReportId }, "-created_date", 10)
      : [],
    enabled: !!selectedReportId,
  });

  const formatSANumber = (num) => {
    if (!num) return "";
    let clean = num.replace(/[\s\-()]/g, "");
    if (clean.startsWith("0")) clean = "+27" + clean.slice(1);
    if (!clean.startsWith("+")) clean = "+27" + clean;
    return clean;
  };

  useEffect(() => {
    const stored = sessionStorage.getItem("sendReport");
    if (stored) {
      const parsed = JSON.parse(stored);
      setReportData(parsed);
      if (parsed.clientIdNumber) {
        const client = clients.find(c => c.id_number === parsed.clientIdNumber);
        if (client) {
          setEmailTo(client.email || "");
          setPhoneTo(formatSANumber(client.phone || ""));
        }
      }
    }
  }, [clients]);

  const handleSelectReport = (reportId) => {
    setSelectedReportId(reportId);
    const report = reports.find(r => r.id === reportId);
    if (report) {
      setSelectedReport(report);
      const policies = report.policies_snapshot
        ? (() => { try { return JSON.parse(report.policies_snapshot); } catch { return []; } })()
        : [];
      setReportData({ clientName: report.client_name, clientIdNumber: report.client_id_number, policies });
      setSent({});
      const client = clients.find(c => c.id === report.client_id)
        || clients.find(c => c.id_number?.trim() === report.client_id_number?.trim())
        || clients.find(c => `${c.name} ${c.surname}`.toLowerCase().trim() === report.client_name?.toLowerCase().trim());
      setEmailTo(client?.email || "");
      setPhoneTo(formatSANumber(client?.whatsapp || client?.phone || ""));
    }
  };

  const logDelivery = async (channel, recipient, status, error = "") => {
    await base44.entities.DeliveryLog.create({
      client_name: reportData?.clientName,
      report_id: selectedReportId || "",
      channel, recipient, status, error,
    });
  };

  const captureCanvas = async () =>
    html2canvas(reportRef.current, {
      scale: 6, useCORS: true, allowTaint: true,
      backgroundColor: "#ffffff", logging: false,
      imageTimeout: 30000, letterRendering: true,
    });

  const downloadPDF = async () => {
    if (!reportRef.current) return;
    setSending("pdf");
    const canvas = await captureCanvas();
    const imgData = canvas.toDataURL("image/png", 1.0);
    const pdf = new jsPDF("portrait", "mm", "a4");
    const imgW = 200;
    const imgH = imgW * (canvas.height / canvas.width);
    pdf.addImage(imgData, "PNG", 5, 5, imgW, imgH, undefined, "NONE");
    pdf.save(`Mafori_Report_${reportData?.clientName?.replace(/\s+/g, "_")}.pdf`);
    setSending(null);
    setSent(prev => ({ ...prev, pdf: true }));
    toast.success("PDF downloaded");
  };

  const askAndSend = (channel) => {
    if (channel === "email") {
      setConfirmValue(emailTo);
      setConfirmDialog({ channel: "email", label: "Email Address", placeholder: "client@email.com", icon: <Mail className="w-4 h-4 text-blue-500" /> });
    } else if (channel === "whatsapp") {
      setConfirmValue(phoneTo);
      setConfirmDialog({ channel: "whatsapp", label: "WhatsApp Number", placeholder: "+27 82 000 0000", icon: <MessageSquare className="w-4 h-4 text-emerald-500" /> });
    } else if (channel === "sms") {
      setConfirmValue(phoneTo);
      setConfirmDialog({ channel: "sms", label: "Phone Number (SMS)", placeholder: "+27 82 000 0000", icon: <Phone className="w-4 h-4 text-amber-500" /> });
    }
  };

  const handleConfirmSend = async () => {
    const channel = confirmDialog.channel;
    if (channel === "email") setEmailTo(confirmValue);
    else setPhoneTo(confirmValue);
    setConfirmDialog(null);
    if (channel === "email") await sendViaEmail(confirmValue);
    else if (channel === "whatsapp") await sendViaWhatsApp(confirmValue);
    else if (channel === "sms") await sendViaSMS(confirmValue);
  };

  const generatePDF = async () => {
    const res = await base44.functions.invoke("generatePolicyPDF", {
      clientName: reportData?.clientName,
      clientIdNumber: reportData?.clientIdNumber,
      policies: reportData?.policies || [],
      reportDate: format(new Date(), "dd MMMM yyyy"),
    });
    return res.data?.file_url || null;
  };

  const sendViaEmail = async (overrideEmail) => {
    const to = overrideEmail || emailTo;
    if (!to) { toast.error("No email — add one in the Client profile"); return; }
    setSending("email");
    const policies = reportData?.policies || [];
    const active = policies.filter(p => p.status === "Active").length;
    const providers = [...new Set(policies.map(p => p.product_provider).filter(Boolean))];
    toast.info("Generating PDF...", { duration: 2000 });
    const pdfUrl = await generatePDF();
    const emailResponse = await base44.functions.invoke("sendMessage", {
      channel: "email", emailTo: to, clientName: reportData?.clientName,
      emailSubject: `Consolidated Policy Portfolio — ${reportData?.clientName} | Mafori Insurance Brokers`,
      emailBody: `Dear ${reportData?.clientName},\n\nPlease find your consolidated insurance policy portfolio summary from Mafori Insurance Brokers attached to this email as a PDF.\n\n━━━━━━━━━━━━━━━━━━━━━━━━\nCLIENT PORTFOLIO SUMMARY\n━━━━━━━━━━━━━━━━━━━━━━━━\n\nClient Name: ${reportData?.clientName}\nID Number: ${reportData?.clientIdNumber}\nReport Date: ${format(new Date(), "dd MMMM yyyy")}\n\nActive Policies: ${active} of ${policies.length}\nProviders on Record: ${providers.join(", ") || "None"}\n\n${pdfUrl ? `📎 Download your portfolio PDF:\n${pdfUrl}\n\n` : ""}━━━━━━━━━━━━━━━━━━━━━━━━\n\nKind regards,\nMafori Insurance Brokers\n+27 86 1 (MAFORI) 62 3674\ninsurance@mafori.co.za\nwww.maforigroup.co.za\nFSP No: 51562 | Reg: 2020/856570/07`,
    }).catch(err => ({ data: { error: err.message } }));
    if (emailResponse.data?.error) {
      await logDelivery("email", to, "failed", emailResponse.data.error);
      setSending(null); toast.error("Email failed: " + emailResponse.data.error); return;
    }
    await logDelivery("email", to, "sent");
    setSending(null); setSent(prev => ({ ...prev, email: true }));
    toast.success("Email sent to " + to);
  };

  const sendViaWhatsApp = async (overridePhone) => {
    const phone = overridePhone || phoneTo;
    if (!phone) { toast.error("No phone number — add one in the Client profile"); return; }
    setSending("whatsapp");
    const policies = reportData?.policies || [];
    const active = policies.filter(p => p.status === "Active").length;
    if (hasWatiConfigured && reportRef.current) {
      toast.info("Generating PDF...", { duration: 2000 });
      const pdfUrl = await generatePDF();
      const response = await base44.functions.invoke("sendMessage", {
        channel: "whatsapp", phoneTo: phone, clientName: reportData?.clientName,
        clientIdNumber: reportData?.clientIdNumber, activePolicies: active,
        totalPolicies: policies.length, fileUrl: pdfUrl,
      });
      if (response.data?.success) {
        await logDelivery("whatsapp", phone, "sent");
        toast.success("Report sent via WhatsApp to " + phone);
      } else {
        await logDelivery("whatsapp", phone, "failed", response.data?.error || "WATI error");
        toast.error("WATI send failed — opening WhatsApp Web as fallback");
        _whatsAppFallback(phone);
      }
    } else {
      if (reportRef.current) {
        const canvas = await captureCanvas();
        const link = document.createElement("a");
        link.download = `Mafori_Report_${reportData?.clientName?.replace(/\s+/g, "_")}.png`;
        link.href = canvas.toDataURL("image/png", 1.0);
        link.click();
      }
      _whatsAppFallback(phone);
      await logDelivery("whatsapp", phone, "sent");
      toast.success("WhatsApp Web opened — attach the downloaded image.");
    }
    setSending(null); setSent(prev => ({ ...prev, whatsapp: true }));
  };

  const _whatsAppFallback = (phone) => {
    const usePhone = phone || phoneTo;
    const policies = reportData?.policies || [];
    const active = policies.filter(p => p.status === "Active").length;
    const msg = encodeURIComponent(`*MAFORI INSURANCE BROKERS*\n_Consolidated Client Portfolio_\n\n*Client:* ${reportData?.clientName}\n*ID:* ${reportData?.clientIdNumber}\n*Date:* ${format(new Date(), "dd MMMM yyyy")}\n\n*Active:* ${active} of ${policies.length} policies\n\n📎 Report image attached.\n\nwww.maforigroup.co.za | +27861623674`);
    window.open(`https://wa.me/${usePhone.replace(/\+/, "")}?text=${msg}`, "_blank");
  };

  const sendViaSMS = async (overridePhone) => {
    const phone = overridePhone || phoneTo;
    if (!phone) { toast.error("No phone number — add one in the Client profile"); return; }
    setSending("sms");
    const policies = reportData?.policies || [];
    const active = policies.filter(p => p.status === "Active").length;
    const smsBody = `Mafori Insurance: Hi ${reportData?.clientName}, your consolidated policy summary is ready. Active: ${active}/${policies.length} policies. Contact us: +27861623674 or www.maforigroup.co.za`;
    const response = await base44.functions.invoke("sendMessage", {
      channel: "sms", phoneTo: phone, clientName: reportData?.clientName,
      clientIdNumber: reportData?.clientIdNumber, activePolicies: active,
      totalPolicies: policies.length, smsBody,
    });
    if (response.data?.success) {
      await logDelivery("sms", phone, "sent"); toast.success("SMS sent to " + phone);
    } else {
      await logDelivery("sms", phone, "failed", response.data?.error || "Twilio error");
      toast.error("SMS failed: " + (response.data?.error || "Unknown error"));
    }
    setSending(null); setSent(prev => ({ ...prev, sms: true }));
  };

  const activePolicies = (reportData?.policies || []).filter(p => p.status === "Active");
  const inactivePolicies = (reportData?.policies || []).filter(p => p.status === "Inactive");

  const COMPOSE_CHANNELS = [
    { id: "WhatsApp", color: "bg-emerald-500 hover:bg-emerald-600", tabActive: "bg-emerald-500 text-white border-emerald-500" },
    { id: "SMS",      color: "bg-blue-500 hover:bg-blue-600",       tabActive: "bg-blue-500 text-white border-blue-500" },
    { id: "Email",    color: "bg-slate-700 hover:bg-slate-800",     tabActive: "bg-slate-700 text-white border-slate-700" },
    { id: "Call",     color: "bg-slate-600 hover:bg-slate-700",     tabActive: "bg-slate-700 text-white border-slate-700" },
  ];
  const { data: templates = [] } = useQuery({
    queryKey: ["templates"],
    queryFn: () => base44.entities.MessageTemplate.list(),
  });
  const { data: composeCommLogs = [] } = useQuery({
    queryKey: ["commlogs-compose", selectedComposeClientId],
    queryFn: () => selectedComposeClientId
      ? base44.entities.CommunicationLog.filter({ client_id: selectedComposeClientId }, "-created_date", 10)
      : [],
    enabled: !!selectedComposeClientId,
  });

  const selectedComposeClient = clients.find(c => c.id === selectedComposeClientId);
  const filteredComposeClients = clients.filter(c =>
    !searchClient || `${c.name} ${c.surname} ${c.phone} ${c.id_number}`.toLowerCase().includes(searchClient.toLowerCase())
  );
  const channelTemplates = templates.filter(t => t.channel === composeChannel);

  const fillTemplate = (tplId) => {
    const tpl = templates.find(t => t.id === tplId);
    if (!tpl) return;
    let body = tpl.body || "";
    if (selectedComposeClient) {
      body = body
        .replace(/{client_name}/g, `${selectedComposeClient.name} ${selectedComposeClient.surname}`)
        .replace(/{phone}/g, selectedComposeClient.phone || "")
        .replace(/{email}/g, selectedComposeClient.email || "")
        .replace(/{id_number}/g, selectedComposeClient.id_number || "");
    }
    setComposeBody(body);
    if (tpl.subject) setComposeSubject(tpl.subject);
  };

  const handleComposeSend = async () => {
    if (!selectedComposeClient || !composeBody.trim()) return;
    setComposeSending(true);
    const clientName = `${selectedComposeClient.name} ${selectedComposeClient.surname}`;
    if (composeChannel !== "Call") {
      await base44.functions.invoke("sendMessage", {
        channel: composeChannel.toLowerCase(),
        phoneTo: selectedComposeClient.phone,
        emailTo: selectedComposeClient.email,
        clientName,
        clientIdNumber: selectedComposeClient.id_number,
        fileUrl: composeAttachment?.url,
        emailSubject: composeSubject || "Message from Mafori Insurance",
        emailBody: composeBody,
        smsBody: composeBody,
      });
    }
    await base44.entities.CommunicationLog.create({
      client_id: selectedComposeClient.id,
      client_name: clientName,
      channel: composeChannel,
      body: composeBody,
      subject: composeSubject,
      status: composeChannel === "Call" ? "logged" : "sent",
      attachment_url: composeAttachment?.url,
      attachment_name: composeAttachment?.name,
    });
    toast.success(composeChannel === "Call" ? "Call logged" : `${composeChannel} sent to ${clientName}`);
    setComposeBody(""); setComposeSubject(""); setComposeAttachment(null);
    setComposeSending(false);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Page Header */}
      <div className="px-6 lg:px-10 pt-6 pb-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl lg:text-3xl font-heading font-bold">Send Reports</h1>
            <p className="text-muted-foreground text-sm mt-1">Deliver consolidated client portfolio reports via email, WhatsApp, or SMS.</p>
          </div>
          <div className="flex gap-6 shrink-0">
            {[
              { label: "Total Reports", value: reports.length },
              { label: "Active Policies", value: activePolicies.length },
              { label: "Deliveries Sent", value: deliveryLogs.length },
            ].map(s => (
              <div key={s.label} className="text-center sm:text-right">
                <div className="text-2xl font-bold">{s.value}</div>
                <div className="text-xs text-muted-foreground whitespace-nowrap">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 pb-12">
        <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr_380px] gap-6">

          {/* ── LEFT PANEL ── */}
          <div className="space-y-4">

            {/* Report Selector Card */}
            <div className="bg-card rounded-2xl border shadow-sm overflow-hidden">
              <div className="px-5 pt-5 pb-3 border-b bg-muted/30">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <FileDown className="w-4 h-4 text-primary" /> Select Report
                </h2>
              </div>
              <div className="p-4 space-y-3">
                <Select value={selectedReportId || ""} onValueChange={handleSelectReport}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Choose a client report..." />
                  </SelectTrigger>
                  <SelectContent>
                    {reports.map(r => (
                      <SelectItem key={r.id} value={r.id}>
                        <span className="font-medium">{r.client_name}</span>
                        <span className="text-muted-foreground ml-1 font-mono text-xs">— {r.client_id_number}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {reportData && (
                  <div className="rounded-xl bg-gradient-to-br from-slate-900 to-slate-800 p-4 text-white">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                        <User className="w-4 h-4 text-white/80" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm truncate">{reportData.clientName}</div>
                        <div className="text-xs text-slate-400 font-mono mt-0.5">{reportData.clientIdNumber}</div>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-lg bg-emerald-500/20 border border-emerald-500/30 px-3 py-2 text-center">
                        <div className="text-lg font-bold text-emerald-400">{activePolicies.length}</div>
                        <div className="text-xs text-emerald-300/80">Active</div>
                      </div>
                      <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-center">
                        <div className="text-lg font-bold text-slate-300">{inactivePolicies.length}</div>
                        <div className="text-xs text-slate-400">Inactive</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Contact Details */}
            {reportData && (
              <div className="bg-card rounded-2xl border shadow-sm overflow-hidden">
                <div className="px-5 pt-4 pb-3 border-b bg-muted/30 flex items-center justify-between">
                  <h2 className="text-sm font-semibold flex items-center gap-2"><User className="w-4 h-4 text-primary" /> Contact Details</h2>
                  <button onClick={() => navigate("/clients")} className="text-xs text-primary hover:underline flex items-center gap-1">
                    Edit <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="p-4 space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground flex items-center justify-between">
                      <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> Email Address</span>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${emailTo ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"}`}>
                        {emailTo ? "✓ Set" : "✗ Missing"}
                      </span>
                    </Label>
                    <Input value={emailTo} onChange={e => setEmailTo(e.target.value)} placeholder="client@email.com" className="h-9 text-sm" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground flex items-center justify-between">
                      <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> Phone / WhatsApp</span>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${phoneTo ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"}`}>
                        {phoneTo ? "✓ Set" : "✗ Missing"}
                      </span>
                    </Label>
                    <Input value={phoneTo} onChange={e => setPhoneTo(e.target.value)} placeholder="+27 82 000 0000" className="h-9 text-sm font-mono" />
                  </div>
                  {(!emailTo || !phoneTo) && (
                    <div className="flex items-start gap-2 text-xs bg-amber-50 border border-amber-200 text-amber-700 rounded-xl p-3">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>Missing contact info — update the client profile or type above.</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Send Channels */}
            <div className="bg-card rounded-2xl border shadow-sm overflow-hidden">
              <div className="px-5 pt-4 pb-3 border-b bg-muted/30">
                <h2 className="text-sm font-semibold flex items-center gap-2"><Sparkles className="w-4 h-4 text-primary" /> Delivery Channels</h2>
              </div>
              <div className="p-4 space-y-2.5">

                {/* PDF */}
                <ChannelButton
                  icon={sending === "pdf" ? <Loader2 className="w-4 h-4 animate-spin" /> : sent.pdf ? <CheckCircle className="w-4 h-4" /> : <FileDown className="w-4 h-4" />}
                  label="Download PDF"
                  sublabel="High-res A4 document"
                  color="bg-slate-900 hover:bg-slate-800 text-white"
                  onClick={downloadPDF}
                  disabled={!reportData || sending === "pdf"}
                  done={sent.pdf}
                />

                {/* Email */}
                <ChannelButton
                  icon={sending === "email" ? <Loader2 className="w-4 h-4 animate-spin" /> : sent.email ? <CheckCircle className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
                  label="Send via Email"
                  sublabel={emailTo || "No email set"}
                  color="bg-blue-600 hover:bg-blue-700 text-white"
                  onClick={() => askAndSend("email")}
                  disabled={!reportData || sending === "email"}
                  done={sent.email}
                  badge="Resend"
                  badgeColor="bg-blue-500/30 text-blue-100"
                />

                {/* WhatsApp */}
                <ChannelButton
                  icon={sending === "whatsapp" ? <Loader2 className="w-4 h-4 animate-spin" /> : sent.whatsapp ? <CheckCircle className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
                  label="Send via WhatsApp"
                  sublabel={phoneTo || "No number set"}
                  color="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => askAndSend("whatsapp")}
                  disabled={!reportData || sending === "whatsapp"}
                  done={sent.whatsapp}
                  badge={hasWatiConfigured ? "WATI" : "Web fallback"}
                  badgeColor="bg-emerald-500/30 text-emerald-100"
                />

                {/* SMS */}
                <ChannelButton
                  icon={sending === "sms" ? <Loader2 className="w-4 h-4 animate-spin" /> : sent.sms ? <CheckCircle className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                  label="Send via SMS"
                  sublabel={phoneTo || "No number set"}
                  color="bg-amber-500 hover:bg-amber-600 text-white"
                  onClick={() => askAndSend("sms")}
                  disabled={!reportData || sending === "sms"}
                  done={sent.sms}
                  badge="Twilio"
                  badgeColor="bg-amber-400/30 text-amber-100"
                />

                {/* Print & Editor — ghost style */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => window.print()}
                    disabled={!reportData}
                    className="flex items-center justify-center gap-2 h-10 rounded-xl border border-border bg-muted/40 hover:bg-muted text-sm font-medium transition-colors disabled:opacity-40"
                  >
                    <Printer className="w-4 h-4" /> Print
                  </button>
                  <button
                    onClick={() => navigate("/simplified")}
                    className="flex items-center justify-center gap-2 h-10 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-sm font-medium transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" /> Editor
                  </button>
                </div>

                {!hasWatiConfigured && (
                  <button onClick={() => navigate("/settings")} className="w-full text-xs text-center text-primary hover:underline pt-1 flex items-center justify-center gap-1">
                    Configure WATI in Settings <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Delivery Log */}
            {deliveryLogs.length > 0 && (
              <div className="bg-card rounded-2xl border shadow-sm overflow-hidden">
                <div className="px-5 pt-4 pb-3 border-b bg-muted/30">
                  <h2 className="text-sm font-semibold flex items-center gap-2"><Clock className="w-4 h-4 text-primary" /> Delivery History</h2>
                </div>
                <div className="p-3 space-y-1.5">
                  {deliveryLogs.map(log => (
                    <div key={log.id} className="flex items-center gap-2.5 text-xs px-3 py-2 rounded-xl bg-muted/40 hover:bg-muted/70 transition-colors">
                      <ChannelDot channel={log.channel} />
                      <span className="capitalize text-muted-foreground font-medium w-16 shrink-0">{log.channel}</span>
                      <span className="truncate flex-1 font-mono text-[11px]">{log.recipient}</span>
                      <span className={`flex items-center gap-1 font-semibold shrink-0 ${log.status === "sent" ? "text-emerald-600" : "text-red-500"}`}>
                        {log.status === "sent" ? <CheckCheck className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {log.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── RIGHT PANEL — Preview ── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold">Report Preview</span>
                {reportData && (
                  <Badge variant="outline" className="text-xs py-0 text-emerald-700 border-emerald-300 bg-emerald-50">
                    Live
                  </Badge>
                )}
              </div>
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Info className="w-3 h-3" />
                {hasWatiConfigured ? "WATI sends this as a PDF automatically" : "WhatsApp — attach the downloaded image"}
              </span>
            </div>

            <div className="rounded-2xl border bg-white shadow-sm">
              {reportData ? (
                <div ref={reportRef} className="p-4 lg:p-6">
                  <ReportView
                    clientName={reportData.clientName}
                    clientIdNumber={reportData.clientIdNumber}
                    policies={reportData.policies || []}
                    reportDate={format(new Date(), "dd MMMM yyyy")}
                  />
                </div>
              ) : (
                <div className="min-h-[500px] flex flex-col items-center justify-center gap-4 text-center p-12">
                  <div className="w-20 h-20 rounded-3xl bg-muted flex items-center justify-center">
                    <FileDown className="w-9 h-9 text-muted-foreground/40" />
                  </div>
                  <div>
                    <p className="font-semibold text-muted-foreground text-lg">No report selected</p>
                    <p className="text-sm text-muted-foreground/60 mt-1">Choose a client report from the panel on the left to preview it here</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground/50 mt-2">
                    <ArrowRight className="w-3 h-3 rotate-180" />
                    <span>Select a report to get started</span>
                  </div>
                </div>
              )}
            </div>
          </div>
          {/* ── COMPOSE PANEL ── */}
          <div className="space-y-4">
            <div className="bg-card rounded-2xl border shadow-sm overflow-hidden">
              <div className="px-5 pt-4 pb-3 border-b bg-muted/30">
                <h2 className="text-sm font-semibold flex items-center gap-2"><MessageSquare className="w-4 h-4 text-primary" /> Quick Compose</h2>
              </div>
              <div className="p-4 space-y-4">

                {/* Client selector */}
                <div className="relative">
                  <Label className="text-xs text-muted-foreground mb-1.5 block">Client</Label>
                  <button
                    onClick={() => setShowClientSearch(v => !v)}
                    className="w-full flex items-center justify-between px-3 py-2.5 border rounded-xl bg-background hover:border-primary/50 transition-colors text-sm"
                  >
                    <span className={selectedComposeClient ? "text-foreground font-medium" : "text-muted-foreground"}>
                      {selectedComposeClient ? `${selectedComposeClient.name} ${selectedComposeClient.surname}` : "Select client..."}
                    </span>
                    <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                  </button>
                  {showClientSearch && (
                    <div className="absolute top-full mt-1 w-full border border-border rounded-xl bg-card shadow-xl z-30">
                      <div className="p-2 border-b">
                        <Input className="h-8 text-sm" placeholder="Search..." value={searchClient} onChange={e => setSearchClient(e.target.value)} autoFocus />
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        {filteredComposeClients.slice(0, 8).map(c => (
                          <button key={c.id} onClick={() => { setSelectedComposeClientId(c.id); setShowClientSearch(false); setSearchClient(""); }}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted/60 border-b border-border/40 last:border-0">
                            <div className="font-medium">{c.name} {c.surname}</div>
                            <div className="text-xs text-muted-foreground">{c.phone}</div>
                          </button>
                        ))}
                        {filteredComposeClients.length === 0 && <div className="text-center py-4 text-sm text-muted-foreground">No clients found</div>}
                      </div>
                    </div>
                  )}
                </div>

                {/* Channel tabs */}
                <div className="grid grid-cols-4 gap-1.5">
                  {COMPOSE_CHANNELS.map(ch => (
                    <button key={ch.id} onClick={() => setComposeChannel(ch.id)}
                      className={`py-2 rounded-lg border text-xs font-semibold transition-all ${composeChannel === ch.id ? ch.tabActive : "bg-background border-border text-muted-foreground hover:bg-muted/50"}`}>
                      {ch.id}
                    </button>
                  ))}
                </div>

                {/* Template selector */}
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Template</Label>
                  <Select onValueChange={fillTemplate}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Choose template..." /></SelectTrigger>
                    <SelectContent>
                      {channelTemplates.length === 0
                        ? <SelectItem value="none" disabled>No templates for {composeChannel}</SelectItem>
                        : channelTemplates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)
                      }
                    </SelectContent>
                  </Select>
                </div>

                {/* Email subject */}
                {composeChannel === "Email" && (
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Subject</Label>
                    <Input value={composeSubject} onChange={e => setComposeSubject(e.target.value)} placeholder="Email subject..." className="h-9 text-sm" />
                  </div>
                )}

                {/* Message */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">Message</Label>
                    {composeChannel === "SMS" && (
                      <span className={`text-xs ${composeBody.length > 160 ? "text-red-500 font-semibold" : "text-muted-foreground"}`}>{composeBody.length}/160</span>
                    )}
                  </div>
                  <Textarea
                    value={composeBody}
                    onChange={e => setComposeBody(e.target.value)}
                    rows={5}
                    placeholder={
                      composeChannel === "Call" ? "Call notes and agreed actions..." :
                      composeChannel === "SMS" ? "SMS message (max 160 chars)..." :
                      "Type your message..."
                    }
                    className="resize-none text-sm"
                  />
                </div>

                {/* Attachment */}
                {composeAttachment && (
                  <div className="flex items-center gap-2 bg-muted/40 rounded-xl px-3 py-2 text-xs">
                    <Paperclip className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="flex-1 truncate">{composeAttachment.name}</span>
                    <button onClick={() => setComposeAttachment(null)}><XIcon className="w-3.5 h-3.5 text-muted-foreground hover:text-red-500" /></button>
                  </div>
                )}

                {/* Send button */}
                <button
                  onClick={handleComposeSend}
                  disabled={!selectedComposeClient || !composeBody.trim() || composeSending}
                  className={`w-full flex items-center justify-center gap-2 h-11 rounded-xl text-white font-semibold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed
                    ${composeChannel === "WhatsApp" ? "bg-emerald-500 hover:bg-emerald-600" :
                      composeChannel === "SMS" ? "bg-blue-500 hover:bg-blue-600" :
                      composeChannel === "Email" ? "bg-slate-800 hover:bg-slate-900" :
                      "bg-slate-600 hover:bg-slate-700"}`}
                >
                  {composeSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {composeSending ? "Sending..." : composeChannel === "Call" ? "Log Call" : `Send ${composeChannel}`}
                </button>
              </div>
            </div>

            {/* Recent comms */}
            {composeCommLogs.length > 0 && (
              <div className="bg-card rounded-2xl border shadow-sm overflow-hidden">
                <div className="px-5 pt-4 pb-3 border-b bg-muted/30">
                  <h2 className="text-sm font-semibold flex items-center gap-2"><Clock className="w-4 h-4 text-primary" /> Recent Comms</h2>
                </div>
                <div className="p-3 space-y-2 max-h-64 overflow-y-auto">
                  {composeCommLogs.map(l => (
                    <div key={l.id} className="flex gap-2.5 p-2.5 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors">
                      <ChannelDot channel={l.channel} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-xs font-semibold">{l.channel}</span>
                          <span className="text-[10px] text-muted-foreground shrink-0">{l.created_date ? format(parseISO(l.created_date), "dd MMM HH:mm") : "—"}</span>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">{l.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Confirm Dialog */}

      <Dialog open={!!confirmDialog} onOpenChange={() => setConfirmDialog(null)}>
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              {confirmDialog?.icon}
              Confirm {confirmDialog?.label}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Confirm or update the {confirmDialog?.label?.toLowerCase()} before sending.</p>
          <div className="space-y-1.5">
            <Label className="text-xs">{confirmDialog?.label}</Label>
            <Input
              value={confirmValue}
              onChange={e => setConfirmValue(e.target.value)}
              placeholder={confirmDialog?.placeholder}
              className="font-mono"
              autoFocus
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDialog(null)}>Cancel</Button>
            <Button onClick={handleConfirmSend} disabled={!confirmValue.trim()} className="gap-2">
              <Send className="w-4 h-4" /> Send Now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ChannelButton({ icon, label, sublabel, color, onClick, disabled, done, badge, badgeColor }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${done ? "opacity-80" : ""} ${color}`}
    >
      <span className="shrink-0">{icon}</span>
      <span className="flex-1 text-left">
        <span className="block font-semibold leading-tight">{label}</span>
        <span className="block text-[11px] opacity-70 truncate font-normal">{sublabel}</span>
      </span>
      {done && <CheckCircle className="w-4 h-4 opacity-80 shrink-0" />}
      {badge && !done && (
        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${badgeColor}`}>{badge}</span>
      )}
    </button>
  );
}

function ChannelDot({ channel }) {
  const colors = { email: "bg-blue-500", whatsapp: "bg-emerald-500", sms: "bg-amber-500" };
  return <span className={`w-2 h-2 rounded-full shrink-0 ${colors[channel] || "bg-slate-400"}`} />;
}