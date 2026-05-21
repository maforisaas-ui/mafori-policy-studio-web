import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Shield, Lock, FileText, CheckCircle, XCircle, Loader2, AlertTriangle, Eye, Download, Printer, ExternalLink } from "lucide-react";

export default function SecureDocViewer() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");

  const [step, setStep] = useState("verify"); // "verify" | "loading" | "granted" | "denied" | "error"
  const [idNumber, setIdNumber] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [attemptsLeft, setAttemptsLeft] = useState(5);
  const [docData, setDocData] = useState(null);

  useEffect(() => {
    if (!token) setStep("error");
  }, [token]);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!idNumber.trim()) return;
    setVerifying(true);
    setErrorMsg("");
    try {
      const res = await base44.functions.invoke("secureDocument", {
        action: "verify",
        token,
        id_number: idNumber.trim(),
      });
      if (res.data?.success) {
        setDocData(res.data);
        setStep("granted");
      } else {
        setErrorMsg(res.data?.error || "Verification failed");
        if (res.data?.attempts_remaining !== undefined) {
          setAttemptsLeft(res.data.attempts_remaining);
        }
        if (res.data?.denied && res.data?.attempts_remaining === 0) {
          setStep("denied");
        }
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || "Verification failed. Please try again.");
    } finally {
      setVerifying(false);
    }
  };

  // ── Error / token missing ──
  if (step === "error" || !token) {
    return (
      <PageShell>
        <div className="text-center">
          <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-foreground mb-2">Invalid Link</h2>
          <p className="text-muted-foreground text-sm">This secure document link is invalid or missing. Please contact your advisor.</p>
        </div>
      </PageShell>
    );
  }

  // ── Permanently denied ──
  if (step === "denied") {
    return (
      <PageShell>
        <div className="text-center">
          <Lock className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Access Locked</h2>
          <p className="text-muted-foreground text-sm">Too many failed verification attempts. This link has been locked. Please contact your Mafori Group advisor.</p>
          <ContactBar />
        </div>
      </PageShell>
    );
  }

  // ── Verify step ──
  if (step === "verify") {
    return (
      <PageShell>
        <div className="w-full max-w-sm mx-auto">
          {/* Lock icon */}
          <div className="flex justify-center mb-6">
            <div className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center">
              <Shield className="w-10 h-10 text-primary" />
            </div>
          </div>

          <h2 className="text-xl font-bold text-center mb-1 font-heading">Secure Document Access</h2>
          <p className="text-sm text-muted-foreground text-center mb-6">
            To protect your confidential document, please verify your identity.
          </p>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-5 flex gap-2 items-start">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800">
              Enter your <strong>South African ID number</strong> or the identification number registered with Mafori Group to access this document.
            </p>
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">ID / Verification Number</label>
              <Input
                value={idNumber}
                onChange={e => setIdNumber(e.target.value)}
                placeholder="e.g. 9001015400081"
                className="h-12 text-center text-lg font-mono tracking-widest"
                maxLength={20}
                autoFocus
              />
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div>{errorMsg}</div>
                  {attemptsLeft > 0 && (
                    <div className="text-xs mt-0.5 text-red-500">{attemptsLeft} attempt{attemptsLeft !== 1 ? "s" : ""} remaining</div>
                  )}
                </div>
              </div>
            )}

            <Button type="submit" className="w-full h-12 gap-2 font-semibold" disabled={!idNumber.trim() || verifying}>
              {verifying ? <Loader2 className="w-5 h-5 animate-spin" /> : <Shield className="w-5 h-5" />}
              {verifying ? "Verifying…" : "Verify & Access Document"}
            </Button>
          </form>

          <ContactBar />
        </div>
      </PageShell>
    );
  }

  // ── Document granted ──
  if (step === "granted" && docData) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col">
        {/* Top bar */}
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <MaforiLogo small />
            <div className="border-l border-slate-700 pl-3">
              <div className="text-white text-sm font-semibold">{docData.document_name}</div>
              <div className="text-slate-400 text-xs flex items-center gap-1.5">
                <CheckCircle className="w-3 h-3 text-emerald-400" />
                <span>Verified: {docData.client_name}</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-500">{docData.document_type}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-emerald-900/40 border border-emerald-700/50 rounded-full text-emerald-400 text-xs">
              <Shield className="w-3 h-3" /> Secure Session
            </div>
            {docData.allow_download && (
              <Button size="sm" variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800 gap-1.5 text-xs"
                onClick={() => window.open(docData.document_url, "_blank")}>
                <Download className="w-3.5 h-3.5" /> Download
              </Button>
            )}
            {docData.allow_print && (
              <Button size="sm" variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800 gap-1.5 text-xs"
                onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" /> Print
              </Button>
            )}
          </div>
        </div>

        {/* PDF Viewer */}
        <div className="flex-1 relative">
          <iframe
            src={`${docData.document_url}#toolbar=${docData.allow_download ? 1 : 0}&navpanes=0&scrollbar=1`}
            className="w-full h-full absolute inset-0"
            style={{ minHeight: "calc(100vh - 60px)", border: "none" }}
            title={docData.document_name}
          />
          {/* Watermark overlay */}
          {docData.watermark && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.04] select-none" style={{ zIndex: 10 }}>
              <div className="text-white text-7xl font-black rotate-[-35deg] tracking-widest whitespace-nowrap">
                MAFORI GROUP · CONFIDENTIAL
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-900 border-t border-slate-800 px-4 py-2 text-center text-xs text-slate-500">
          This document is confidential and intended solely for {docData.client_name}. Mafori Group © {new Date().getFullYear()}
        </div>
      </div>
    );
  }

  return null;
}

function PageShell({ children }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <MaforiLogo />
        </div>
        {/* Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          {children}
        </div>
        <p className="text-center text-slate-500 text-xs mt-6">
          Mafori Group · Secure Document Portal · FSP Registered
        </p>
      </div>
    </div>
  );
}

function MaforiLogo({ small }) {
  return (
    <div className={`flex items-center gap-2 ${small ? "" : "flex-col"}`}>
      <div className={`${small ? "w-8 h-8" : "w-14 h-14"} rounded-xl bg-primary flex items-center justify-center font-heading font-black text-white ${small ? "text-sm" : "text-2xl"}`}>
        M
      </div>
      {!small && <div className="text-white font-heading font-bold text-xl tracking-widest">MAFORI GROUP</div>}
      {small && <span className="text-white font-heading font-bold text-sm tracking-widest">MAFORI GROUP</span>}
    </div>
  );
}

function ContactBar() {
  return (
    <div className="mt-6 pt-5 border-t border-border text-center">
      <p className="text-xs text-muted-foreground mb-1">Need help? Contact your Mafori Group advisor.</p>
      <a href="https://www.maforigroup.co.za" target="_blank" rel="noreferrer"
        className="text-xs text-primary hover:underline flex items-center justify-center gap-1">
        <ExternalLink className="w-3 h-3" /> www.maforigroup.co.za
      </a>
    </div>
  );
}