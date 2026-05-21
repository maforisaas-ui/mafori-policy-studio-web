import * as XLSX from "xlsx";
import jsPDF from "jspdf";

// ── CSV ──────────────────────────────────────────────────────────────────────
export function exportCSV(filename, headers, rows) {
  const csv = [headers, ...rows]
    .map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, filename + ".csv");
}

// ── Excel ────────────────────────────────────────────────────────────────────
export function exportExcel(filename, sheetName, headers, rows) {
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  // Column widths
  ws["!cols"] = headers.map(() => ({ wch: 20 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename + ".xlsx");
}

// ── PDF Table ────────────────────────────────────────────────────────────────
export function exportPDFTable(filename, title, headers, rows) {
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = 297;
  const margin = 10;
  const colW = (pageW - margin * 2) / headers.length;
  let y = margin;

  // Title
  pdf.setFontSize(14);
  pdf.setFont("helvetica", "bold");
  pdf.text(title, margin, y + 6);
  y += 14;

  // Header row
  pdf.setFillColor(30, 30, 30);
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(7);
  pdf.rect(margin, y, pageW - margin * 2, 7, "F");
  headers.forEach((h, i) => {
    pdf.text(String(h).toUpperCase(), margin + i * colW + 2, y + 5);
  });
  y += 8;

  // Data rows
  pdf.setTextColor(30, 30, 30);
  pdf.setFont("helvetica", "normal");
  rows.forEach((row, ri) => {
    if (y > 190) {
      pdf.addPage();
      y = margin;
    }
    if (ri % 2 === 0) {
      pdf.setFillColor(248, 248, 248);
      pdf.rect(margin, y, pageW - margin * 2, 6, "F");
    }
    row.forEach((cell, i) => {
      const text = String(cell ?? "").slice(0, 30);
      pdf.text(text, margin + i * colW + 2, y + 4.5);
    });
    y += 6.5;
  });

  pdf.save(filename + ".pdf");
}

// ── Excel Import Parser ───────────────────────────────────────────────────────
export function parseExcelFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws, { defval: "" });
        // Normalise keys: lowercase, spaces→underscore
        const rows = data.map(row => {
          const n = {};
          Object.keys(row).forEach(k => {
            n[k.toLowerCase().replace(/\s+/g, "_")] = String(row[k] ?? "").trim();
          });
          return n;
        });
        resolve(rows);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

// ── CSV Import Parser ─────────────────────────────────────────────────────────
export function parseCSVFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const lines = e.target.result.trim().split(/\r?\n/);
        if (lines.length < 2) { resolve([]); return; }
        const headers = lines[0].split(",").map(h => h.replace(/^"|"$/g, "").trim().toLowerCase().replace(/\s+/g, "_"));
        const rows = lines.slice(1).map(line => {
          const vals = [];
          let cur = "", inQ = false;
          for (const ch of line) {
            if (ch === '"') { inQ = !inQ; }
            else if (ch === "," && !inQ) { vals.push(cur); cur = ""; }
            else cur += ch;
          }
          vals.push(cur);
          const obj = {};
          headers.forEach((h, i) => { obj[h] = (vals[i] || "").replace(/^"|"$/g, "").trim(); });
          return obj;
        }).filter(r => Object.values(r).some(v => v));
        resolve(rows);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

// ── Detect import type ────────────────────────────────────────────────────────
export function detectImportType(rows) {
  if (!rows.length) return "clients";
  const keys = Object.keys(rows[0]);
  const hasLOA = keys.some(k => ["loa_signed_at", "loa_sent_at", "signed_at", "signed_date", "date_signed"].includes(k));
  const hasClient = keys.some(k => ["name", "surname", "first_name", "last_name"].includes(k));
  if (hasLOA && !hasClient) return "loa";
  return "clients";
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}