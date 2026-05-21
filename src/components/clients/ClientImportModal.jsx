import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Upload, FileText, AlertCircle, CheckCircle, Loader2, Download, X, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/audit";
import { parseCSVFile, parseExcelFile, detectImportType, exportCSV, exportExcel } from "@/lib/exportUtils";

export default function ClientImportModal({ open, onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState(null);
  const [importType, setImportType] = useState("clients");
  const [importing, setImporting] = useState(false);
  const [results, setResults] = useState(null);
  const fileRef = useRef();

  const reset = () => { setFile(null); setRows(null); setResults(null); };

  const handleFile = async (f) => {
    if (!f) return;
    setFile(f);
    setResults(null);
    const ext = f.name.split(".").pop().toLowerCase();
    let parsed = [];
    if (ext === "xlsx" || ext === "xls") {
      parsed = await parseExcelFile(f);
    } else {
      parsed = await parseCSVFile(f);
    }
    const type = detectImportType(parsed);
    setImportType(type);
    setRows(parsed);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const importClients = async (data) => {
    const existing = await base44.entities.Client.list();
    const byId = {};
    existing.forEach(c => { if (c.id_number) byId[c.id_number] = c; });
    let created = 0, updated = 0, skipped = 0;
    for (const row of data) {
      const idNum = (row.id_number || row.id || row.sa_id || row.national_id || "").trim();
      if (!idNum) { skipped++; continue; }
      const name = (row.name || row.first_name || row.firstname || "").trim();
      const surname = (row.surname || row.last_name || row.lastname || "").trim();
      const payload = {
        name, surname, id_number: idNum,
        phone: (row.phone || row.mobile || row.cell || "").trim(),
        email: (row.email || row.email_address || "").trim(),
        address: (row.address || "").trim(),
        whatsapp: (row.whatsapp || "").trim(),
      };
      if (byId[idNum]) { await base44.entities.Client.update(byId[idNum].id, payload); updated++; }
      else { if (!name) { skipped++; continue; } await base44.entities.Client.create(payload); created++; }
    }
    return { created, updated, skipped };
  };

  const importLOAs = async (data) => {
    const allClients = await base44.entities.Client.list();
    const byId = {};
    allClients.forEach(c => { if (c.id_number) byId[c.id_number] = c; });
    const existingLOAs = await base44.entities.ClientAuthorisation.list();
    const loaByClient = {};
    existingLOAs.forEach(l => { loaByClient[l.client_id] = l; });
    let matched = 0, updated = 0, unmatched = 0;
    for (const row of data) {
      const idNum = (row.id_number || row.id || row.sa_id || "").trim();
      const client = byId[idNum];
      if (!client) { unmatched++; continue; }
      const signedAt = row.loa_signed_at || row.signed_at || row.signed_date || row.date_signed || "";
      const sentAt = row.loa_sent_at || row.sent_at || row.date_sent || "";
      const payload = {
        client_id: client.id,
        delivery_method: (row.delivery_method || "email").toLowerCase(),
        notes: row.notes || "",
        ...(signedAt ? { loa_signed_at: new Date(signedAt).toISOString() } : {}),
        ...(sentAt ? { loa_sent_at: new Date(sentAt).toISOString() } : {}),
      };
      if (loaByClient[client.id]) { await base44.entities.ClientAuthorisation.update(loaByClient[client.id].id, payload); updated++; }
      else { await base44.entities.ClientAuthorisation.create(payload); matched++; }
    }
    return { matched, updated, unmatched };
  };

  const handleImport = async () => {
    if (!rows) return;
    setImporting(true);
    try {
      let res;
      if (importType === "loa") {
        res = await importLOAs(rows);
        logAudit("UPDATE_RECORD", "ClientAuthorisation", `Imported LOA data: ${res.matched} new, ${res.updated} updated, ${res.unmatched} unmatched`);
        setResults({ type: "loa", ...res });
        toast.success(`LOA import complete: ${res.matched + res.updated} processed`);
      } else {
        res = await importClients(rows);
        logAudit("UPDATE_RECORD", "Client", `Imported clients: ${res.created} created, ${res.updated} updated, ${res.skipped} skipped`);
        setResults({ type: "clients", ...res });
        toast.success(`Client import complete: ${res.created} created, ${res.updated} updated`);
      }
      onImported?.();
    } catch (e) {
      toast.error("Import failed: " + e.message);
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = (type, format) => {
    const clientH = ["name", "surname", "id_number", "phone", "email", "address", "whatsapp"];
    const loaH = ["id_number", "loa_signed_at", "loa_sent_at", "delivery_method", "notes"];
    const headers = type === "loa" ? loaH : clientH;
    if (format === "excel") exportExcel(`${type}_import_template`, type === "loa" ? "LOA" : "Clients", headers, []);
    else exportCSV(`${type}_import_template`, headers, []);
  };

  const previewHeaders = rows && rows.length > 0 ? Object.keys(rows[0]) : [];
  const previewRows = rows ? rows.slice(0, 5) : [];

  return (
    <Dialog open={open} onOpenChange={() => { reset(); onClose(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <Upload className="w-4 h-4 text-primary" /> Import Clients / Authorisations
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {/* Template downloads */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Download Templates</p>
            <div className="flex gap-2 flex-wrap">
              <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => downloadTemplate("clients", "csv")}>
                <Download className="w-3.5 h-3.5" /> Client CSV
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => downloadTemplate("clients", "excel")}>
                <FileSpreadsheet className="w-3.5 h-3.5" /> Client Excel
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => downloadTemplate("loa", "csv")}>
                <Download className="w-3.5 h-3.5" /> LOA CSV
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => downloadTemplate("loa", "excel")}>
                <FileSpreadsheet className="w-3.5 h-3.5" /> LOA Excel
              </Button>
            </div>
          </div>

          {/* Drop zone */}
          {!rows && (
            <div
              className="border-2 border-dashed border-border rounded-xl p-10 text-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors"
              onDrop={handleDrop}
              onDragOver={e => e.preventDefault()}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="font-medium text-sm">Drop file here or click to browse</p>
              <p className="text-xs text-muted-foreground mt-1">Supports <strong>.csv</strong> and <strong>.xlsx / .xls</strong> — clients or LOA authorisations</p>
              <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={e => handleFile(e.target.files[0])} />
            </div>
          )}

          {/* Preview */}
          {rows && !results && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  <span className="font-medium text-sm">{file?.name}</span>
                  <Badge className={importType === "loa" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}>
                    {importType === "loa" ? "LOA Import" : "Client Import"}
                  </Badge>
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={reset}><X className="w-3.5 h-3.5" /></Button>
              </div>

              <p className="text-xs text-muted-foreground">
                Detected <strong>{rows.length}</strong> rows · Showing first 5 as preview
              </p>

              <div className={`p-3 rounded-lg text-xs flex gap-2 ${importType === "loa" ? "bg-purple-50 border border-purple-200 text-purple-800" : "bg-blue-50 border border-blue-200 text-blue-800"}`}>
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                {importType === "loa"
                  ? <>LOA rows matched to existing clients by <strong>id_number</strong>. Unmatched rows are skipped.</>
                  : <>Existing clients matched by <strong>id_number</strong> will be <strong>updated</strong>. New IDs create new clients.</>
                }
              </div>

              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-muted/50">
                      {previewHeaders.map(h => <th key={h} className="text-left p-2.5 font-semibold whitespace-nowrap">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row, i) => (
                      <tr key={i} className="border-t border-border/50">
                        {previewHeaders.map(h => <td key={h} className="p-2.5 text-muted-foreground max-w-[140px] truncate">{row[h] || "—"}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Results */}
          {results && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 space-y-2">
              <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                <CheckCircle className="w-5 h-5" /> Import Complete
              </div>
              {results.type === "clients" ? (
                <div className="text-sm text-emerald-800 space-y-1">
                  <div>✅ <strong>{results.created}</strong> new clients created</div>
                  <div>🔄 <strong>{results.updated}</strong> existing clients updated</div>
                  {results.skipped > 0 && <div>⚠️ <strong>{results.skipped}</strong> rows skipped (missing ID or name)</div>}
                </div>
              ) : (
                <div className="text-sm text-emerald-800 space-y-1">
                  <div>✅ <strong>{results.matched}</strong> new LOA records created</div>
                  <div>🔄 <strong>{results.updated}</strong> existing LOAs updated</div>
                  {results.unmatched > 0 && <div>⚠️ <strong>{results.unmatched}</strong> rows skipped (client not found)</div>}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="pt-2 border-t border-border mt-2">
          <Button variant="outline" onClick={() => { reset(); onClose(); }}>Close</Button>
          {rows && !results && (
            <Button onClick={handleImport} disabled={importing} className="gap-2">
              {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {importing ? "Importing…" : `Import ${rows.length} rows`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}