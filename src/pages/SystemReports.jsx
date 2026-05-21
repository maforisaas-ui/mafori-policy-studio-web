import React, { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import {
  FileDown, Download, Loader2, Calendar, Eye, BarChart2, FileText
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line
} from "recharts";
import {
  format, subMonths, subQuarters, subYears,
  startOfWeek, startOfMonth, startOfQuarter, startOfYear, isAfter
} from "date-fns";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))"];

const PERIODS = [
  { value: "weekly", label: "This Week" },
  { value: "monthly", label: "Last 6 Months" },
  { value: "quarterly", label: "Last 4 Quarters" },
  { value: "yearly", label: "Last 3 Years" },
];

export default function SystemReports() {
  const previewRef = useRef(null);
  const [period, setPeriod] = useState("monthly");
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [brokerName, setBrokerName] = useState("");
  const [managerName, setManagerName] = useState("");

  useEffect(() => {
    base44.auth.me().then(u => {
      setCurrentUser(u);
      setBrokerName(u?.full_name || u?.email || "");
    }).catch(() => {});
  }, []);

  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: () => base44.entities.Client.list() });
  const { data: policies = [] } = useQuery({ queryKey: ["policies"], queryFn: () => base44.entities.Policy.list() });
  const { data: reports = [] } = useQuery({ queryKey: ["reports"], queryFn: () => base44.entities.Report.list("-created_date") });

  const activePolicies = policies.filter(p => p.status === "Active").length;
  const inactivePolicies = policies.filter(p => p.status === "Inactive").length;
  const now = new Date();

  const periodStart = {
    weekly: startOfWeek(now),
    monthly: startOfMonth(now),
    quarterly: startOfQuarter(now),
    yearly: startOfYear(now),
  }[period];

  const reportsInPeriod = reports.filter(r => r.created_date && isAfter(new Date(r.created_date), periodStart));

  const chartData = (() => {
    if (period === "weekly") {
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now);
        d.setDate(d.getDate() - (6 - i));
        const label = format(d, "EEE");
        const count = reports.filter(r => r.created_date && new Date(r.created_date).toDateString() === d.toDateString()).length;
        return { label, reports: count };
      });
    }
    if (period === "monthly") {
      return Array.from({ length: 6 }, (_, i) => {
        const month = subMonths(now, 5 - i);
        const label = format(month, "MMM");
        const count = reports.filter(r => {
          if (!r.created_date) return false;
          const d = new Date(r.created_date);
          return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
        }).length;
        return { label, reports: count };
      });
    }
    if (period === "quarterly") {
      return Array.from({ length: 4 }, (_, i) => {
        const q = subQuarters(now, 3 - i);
        const qStart = startOfQuarter(q);
        const qEnd = new Date(qStart);
        qEnd.setMonth(qEnd.getMonth() + 3);
        const label = `Q${Math.floor(qStart.getMonth() / 3) + 1} ${format(qStart, "yy")}`;
        const count = reports.filter(r => r.created_date && new Date(r.created_date) >= qStart && new Date(r.created_date) < qEnd).length;
        return { label, reports: count };
      });
    }
    if (period === "yearly") {
      return Array.from({ length: 3 }, (_, i) => {
        const yr = subYears(now, 2 - i);
        const label = format(yr, "yyyy");
        const count = reports.filter(r => r.created_date && new Date(r.created_date).getFullYear() === yr.getFullYear()).length;
        return { label, reports: count };
      });
    }
    return [];
  })();

  const providerMap = {};
  policies.forEach(p => {
    if (p.product_provider) providerMap[p.product_provider] = (providerMap[p.product_provider] || 0) + 1;
  });
  const providerData = Object.entries(providerMap).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name, value }));
  const statusData = [
    { name: "Active", value: activePolicies },
    { name: "Inactive", value: inactivePolicies },
  ].filter(d => d.value > 0);

  const reportDate = format(now, "dd MMMM yyyy");
  const periodLabel = PERIODS.find(p => p.value === period)?.label || period;

  const captureAndExportPDF = async () => {
    if (!previewRef.current) return;
    setIsGenerating(true);
    const canvas = await html2canvas(previewRef.current, {
      scale: 6, useCORS: true, allowTaint: true, backgroundColor: "#ffffff",
      logging: false, imageTimeout: 30000, letterRendering: true,
    });
    const imgData = canvas.toDataURL("image/png", 1.0);
    const pdf = new jsPDF("portrait", "mm", "a4");
    const imgW = 200;
    const imgH = imgW * (canvas.height / canvas.width);
    let yOffset = 0;
    const pageH = 287;
    while (yOffset < imgH) {
      if (yOffset > 0) pdf.addPage();
      pdf.addImage(imgData, "PNG", 5, 5 - yOffset, imgW, imgH, undefined, "NONE");
      yOffset += pageH;
    }
    pdf.save(`Mafori_SystemReport_${period}_${format(now, "yyyyMMdd")}.pdf`);
    setIsGenerating(false);
  };

  const exportWord = () => {
    const providerRows = providerData.map(p =>
      `<tr><td style="border:1px solid #ddd;padding:6px 10px">${p.name}</td><td style="border:1px solid #ddd;padding:6px 10px;text-align:center">${p.value}</td></tr>`
    ).join("");

    const html = `
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head><meta charset='utf-8'><title>Mafori System Report</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #1a1a1a; margin: 20mm; }
  h1 { font-family: Georgia, serif; font-size: 20pt; font-weight: 700; letter-spacing: 4pt; }
  h2 { font-family: Georgia, serif; font-size: 13pt; letter-spacing: 2pt; margin: 14pt 0 6pt; }
  table { border-collapse: collapse; width: 100%; font-size: 10pt; margin-bottom: 16pt; }
  th { background: #1a1a1a; color: white; padding: 7px 10px; text-align: left; font-size: 9pt; }
  .divider { border-top: 2px solid #f59e0b; margin: 8pt 0 16pt; }
  .sig-block { margin-top: 30pt; border-top: 1px solid #ccc; padding-top: 12pt; }
</style>
</head>
<body>
<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10pt">
  <div><h1>MAFORI</h1><div style="font-size:9pt;letter-spacing:2pt;color:#888">INSURANCE BROKERS</div></div>
  <div style="text-align:right;font-size:9pt;color:#777;line-height:1.8">
    <div>www.maforigroup.co.za</div><div>+27 86 1 (MAFORI) 62 3674</div>
  </div>
</div>
<div class="divider"></div>
<h2>SYSTEM COMPLIANCE REPORT — ${periodLabel.toUpperCase()}</h2>
<p style="font-size:9pt;color:#888;margin-bottom:16pt">Generated: ${reportDate}</p>
<h2>Summary Statistics</h2>
<table>
  <thead><tr><th>Metric</th><th>Value</th></tr></thead>
  <tbody>
    <tr><td style="border:1px solid #ddd;padding:6px 10px">Total Clients</td><td style="border:1px solid #ddd;padding:6px 10px">${clients.length}</td></tr>
    <tr><td style="border:1px solid #ddd;padding:6px 10px">Total Policies</td><td style="border:1px solid #ddd;padding:6px 10px">${policies.length}</td></tr>
    <tr><td style="border:1px solid #ddd;padding:6px 10px">Active Policies</td><td style="border:1px solid #ddd;padding:6px 10px">${activePolicies}</td></tr>
    <tr><td style="border:1px solid #ddd;padding:6px 10px">Reports in ${periodLabel}</td><td style="border:1px solid #ddd;padding:6px 10px">${reportsInPeriod.length}</td></tr>
  </tbody>
</table>
<h2>Top Policy Providers</h2>
<table><thead><tr><th>Provider</th><th>Policies</th></tr></thead><tbody>${providerRows}</tbody></table>
<div class="sig-block">
  <p><strong>Prepared by:</strong> ${brokerName}</p>
  <p><strong>Authorising Manager:</strong> ${managerName}</p>
  <p><strong>Date:</strong> ${reportDate}</p>
  <br/>
  <table style="border:none;width:100%;margin-top:16pt">
    <tr>
      <td style="border:none;width:50%;padding-right:30pt">
        <div style="border-bottom:1px solid #333;height:20pt"></div>
        <div style="font-size:8pt;color:#777;margin-top:4pt">Broker Signature</div>
      </td>
      <td style="border:none;width:50%;padding-left:30pt">
        <div style="border-bottom:1px solid #333;height:20pt"></div>
        <div style="font-size:8pt;color:#777;margin-top:4pt">Manager Signature</div>
      </td>
    </tr>
  </table>
</div>
<div style="margin-top:20pt;text-align:center;font-style:italic;font-size:9pt;color:#999">Defending those excluded by finance &amp; banking industries</div>
<table style="border:none;background:#1a1a1a;color:white;width:100%;margin-top:8pt">
  <tr>
    <td style="border:none;color:white;font-size:9pt;padding:8pt 14pt">Reg no: 2020/856570/07</td>
    <td style="border:none;text-align:right;color:white;font-size:9pt;font-weight:700;padding:8pt 14pt">Director: P.M. Mphahlele</td>
  </tr>
</table>
</body></html>`;

    const blob = new Blob(["\ufeff", html], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Mafori_SystemReport_${period}_${format(now, "yyyyMMdd")}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Product type breakdown
  const productTypeMap = {};
  policies.forEach(p => {
    if (p.product_type) productTypeMap[p.product_type] = (productTypeMap[p.product_type] || 0) + 1;
  });
  const productTypeData = Object.entries(productTypeMap).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name, value }));

  // Monthly trend for last 6 months (always shown in analytics)
  const trendData = Array.from({ length: 6 }, (_, i) => {
    const month = subMonths(now, 5 - i);
    const label = format(month, "MMM");
    const rCount = reports.filter(r => {
      if (!r.created_date) return false;
      const d = new Date(r.created_date);
      return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
    }).length;
    const pCount = policies.filter(p => {
      if (!p.created_date) return false;
      const d = new Date(p.created_date);
      return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
    }).length;
    return { label, Reports: rCount, Policies: pCount };
  });

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* ── TOP TOOLBAR ── */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card shrink-0">
        <div>
          <h1 className="text-xl font-heading font-bold">System Reports</h1>
          <p className="text-xs text-muted-foreground">Compliance overview &amp; analytics</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-44">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" className="gap-2" onClick={exportWord}>
            <Download className="w-4 h-4" /> Word
          </Button>
          <Button className="gap-2" onClick={captureAndExportPDF} disabled={isGenerating}>
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            Export PDF
          </Button>
        </div>
      </div>

      {/* ── TABS ── */}
      <Tabs defaultValue="analytics" className="flex-1 overflow-hidden flex flex-col">
        <div className="px-6 pt-3 border-b border-border bg-background shrink-0">
          <TabsList className="h-auto p-1 gap-1 bg-muted/50">
            <TabsTrigger value="analytics" className="flex items-center gap-1.5 data-[state=active]:bg-background data-[state=active]:shadow-sm">
              <BarChart2 className="w-3.5 h-3.5" /> Digital Analytics
            </TabsTrigger>
            <TabsTrigger value="preview" className="flex items-center gap-1.5 data-[state=active]:bg-background data-[state=active]:shadow-sm">
              <Eye className="w-3.5 h-3.5" /> Print Preview
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ── ANALYTICS TAB ── */}
        <TabsContent value="analytics" className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: "Total Clients", value: clients.length, color: "text-foreground" },
              { label: "Total Policies", value: policies.length, color: "text-foreground" },
              { label: "Active Policies", value: activePolicies, color: "text-emerald-600" },
              { label: `Reports (${periodLabel})`, value: reportsInPeriod.length, color: "text-primary" },
            ].map(s => (
              <Card key={s.label}>
                <CardContent className="pt-5 pb-4 text-center">
                  <div className={`text-3xl font-heading font-bold ${s.color}`}>{s.value}</div>
                  <div className="text-xs text-muted-foreground mt-1">{s.label}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Trend Chart */}
          <Card>
            <CardContent className="pt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Reports &amp; Policies — Last 6 Months</p>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={trendData} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="Reports" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="Policies" stroke="hsl(var(--chart-2))" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Bottom row: Policy Status pie + Top Providers bar + Product Types bar */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Policy Status</p>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={statusData} cx="50%" cy="50%" outerRadius={75} dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {statusData.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Top Providers</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={providerData} layout="vertical" margin={{ left: 0, right: 16, top: 5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 10 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={90} />
                    <Tooltip />
                    <Bar dataKey="value" name="Policies" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Product Types</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={productTypeData} layout="vertical" margin={{ left: 0, right: 16, top: 5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 10 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={90} />
                    <Tooltip />
                    <Bar dataKey="value" name="Policies" fill="hsl(var(--chart-2))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Recent Reports Table */}
          <Card>
            <CardContent className="pt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Recent Reports</p>
              {reports.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No reports yet</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left">
                        <th className="pb-2 font-semibold text-xs text-muted-foreground uppercase tracking-wider">Client</th>
                        <th className="pb-2 font-semibold text-xs text-muted-foreground uppercase tracking-wider">ID Number</th>
                        <th className="pb-2 font-semibold text-xs text-muted-foreground uppercase tracking-wider">Date</th>
                        <th className="pb-2 font-semibold text-xs text-muted-foreground uppercase tracking-wider">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reports.slice(0, 10).map(r => (
                        <tr key={r.id} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-2.5 font-medium">{r.client_name}</td>
                          <td className="py-2.5 font-mono text-xs text-muted-foreground">{r.client_id_number}</td>
                          <td className="py-2.5 text-muted-foreground text-xs">{r.report_date || (r.created_date ? format(new Date(r.created_date), "dd MMM yyyy") : "—")}</td>
                          <td className="py-2.5">
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${r.status === "Complete" ? "bg-emerald-100 text-emerald-700" : r.status === "Sent" ? "bg-blue-100 text-blue-700" : "bg-muted text-muted-foreground"}`}>
                              {r.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── PRINT PREVIEW TAB ── */}
        <TabsContent value="preview" className="flex-1 overflow-y-auto bg-slate-200 p-6">
          {/* Certification inputs above preview */}
          <div className="max-w-[900px] mx-auto mb-4 flex flex-wrap gap-3 bg-white border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <Label className="text-xs shrink-0">Broker Name</Label>
              <Input value={brokerName} onChange={e => setBrokerName(e.target.value)} placeholder="Broker full name" className="h-8 text-sm" />
            </div>
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <Label className="text-xs shrink-0">Manager</Label>
              <Input value={managerName} onChange={e => setManagerName(e.target.value)} placeholder="Authorising manager" className="h-8 text-sm" />
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Eye className="w-3.5 h-3.5" />
              <span>What you see gets exported</span>
            </div>
          </div>

          {/* A4-style document */}
          <div
            ref={previewRef}
            style={{
              backgroundColor: "#ffffff",
              fontFamily: "'Inter', sans-serif",
              color: "#1a1a1a",
              maxWidth: "900px",
              margin: "0 auto",
              boxShadow: "0 4px 32px rgba(0,0,0,0.18)",
              borderRadius: "4px",
              overflow: "hidden",
            }}
          >
            {/* Letterhead */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "28px 36px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                <img
                  src="https://media.base44.com/images/public/69de3071529660af65972503/9942a138d_Maforiinsureance.png"
                  alt="Mafori"
                  crossOrigin="anonymous"
                  style={{ width: "64px", height: "64px", objectFit: "contain", border: "1px solid #e5e0d8", borderRadius: "8px" }}
                />
                <div>
                  <div style={{ fontFamily: "'Playfair Display', serif", fontSize: "18px", letterSpacing: "0.3em", fontWeight: "700" }}>MAFORI</div>
                  <div style={{ fontSize: "10px", letterSpacing: "0.2em", color: "#888", fontWeight: "600", marginTop: "2px" }}>INSURANCE BROKERS</div>
                </div>
              </div>
              <div style={{ textAlign: "right", fontSize: "11px", color: "#777", lineHeight: "2" }}>
                <div>www.maforigroup.co.za</div>
                <div>+27 86 1 (MAFORI) 62 3674</div>
                <div>FSP No: 51562 | Reg: 2020/856570/07</div>
              </div>
            </div>
            <div style={{ height: "2px", background: "hsl(40,89%,51%)", margin: "0 36px 20px" }} />
            <div style={{ textAlign: "center", fontFamily: "'Playfair Display', serif", fontWeight: "700", fontSize: "13px", letterSpacing: "0.12em", marginBottom: "20px", color: "#1a1a1a" }}>
              SYSTEM COMPLIANCE REPORT — {periodLabel.toUpperCase()}
            </div>
            <div style={{ margin: "0 36px 24px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px", padding: "14px 18px", borderRadius: "8px", border: "1px solid #e5e0d8", background: "#faf8f5" }}>
              <div>
                <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "4px" }}>PERIOD</div>
                <div style={{ fontWeight: "700", fontSize: "13px" }}>{periodLabel}</div>
              </div>
              <div>
                <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "4px" }}>REPORT DATE</div>
                <div style={{ fontWeight: "700", fontSize: "13px" }}>{reportDate}</div>
              </div>
              <div>
                <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "4px" }}>PREPARED BY</div>
                <div style={{ fontWeight: "700", fontSize: "13px" }}>{brokerName || "—"}</div>
              </div>
            </div>
            <div style={{ margin: "0 36px 24px", display: "flex", flexWrap: "wrap", gap: "12px" }}>
              {[
                { val: clients.length, label: "Total Clients" },
                { val: policies.length, label: "Total Policies" },
                { val: activePolicies, label: "Active", green: true },
                { val: inactivePolicies, label: "Inactive" },
                { val: reportsInPeriod.length, label: "Reports This Period" },
              ].map(s => (
                <div key={s.label} style={{ padding: "10px 22px", borderRadius: "8px", border: `1px solid ${s.green ? "#a7f3d0" : "#e5e0d8"}`, background: s.green ? "#ecfdf5" : "#fff", textAlign: "center", minWidth: "100px" }}>
                  <div style={{ fontFamily: "'Playfair Display', serif", fontSize: "24px", fontWeight: "700", color: s.green ? "#065f46" : "#1a1a1a" }}>{s.val}</div>
                  <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.1em", color: s.green ? "#059669" : "#999", marginTop: "2px" }}>{s.label}</div>
                </div>
              ))}
            </div>
            <div style={{ margin: "0 36px 24px" }}>
              <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "12px" }}>Report Activity — {periodLabel}</div>
              <div style={{ border: "1px solid #e5e0d8", borderRadius: "8px", padding: "16px", background: "#faf8f5" }}>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e0d8" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="reports" fill="hsl(20,100%,42%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div style={{ margin: "0 36px 24px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div style={{ border: "1px solid #e5e0d8", borderRadius: "8px", padding: "16px", background: "#faf8f5" }}>
                <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "12px" }}>Policy Status</div>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={statusData} cx="50%" cy="50%" outerRadius={65} dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {statusData.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              {providerData.length > 0 && (
                <div style={{ border: "1px solid #e5e0d8", borderRadius: "8px", padding: "16px", background: "#faf8f5" }}>
                  <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "12px" }}>Top Providers</div>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
                    <thead>
                      <tr style={{ background: "#1a1a1a", color: "#fff" }}>
                        <th style={{ textAlign: "left", padding: "7px 10px", fontWeight: "600", fontSize: "10px" }}>Provider</th>
                        <th style={{ textAlign: "center", padding: "7px 10px", fontWeight: "600", fontSize: "10px" }}>Policies</th>
                      </tr>
                    </thead>
                    <tbody>
                      {providerData.map((p, i) => (
                        <tr key={p.name} style={{ borderTop: "1px solid #e5e0d8", background: i % 2 === 0 ? "#fff" : "#faf8f5" }}>
                          <td style={{ padding: "7px 10px", fontWeight: "500" }}>{p.name}</td>
                          <td style={{ padding: "7px 10px", textAlign: "center", fontWeight: "700", color: "hsl(20,100%,42%)" }}>{p.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div style={{ margin: "0 36px 24px", padding: "20px 24px", borderRadius: "8px", border: "1px solid #e5e0d8", background: "#faf8f5" }}>
              <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "16px" }}>Report Certification</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px", marginBottom: "24px", fontSize: "12px" }}>
                <div>
                  <div style={{ fontSize: "9px", color: "#999", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.08em" }}>Prepared By</div>
                  <div style={{ fontWeight: "700" }}>{brokerName || "—"}</div>
                </div>
                <div>
                  <div style={{ fontSize: "9px", color: "#999", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.08em" }}>Authorising Manager</div>
                  <div style={{ fontWeight: "700" }}>{managerName || "—"}</div>
                </div>
                <div>
                  <div style={{ fontSize: "9px", color: "#999", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.08em" }}>Date</div>
                  <div style={{ fontWeight: "700" }}>{reportDate}</div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "40px" }}>
                <div>
                  <div style={{ borderBottom: "1.5px solid #333", height: "32px", marginBottom: "6px" }}></div>
                  <div style={{ fontSize: "9px", color: "#777" }}>Broker Signature</div>
                </div>
                <div>
                  <div style={{ borderBottom: "1.5px solid #333", height: "32px", marginBottom: "6px" }}></div>
                  <div style={{ fontSize: "9px", color: "#777" }}>Authorising Manager Signature</div>
                </div>
              </div>
            </div>
            <div style={{ textAlign: "center", fontSize: "11px", fontStyle: "italic", color: "#999", padding: "10px" }}>
              Defending those excluded by finance &amp; banking industries
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 36px", background: "#1a1a1a", color: "#fff", fontSize: "11px" }}>
              <span>Reg no: 2020/856570/07</span>
              <span style={{ fontWeight: "600" }}>Director: P.M. Mphahlele</span>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}