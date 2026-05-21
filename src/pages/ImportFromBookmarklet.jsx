import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Loader2, AlertCircle, CheckCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { extractFromPdfFile, extractFromHtml, normaliseAndNavigate, saveReportToDb } from "@/lib/astuteExtract";

export default function ImportFromBookmarklet() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("processing");
  const [error, setError] = useState(null);

  useEffect(() => {
    const process = async () => {
      const params = new URLSearchParams(window.location.search);
      const htmlEncoded = params.get("html");
      const reportId = params.get("reportId");
      const hasError = params.get("error");

      // ── Path 0: Local PDF bookmarklet — PDF file passed as base64 ──
      const pdfBase64 = params.get("pdfbase64");
      if (pdfBase64) {
        try {
          const byteString = atob(decodeURIComponent(pdfBase64));
          const ab = new ArrayBuffer(byteString.length);
          const ia = new Uint8Array(ab);
          for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
          const pdfFile = new File([ab], "local-pdf.pdf", { type: "application/pdf" });
          const data = await extractFromPdfFile(pdfFile);
          if (data?.client_name || data?.client_id_number) {
            await saveReportToDb(data, "Local PDF");
            setStatus("success");
            setTimeout(() => normaliseAndNavigate(data, "Local PDF", navigate), 1500);
          } else {
            setStatus("error");
            setError("Failed to process local PDF. Please try again.");
          }
        } catch (err) {
          setStatus("error");
          setError(err.message || "Failed to process local PDF. Please try again.");
        }
        return;
      }

      // ── Path 1: new bookmarklet — HTML passed as base64 URL param ──
      if (htmlEncoded) {
        let html;
        try {
          html = decodeURIComponent(escape(atob(htmlEncoded)));
        } catch {
          html = htmlEncoded;
        }
        try {
          const data = await extractFromHtml(html);
          if (data?.client_name || data?.client_id_number) {
            await saveReportToDb(data, "Bookmarklet");
            setStatus("success");
            setTimeout(() => normaliseAndNavigate(data, "Bookmarklet", navigate), 1500);
          } else {
            setStatus("error");
            setError("Could not extract data from the captured page. Please try again.");
          }
        } catch (err) {
          setStatus("error");
          setError(err.message || "Failed to process captured page. Please try again.");
        }
        return;
      }

      // ── Path 2: old bookmarklet — already processed, reportId in URL ──
      if (reportId) {
        const report = await base44.entities.Report.filter({ id: reportId });
        const r = report?.[0];
        if (r) {
          const policies = JSON.parse(r.policies_snapshot || "[]");
          sessionStorage.setItem("importedReport", JSON.stringify({
            client_name: r.client_name || "",
            client_id_number: r.client_id_number || "",
            policies,
            source: r.source || "Bookmarklet",
          }));
          setStatus("success");
          setTimeout(() => navigate("/simplified"), 1500);
        } else {
          setStatus("error");
          setError("Report was processed but could not be found. Please try again.");
        }
        return;
      }

      // ── Path 3: error flag ──
      if (hasError) {
        const msg = params.get("msg");
        setStatus("error");
        setError(msg
          ? `Capture error: ${decodeURIComponent(msg)}`
          : "The capture failed. Please re-drag the bookmarklet from the Import page, then try again.");
        return;
      }

      setStatus("error");
      setError("No page content captured. Please click the bookmarklet while on the Astute report page.");
    };

    process();
  }, [navigate]);

  return (
    <div className="p-6 lg:p-8 flex items-center justify-center min-h-screen">
      <Card className="max-w-md w-full p-8">
        <div className="text-center space-y-4">
          {status === "processing" && (
            <>
              <Loader2 className="w-12 h-12 text-primary mx-auto animate-spin" />
              <h2 className="text-lg font-heading font-bold">Processing Report...</h2>
              <p className="text-sm text-muted-foreground">Extracting client and policy data. Please wait.</p>
            </>
          )}

          {status === "success" && (
            <>
              <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto" />
              <h2 className="text-lg font-heading font-bold">Success!</h2>
              <p className="text-sm text-muted-foreground">Report captured. Redirecting to editor...</p>
            </>
          )}

          {status === "error" && (
            <>
              <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
              <h2 className="text-lg font-heading font-bold">Capture Failed</h2>
              <p className="text-sm text-muted-foreground">{error}</p>
              <div className="flex gap-2 pt-4 justify-center">
                <Button variant="outline" onClick={() => window.history.back()}>
                  Go Back
                </Button>
                <Button onClick={() => navigate("/import")}>
                  Try Another Method
                </Button>
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}