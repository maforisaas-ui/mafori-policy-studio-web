import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import html2canvas from "html2canvas";
import { Camera, Loader2 } from "lucide-react";

export default function FloatingCaptureButton() {
  const [isProcessing, setIsProcessing] = useState(false);
  const navigate = useNavigate();

  const captureAndImport = async () => {
    setIsProcessing(true);
    try {
      const canvas = await html2canvas(document.body, { 
        allowTaint: true,
        useCORS: true,
        backgroundColor: null 
      });
      
      canvas.toBlob(async (blob) => {
        const file = new File([blob], "astute-screenshot.png", { type: "image/png" });
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        
        const result = await base44.integrations.Core.InvokeLLM({
          prompt: `This is an Astute FSE Consolidated Client Portfolio Summary report. Extract the following:

1. client_name: The client's full name from the "Client Name" column (first name + surname)
2. client_id_number: The 13-digit SA ID number from the "Client ID No" column

3. policies: Extract EVERY SINGLE ROW from the "Consolidated Client Portfolio - Summary" table. This table often has 15-25+ providers. You MUST include ALL of them without exception.

For EACH Content/Product Provider row, create one policy entry:
   - product_provider: exact provider name as shown (e.g. "Old Mutual South Africa", "Liberty Group Limited", "Momentum", "Metropolitan", "Discovery Life", "PPS", "Hollard Life", "ABSA Life", "Sanlam", "Nedbank Insurance", "Bidvest Life", "Assupol", "FNB", "Sanlam Collective Investments", "Old Mutual Wealth and Unit Trusts", "Momentum Wealth", "STANLIB", "Allan Gray (Manco & LISP)", "Discovery Invest", "Assupol Investment", "INN8")
   - product_type: copy exactly if shown, otherwise leave blank
   - status: use "Active" ONLY if there are real active policy details. Use "Inactive" for ANY error message including: "Unable to match this client", "Client record not found", "Awaiting Content Provider's response. Please do not re-submit", or any similar message
   - details: copy the EXACT full message from the Active/Inactive/Packages column verbatim (e.g. "Client record not found. (2001)" or "Awaiting Content Provider's response. Please do not re-submit this request. (100)")
   - policy_number: copy if shown, otherwise leave blank
   - premium: copy if shown, otherwise leave blank
   - benefit: copy if shown, otherwise leave blank

CRITICAL RULES:
- The table typically has 15 to 25 provider rows — do NOT stop after a few rows
- Scroll through the ENTIRE table and capture every single provider row
- Do NOT merge rows or skip any provider
- Do NOT summarise — extract each provider as a separate entry
- If a provider appears multiple times (different product types), create a separate entry for each row`,
          file_urls: [file_url],
          response_json_schema: {
            type: "object",
            properties: {
              client_name: { type: "string" },
              client_id_number: { type: "string" },
              policies: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    product_provider: { type: "string" },
                    product_type: { type: "string" },
                    status: { type: "string" },
                    policy_number: { type: "string" },
                    premium: { type: "string" },
                    details: { type: "string" },
                    benefit: { type: "string" },
                  }
                }
              }
            }
          }
        });

        const policies = (result.policies || []).map(p => ({
          ...p,
          status: /^active$/i.test((p.status || "").trim()) ? "Active" : "Inactive",
        }));

        sessionStorage.setItem("importedReport", JSON.stringify({
          client_name: result.client_name || "",
          client_id_number: result.client_id_number || "",
          policies,
          source: "Floating Screenshot",
        }));

        navigate("/simplified");
        setIsProcessing(false);
      });
    } catch (error) {
      alert("Failed to capture report: " + error.message);
      setIsProcessing(false);
    }
  };

  return (
    <button
      onClick={captureAndImport}
      disabled={isProcessing}
      className="fixed bottom-6 right-6 w-14 h-14 rounded-full bg-accent hover:bg-accent/90 text-accent-foreground shadow-lg flex items-center justify-center transition-all disabled:opacity-50 disabled:cursor-not-allowed z-50"
      title="Capture and import Astute report"
    >
      {isProcessing ? (
        <Loader2 className="w-6 h-6 animate-spin" />
      ) : (
        <Camera className="w-6 h-6" />
      )}
    </button>
  );
}