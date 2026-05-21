import React, { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Code, FileUp, Loader2, CheckCircle, Printer, Link2, AlertCircle, Puzzle, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ASTUTE_EXTRACT_PROMPT, EXTRACT_SCHEMA, normaliseAndNavigate, extractFromPdfFile, saveReportToDb } from "@/lib/astuteExtract";

export default function ImportAstute() {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [captureUrl, setCaptureUrl] = useState("");
  const [urlStatus, setUrlStatus] = useState("");
  const [localPdfUrl, setLocalPdfUrl] = useState("");
  const [localPdfStatus, setLocalPdfStatus] = useState("");
  const [localPdfProcessing, setLocalPdfProcessing] = useState(false);
  const [captureStep, setCaptureStep] = useState(0); // 0=idle, 1=reading, 2=extracting, 3=done, -1=error
  const [captureError, setCaptureError] = useState("");
  const functionUrl = 'https://app--maforipolicystudio.base44.app/api/apps/69de3071529660af65972503/functions/captureFromAstute';





  const navigate = useNavigate();

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(e.type === "dragenter" || e.type === "dragover");
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) selectFile(dropped);
  }, []);

  const selectFile = (f) => {
    setFile(f);
    if (f.type === "application/pdf") {
      const url = URL.createObjectURL(f);
      setPreviewUrl(url);
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files?.[0]) selectFile(e.target.files[0]);
  };

  const processFile = async (fileArg) => {
    const f = fileArg || file;
    if (!f) return;
    setIsProcessing(true);
    try {
      const data = await extractFromPdfFile(f);
      if (data?.client_name || data?.client_id_number) {
        await saveReportToDb(data, "PDF Upload");
        normaliseAndNavigate(data, "PDF Upload", navigate);
      }
    } finally {
      setIsProcessing(false);
      setFile(null);
    }
  };

  const captureLocalPdf = () => {
    setCaptureStep(1);
    setCaptureError("");
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "application/pdf";
    inp.style.display = "none";
    document.body.appendChild(inp);
    inp.addEventListener("change", async () => {
      const file = inp.files?.[0];
      document.body.removeChild(inp);
      if (!file) { setCaptureStep(0); return; }
      setCaptureStep(2);
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const base64 = e.target.result.split(",")[1];
          const byteString = atob(base64);
          const ab = new ArrayBuffer(byteString.length);
          const ia = new Uint8Array(ab);
          for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
          const pdfFile = new File([ab], file.name, { type: "application/pdf" });
          const data = await extractFromPdfFile(pdfFile);
          if (data?.client_name || data?.client_id_number) {
            await saveReportToDb(data, "Local PDF");
            setCaptureStep(3);
            setTimeout(() => normaliseAndNavigate(data, "Local PDF", navigate), 1000);
          } else {
            setCaptureStep(-1);
            setCaptureError("Could not extract data from PDF. Please try again.");
          }
        } catch (err) {
          setCaptureStep(-1);
          setCaptureError(err.message || "Failed to process PDF. Please try again.");
        }
      };
      reader.onerror = () => { setCaptureStep(-1); setCaptureError("Failed to read the file."); };
      reader.readAsDataURL(file);
    });
    inp.addEventListener("cancel", () => { document.body.removeChild(inp); setCaptureStep(0); });
    inp.click();
  };

  const processLocalPdfUrl = async () => {
    const url = localPdfUrl.trim();
    if (!url) return;
    // Extract the file:/// path from the URL (handles import-handler redirect format)
    let filePath = url;
    if (url.includes("import-handler")) {
      const params = new URLSearchParams(url.split("?")[1] || "");
      const src = params.get("src") || "";
      filePath = decodeURIComponent(src);
    }
    setLocalPdfProcessing(true);
    setLocalPdfStatus("Opening PDF... please wait.");
    // Open the file:/// URL in a new tab so user can see it, then instruct them to use the local PDF bookmarklet
    const pdfTab = window.open(filePath, "_blank");
    if (!pdfTab) {
      setLocalPdfStatus("❌ Pop-up blocked. Please allow pop-ups for this site and try again.");
      setLocalPdfProcessing(false);
      return;
    }
    setLocalPdfStatus("✅ PDF opened in a new tab. Now click the 📄 Capture Local PDF bookmarklet while on that tab to send it to Mafori.");
    setLocalPdfProcessing(false);
  };

  const captureFromUrl = () => {
    if (!captureUrl.trim()) return;
    // Open the Astute URL in a new tab with the bookmarklet script injected
    // The bookmarklet captures the HTML and redirects back here
    const bookmarkletScript = `
      var h = document.documentElement.outerHTML;
      sessionStorage.setItem('bookmarkletHtml', h);
      sessionStorage.setItem('bookmarkletUrl', window.location.href);
      window.location.href = '${window.location.origin}/import-handler';
    `;
    setUrlStatus("Opening Astute report page... The page will capture automatically and redirect back here.");
    const newTab = window.open(captureUrl.trim(), "_blank");
    if (!newTab) {
      setUrlStatus("Pop-up blocked. Please allow pop-ups for this site, then try again.");
      return;
    }
    // Inject the capture script once the tab has loaded
    const checkLoaded = setInterval(() => {
      try {
        if (newTab.closed) {
          clearInterval(checkLoaded);
          setUrlStatus("Tab closed before capture. Please try again.");
          return;
        }
        // Try to inject — this only works if same-origin (unlikely for Astute)
        // If cross-origin, instruct user to click the bookmarklet instead
        newTab.eval(bookmarkletScript);
        clearInterval(checkLoaded);
      } catch {
        // Cross-origin block — instruct user to manually click bookmarklet in the new tab
        clearInterval(checkLoaded);
        setUrlStatus("Astute blocks automatic injection. The page has been opened in a new tab — please click the '📋 Capture Mafori Report' bookmarklet button in your bookmarks bar while on that tab.");
      }
    }, 2000);
  };



  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <div>
        <h1 className="text-2xl lg:text-3xl font-heading font-bold">Import Astute Report</h1>
        <p className="text-muted-foreground text-sm mt-1">Choose how to capture the Astute report</p>
      </div>

      <Tabs defaultValue="bookmarklet">
        <TabsList className="bg-card border border-border h-auto p-1 gap-1 flex-wrap">
          <TabsTrigger value="bookmarklet" className="flex items-center gap-1.5 data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <Code className="w-3.5 h-3.5" /> Bookmarklet
          </TabsTrigger>
          <TabsTrigger value="upload" className="flex items-center gap-1.5">
            <FileUp className="w-3.5 h-3.5" /> PDF Capture
          </TabsTrigger>
          <TabsTrigger value="localpdf" className="flex items-center gap-1.5">
            <FolderOpen className="w-3.5 h-3.5" /> Local PDF
          </TabsTrigger>
          <TabsTrigger value="url" className="flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" /> URL Capture
          </TabsTrigger>
          <TabsTrigger value="api" className="flex items-center gap-1.5">
            <span className="text-xs font-mono">&gt;_</span> API
          </TabsTrigger>
          <TabsTrigger value="extension" className="flex items-center gap-1.5">
            <Puzzle className="w-3.5 h-3.5" /> Extension
          </TabsTrigger>
          <TabsTrigger value="printer" className="flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" /> Virtual Printer
          </TabsTrigger>
        </TabsList>

        {/* File Upload Tab */}
        <TabsContent value="upload">
          <Card className="mt-4">
            <CardContent className="pt-8 pb-8">
              <div className="max-w-sm mx-auto text-center space-y-6">
                <div>
                  <h3 className="font-heading font-bold text-xl">📂 Capture from PDF</h3>
                  <p className="text-sm text-muted-foreground mt-1">Select the Astute PDF from your PC — Mafori will scan and extract everything automatically</p>
                </div>

                {!isProcessing && !file && (
                  <>
                    <div
                      onDragEnter={handleDrag}
                      onDragOver={handleDrag}
                      onDragLeave={handleDrag}
                      onDrop={handleDrop}
                      onClick={() => document.getElementById("file-input").click()}
                      className={`w-32 h-32 rounded-full border-4 border-dashed flex items-center justify-center mx-auto cursor-pointer transition-all ${dragActive ? "border-primary bg-primary/10 scale-105" : "border-accent/60 bg-accent/5 hover:border-accent hover:bg-accent/10 hover:scale-105"}`}
                    >
                      <FileUp className="w-12 h-12 text-accent" />
                    </div>
                    <Button
                      onClick={() => document.getElementById("file-input").click()}
                      className="w-full h-14 text-base font-bold bg-accent text-accent-foreground hover:bg-accent/90 rounded-xl shadow-lg"
                    >
                      <FileUp className="w-5 h-5 mr-2" /> Select PDF to Capture
                    </Button>
                    <p className="text-xs text-muted-foreground">Or drag & drop the PDF onto the circle above</p>
                    <input id="file-input" type="file" accept=".pdf" onChange={(e) => { if (e.target.files?.[0]) { selectFile(e.target.files[0]); processFile(e.target.files[0]); } }} className="hidden" />
                  </>
                )}

                {isProcessing && (
                  <div className="space-y-4">
                    <div className="w-32 h-32 rounded-full bg-amber-50 border-4 border-amber-200 flex items-center justify-center mx-auto">
                      <Loader2 className="w-12 h-12 text-amber-500 animate-spin" />
                    </div>
                    <div className="space-y-2 text-left">
                      {["Reading PDF document...", "Scanning for client details...", "AI extracting policies & providers..."].map((label, i) => (
                        <div key={i} className="flex items-center gap-3 p-3 rounded-lg border bg-amber-50 border-amber-200 text-amber-800 text-sm font-medium">
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          {label}
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">{file?.name}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>




        {/* Local PDF Tab */}
        <TabsContent value="localpdf">
          <Card className="mt-4">
            <CardContent className="pt-8 pb-8">
              <div className="max-w-sm mx-auto text-center space-y-6">
                <div>
                  <h3 className="font-heading font-bold text-xl">📄 Capture Local PDF</h3>
                  <p className="text-sm text-muted-foreground mt-1">For PDFs saved on your PC, Desktop or OneDrive</p>
                </div>

                {captureStep === 0 && (
                  <>
                    <div className="w-24 h-24 rounded-full bg-purple-50 border-2 border-purple-200 flex items-center justify-center mx-auto">
                      <FolderOpen className="w-10 h-10 text-purple-500" />
                    </div>
                    <Button
                      onClick={captureLocalPdf}
                      className="w-full h-14 text-base font-bold bg-purple-600 hover:bg-purple-700 text-white rounded-xl shadow-lg"
                    >
                      <FolderOpen className="w-5 h-5 mr-2" /> Select & Capture PDF
                    </Button>
                    <p className="text-xs text-muted-foreground">Click the button, select your Astute PDF — Mafori reads and extracts it instantly. Nothing is downloaded or saved.</p>
                  </>
                )}

                {(captureStep === 1 || captureStep === 2) && (
                  <div className="space-y-4">
                    <div className="w-24 h-24 rounded-full bg-purple-50 border-2 border-purple-200 flex items-center justify-center mx-auto">
                      <Loader2 className="w-10 h-10 text-purple-500 animate-spin" />
                    </div>
                    <div className="space-y-2">
                      {[
                        { step: 1, label: "Reading PDF file..." },
                        { step: 2, label: "AI extracting client & policies..." },
                      ].map(s => (
                        <div key={s.step} className={`flex items-center gap-3 p-3 rounded-lg border text-sm font-medium transition-all ${captureStep >= s.step ? "bg-purple-50 border-purple-200 text-purple-800" : "bg-muted border-border text-muted-foreground"}`}>
                          {captureStep > s.step ? <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" /> : captureStep === s.step ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/30 shrink-0" />}
                          {s.label}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {captureStep === 3 && (
                  <div className="space-y-4">
                    <div className="w-24 h-24 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center mx-auto">
                      <CheckCircle className="w-10 h-10 text-emerald-500" />
                    </div>
                    <p className="font-bold text-emerald-700">Done! Redirecting to editor...</p>
                  </div>
                )}

                {captureStep === -1 && (
                  <div className="space-y-4">
                    <div className="w-24 h-24 rounded-full bg-red-50 border-2 border-red-200 flex items-center justify-center mx-auto">
                      <AlertCircle className="w-10 h-10 text-red-500" />
                    </div>
                    <p className="text-sm text-red-700 font-medium">{captureError}</p>
                    <Button onClick={() => { setCaptureStep(0); setCaptureError(""); }} variant="outline" className="w-full">Try Again</Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* URL Capture Tab */}
        <TabsContent value="url">
          <Card className="mt-4">
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">URL Capture</h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 font-medium">Opens in new tab</span>
              </div>

              {/* Re-save bookmarklet warning */}
              <div className="flex gap-3 p-3 bg-red-50 border border-red-300 rounded-lg">
                <span className="text-red-600 text-lg shrink-0">⚠️</span>
                <div className="text-sm text-red-800">
                  <strong>Important:</strong> If you have an older version of the bookmarklet saved, please go to the <strong>Bookmarklet tab</strong> and <strong>re-drag the orange button</strong> to update it. The old version won't work correctly.
                </div>
              </div>

              {/* Clear step-by-step */}
              <div className="space-y-3">
                <div className="flex gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">1</span>
                  <div className="text-sm text-blue-900">
                    Paste the Astute report URL below and click <strong>Open Report</strong> — it will open in a new tab.
                  </div>
                </div>
                <div className="flex gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">2</span>
                  <div className="text-sm text-blue-900">
                    Wait for the Astute page to <strong>fully load</strong> in the new tab.
                  </div>
                </div>
                <div className="flex gap-3 p-3 bg-amber-50 border border-amber-300 rounded-lg">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-amber-500 text-white flex items-center justify-center text-xs font-bold">3</span>
                  <div className="text-sm text-amber-900">
                    <strong>While on the Astute tab</strong>, click <strong>📋 Capture Mafori Report</strong> in your bookmarks/favourites bar.<br/>
                    <span className="text-amber-700 text-xs mt-0.5 block">The bookmarklet will send the page to Mafori and redirect you automatically. Do NOT come back here manually.</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Astute Report URL</label>
                <Input
                  placeholder="https://aol.astutefse.com/Online/Ccp/Response/TransactionDetails?..."
                  value={captureUrl}
                  onChange={e => { setCaptureUrl(e.target.value); setUrlStatus(""); }}
                  className="font-mono text-xs"
                />
              </div>

              {urlStatus && (
                <div className="p-3 rounded-lg text-sm bg-blue-50 border border-blue-200 text-blue-800">
                  {urlStatus}
                </div>
              )}

              <Button
                onClick={captureFromUrl}
                disabled={!captureUrl.trim()}
                className="w-full bg-accent text-accent-foreground hover:bg-accent/90 font-semibold"
              >
                Open Report in New Tab →
              </Button>

              <p className="text-xs text-muted-foreground text-center">
                💡 Tip: You can also go <strong>directly to Astute</strong> without using this tab — just open the report and click the bookmarklet.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Bookmarklet Tab */}
        <TabsContent value="bookmarklet">
          <Card className="mt-4">
            <CardContent className="pt-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-lg">📋 Quick Capture Bookmarklet</h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-semibold">✅ Recommended Method</span>
              </div>

              {/* Step 1 — Drag button */}
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl space-y-3">
                <p className="font-bold text-blue-900">Step 1 — Add the button to your browser bar (one-time setup)</p>
                <p className="text-sm text-blue-800">Drag the orange button below up to your browser's <strong>Favourites / Bookmarks bar</strong> (the bar just below the address bar). Drop it there.</p>
                <div className="flex items-center gap-2 p-2 bg-red-50 border border-red-300 rounded-lg text-xs text-red-800 font-medium">
                  ⚠️ <strong>Must re-drag:</strong> If you have an old bookmarklet saved, delete it and drag this new one — the old one points to the wrong URL and will not work.
                </div>
                <div className="flex items-center gap-4 mt-1">
                  <a
                    href={`javascript:(function(){var appOrigin='https://maforipolicystudio.site';var u=window.location.href;var h=document.body.innerText||document.body.textContent||'';h=h.replace(/\\s{2,}/g,' ').trim().slice(0,25000);var encoded=btoa(unescape(encodeURIComponent(h)));var srcEncoded=encodeURIComponent(u);window.location.href=appOrigin+'/import-handler?html='+encoded+'&src='+srcEncoded;})();`}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-accent text-accent-foreground text-sm font-bold cursor-grab active:cursor-grabbing shadow-md select-none"
                    onClick={e => e.preventDefault()}
                    draggable="true"
                  >
                    📋 Capture Mafori Report
                  </a>
                  <span className="text-sm text-blue-700 font-medium">⬆ Drag this up to your bar</span>
                </div>

                {/* Browser-specific tips */}
                <div className="grid sm:grid-cols-2 gap-3 pt-1">
                  <div className="bg-white border border-blue-200 rounded-lg p-3 space-y-1">
                    <p className="text-xs font-bold text-blue-900">🌐 Microsoft Edge</p>
                    <ol className="text-xs text-blue-800 space-y-1 list-decimal list-inside">
                      <li>Press <strong>Ctrl+Shift+B</strong> to show the Favourites bar</li>
                      <li>Drag the orange button above to the bar</li>
                      <li>If drag doesn't work: right-click the button → <strong>Save to favourites</strong> → choose <strong>Favourites Bar</strong></li>
                    </ol>
                  </div>
                  <div className="bg-white border border-blue-200 rounded-lg p-3 space-y-1">
                    <p className="text-xs font-bold text-blue-900">🟡 Google Chrome</p>
                    <ol className="text-xs text-blue-800 space-y-1 list-decimal list-inside">
                      <li>Press <strong>Ctrl+Shift+B</strong> to show the Bookmarks bar</li>
                      <li>Drag the orange button above to the bar</li>
                      <li>If drag doesn't work: right-click → <strong>Bookmark link as…</strong> → choose <strong>Bookmarks Bar</strong></li>
                    </ol>
                  </div>
                </div>
              </div>

              {/* Step 2 */}
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                <p className="font-bold text-amber-900">Step 2 — Go to Astute and open the client report</p>
                <p className="text-sm text-amber-800">Switch to the <strong>Astute tab</strong> in your browser (you're already logged in). Navigate to the client's <strong>Consolidated Portfolio Summary</strong> report page.</p>
              </div>

              {/* Step 3 */}
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                <p className="font-bold text-emerald-900">Step 3 — Click the bookmarklet</p>
                <p className="text-sm text-emerald-800">While on the Astute report page, click <strong>"📋 Capture Mafori Report"</strong> in your Favourites/Bookmarks bar. The page will be captured and you'll be redirected back to Mafori automatically.</p>
              </div>

              <div className="p-3 bg-muted rounded-lg text-xs text-muted-foreground">
                <p className="font-medium text-foreground mb-1">Why this works:</p>
                <p>The bookmarklet runs inside your browser tab where you're already logged in to Astute. It captures the full page and sends it to Mafori for AI extraction — no passwords, no URLs to copy.</p>
              </div>

              {/* Multi-Page Capture Bookmarklet */}
              <div className="p-4 bg-blue-50 border border-blue-300 rounded-xl space-y-3">
                <p className="font-bold text-blue-900">📑 Multi-Page Capture (Summary + Beneficiaries)</p>
                <p className="text-sm text-blue-800">Use this when Astute splits the report across <strong>two pages</strong> — e.g. the Summary on page 1 and Beneficiaries on page 2. Click the bookmarklet on each page, then it combines both and sends to Mafori.</p>
                <div className="grid sm:grid-cols-3 gap-2 text-xs">
                  <div className="bg-white border border-blue-200 rounded-lg p-2 text-center">
                    <div className="text-2xl mb-1">1️⃣</div>
                    <p className="font-semibold text-blue-900">On Page 1</p>
                    <p className="text-blue-700">Click the bookmarklet — it saves page 1 and shows a banner</p>
                  </div>
                  <div className="bg-white border border-blue-200 rounded-lg p-2 text-center">
                    <div className="text-2xl mb-1">2️⃣</div>
                    <p className="font-semibold text-blue-900">Go to Page 2</p>
                    <p className="text-blue-700">Navigate to the beneficiaries / next page in Astute</p>
                  </div>
                  <div className="bg-white border border-blue-200 rounded-lg p-2 text-center">
                    <div className="text-2xl mb-1">✅</div>
                    <p className="font-semibold text-blue-900">Click Again</p>
                    <p className="text-blue-700">Click the bookmarklet again — combines both pages and sends to Mafori</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 mt-1">
                  <a
                    href={`javascript:(function(){var appOrigin='https://maforipolicystudio.site';var u=window.location.href;var h=document.body.innerText||document.body.textContent||'';h=h.replace(/\\s{2,}/g,' ').trim().slice(0,25000);var existing=sessionStorage.getItem('mafori_page1');if(!existing){sessionStorage.setItem('mafori_page1',h);sessionStorage.setItem('mafori_page1_url',u);var banner=document.createElement('div');banner.style.cssText='position:fixed;top:0;left:0;right:0;z-index:999999;background:#1d4ed8;color:white;padding:16px 20px;font-size:15px;font-weight:bold;text-align:center;font-family:sans-serif;box-shadow:0 4px 12px rgba(0,0,0,0.3);';banner.textContent='✅ Page 1 captured! Now navigate to the next page (Beneficiaries) and click this bookmarklet again.';document.body.appendChild(banner);setTimeout(function(){banner.remove();},6000);}else{var combined=existing+'\\n\\n--- PAGE 2 ---\\n\\n'+h;sessionStorage.removeItem('mafori_page1');sessionStorage.removeItem('mafori_page1_url');var encoded=btoa(unescape(encodeURIComponent(combined)));window.location.href=appOrigin+'/import-handler?html='+encoded+'&src='+encodeURIComponent(u);}})();`}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-blue-600 text-white text-sm font-bold cursor-grab active:cursor-grabbing shadow-md select-none"
                    onClick={e => e.preventDefault()}
                    draggable="true"
                  >
                    📑 Capture Multi-Page Report
                  </a>
                  <span className="text-sm text-blue-700 font-medium">⬆ Drag this up to your bar</span>
                </div>
                <p className="text-xs text-blue-600">⚠️ If you only need one page, just click it once — it will wait for a second page. To reset, close and reopen the Astute tab.</p>
              </div>

              {/* Click BEFORE downloading tip */}
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl space-y-2">
                <p className="font-bold text-emerald-900">💡 Pro Tip — Click the bookmarklet BEFORE pressing Download</p>
                <p className="text-sm text-emerald-800">
                  When you're on the Astute report page and Astute opens the PDF in a new tab, <strong>don't switch to the PDF tab</strong> — the bookmarklet can't read PDFs in the browser.<br/><br/>
                  Instead: <strong>While still on the Astute HTML report page</strong>, click <strong>📋 Capture Mafori Report</strong>. The HTML page has all the same data as the PDF — client name, ID, and all policies. You never need to open the PDF at all.
                </p>
              </div>

              {/* PDF capture explanation */}
              <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl space-y-2">
                <p className="font-bold text-amber-900">📄 Need to capture from a PDF?</p>
                <p className="text-sm text-amber-800">
                  Browsers <strong>block all scripts</strong> from reading a PDF that is open in a browser tab — so a bookmarklet cannot capture it. This is a browser security restriction that cannot be bypassed.
                </p>
                <div className="flex items-center gap-2 p-2 bg-white border border-amber-200 rounded-lg text-sm text-amber-900">
                  ✅ <span><strong>Solution:</strong> Download/save the PDF to your PC, then use the <strong>PDF Capture tab</strong> to upload it — Mafori will extract everything automatically.</span>
                </div>
              </div>

              {/* Beneficiary Preview */}
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="font-medium text-sm text-blue-900 mb-3">✨ What gets captured:</p>
                <div className="bg-white border border-blue-200 rounded-lg p-3 space-y-2">
                  <div className="text-xs">
                    <p className="font-semibold text-blue-900 mb-2">Beneficiaries (with details):</p>
                    <div className="space-y-1.5">
                      <div className="border border-blue-100 rounded p-2">
                        <p className="text-xs font-medium text-gray-700">M WYNN</p>
                        <p className="text-xs text-gray-500">2 policies — Old Mutual, Metropolitan</p>
                      </div>
                      <div className="border border-blue-100 rounded p-2">
                        <p className="text-xs font-medium text-gray-700">S RAMUMAKWE</p>
                        <p className="text-xs text-gray-500">1 policy — Sanlam</p>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-gray-600 mt-2">Each beneficiary shows the number of policies and which providers they're listed on.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* API Tab */}
        <TabsContent value="api">
          <Card className="mt-4">
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">API Integration</h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 font-medium">System-level hook</span>
              </div>
              <p className="text-sm text-muted-foreground">
                For enterprise systems, integrate directly via REST API. External applications (like RPA tools or Astute export scripts) can push reports programmatically without user intervention.
              </p>
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-xs text-muted-foreground mb-1.5 font-medium">Endpoint:</p>
                <code className="text-xs text-foreground/80">POST {window.location.origin}/api/import</code>
              </div>
              <p className="text-xs text-muted-foreground">Contact support for API credentials and documentation.</p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Extension Tab */}
        <TabsContent value="extension">
          <Card className="mt-4">
            <CardContent className="pt-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Browser Extension — IDM-Style Capture</h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-semibold">✅ Recommended</span>
              </div>

              <div className="p-4 bg-primary/5 border border-primary/20 rounded-xl space-y-2">
                <p className="text-sm font-bold text-foreground">Zero manual steps — no PDF, no upload</p>
                <p className="text-sm text-muted-foreground">
                  Install the Mafori Chrome extension once. Every time you open an Astute report, a popup appears asking
                  <strong> "Export to Mafori?"</strong>. One click and the report is automatically captured and processed.
                </p>
              </div>

              <ol className="space-y-3">
                {[
                  { n: 1, text: <>Go to the <a href="/extension" className="text-primary underline font-semibold">Browser Extension</a> page and download the extension source</> },
                  { n: 2, text: <>Create a folder, save each file, then load it in Chrome via <code className="bg-muted px-1 rounded text-xs font-mono">chrome://extensions</code> → <strong>Load unpacked</strong></> },
                  { n: 3, text: <>Browse Astute normally — the extension watches for report pages automatically</> },
                  { n: 4, text: <>When a report loads, a popup appears: <strong>"Export to Mafori?"</strong></> },
                  { n: 5, text: <>Click <strong>Export to Mafori</strong> — AI extracts client details and all policies instantly</> },
                ].map(s => (
                  <li key={s.n} className="flex gap-3 items-start text-sm">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">{s.n}</span>
                    <span className="text-foreground/80 leading-relaxed">{s.text}</span>
                  </li>
                ))}
              </ol>

              <a href="/extension" className="inline-flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors">
                <Puzzle className="w-4 h-4" /> Go to Extension Download Page →
              </a>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Virtual Printer Tab */}
        <TabsContent value="printer">
          <Card className="mt-4">
            <CardContent className="pt-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Virtual Printer — PDF Hijack</h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-semibold">Zero manual steps</span>
              </div>

              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                <p className="text-sm font-bold text-emerald-900">How it works</p>
                <p className="text-sm text-emerald-800">
                  The Mafori Desktop App installs a virtual printer called <strong>"Mafori Policy Printer"</strong>. 
                  When you click <strong>Download PDF</strong> or <strong>Print</strong> in Astute and choose this printer, 
                  the PDF is automatically intercepted and sent straight to Mafori Policy Studio for AI extraction — 
                  no saving, no uploading, no manual steps.
                </p>
              </div>

              <ol className="space-y-3">
                {[
                  { n: 1, text: <>Go to the <a href="/desktop" className="text-primary underline font-semibold">Desktop App</a> page and download the Electron source code</> },
                  { n: 2, text: <>Run <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">npm install && npm run build</code> to build the <strong>.exe</strong> installer</> },
                  { n: 3, text: <>Install it — the virtual printer <strong>"Mafori Policy Printer"</strong> is added automatically</> },
                  { n: 4, text: <>In Astute, open a client report and click <strong>Print / Download PDF</strong></> },
                  { n: 5, text: <>Select <strong>"Mafori Policy Printer"</strong> as the destination printer</> },
                  { n: 6, text: <>Mafori Policy Studio opens automatically with the report pre-loaded for AI extraction</> },
                ].map(s => (
                  <li key={s.n} className="flex gap-3 items-start text-sm">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">{s.n}</span>
                    <span className="text-foreground/80 leading-relaxed">{s.text}</span>
                  </li>
                ))}
              </ol>

              <div className="flex items-start gap-2 text-xs bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-800">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                Requires <strong>Windows 10/11</strong> with admin rights to install the virtual printer driver. macOS support coming soon.
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}