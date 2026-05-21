import React, { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Printer, Download, Loader2 } from "lucide-react";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { format } from "date-fns";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

const CHANNEL_COLORS = { WhatsApp: "#10b981", SMS: "#f97316", Email: "#8b5cf6", Call: "#3b82f6" };
const STATUS_COLORS = { Open: "#f59e0b", "In Progress": "#3b82f6", Done: "#10b981", Cancelled: "#6b7280" };

export default function CRMAnalytics({ clients, policies, commLogs, tasks, loaRecords }) {
  const printRef = useRef(null);
  const [exporting, setExporting] = useState(false);

  const activePolicies = policies.filter(p => p.status === "Active").length;
  const activeClients = [...new Set(policies.filter(p => p.status === "Active").map(p => p.client_id))].length;

  const channelData = ["WhatsApp", "SMS", "Email", "Call"].map(ch => ({
    name: ch,
    value: commLogs.filter(l => l.channel === ch).length,
    color: CHANNEL_COLORS[ch],
  })).filter(d => d.value > 0);

  const taskStatusData = ["Open", "In Progress", "Done", "Cancelled"].map(s => ({
    name: s,
    count: tasks.filter(t => t.status === s).length,
    fill: STATUS_COLORS[s],
  }));

  const loaCounts = {
    Valid: loaRecords.filter(l => l.loa_signed_at).length,
    Pending: loaRecords.filter(l => l.loa_sent_at && !l.loa_signed_at).length,
    None: clients.length - loaRecords.length,
  };

  const kpis = [
    { label: "Total Clients", value: clients.length },
    { label: "Active Clients", value: activeClients },
    { label: "Messages Sent", value: commLogs.length },
    { label: "Active Policies", value: activePolicies },
    { label: "Pending Tasks", value: tasks.filter(t => t.status === "Open").length },
  ];

  const handlePrint = () => {
    const el = printRef.current;
    const printWin = window.open("", "_blank", "width=900,height=700");
    printWin.document.write(`
      <html>
        <head>
          <title>Mafori CRM Analytics</title>
          <style>
            body { margin: 0; padding: 16px; font-family: 'Inter', sans-serif; background: #fff; }
            * { box-sizing: border-box; }
          </style>
        </head>
        <body>${el.innerHTML}</body>
      </html>
    `);
    printWin.document.close();
    setTimeout(() => { printWin.print(); printWin.close(); }, 800);
  };

  const handleExportPDF = async () => {
    setExporting(true);
    const el = printRef.current;
    const canvas = await html2canvas(el, {
      scale: 3,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
      windowWidth: el.scrollWidth,
      windowHeight: el.scrollHeight,
    });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const usableW = pageW - margin * 2;
    const totalImgH = (canvas.height / canvas.width) * usableW;

    if (totalImgH <= pageH - margin * 2) {
      pdf.addImage(imgData, "PNG", margin, margin, usableW, totalImgH, undefined, "FAST");
    } else {
      // Slice image across pages
      const ratio = canvas.width / usableW;
      const slicePxH = (pageH - margin * 2) * ratio;
      let srcY = 0;
      let firstPage = true;
      while (srcY < canvas.height) {
        const sliceH = Math.min(slicePxH, canvas.height - srcY);
        const sliceCanvas = document.createElement("canvas");
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = sliceH;
        const ctx = sliceCanvas.getContext("2d");
        ctx.drawImage(canvas, 0, srcY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
        const sliceData = sliceCanvas.toDataURL("image/png");
        if (!firstPage) pdf.addPage();
        pdf.addImage(sliceData, "PNG", margin, margin, usableW, sliceH / ratio, undefined, "FAST");
        srcY += sliceH;
        firstPage = false;
      }
    }

    pdf.save(`Mafori-CRM-Analytics-${format(new Date(), "yyyy-MM-dd")}.pdf`);
    setExporting(false);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Action Buttons */}
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={handlePrint} className="gap-2">
          <Printer className="w-4 h-4" /> Print
        </Button>
        <Button variant="outline" size="sm" onClick={handleExportPDF} disabled={exporting} className="gap-2">
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          Export PDF
        </Button>
      </div>

      {/* Capture Area */}
      <div ref={printRef} style={{ backgroundColor: "#ffffff", padding: "20px", borderRadius: 8 }}>

        {/* Branded Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 10 }}>
          <img
            src="https://media.base44.com/images/public/69de3071529660af65972503/9942a138d_Maforiinsureance.png"
            alt="Mafori"
            crossOrigin="anonymous"
            style={{ width: 56, height: 56, objectFit: "contain" }}
          />
          <div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, letterSpacing: "0.2em", color: "#1a1a1a" }}>MAFORI INSURANCE BROKERS</div>
            <div style={{ fontSize: 11, color: "#888", marginTop: 2 }}>CRM Analytics Report — {format(new Date(), "dd MMMM yyyy")}</div>
          </div>
        </div>
        <div style={{ height: 2, background: "hsl(40,89%,51%)", marginBottom: 22 }} />

        {/* KPIs */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12, marginBottom: 22 }}>
          {kpis.map(k => (
            <div key={k.label} style={{ border: "1px solid #e5e0d8", borderRadius: 8, padding: "14px 8px", textAlign: "center", background: "#faf8f5" }}>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#1a1a1a" }}>{k.value}</div>
              <div style={{ fontSize: 10, color: "#888", marginTop: 3, textTransform: "uppercase", letterSpacing: "0.06em" }}>{k.label}</div>
            </div>
          ))}
        </div>

        {/* Charts */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 22 }}>
          <div style={{ border: "1px solid #e5e0d8", borderRadius: 8, padding: 16, background: "#fff" }}>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 12, color: "#1a1a1a", textTransform: "uppercase", letterSpacing: "0.06em" }}>Messages by Channel</div>
            {channelData.length === 0 ? (
              <div style={{ fontSize: 12, color: "#aaa", textAlign: "center", padding: "32px 0" }}>No communication data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie data={channelData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={72} label={({ name, value }) => `${name} (${value})`} labelLine={false}>
                    {channelData.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div style={{ border: "1px solid #e5e0d8", borderRadius: 8, padding: 16, background: "#fff" }}>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 12, color: "#1a1a1a", textTransform: "uppercase", letterSpacing: "0.06em" }}>Task Status</div>
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={taskStatusData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {taskStatusData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* LOA */}
        <div style={{ border: "1px solid #e5e0d8", borderRadius: 8, padding: 16, background: "#fff", marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 14, color: "#1a1a1a", textTransform: "uppercase", letterSpacing: "0.06em" }}>LOA Status Overview</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            {Object.entries(loaCounts).map(([label, count]) => {
              const s = label === "Valid"
                ? { bg: "#ecfdf5", border: "#a7f3d0", color: "#065f46" }
                : label === "Pending"
                ? { bg: "#fffbeb", border: "#fcd34d", color: "#92400e" }
                : { bg: "#f8fafc", border: "#e2e8f0", color: "#475569" };
              return (
                <div key={label} style={{ borderRadius: 8, border: `1px solid ${s.border}`, background: s.bg, padding: "16px 8px", textAlign: "center" }}>
                  <div style={{ fontSize: 28, fontWeight: 700, color: s.color }}>{count}</div>
                  <div style={{ fontSize: 10, color: "#888", marginTop: 3, textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div style={{ textAlign: "center", fontSize: 10, color: "#bbb", borderTop: "1px solid #e5e0d8", paddingTop: 12 }}>
          Mafori Insurance Brokers · Reg no: 2020/856570/07 · Director: P.M. Mphahlele · www.maforigroup.co.za
        </div>
      </div>
    </div>
  );
}