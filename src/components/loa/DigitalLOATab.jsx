import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Copy, ExternalLink, CheckCircle, Link, Send, Loader2, PenLine, RotateCcw, Mail, Phone, MessageSquare
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

const SIGNING_URL = "https://maforipolicystudio.site/loa-signing";

const PROVIDERS = [
  "Old Mutual", "Liberty Group Limited", "Momentum", "Discovery Life",
  "Professional Provident Society", "ABSA Life", "Nedbank Insurance",
  "Bidvest Life", "First National Bank", "Sanlam Collective Investments",
  "STANLIB", "Allan Gray", "Assupol", "Hollard Life",
];

export default function DigitalLOATab({ clients = [], onRefresh }) {
  const [linkCopied, setLinkCopied] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [sending, setSending] = useState(false);
  const [sendMethod, setSendMethod] = useState("email");

  // Inline preview states
  const [previewClient, setPreviewClient] = useState(null);
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [hasSig, setHasSig] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [providers, setProviders] = useState([]);
  const [otherProviders, setOtherProviders] = useState("");

  const selectedClient = clients.find(c => c.id === selectedClientId);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(SIGNING_URL);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
    toast.success("Signing link copied");
  };

  const handleSendLink = async () => {
    if (!selectedClient) { toast.error("Select a client first"); return; }
    setSending(true);

    const signingLink = SIGNING_URL;
    const clientName = `${selectedClient.name} ${selectedClient.surname}`;

    if (sendMethod === "email") {
      if (!selectedClient.email) { toast.error("Client has no email address"); setSending(false); return; }
      await base44.functions.invoke("sendMessage", {
        channel: "email",
        emailTo: selectedClient.email,
        clientName,
        emailSubject: "Sign Your Letter of Authorisation — Mafori Insurance Brokers",
        emailBody: `Dear ${clientName},\n\nMafori Insurance Brokers requires your signed Letter of Authorisation before we can access your insurance portfolio information.\n\nPlease click the link below to sign your LOA digitally — it only takes 2 minutes:\n\n${signingLink}\n\nYou will need your SA ID Number to verify your identity.\n\nThis authorisation will remain valid for 12 months (365 calendar days) from the date of your signature.\n\nKind regards,\nMafori Insurance Brokers\nP.M. Mphahlele — Director\n+27 86 1 (MAFORI) 62 3674\ninsurance@mafori.co.za\nFSP No: 51562 | Reg: 2020/856570/07`,
      });
      toast.success("Signing link sent to " + selectedClient.email);
    } else if (sendMethod === "sms") {
      if (!selectedClient.phone) { toast.error("Client has no phone number"); setSending(false); return; }
      const phone = selectedClient.phone.replace(/[\s\-()]/g, "").replace(/^0/, "+27");
      await base44.functions.invoke("sendMessage", {
        channel: "sms",
        phoneTo: phone,
        clientName,
        clientIdNumber: selectedClient.id_number,
        activePolicies: 0,
        totalPolicies: 0,
        smsBody: `Mafori Insurance: Hi ${selectedClient.name}, please sign your LOA here: ${signingLink} — Use your ID number to access. +27861623674`,
      });
      toast.success("SMS sent to " + selectedClient.phone);
    } else if (sendMethod === "whatsapp") {
      const phone = selectedClient.phone?.replace(/[\s\-()]/g, "");
      const waNum = phone?.startsWith("0") ? "27" + phone.slice(1) : phone?.replace("+", "") || "";
      const msg = encodeURIComponent(`*MAFORI INSURANCE BROKERS*\n_Letter of Authorisation_\n\nDear ${clientName},\n\nPlease sign your LOA digitally using this link:\n${signingLink}\n\nYou will need your SA ID Number to verify.\n\nKind regards,\nMafori Insurance Brokers\n+27861623674`);
      window.open(`https://wa.me/${waNum}?text=${msg}`, "_blank");
      toast.success("WhatsApp opened with signing link");
    }

    // Record LOA sent
    const existingLoas = await base44.entities.ClientAuthorisation.list();
    const existing = existingLoas.find(l => l.client_id === selectedClientId);
    if (existing) {
      await base44.entities.ClientAuthorisation.update(existing.id, { loa_sent_at: new Date().toISOString(), delivery_method: sendMethod });
    } else {
      await base44.entities.ClientAuthorisation.create({ client_id: selectedClientId, loa_sent_at: new Date().toISOString(), delivery_method: sendMethod });
    }
    onRefresh?.();
    setSending(false);
  };

  // --- Canvas drawing ---
  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if (e.touches) return { x: (e.touches[0].clientX - rect.left) * scaleX, y: (e.touches[0].clientY - rect.top) * scaleY };
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };
  const startDraw = (e) => { e.preventDefault(); const c = canvasRef.current; c.getContext("2d").beginPath(); c.getContext("2d").moveTo(...Object.values(getPos(e, c))); setDrawing(true); };
  const draw = (e) => { if (!drawing) return; e.preventDefault(); const c = canvasRef.current; const ctx = c.getContext("2d"); const p = getPos(e, c); ctx.lineTo(p.x, p.y); ctx.strokeStyle = "#1a1a1a"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.stroke(); setHasSig(true); };
  const stopDraw = () => setDrawing(false);
  const clearSig = () => { canvasRef.current?.getContext("2d").clearRect(0, 0, 500, 90); setHasSig(false); };

  const toggleProvider = (p) => setProviders(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);

  const handlePreviewSubmit = async () => {
    if (!hasSig) { toast.error("Please provide the signature"); return; }
    if (!previewClient) { toast.error("No client selected"); return; }
    setSubmitting(true);
    const sigDataUrl = canvasRef.current.toDataURL("image/png");
    const now = new Date().toISOString();
    const notes = JSON.stringify({ providers, otherProviders, signatureData: sigDataUrl });

    const existingLoas = await base44.entities.ClientAuthorisation.list();
    const existing = existingLoas.find(l => l.client_id === previewClient.id);
    if (existing) {
      await base44.entities.ClientAuthorisation.update(existing.id, { loa_signed_at: now, delivery_method: "in_person", notes });
    } else {
      await base44.entities.ClientAuthorisation.create({ client_id: previewClient.id, loa_sent_at: now, loa_signed_at: now, delivery_method: "in_person", notes });
    }
    onRefresh?.();
    setSubmitting(false);
    setSubmitted(true);
    toast.success("LOA signed and saved");
  };

  return (
    <div className="space-y-6">
      {/* Signing Link Banner */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="pt-5 pb-4">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <Link className="w-5 h-5 text-primary shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground mb-0.5">Client Signing Link</p>
              <p className="text-xs text-muted-foreground">Send this link to clients so they can sign their LOA digitally from any device</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 p-3 bg-card border border-border rounded-lg">
            <code className="text-xs text-muted-foreground flex-1 truncate">{SIGNING_URL}</code>
            <Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs shrink-0" onClick={handleCopyLink}>
              {linkCopied ? <CheckCircle className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              {linkCopied ? "Copied!" : "Copy Link"}
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs shrink-0" onClick={() => window.open(SIGNING_URL, "_blank")}>
              <ExternalLink className="w-3 h-3" /> Open
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Send Link to Client */}
      <Card>
        <CardContent className="pt-5 space-y-4">
          <p className="font-semibold text-sm">Send Signing Link to Client</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Select Client</Label>
              <Select value={selectedClientId} onValueChange={setSelectedClientId}>
                <SelectTrigger><SelectValue placeholder="Choose client..." /></SelectTrigger>
                <SelectContent>
                  {clients.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name} {c.surname} — {c.id_number}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Send Via</Label>
              <Select value={sendMethod} onValueChange={setSendMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="email"><span className="flex items-center gap-1.5"><Mail className="w-3 h-3" /> Email</span></SelectItem>
                  <SelectItem value="sms"><span className="flex items-center gap-1.5"><Phone className="w-3 h-3" /> SMS</span></SelectItem>
                  <SelectItem value="whatsapp"><span className="flex items-center gap-1.5"><MessageSquare className="w-3 h-3" /> WhatsApp</span></SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button className="w-full gap-2" onClick={handleSendLink} disabled={!selectedClientId || sending}>
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Send Signing Link
              </Button>
            </div>
          </div>
          {selectedClient && (
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              {selectedClient.email && <Badge variant="outline" className="gap-1"><Mail className="w-3 h-3" /> {selectedClient.email}</Badge>}
              {selectedClient.phone && <Badge variant="outline" className="gap-1"><Phone className="w-3 h-3" /> {selectedClient.phone}</Badge>}
            </div>
          )}
        </CardContent>
      </Card>

      {/* In-Office Signing Section */}
      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-sm">In-Office Digital Signing</p>
              <p className="text-xs text-muted-foreground mt-0.5">Sign the LOA right here with the client present</p>
            </div>
            {submitted && <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 gap-1"><CheckCircle className="w-3 h-3" /> Signed</Badge>}
          </div>

          {!submitted ? (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs">Select Client for Signing</Label>
                <Select value={previewClient?.id || ""} onValueChange={v => { setPreviewClient(clients.find(c => c.id === v)); setSubmitted(false); }}>
                  <SelectTrigger><SelectValue placeholder="Choose client..." /></SelectTrigger>
                  <SelectContent>
                    {clients.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name} {c.surname} — {c.id_number}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {previewClient && (
                <div className="border border-border rounded-xl overflow-hidden">
                  <div style={{ backgroundColor: "#fff", fontFamily: "Georgia, serif", color: "#1a1a1a", padding: "32px 36px" }}>
                    {/* Mini header */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                      <div>
                        <div style={{ fontSize: "14px", fontWeight: "700", letterSpacing: "0.15em" }}>MAFORI</div>
                        <div style={{ fontSize: "9px", letterSpacing: "0.12em", color: "#888" }}>INSURANCE BROKERS</div>
                      </div>
                      <img src="https://media.base44.com/images/public/69de3071529660af65972503/9942a138d_Maforiinsureance.png" alt="Mafori" style={{ width: "48px", height: "48px", objectFit: "contain", border: "1px solid #e5e0d8", borderRadius: "6px" }} />
                    </div>
                    <div style={{ textAlign: "center", fontWeight: "700", textDecoration: "underline", fontSize: "13px", marginBottom: "16px" }}>LETTER OF AUTHORISATION</div>
                    <div style={{ fontSize: "10px", color: "#666", textAlign: "center", marginBottom: "16px" }}>FSP No. 51562 — Mafori Insurance Brokers</div>

                    {/* Client info */}
                    <div style={{ fontSize: "11px", lineHeight: "2", marginBottom: "16px" }}>
                      <div>I, <strong>{previewClient.name} {previewClient.surname}</strong>, ID Number: <strong style={{ fontFamily: "monospace" }}>{previewClient.id_number}</strong></div>
                      <div>hereby authorise <strong>Mafori Insurance Brokers</strong> (FSP No. 51562) to request all information pertaining to any insurance policies, investment portfolios, retirement annuities, and any other financial products held in my name.</div>
                    </div>

                    {/* Providers */}
                    <div style={{ fontSize: "11px", marginBottom: "16px" }}>
                      <p style={{ fontWeight: "700", marginBottom: "8px" }}>AUTHORISED SERVICE PROVIDERS</p>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
                        {PROVIDERS.map(p => (
                          <label key={p} style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "10px" }}>
                            <div onClick={() => toggleProvider(p)} style={{ width: "13px", height: "13px", border: "1.5px solid #555", borderRadius: "2px", cursor: "pointer", background: providers.includes(p) ? "hsl(20,100%,42%)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                              {providers.includes(p) && <svg width="8" height="6" viewBox="0 0 9 7" fill="none"><path d="M1 3L3.5 5.5L8 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                            </div>
                            <span>{p}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Other providers */}
                    <div style={{ fontSize: "11px", marginBottom: "20px" }}>
                      <p style={{ fontWeight: "700", marginBottom: "6px" }}>Other Providers (optional)</p>
                      <input
                        style={{ width: "100%", border: "1px solid #ccc", borderRadius: "4px", padding: "6px 10px", fontSize: "11px", fontFamily: "sans-serif" }}
                        placeholder="List any additional providers..."
                        value={otherProviders}
                        onChange={e => setOtherProviders(e.target.value)}
                      />
                    </div>

                    {/* Signature */}
                    <div style={{ fontSize: "11px", marginBottom: "16px" }}>
                      <p style={{ fontWeight: "700", marginBottom: "6px" }}>CLIENT SIGNATURE <span style={{ color: "red" }}>*</span></p>
                      <div style={{ border: "1.5px dashed #bbb", borderRadius: "6px", background: "#fafafa", position: "relative", height: "80px" }}>
                        {!hasSig && (
                          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#bbb", pointerEvents: "none", gap: "6px", fontSize: "10px", fontFamily: "sans-serif" }}>
                            <PenLine size={12} /> Sign here using mouse or touch
                          </div>
                        )}
                        <canvas ref={canvasRef} width={500} height={80} style={{ width: "100%", height: "80px", display: "block", cursor: "crosshair", touchAction: "none" }}
                          onMouseDown={startDraw} onMouseMove={draw} onMouseUp={stopDraw} onMouseLeave={stopDraw}
                          onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={stopDraw} />
                      </div>
                      <button onClick={clearSig} style={{ marginTop: "3px", fontSize: "9px", color: "#888", background: "none", border: "none", cursor: "pointer", fontFamily: "sans-serif", display: "flex", alignItems: "center", gap: "3px" }}>
                        <RotateCcw size={9} /> Clear Signature
                      </button>
                    </div>

                    {/* Date */}
                    <div style={{ fontSize: "11px", marginBottom: "16px" }}>
                      <strong>Date of Signing:</strong> {format(new Date(), "dd MMMM yyyy")}
                    </div>
                  </div>

                  {/* Submit */}
                  <div className="p-4 bg-muted/30 border-t border-border">
                    <Button className="w-full gap-2" onClick={handlePreviewSubmit} disabled={submitting || !hasSig}>
                      {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                      Submit & Sign LOA
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-8">
              <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-3">
                <CheckCircle className="w-6 h-6 text-emerald-600" />
              </div>
              <p className="font-semibold text-sm">LOA Signed Successfully</p>
              <p className="text-xs text-muted-foreground mt-1">{previewClient?.name} {previewClient?.surname}'s LOA has been recorded.</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => { setSubmitted(false); setPreviewClient(null); setHasSig(false); setProviders([]); setOtherProviders(""); }}>
                Sign Another LOA
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}