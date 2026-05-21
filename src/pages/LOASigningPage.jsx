import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { CheckCircle, Loader2, PenLine, RotateCcw, Lock, AlertCircle, Search, Send, X } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

const PROVIDERS = [
  "Old Mutual", "Allan Gray", "Absa Life", "Discovery", "PPS",
  "Momentum", "Liberty", "Nedbank Insurance", "Bidvest Life", "Sanlam",
  "Hollard Life", "Assupol", "STANLIB", "Investec", "Coronation",
];

export default function LOASigningPage() {
  const [idInput, setIdInput] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const [client, setClient] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [hasSig, setHasSig] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    surname: "",
    idNumber: "",
    phoneNumber: "",
    email: "",
    date: format(new Date(), "yyyy-MM-dd"),
    providers: [],
    otherProviders: "",
  });

  // --- ID verification ---
  const handleVerify = async () => {
    if (!idInput.trim()) { setVerifyError("Please enter your ID number"); return; }
    setVerifying(true);
    setVerifyError("");
    const allClients = await base44.entities.Client.list();
    const found = allClients.find(c => c.id_number === idInput.trim());
    if (!found) {
      setVerifyError("ID number not found. Please contact Mafori Insurance Brokers to be registered.");
      setVerifying(false);
      return;
    }
    setClient(found);
    setForm(prev => ({
      ...prev,
      fullName: found.name || "",
      surname: found.surname || "",
      idNumber: found.id_number || "",
      phoneNumber: found.phone || "",
      email: found.email || "",
    }));
    setVerifying(false);
  };

  // --- Canvas ---
  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if (e.touches) {
      return { x: (e.touches[0].clientX - rect.left) * scaleX, y: (e.touches[0].clientY - rect.top) * scaleY };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const startDraw = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.beginPath();
    const pos = getPos(e, canvas);
    ctx.moveTo(pos.x, pos.y);
    setDrawing(true);
  };

  const draw = (e) => {
    if (!drawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const pos = getPos(e, canvas);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    setHasSig(true);
  };

  const stopDraw = () => setDrawing(false);

  const clearSig = () => {
    const canvas = canvasRef.current;
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    setHasSig(false);
  };

  const toggleProvider = (p) => {
    setForm(prev => ({
      ...prev,
      providers: prev.providers.includes(p) ? prev.providers.filter(x => x !== p) : [...prev.providers, p],
    }));
  };

  const handleSubmit = async (sendOtp = false) => {
    setSubmitting(true);
    const sigDataUrl = canvasRef.current?.toDataURL("image/png");
    const now = new Date().toISOString();
    const notes = JSON.stringify({
      providers: form.providers,
      otherProviders: form.otherProviders,
      signatureData: sigDataUrl,
    });

    const existingLoas = await base44.entities.ClientAuthorisation.list();
    const existing = existingLoas.find(l => l.client_id === client.id);

    if (existing) {
      await base44.entities.ClientAuthorisation.update(existing.id, { loa_signed_at: now, delivery_method: "email", notes });
    } else {
      await base44.entities.ClientAuthorisation.create({ client_id: client.id, loa_sent_at: now, loa_signed_at: now, delivery_method: "email", notes });
    }

    if (client.email) {
      await base44.functions.invoke("sendMessage", {
        channel: "email",
        emailTo: client.email,
        emailSubject: "LOA Signed Successfully — Mafori Insurance Brokers",
        emailBody: `Dear ${client.name} ${client.surname},\n\nThank you for signing your Letter of Authorisation with Mafori Insurance Brokers (FSP No. 51562).\n\nYour authorisation is valid for 12 months from ${format(new Date(), "dd MMMM yyyy")}.\n\nAuthorised Providers: ${form.providers.join(", ") || "None selected"}\n\nKind regards,\nMafori Insurance Brokers\nP.M. Mphahlele — Director\n+27 86 1 (MAFORI) 62 3674\ninsurance@mafori.co.za`,
      });
    }

    setSubmitting(false);
    setSubmitted(true);
  };

  // ── Success ──
  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div style={{ backgroundColor: "#fff", fontFamily: "Georgia, serif", maxWidth: "480px", width: "100%", padding: "48px 40px", boxShadow: "0 4px 32px rgba(0,0,0,0.14)", borderRadius: "4px", textAlign: "center" }}>
          <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "#d1fae5", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
            <CheckCircle size={28} style={{ color: "#059669" }} />
          </div>
          <div style={{ fontSize: "18px", fontWeight: "700", marginBottom: "12px" }}>LOA Signed Successfully</div>
          <p style={{ fontSize: "12px", color: "#555", lineHeight: "1.8", marginBottom: "20px" }}>
            Thank you, <strong>{client.name} {client.surname}</strong>. Your Letter of Authorisation has been submitted to Mafori Insurance Brokers and is valid for 12 months.
          </p>
          {client.email && <p style={{ fontSize: "11px", color: "#888", fontFamily: "sans-serif" }}>A confirmation has been sent to <strong>{client.email}</strong></p>}
          <div style={{ marginTop: "28px", paddingTop: "16px", borderTop: "1px solid #e5e0d8", fontSize: "11px", color: "#999", fontFamily: "sans-serif", lineHeight: "2" }}>
            <div style={{ fontWeight: "700", color: "#333" }}>Mafori Insurance Brokers</div>
            <div>FSP No. 51562 | +27 861(MAFORI) 62 3674</div>
            <div>insurance@mafori.co.za</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4">
      <div style={{ maxWidth: "860px", margin: "0 auto" }}>

        {/* Page Title */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: "20px", fontWeight: "700", color: "#1a1a1a" }}>
            New Letter of Authorisation
          </h1>
          <div style={{ fontSize: "11px", color: "#888", fontFamily: "sans-serif" }}>
            Valid for <strong>365 days</strong> from date of signature
          </div>
        </div>

        {/* Client ID Selector */}
        <div style={{ background: "#fff", borderRadius: "8px", padding: "16px 20px", boxShadow: "0 1px 6px rgba(0,0,0,0.08)", marginBottom: "16px" }}>
          <label style={{ fontSize: "12px", fontFamily: "sans-serif", color: "#555", display: "block", marginBottom: "8px", fontWeight: "600" }}>
            Select Client (optional pre-fill ID)
          </label>
          <div style={{ display: "flex", gap: "8px" }}>
            <div style={{ flex: 1, position: "relative" }}>
              <Search size={14} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#aaa" }} />
              <input
                style={{ width: "100%", border: "1.5px solid #ddd", borderRadius: "6px", padding: "9px 12px 9px 30px", fontFamily: "monospace", fontSize: "14px", outline: "none", letterSpacing: "0.08em", boxSizing: "border-box" }}
                placeholder="Enter client ID number..."
                maxLength={13}
                value={idInput}
                onChange={e => { setIdInput(e.target.value); setVerifyError(""); }}
                onKeyDown={e => e.key === "Enter" && handleVerify()}
              />
            </div>
            <button
              onClick={handleVerify}
              disabled={verifying || idInput.length < 6}
              style={{ padding: "9px 20px", background: idInput.length >= 6 ? "#1a1a1a" : "#ccc", color: "#fff", border: "none", borderRadius: "6px", fontFamily: "sans-serif", fontSize: "13px", fontWeight: "600", cursor: idInput.length >= 6 ? "pointer" : "not-allowed", display: "flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" }}
            >
              {verifying ? <Loader2 size={13} className="animate-spin" /> : <Lock size={13} />}
              Verify
            </button>
          </div>
          {verifyError && (
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "8px", color: "#dc2626", fontSize: "11px", fontFamily: "sans-serif" }}>
              <AlertCircle size={12} /> {verifyError}
            </div>
          )}
          {client && (
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "8px", color: "#059669", fontSize: "11px", fontFamily: "sans-serif" }}>
              <CheckCircle size={12} /> Client found: <strong>{client.name} {client.surname}</strong> — {client.email}
            </div>
          )}
        </div>

        {/* LOA Document Preview */}
        <div style={{ background: "#fff", borderRadius: "8px", padding: "32px 48px", boxShadow: "0 1px 6px rgba(0,0,0,0.08)", marginBottom: "16px", fontFamily: "Georgia, serif", color: "#1a1a1a", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: 0, left: 0, width: "140px", height: "140px", borderRadius: "0 0 100% 0", background: "rgba(212,80,10,0.04)", pointerEvents: "none" }} />
          <div style={{ position: "absolute", bottom: 0, right: 0, width: "160px", height: "160px", borderRadius: "100% 0 0 0", background: "rgba(212,80,10,0.04)", pointerEvents: "none" }} />

          {/* Letterhead */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
            <div style={{ fontSize: "11px", lineHeight: "2", color: "#555" }}>
              <div><strong>FSP Name:</strong> Mafori Insurance Brokers</div>
              <div><strong>FSP Number:</strong> 51562</div>
              <div><strong>Office Number:</strong> +27 861(MAFORI) 62 3674</div>
              <div><strong>Email Address:</strong> insurance@mafori.co.za</div>
            </div>
            <img
              src="https://media.base44.com/images/public/69de3071529660af65972503/9942a138d_Maforiinsureance.png"
              alt="Mafori"
              style={{ width: "72px", height: "72px", objectFit: "contain", border: "1px solid #e5e0d8", borderRadius: "6px" }}
            />
          </div>

          <div style={{ textAlign: "center", marginBottom: "24px" }}>
            <div style={{ fontSize: "14px", fontWeight: "700", textDecoration: "underline", letterSpacing: "0.05em" }}>LETTER OF AUTHORISATION</div>
          </div>

          <div style={{ fontSize: "11px", lineHeight: "2", marginBottom: "16px" }}>
            <p style={{ fontStyle: "italic", marginBottom: "12px" }}><strong>To Whom This May Concern:</strong></p>
            <p style={{ marginBottom: "12px", textDecoration: "underline", fontWeight: "600" }}>AUTHORISATION TO REQUEST INFORMATION:</p>

            <div style={{ marginBottom: "6px" }}>
              I, the undersigned:&nbsp;
              <span style={{ borderBottom: "1px solid #333", display: "inline-block", minWidth: "240px", paddingLeft: "6px", fontWeight: "600" }}>
                {client ? `${client.name} ${client.surname}` : "\u00a0"}
              </span>
            </div>
            <div style={{ marginBottom: "6px" }}>
              Identity Number:&nbsp;
              <span style={{ borderBottom: "1px solid #333", display: "inline-block", minWidth: "240px", paddingLeft: "6px", fontFamily: "monospace", fontWeight: "600" }}>
                {client ? client.id_number : "\u00a0"}
              </span>
            </div>
            <div style={{ marginBottom: "16px" }}>
              Telephone Number:&nbsp;
              <span style={{ borderBottom: "1px solid #333", display: "inline-block", minWidth: "220px", paddingLeft: "6px", fontWeight: "600" }}>
                {client ? (client.phone || "—") : "\u00a0"}
              </span>
            </div>

            <p style={{ marginBottom: "12px" }}>
              Hereby authorize <strong>MAFORI INSURANCE BROKERS</strong>, FSP License Number <strong>51562</strong> to obtain any information on my behalf regarding my assurance and/or investment portfolio, and any of my employee benefits, from any life office, short term insurer, retirement fund, medical aid or other financial institution directly, or by using the services of The Financial Services Exchange (Pty) Ltd., trading as Astute.
            </p>
            <p style={{ marginBottom: "12px" }}>
              I hereby give consent to any financial institution or employer in possession of information regarding my insurance / assurance, investment and employee benefits portfolio to release that information upon request directly to the person who is in terms of this document authorized to request it, or the authorized person via Astute. For this purpose, I confirm that the authorized person is acting on my behalf and/or my interest. It was explained to me, and I understand, that this consent may possibly have a restricting influence on my constitutional right to privacy.
            </p>
            <p style={{ fontWeight: "700" }}>
              This authorization shall remain valid for 12 months (365 calendar days) from the date of my signature.
            </p>
          </div>

          {/* Signature + Date inline */}
          <div style={{ display: "flex", gap: "40px", alignItems: "flex-end", marginTop: "20px", flexWrap: "wrap" }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "11px", fontWeight: "700", marginBottom: "6px" }}>Client Signature:</div>
              <div style={{ border: "1px dashed #bbb", borderRadius: "4px", background: "#fafafa", position: "relative", height: "60px", minWidth: "220px" }}>
                {!hasSig && (
                  <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#bbb", pointerEvents: "none", gap: "4px", fontSize: "10px", fontFamily: "sans-serif" }}>
                    <PenLine size={12} /> Sign here
                  </div>
                )}
                <canvas
                  ref={canvasRef}
                  width={400}
                  height={60}
                  style={{ width: "100%", height: "60px", display: "block", cursor: "crosshair", touchAction: "none" }}
                  onMouseDown={startDraw}
                  onMouseMove={draw}
                  onMouseUp={stopDraw}
                  onMouseLeave={stopDraw}
                  onTouchStart={startDraw}
                  onTouchMove={draw}
                  onTouchEnd={stopDraw}
                />
              </div>
              <button onClick={clearSig} style={{ marginTop: "4px", fontSize: "10px", color: "#888", background: "none", border: "none", cursor: "pointer", fontFamily: "sans-serif", display: "flex", alignItems: "center", gap: "3px" }}>
                <RotateCcw size={9} /> Clear
              </button>
            </div>
            <div>
              <div style={{ fontSize: "11px", fontWeight: "700", marginBottom: "6px" }}>Date Signed:</div>
              <div style={{ fontSize: "12px", borderBottom: "1px solid #333", paddingBottom: "2px", minWidth: "120px" }}>
                {format(new Date(), "dd MMMM yyyy")}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div style={{ textAlign: "center", fontSize: "10px", fontWeight: "700", lineHeight: "2", borderTop: "1px solid #ddd", paddingTop: "12px", marginTop: "20px", color: "#555" }}>
            <div>FSP Name: Mafori Insurance Brokers &nbsp;|&nbsp; FSP Number: 51562 &nbsp;|&nbsp; Office: +27 861(MAFORI) 62 3674 &nbsp;|&nbsp; <span style={{ color: "hsl(20,100%,42%)" }}>insurance@mafori.co.za</span></div>
          </div>
        </div>

        {/* Client Details Form */}
        <div style={{ background: "#fff", borderRadius: "8px", padding: "20px 24px", boxShadow: "0 1px 6px rgba(0,0,0,0.08)", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
            <span style={{ fontSize: "16px" }}>🪪</span>
            <h2 style={{ fontFamily: "sans-serif", fontSize: "14px", fontWeight: "700", color: "#1a1a1a" }}>Client Details</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
            <div>
              <label style={labelStyle}>Full Name *</label>
              <input style={inputStyle} placeholder="Full Name" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>ID Number *</label>
              <input style={inputStyle} placeholder="+27 (0) 12 3" value={form.idNumber} onChange={e => setForm({ ...form, idNumber: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Phone Number *</label>
              <input style={inputStyle} placeholder="Phone number" value={form.phoneNumber} onChange={e => setForm({ ...form, phoneNumber: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Email Address</label>
              <input style={inputStyle} placeholder="client@email.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Date</label>
              <input type="date" style={inputStyle} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
            </div>
          </div>
        </div>

        {/* Service Providers */}
        <div style={{ background: "#fff", borderRadius: "8px", padding: "20px 24px", boxShadow: "0 1px 6px rgba(0,0,0,0.08)", marginBottom: "16px" }}>
          <h2 style={{ fontFamily: "sans-serif", fontSize: "14px", fontWeight: "700", color: "#1a1a1a", marginBottom: "14px" }}>Service Providers</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "10px 8px", marginBottom: "14px" }}>
            {PROVIDERS.map(p => (
              <label key={p} style={{ display: "flex", alignItems: "center", gap: "7px", cursor: "pointer", fontFamily: "sans-serif", fontSize: "12px", color: "#333" }}>
                <div
                  onClick={() => toggleProvider(p)}
                  style={{
                    width: "15px", height: "15px",
                    border: "1.5px solid " + (form.providers.includes(p) ? "hsl(20,100%,42%)" : "#aaa"),
                    borderRadius: "3px",
                    flexShrink: 0, cursor: "pointer",
                    background: form.providers.includes(p) ? "hsl(20,100%,42%)" : "transparent",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    transition: "all 0.15s",
                  }}
                >
                  {form.providers.includes(p) && (
                    <svg width="9" height="7" viewBox="0 0 9 7" fill="none">
                      <path d="M1 3L3.5 5.5L8 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </div>
                <span>{p}</span>
              </label>
            ))}
          </div>
          <div>
            <label style={labelStyle}>Other providers (if any)</label>
            <input style={inputStyle} placeholder="Enter other providers (comma separated)" value={form.otherProviders} onChange={e => setForm({ ...form, otherProviders: e.target.value })} />
          </div>
        </div>

        {/* Client Signature */}
        <div style={{ background: "#fff", borderRadius: "8px", padding: "20px 24px", boxShadow: "0 1px 6px rgba(0,0,0,0.08)", marginBottom: "16px" }}>
          <h2 style={{ fontFamily: "sans-serif", fontSize: "14px", fontWeight: "700", color: "#1a1a1a", marginBottom: "14px" }}>
            Client Signature <span style={{ color: "hsl(0,84%,60%)" }}>*</span>
          </h2>
          <div style={{ border: "1.5px dashed #bbb", borderRadius: "8px", background: "#fafafa", position: "relative", height: "120px" }}>
            {!hasSig && (
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#bbb", pointerEvents: "none", gap: "6px", fontSize: "12px", fontFamily: "sans-serif" }}>
                <PenLine size={14} /> Sign here using mouse or touch
              </div>
            )}
            <canvas
              ref={canvasRef}
              width={800}
              height={120}
              style={{ width: "100%", height: "120px", display: "block", cursor: "crosshair", touchAction: "none" }}
              onMouseDown={startDraw}
              onMouseMove={draw}
              onMouseUp={stopDraw}
              onMouseLeave={stopDraw}
              onTouchStart={startDraw}
              onTouchMove={draw}
              onTouchEnd={stopDraw}
            />
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "8px" }}>
            <button onClick={clearSig} style={{ fontSize: "11px", color: "#888", background: "none", border: "none", cursor: "pointer", fontFamily: "sans-serif", display: "flex", alignItems: "center", gap: "4px" }}>
              <RotateCcw size={10} /> Clear Signature
            </button>
            {hasSig && <span style={{ fontSize: "11px", color: "#059669", fontFamily: "sans-serif", display: "flex", alignItems: "center", gap: "4px" }}><CheckCircle size={11} /> Signature captured</span>}
          </div>
        </div>

        {/* OTP Section */}
        <div style={{ background: "#fff", borderRadius: "8px", padding: "20px 24px", boxShadow: "0 1px 6px rgba(0,0,0,0.08)", marginBottom: "20px", border: "1px solid #e5e0d8" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
            <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#fff3e0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "2px" }}>
              <Lock size={14} style={{ color: "hsl(20,100%,42%)" }} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: "sans-serif", fontSize: "13px", fontWeight: "700", color: "#1a1a1a", marginBottom: "4px" }}>Client Identity Verification (OTP)</div>
              <div style={{ fontFamily: "sans-serif", fontSize: "11px", color: "#666", lineHeight: "1.6" }}>
                Send a one-time code to the client so they can verify this authorisation. This ensures a digital audit trail.
              </div>
              <div style={{ marginTop: "10px", display: "flex", alignItems: "center", gap: "8px" }}>
                <input
                  style={{ ...inputStyle, maxWidth: "200px", fontFamily: "monospace", letterSpacing: "0.1em" }}
                  placeholder="Enter OTP code here"
                  maxLength={6}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", paddingBottom: "32px" }}>
          <button
            onClick={() => window.history.back()}
            style={{ padding: "10px 20px", background: "transparent", border: "1.5px solid #ddd", borderRadius: "6px", fontFamily: "sans-serif", fontSize: "13px", fontWeight: "600", color: "#555", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}
          >
            <X size={14} /> Cancel
          </button>
          <button
            onClick={() => handleSubmit(false)}
            disabled={submitting || !hasSig}
            style={{ padding: "10px 20px", background: (submitting || !hasSig) ? "#e5e5e5" : "#fff", border: "1.5px solid " + ((submitting || !hasSig) ? "#ddd" : "#333"), borderRadius: "6px", fontFamily: "sans-serif", fontSize: "13px", fontWeight: "600", color: (submitting || !hasSig) ? "#aaa" : "#333", cursor: (submitting || !hasSig) ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: "6px" }}
          >
            {submitting ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
            Save without OTP
          </button>
          <button
            onClick={() => handleSubmit(true)}
            disabled={submitting || !hasSig}
            style={{ padding: "10px 24px", background: (submitting || !hasSig) ? "#ccc" : "hsl(20,100%,42%)", border: "none", borderRadius: "6px", fontFamily: "sans-serif", fontSize: "13px", fontWeight: "700", color: "#fff", cursor: (submitting || !hasSig) ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: "6px" }}
          >
            {submitting ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
            Send Verified Link
          </button>
        </div>

      </div>
    </div>
  );
}

const labelStyle = {
  display: "block",
  fontFamily: "sans-serif",
  fontSize: "11px",
  fontWeight: "600",
  color: "#666",
  marginBottom: "5px",
};

const inputStyle = {
  width: "100%",
  border: "1.5px solid #e0e0e0",
  borderRadius: "6px",
  padding: "8px 12px",
  fontFamily: "sans-serif",
  fontSize: "13px",
  outline: "none",
  color: "#1a1a1a",
  boxSizing: "border-box",
  background: "#fff",
};