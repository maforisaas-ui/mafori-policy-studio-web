import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Shield, Copy, Check, Loader2, Link, FileText, Clock, Download, Printer } from "lucide-react";
import { toast } from "sonner";

const DOC_TYPES = ["LOA", "Policy Summary", "Report", "Contract", "Statement", "Application Form", "Financial Document", "Other"];

export default function SecureLinkButton({ client, documentUrl, documentName, documentType, onLinkCreated }) {
  const [open, setOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState(null);
  const [copied, setCopied] = useState(false);

  const [docType, setDocType] = useState(documentType || "Policy Summary");
  const [docName, setDocName] = useState(documentName || "");
  const [expiryHours, setExpiryHours] = useState("72");
  const [allowDownload, setAllowDownload] = useState(false);
  const [allowPrint, setAllowPrint] = useState(false);
  const [watermark, setWatermark] = useState(true);

  const handleGenerate = async () => {
    if (!client || !documentUrl) {
      toast.error("Client and document URL are required");
      return;
    }
    setGenerating(true);
    try {
      const res = await base44.functions.invoke("secureDocument", {
        action: "generate",
        client_id: client.id,
        client_name: `${client.name} ${client.surname}`,
        client_id_number: client.id_number,
        document_url: documentUrl,
        document_type: docType,
        document_name: docName || `${docType} — ${client.name} ${client.surname}`,
        expires_hours: parseInt(expiryHours) || 72,
        allow_download: allowDownload,
        allow_print: allowPrint,
        watermark,
      });
      if (res.data?.secureUrl) {
        setGeneratedUrl(res.data.secureUrl);
        if (onLinkCreated) onLinkCreated(res.data.secureUrl, res.data.token);
      }
    } catch (e) {
      toast.error("Failed to generate secure link: " + e.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    toast.success("Secure link copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setGeneratedUrl(null);
    setCopied(false);
  };

  return (
    <>
      <Button variant="outline" size="sm" className="gap-1.5 text-xs border-primary/30 text-primary hover:bg-primary/5"
        onClick={() => setOpen(true)}>
        <Shield className="w-3.5 h-3.5" /> Secure Link
      </Button>

      <Dialog open={open} onOpenChange={v => { setOpen(v); if (!v) handleReset(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" /> Generate Secure Document Link
            </DialogTitle>
          </DialogHeader>

          {!generatedUrl ? (
            <div className="space-y-4">
              {/* Client info */}
              {client && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                    {client.name?.[0]}{client.surname?.[0]}
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{client.name} {client.surname}</div>
                    <div className="text-xs text-muted-foreground font-mono">ID: {client.id_number}</div>
                  </div>
                  <Badge className="ml-auto bg-emerald-100 text-emerald-700 border-emerald-200 text-xs gap-1">
                    <Shield className="w-3 h-3" /> ID Verified
                  </Badge>
                </div>
              )}

              {/* Doc type */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Document Type</Label>
                <Select value={docType} onValueChange={setDocType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DOC_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {/* Doc name */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Document Name</Label>
                <Input value={docName} onChange={e => setDocName(e.target.value)}
                  placeholder={`${docType} — ${client?.name || "Client"}`} />
              </div>

              {/* Expiry */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Link Expiry
                </Label>
                <Select value={expiryHours} onValueChange={setExpiryHours}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="24">24 hours</SelectItem>
                    <SelectItem value="48">48 hours</SelectItem>
                    <SelectItem value="72">72 hours (3 days)</SelectItem>
                    <SelectItem value="168">7 days</SelectItem>
                    <SelectItem value="720">30 days</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Permissions */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Permissions</Label>
                <div className="space-y-2 rounded-xl border border-border p-3">
                  {[
                    { label: "Allow Download", desc: "Client can download the PDF", Icon: Download, value: allowDownload, set: setAllowDownload },
                    { label: "Allow Print", desc: "Client can print the document", Icon: Printer, value: allowPrint, set: setAllowPrint },
                    { label: "Watermark", desc: "Apply confidential watermark", Icon: FileText, value: watermark, set: setWatermark },
                  ].map(({ label, desc, Icon, value, set }) => (
                    <div key={label} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                        <div>
                          <div className="text-sm font-medium">{label}</div>
                          <div className="text-xs text-muted-foreground">{desc}</div>
                        </div>
                      </div>
                      <Switch checked={value} onCheckedChange={set} />
                    </div>
                  ))}
                </div>
              </div>

              {!documentUrl && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  ⚠️ No document attached. Generate or attach a document first, then create the secure link.
                </div>
              )}

              <Button className="w-full gap-2" onClick={handleGenerate} disabled={generating || !documentUrl || !client}>
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                {generating ? "Generating…" : "Generate Secure Link"}
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Success */}
              <div className="text-center">
                <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Shield className="w-8 h-8 text-emerald-600" />
                </div>
                <h3 className="font-semibold">Secure Link Generated!</h3>
                <p className="text-sm text-muted-foreground mt-1">Share this link with {client?.name}. They will need to enter their ID number to access the document.</p>
              </div>

              {/* Link display */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Link className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">Secure Link</span>
                </div>
                <div className="text-xs font-mono text-emerald-800 break-all bg-white rounded-lg p-2 border border-emerald-200">
                  {generatedUrl}
                </div>
              </div>

              {/* Info pills */}
              <div className="flex flex-wrap gap-2 justify-center">
                <Badge variant="outline" className="text-xs gap-1"><Clock className="w-3 h-3" />Expires in {expiryHours}h</Badge>
                <Badge variant="outline" className="text-xs gap-1"><Shield className="w-3 h-3" />ID Verified</Badge>
                {allowDownload && <Badge variant="outline" className="text-xs gap-1"><Download className="w-3 h-3" />Download enabled</Badge>}
              </div>

              <Button className="w-full gap-2" onClick={handleCopy}>
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? "Copied!" : "Copy Secure Link"}
              </Button>
              <Button variant="outline" className="w-full" onClick={handleReset}>Generate Another</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}