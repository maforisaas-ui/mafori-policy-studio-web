import React, { useState, useEffect, useRef } from "react";
import { logAudit } from "@/lib/audit";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Save, RotateCcw, FileDown, Send, Plus, Loader2, Shield, ExternalLink,
  Printer, Image, Share2, Pencil, Eye, Lock, Unlock, FileText,
  Mail, MessageSquare, Phone
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import ReportView from "@/components/report/ReportView";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { format } from "date-fns";

const PROVIDERS = ["Old Mutual","Liberty Group Limited","Momentum","Discovery Life","Professional Provident Society","ABSA Life","Nedbank Insurance","Bidvest Life","First National Bank","Sanlam Collective Investments","STANLIB","Allan Gray","Assupol"];

export default function SimplifiedReport() {
  const navigate = useNavigate();
  const reportRef = useRef(null);
  const queryClient = useQueryClient();

  const [clientName, setClientName] = useState("");
  const [clientIdNumber, setClientIdNumber] = useState("");
  const [policies, setPolicies] = useState([]);
  const [showPolicyForm, setShowPolicyForm] = useState(false);
  const [editIdx, setEditIdx] = useState(null);
  const [policyForm, setPolicyForm] = useState({ product_provider: "", product_type: "", status: "Active", details: "", premium: "", benefit: "", policy_number: "", beneficiary: "" });
  const [isGenerating, setIsGenerating] = useState(false);
  const [loaStatus, setLoaStatus] = useState(null);
  const [inlineEdit, setInlineEdit] = useState(false);
  const [isLocked, setIsLocked] = useState(true); // LOCKED by default
  const [currentUser, setCurrentUser] = useState(null);
  const [brokerName, setBrokerName] = useState("");
  const [managerName, setManagerName] = useState("");
  const [beneficiarySummary, setBeneficiarySummary] = useState("");

  const [hasData, setHasData] = useState(false);

  useEffect(() => {
    const stored = sessionStorage.getItem("importedReport");
    if (stored) {
      try {
        const data = JSON.parse(stored);
        const idNumber = data.client_id_number || "";
        setClientIdNumber(idNumber);
        setPolicies(data.policies || []);
        setHasData(true);

        // Always try to fetch the latest client name from the database
        if (idNumber) {
          base44.entities.Client.filter({ id_number: idNumber }).then(results => {
            if (results.length > 0) {
              const c = results[0];
              const fullName = [c.name, c.surname].filter(Boolean).join(" ");
              setClientName(fullName || data.client_name || "");
            } else {
              setClientName(data.client_name || "");
            }
          }).catch(() => setClientName(data.client_name || ""));
          checkLOA(idNumber);
        } else {
          setClientName(data.client_name || "");
        }
      } catch {
        sessionStorage.removeItem("importedReport");
      }
    }
    // Get current user for signature
    base44.auth.me().then(u => {
      setCurrentUser(u);
      setBrokerName(u?.full_name || u?.email || "");
    }).catch(() => {});
  }, []);

  const checkLOA = async (idNumber) => {
    try {
      const allClients = await base44.entities.Client.list();
      const client = allClients.find(c => c.id_number === idNumber);
      if (client) {
        const loas = await base44.entities.ClientAuthorisation.list();
        const clientLoas = loas.filter(l => l.client_id === client.id);
        const signed = clientLoas.find(l => l.loa_signed_at);
        setLoaStatus(signed ? "signed" : "pending");
      } else {
        setLoaStatus("none");
      }
    } catch {
      setLoaStatus("none");
    }
  };

  const toggleLock = () => {
    const next = !isLocked;
    setIsLocked(next);
    if (next) {
      setInlineEdit(false);
      toast.info("Document locked — read only");
    } else {
      toast.success("Document unlocked — editing enabled");
    }
  };

  const resetForm = () => setPolicyForm({ product_provider: "", product_type: "", status: "Active", details: "", premium: "", benefit: "", policy_number: "", beneficiary: "" });

  const handleEditPolicy = (idx) => {
    if (isLocked) return;
    setEditIdx(idx);
    setPolicyForm({ ...policies[idx] });
    setShowPolicyForm(true);
  };

  const handleDeletePolicy = (idx) => {
    if (isLocked) return;
    setPolicies(prev => prev.filter((_, i) => i !== idx));
  };

  const handlePolicySave = (e) => {
    e.preventDefault();
    if (editIdx !== null) {
      setPolicies(prev => prev.map((p, i) => i === editIdx ? policyForm : p));
    } else {
      setPolicies(prev => [...prev, policyForm]);
    }
    setShowPolicyForm(false);
    setEditIdx(null);
    resetForm();
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      let clientId = null;
      if (clientIdNumber) {
        const existing = await base44.entities.Client.filter({ id_number: clientIdNumber });
        if (existing.length > 0) {
          clientId = existing[0].id;
        } else {
          const parts = clientName.trim().split(" ");
          const newClient = await base44.entities.Client.create({
            name: parts[0] || clientName,
            surname: parts.slice(1).join(" ") || "",
            id_number: clientIdNumber,
          });
          clientId = newClient.id;
        }
      }
      if (clientId) {
        const existingPolicies = await base44.entities.Policy.filter({ client_id: clientId });
        for (const ep of existingPolicies) await base44.entities.Policy.delete(ep.id);
        if (policies.length > 0) await base44.entities.Policy.bulkCreate(policies.map(p => ({ ...p, client_id: clientId })));
      }
      await base44.entities.Report.create({
        client_id: clientId,
        client_name: clientName,
        client_id_number: clientIdNumber,
        policies_snapshot: JSON.stringify(policies),
        status: "Complete",
        report_date: new Date().toISOString().split("T")[0],
        source: "Manual",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      logAudit("UPDATE_RECORD", "Report", `Saved report for ${clientName} (${clientIdNumber}) with ${policies.length} policies`);
      toast.success("Report saved successfully");
    },
  });

  const captureCanvas = () =>
    html2canvas(reportRef.current, {
      scale: 6,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false,
      imageTimeout: 30000,
      letterRendering: true,
    });

  const generatePDF = async () => {
    if (!reportRef.current) return;
    setIsGenerating(true);
    const canvas = await captureCanvas();
    const imgData = canvas.toDataURL("image/png", 1.0);
    const pdf = new jsPDF("portrait", "mm", "a4");
    const pageW = 210; const pageH = 297;
    const imgW = pageW - 10;
    const imgH = imgW * (canvas.height / canvas.width);
    if (imgH <= pageH - 10) {
      pdf.addImage(imgData, "PNG", 5, 5, imgW, imgH, undefined, "NONE");
    } else {
      let yOffset = 0;
      const pageContentH = pageH - 10;
      while (yOffset < imgH) {
        if (yOffset > 0) pdf.addPage();
        pdf.addImage(imgData, "PNG", 5, 5 - yOffset, imgW, imgH, undefined, "NONE");
        yOffset += pageContentH;
      }
    }
    pdf.save(`Mafori_Report_${clientName.replace(/\s+/g, "_")}.pdf`);
    setIsGenerating(false);
    logAudit("EXPORT_PDF", "Report", `Exported PDF report for ${clientName} (${clientIdNumber})`);
    toast.success("PDF exported");
  };

  const exportWord = async () => {
    setIsGenerating(true);
    try {
      const reportDate = format(new Date(), "dd MMMM yyyy");
      const preparedBy = currentUser?.full_name || currentUser?.email || "Mafori Broker";
      const activePolicies = policies.filter(p => p.status === "Active");
      const inactivePolicies = policies.filter(p => p.status === "Inactive");

      const tableRows = policies.map(p => `
        <tr>
          <td style="border:1px solid #ccc;padding:6px 10px;font-weight:600">${p.product_provider || ""}</td>
          <td style="border:1px solid #ccc;padding:6px 10px;color:#d4500a">${p.product_type || ""}</td>
          <td style="border:1px solid #ccc;padding:6px 10px;font-family:monospace">${p.policy_number || "—"}</td>
          <td style="border:1px solid #ccc;padding:6px 10px;font-weight:700;color:${p.status === "Active" ? "#059669" : "#999"}">${p.status || ""}</td>
          <td style="border:1px solid #ccc;padding:6px 10px">${p.details || "—"}</td>
          <td style="border:1px solid #ccc;padding:6px 10px">${p.premium || "—"}</td>
          <td style="border:1px solid #ccc;padding:6px 10px">${p.benefit || "—"}</td>
        </tr>`).join("");

      const html = `
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head><meta charset='utf-8'><title>Mafori Report</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #1a1a1a; margin: 20mm; }
  h1 { font-family: Georgia, serif; font-size: 18pt; font-weight: 700; color: #1a1a1a; }
  h2 { font-family: Georgia, serif; font-size: 13pt; letter-spacing: 2pt; text-align: center; margin: 12pt 0; }
  table { border-collapse: collapse; width: 100%; font-size: 9pt; }
  th { background: #1a1a1a; color: white; padding: 7px 10px; text-align: left; font-size: 8pt; }
  .label { font-size: 8pt; color: #999; text-transform: uppercase; letter-spacing: 1pt; }
  .info-row { display: flex; gap: 40pt; margin: 10pt 0 20pt; }
  .divider { border-top: 2px solid #f59e0b; margin: 8pt 0; }
  .footer { background: #1a1a1a; color: white; padding: 8pt 14pt; font-size: 9pt; margin-top: 20pt; display: flex; justify-content: space-between; }
  .sig-block { margin-top: 30pt; border-top: 1px solid #ccc; padding-top: 12pt; font-size: 10pt; }
</style>
</head>
<body>
<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12pt">
  <div>
    <div style="font-size:20pt;font-family:Georgia,serif;font-weight:700;letter-spacing:4pt">MAFORI</div>
    <div style="font-size:9pt;letter-spacing:2pt;color:#888">INSURANCE BROKERS</div>
  </div>
  <div style="text-align:right;font-size:9pt;color:#777;line-height:1.8">
    <div>www.maforigroup.co.za</div>
    <div>+27 86 1 (MAFORI) 62 3674</div>
    <div>Agri-Hub Office Park, 477 Witherite Street, Die Wilgers, Pretoria, 0184</div>
  </div>
</div>
<div class="divider"></div>
<h2>CONSOLIDATED CLIENT PORTFOLIO — SUMMARY</h2>
<table style="margin-bottom:16pt;border:none">
  <tr>
    <td style="border:none;padding:4pt 16pt 4pt 0">
      <div class="label">CLIENT NAME</div>
      <div style="font-weight:700;font-size:12pt">${clientName}</div>
    </td>
    <td style="border:none;padding:4pt 16pt 4pt 0">
      <div class="label">ID NUMBER</div>
      <div style="font-weight:700;font-size:12pt;font-family:monospace">${clientIdNumber}</div>
    </td>
    <td style="border:none;padding:4pt 0">
      <div class="label">DATE</div>
      <div style="font-weight:700;font-size:12pt">${reportDate}</div>
    </td>
  </tr>
</table>
<table>
  <thead>
    <tr>
      <th>Product Provider</th><th>Product Type</th><th>Policy No.</th>
      <th>Status</th><th>Details / Packages</th><th>Premium</th><th>Benefit</th>
    </tr>
  </thead>
  <tbody>${tableRows}</tbody>
</table>
<div style="margin-top:14pt;font-size:10pt">
  <strong>Total Policies:</strong> ${policies.length} &nbsp;&nbsp;
  <strong style="color:#059669">Active:</strong> ${activePolicies.length} &nbsp;&nbsp;
  <strong style="color:#999">Inactive:</strong> ${inactivePolicies.length}
</div>

<div class="sig-block">
  <p><strong>Prepared by:</strong> ${brokerName}</p>
  <p><strong>Authorising Manager:</strong> ${managerName}</p>
  <p><strong>Date:</strong> ${reportDate}</p>
  <br/>
  <div style="display:flex;gap:60pt;margin-top:20pt">
    <div>
      <div style="border-bottom:1px solid #333;width:200pt;margin-bottom:4pt"></div>
      <div style="font-size:9pt;color:#555">Broker Signature</div>
    </div>
    <div>
      <div style="border-bottom:1px solid #333;width:200pt;margin-bottom:4pt"></div>
      <div style="font-size:9pt;color:#555">Client Signature</div>
    </div>
  </div>
</div>

<div style="margin-top:20pt;text-align:center;font-style:italic;font-size:9pt;color:#999">
  Defending those excluded by finance &amp; banking industries
</div>
<table style="margin-top:8pt;border:none;background:#1a1a1a;color:white;padding:8pt 14pt;width:100%">
  <tr>
    <td style="border:none;color:white;font-size:9pt">Reg no: 2020/856570/07</td>
    <td style="border:none;text-align:right;color:white;font-size:9pt;font-weight:700">Director: P.M. Mphahlele</td>
  </tr>
</table>
</body>
</html>`;

      const blob = new Blob(["\ufeff", html], { type: "application/msword" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Mafori_Report_${clientName.replace(/\s+/g, "_")}.doc`;
      a.click();
      URL.revokeObjectURL(url);
      logAudit("EXPORT_PDF", "Report", `Exported Word document for ${clientName} (${clientIdNumber})`);
      toast.success("Word document exported");
    } catch (err) {
      toast.error("Export failed: " + err.message);
    }
    setIsGenerating(false);
  };

  const saveAsImage = async () => {
    if (!reportRef.current) return;
    setIsGenerating(true);
    const canvas = await captureCanvas();
    const link = document.createElement("a");
    link.download = `Mafori_Report_${clientName.replace(/\s+/g, "_")}.png`;
    link.href = canvas.toDataURL("image/png", 1.0);
    link.click();
    setIsGenerating(false);
    logAudit("EXPORT_PDF", "Report", `Exported image of report for ${clientName} (${clientIdNumber})`);
    toast.success("Image saved");
  };

  const handleReset = () => {
    setClientName("");
    setClientIdNumber("");
    setPolicies([]);
    setLoaStatus(null);
    sessionStorage.removeItem("importedReport");
  };

  const handlePrint = () => {
    if (!reportRef.current) return;
    logAudit("PRINT_REPORT", "Report", `Printed report for ${clientName} (${clientIdNumber})`);
    const printWindow = window.open("", "_blank", "width=900,height=700");
    const reportHTML = reportRef.current.innerHTML;
    printWindow.document.write(`<!DOCTYPE html><html>
      <head>
        <title>Mafori Report — ${clientName}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>* { margin:0;padding:0;box-sizing:border-box; } body { background:white;font-family:'Inter',sans-serif; } @page { size:A4 portrait;margin:10mm; } img { max-width:100%; }</style>
      </head>
      <body>${reportHTML}</body>
    </html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 1500);
  };

  const [showShareDialog, setShowShareDialog] = useState(false);
  const [sharingPdf, setSharingPdf] = useState(false);

  const buildPdfBlob = async () => {
    const canvas = await captureCanvas();
    const imgData = canvas.toDataURL("image/png", 1.0);
    const pdf = new jsPDF("portrait", "mm", "a4");
    const pageW = 210; const pageH = 297;
    const imgW = pageW - 10;
    const imgH = imgW * (canvas.height / canvas.width);
    if (imgH <= pageH - 10) {
      pdf.addImage(imgData, "PNG", 5, 5, imgW, imgH, undefined, "NONE");
    } else {
      let yOffset = 0;
      while (yOffset < imgH) {
        if (yOffset > 0) pdf.addPage();
        pdf.addImage(imgData, "PNG", 5, 5 - yOffset, imgW, imgH, undefined, "NONE");
        yOffset += pageH - 10;
      }
    }
    return pdf;
  };

  const shareViaPdfDownloadThen = async (action) => {
    setSharingPdf(true);
    const pdf = await buildPdfBlob();
    const fileName = `Mafori_Report_${clientName.replace(/\s+/g, "_")}.pdf`;
    const pdfDataUri = pdf.output("datauristring");
    const summaryText = `Mafori Insurance Brokers\nClient Portfolio: ${clientName}\nID: ${clientIdNumber}\nPolicies: ${policies.filter(p => p.status === "Active").length} active of ${policies.length}\n\nwww.maforigroup.co.za | +27861623674`;

    if (action === "email") {
      // Download PDF then open email client
      pdf.save(fileName);
      const subject = encodeURIComponent(`Consolidated Policy Portfolio — ${clientName} | Mafori Insurance Brokers`);
      const body = encodeURIComponent(`Dear ${clientName},\n\nPlease find your consolidated insurance policy portfolio attached.\n\nKind regards,\nMafori Insurance Brokers\n+27 86 1 (MAFORI) 62 3674\nwww.maforigroup.co.za`);
      window.open(`mailto:?subject=${subject}&body=${body}`, "_blank");
      toast.success("PDF downloaded — attach it to the email that just opened");
    } else if (action === "whatsapp") {
      pdf.save(fileName);
      const msg = encodeURIComponent(`*MAFORI INSURANCE BROKERS*\n_Consolidated Client Portfolio_\n\n*Client:* ${clientName}\n*ID:* ${clientIdNumber}\n*Policies:* ${policies.filter(p => p.status === "Active").length} active of ${policies.length}\n\n📎 PDF report attached.\n\nwww.maforigroup.co.za | +27861623674`);
      window.open(`https://wa.me/?text=${msg}`, "_blank");
      toast.success("PDF downloaded — attach it in WhatsApp");
    } else if (action === "sms") {
      pdf.save(fileName);
      const msg = encodeURIComponent(`Mafori Insurance: ${clientName} — your policy portfolio PDF is ready. ${policies.filter(p=>p.status==="Active").length}/${policies.length} active policies. Contact: +27861623674`);
      window.open(`sms:?body=${msg}`, "_blank");
      toast.success("PDF downloaded — attach it in your SMS app");
    } else if (action === "native") {
      // Try native share with file, fall back to text
      if (navigator.share && navigator.canShare) {
        try {
          const pdfBlob = pdf.output("blob");
          const file = new File([pdfBlob], fileName, { type: "application/pdf" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ title: `Mafori Report — ${clientName}`, files: [file] });
            setSharingPdf(false);
            setShowShareDialog(false);
            return;
          }
        } catch {}
        try {
          await navigator.share({ title: `Mafori Report — ${clientName}`, text: summaryText });
          setSharingPdf(false);
          setShowShareDialog(false);
          return;
        } catch {}
      }
      // Final fallback: download PDF
      pdf.save(fileName);
      toast.success("PDF downloaded");
    }
    setSharingPdf(false);
    setShowShareDialog(false);
  };

  const handleShare = () => setShowShareDialog(true);

  const handleInlineFieldChange = (field, value) => {
    if (field === "clientName") setClientName(value);
    else if (field === "clientIdNumber") setClientIdNumber(value);
    else if (field === "beneficiarySummary") setBeneficiarySummary(value);
    else {
      const match = field.match(/^policy_(\d+)_(.+)$/);
      if (match) {
        const idx = parseInt(match[1]);
        const key = match[2];
        setPolicies(prev => prev.map((p, i) => i === idx ? { ...p, [key]: value } : p));
      }
    }
  };

  const reportDate = format(new Date(), "dd MMMM yyyy");
  const preparedBy = brokerName;

  if (!hasData && !clientName) {
    return (
      <div className="p-6 lg:p-8 flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto">
            <FileText className="w-8 h-8 text-muted-foreground" />
          </div>
          <h2 className="text-lg font-heading font-bold">No Report Loaded</h2>
          <p className="text-sm text-muted-foreground">Use the bookmarklet on an Astute report page to capture and load a client's data here.</p>
          <Button onClick={() => navigate("/import")} className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold">
            Go to Import Page →
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 space-y-4 max-w-5xl">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl lg:text-3xl font-heading font-bold">Simplified Report</h1>

        </div>
        {/* LOCK / UNLOCK TOGGLE */}
        <button
          onClick={toggleLock}
          className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all border-2 ${
            isLocked
              ? "border-slate-300 bg-slate-100 text-slate-600 hover:border-primary hover:bg-primary/5 hover:text-primary"
              : "border-emerald-400 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          }`}
        >
          {isLocked
            ? <><Lock className="w-4 h-4" /> <span>Locked — Read Only</span> <Badge variant="outline" className="text-xs ml-1 border-slate-300 text-slate-500">Click to Edit</Badge></>
            : <><Unlock className="w-4 h-4" /> <span>Edit Mode</span> <Badge className="bg-emerald-600 text-white text-xs ml-1">Active</Badge></>
          }
        </button>
      </div>

      {/* Mode banner */}
      {isLocked ? (
        <div className="flex items-center gap-2 text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-slate-500 no-print">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span><strong>🔒 Locked Mode – Read Only.</strong> PDF, Print and Send still work. Click the toggle above to enable editing.</span>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2.5 text-emerald-700 no-print">
          <Unlock className="w-3.5 h-3.5 shrink-0" />
          <span><strong>✏️ Edit Mode – Changes Allowed.</strong> All fields are enabled. Lock the document when done.</span>
        </div>
      )}

      {/* LOA Auth Banner */}
      {loaStatus !== "signed" && (
        <div className="border border-accent/40 bg-accent/5 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-accent mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold text-sm">Client Authorisation Required</p>
              <p className="text-xs text-muted-foreground mt-0.5">Before printing or sending any report, this client must sign a Letter of Authorisation (LOA).</p>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold gap-1.5" onClick={() => navigate("/loa")}>
              <Shield className="w-3.5 h-3.5" /> Sign LOA Now
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => navigate("/loa")}>
              <ExternalLink className="w-3.5 h-3.5" /> View All LOAs
            </Button>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 p-3 bg-card border border-border rounded-lg no-print">
        {/* Always visible */}
        <Button size="sm" variant="outline" className="gap-1.5" onClick={handlePrint}>
          <Printer className="w-3.5 h-3.5" /> Print
        </Button>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={generatePDF} disabled={isGenerating}>
          {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />} Export PDF
        </Button>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={exportWord} disabled={isGenerating}>
          <FileText className="w-3.5 h-3.5" /> Export Word
        </Button>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={saveAsImage} disabled={isGenerating}>
          <Image className="w-3.5 h-3.5" /> Save as Image
        </Button>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => {
          logAudit("SEND_REPORT", "Report", `Initiated send of report for ${clientName} (${clientIdNumber})`);
          sessionStorage.setItem("sendReport", JSON.stringify({ clientName, clientIdNumber, policies }));
          navigate("/send");
        }}>
          <Send className="w-3.5 h-3.5" /> Send
        </Button>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={handleShare}>
          <Share2 className="w-3.5 h-3.5" /> Share
        </Button>

        <Button size="sm" className="bg-foreground text-background hover:bg-foreground/90 gap-1.5" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
          {saveMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Save
        </Button>

        <div className="w-px h-5 bg-border mx-1" />

        {/* Edit in Report — always visible */}
        <Button
          size="sm"
          variant={inlineEdit ? "default" : "outline"}
          className={`gap-1.5 ${inlineEdit ? "bg-primary text-white" : ""}`}
          onClick={() => {
            if (!inlineEdit && isLocked) setIsLocked(false);
            setInlineEdit(v => !v);
          }}
        >
          {inlineEdit ? <><Eye className="w-3.5 h-3.5" /> View Mode</> : <><Pencil className="w-3.5 h-3.5" /> Edit in Report</>}
        </Button>

        {/* Edit-only actions */}
        {!isLocked && (
          <>
            <Button size="sm" className="bg-foreground text-background hover:bg-foreground/90 gap-1.5" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Save
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={handleReset}>
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </Button>
          </>
        )}
      </div>

      {inlineEdit && !isLocked && (
        <div className="flex items-center gap-2 text-xs text-primary bg-primary/5 border border-primary/20 rounded-lg px-3 py-2 no-print">
          <Pencil className="w-3.5 h-3.5" />
          <span>Click any underlined field in the report below to edit it directly.</span>
        </div>
      )}

      {/* Edit Fields — only in unlock mode */}
      {!isLocked && (
        <Card className="p-4 space-y-3 no-print">
          <p className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">Edit Report Data</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Client Name</Label>
              <Input value={clientName} onChange={e => setClientName(e.target.value)} placeholder="Enter client name" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">ID Number</Label>
              <Input value={clientIdNumber} onChange={e => setClientIdNumber(e.target.value)} placeholder="Enter ID number" className="font-mono" />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Policies ({policies.length})</p>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { setEditIdx(null); resetForm(); setShowPolicyForm(true); }}>
              <Plus className="w-3.5 h-3.5" /> Add Policy
            </Button>
          </div>
          {policies.length > 0 && (
            <div className="rounded-lg overflow-hidden border">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-foreground text-background">
                    <th className="text-left p-2.5 font-semibold">Provider</th>
                    <th className="text-left p-2.5 font-semibold">Type</th>
                    <th className="text-left p-2.5 font-semibold">Status</th>
                    <th className="text-left p-2.5 font-semibold">Packages</th>
                    <th className="text-left p-2.5 font-semibold">Beneficiary</th>
                    <th className="text-left p-2.5 font-semibold">Premium</th>
                    <th className="text-left p-2.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {policies.map((p, i) => (
                    <tr key={i} className="border-t border-border/50">
                      <td className="p-2.5">{p.product_provider}</td>
                      <td className="p-2.5">{p.product_type}</td>
                      <td className="p-2.5">
                        <span className={`font-semibold text-xs ${p.status === "Active" ? "text-emerald-600" : "text-muted-foreground"}`}>{p.status}</span>
                      </td>
                      <td className="p-2.5 max-w-[200px] truncate">{p.details || "—"}</td>
                      <td className="p-2.5">{p.beneficiary || "—"}</td>
                      <td className="p-2.5">{p.premium || "—"}</td>
                      <td className="p-2.5">
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => handleEditPolicy(i)}>✏️</Button>
                          <Button variant="ghost" size="icon" className="h-5 w-5 text-destructive" onClick={() => handleDeletePolicy(i)}>🗑️</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Report Preview */}
      <div className={isLocked && !inlineEdit ? "opacity-95 pointer-events-none select-none" : ""}>
        <div ref={reportRef}>
          <ReportView
            clientName={clientName}
            clientIdNumber={clientIdNumber}
            policies={policies}
            reportDate={reportDate}
            editable={inlineEdit}
            onFieldChange={handleInlineFieldChange}
            preparedBy={preparedBy}
            brokerName={brokerName}
            managerName={managerName}
            beneficiarySummary={beneficiarySummary}
          />
        </div>
      </div>

      {/* Share Dialog */}
      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading">Share Report as PDF</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground mb-2">The PDF will be downloaded automatically. Then attach it when the app opens.</p>
          {sharingPdf ? (
            <div className="flex items-center justify-center py-8 gap-3 text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Generating PDF…</span>
            </div>
          ) : (
            <div className="space-y-2">
              <Button className="w-full justify-start gap-3" variant="outline" onClick={() => shareViaPdfDownloadThen("email")}>
                <Mail className="w-4 h-4 text-blue-500" /> Share via Email
              </Button>
              <Button className="w-full justify-start gap-3" variant="outline" onClick={() => shareViaPdfDownloadThen("whatsapp")}>
                <MessageSquare className="w-4 h-4 text-emerald-500" /> Share via WhatsApp
              </Button>
              <Button className="w-full justify-start gap-3" variant="outline" onClick={() => shareViaPdfDownloadThen("sms")}>
                <Phone className="w-4 h-4 text-amber-500" /> Share via SMS
              </Button>
              <Button className="w-full justify-start gap-3" variant="outline" onClick={() => shareViaPdfDownloadThen("native")}>
                <Share2 className="w-4 h-4 text-primary" /> Share to Other Apps
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Policy Form Modal */}
      <Dialog open={showPolicyForm} onOpenChange={() => { setShowPolicyForm(false); setEditIdx(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading">{editIdx !== null ? "Edit Policy" : "Add Policy"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePolicySave} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Provider</Label>
              <Select value={policyForm.product_provider} onValueChange={v => setPolicyForm({...policyForm, product_provider: v})}>
                <SelectTrigger><SelectValue placeholder="Select provider" /></SelectTrigger>
                <SelectContent>
                  {PROVIDERS.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Product Type</Label>
                <Input value={policyForm.product_type} onChange={e => setPolicyForm({...policyForm, product_type: e.target.value})} />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={policyForm.status} onValueChange={v => setPolicyForm({...policyForm, status: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Policy Number</Label>
                <Input value={policyForm.policy_number} onChange={e => setPolicyForm({...policyForm, policy_number: e.target.value})} />
              </div>
              <div className="space-y-1.5">
                <Label>Premium</Label>
                <Input value={policyForm.premium} onChange={e => setPolicyForm({...policyForm, premium: e.target.value})} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Details / Packages</Label>
              <Textarea value={policyForm.details} onChange={e => setPolicyForm({...policyForm, details: e.target.value})} rows={2} />
            </div>
            <div className="space-y-1.5">
              <Label>Beneficiary</Label>
              <Input value={policyForm.beneficiary || ""} onChange={e => setPolicyForm({...policyForm, beneficiary: e.target.value})} placeholder="e.g. Jane Doe" />
            </div>
            <div className="space-y-1.5">
              <Label>Benefit</Label>
              <Textarea value={policyForm.benefit} onChange={e => setPolicyForm({...policyForm, benefit: e.target.value})} rows={2} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setShowPolicyForm(false); setEditIdx(null); }}>Cancel</Button>
              <Button type="submit">{editIdx !== null ? "Update" : "Add"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}