import { base44 } from "@/api/base44Client";

export const EXTRACT_SCHEMA = {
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
          row_type: { type: "string" },
          active_count: { type: "number" },
          inactive_count: { type: "number" },
          packages_count: { type: "number" },
          error_message: { type: "string" },
          details: { type: "string" },
          status: { type: "string" },
          beneficiary: { type: "string" },
        }
      }
    }
  }
};

export const ASTUTE_EXTRACT_PROMPT = `You are extracting data from an Astute FSE "Consolidated Client Portfolio - Summary" report (PDF or HTML).

═══ STEP 1 — CLIENT IDENTITY ═══
Find the small table near the TOP of the page with these columns: "Client ID No" | "Client Name" | "Date of Birth" | "Content Provider" | "Time Requested" | "User Name" | "Reference"
- client_id_number: the 13-digit number in the "Client ID No" column (e.g. "8410260726081")
- client_name: the name in the "Client Name" column — may be "FIRSTNAME SURNAME" or "INITIAL SURNAME" (e.g. "S RAMUMAKWE")

═══ STEP 2 — POLICIES TABLE ═══
The main table is titled "Consolidated Client Portfolio - Summary" and has these columns:
  Column 1: "Content/Product Provider"  (provider name)
  Column 2: "Product Type"              (e.g. "Whole Life", "Funeral Policy", "Investment")
  Column 3: "Active"                    (number of active policies — a COUNT, not a status label)
  Column 4: "Inactive"                  (number of inactive policies — a COUNT, not a status label)
  Column 5: "Packages"                  (either a message like "Client record not found. (2001)" OR package details for active policies)
  Column 6: "Beneficiary"               (beneficiary name(s) for this row — may be blank)

For EACH row in the table, create one entry:
  - product_provider: provider name (carry forward from above row if blank in Col 1)
  - product_type: the product type text, blank if error row
  - row_type: "data" for normal rows, "total" for TOTAL summary rows, "error" for rows with error messages
  - active_count: number from Active column (0 if blank)
  - inactive_count: number from Inactive column (0 if blank)
  - packages_count: number from Packages column if it's a plain number (0 if blank or text)
  - error_message: the error text if row_type="error" (e.g. "Client record not found. (2001)"), blank otherwise
  - details: any non-numeric package text, blank otherwise
  - status: "Active" if active_count > 0, "Inactive" otherwise
  - beneficiary: the beneficiary name(s) from the Beneficiary column — copy the raw text exactly as shown (e.g. "M WYNN - Beneficiary - Primary" or "A SMITH (100%)"). Leave blank if the column is empty or says "None".

CRITICAL RULES:
- Extract ALL rows including TOTAL rows and error rows — do NOT skip any
- The table has 15 to 25+ rows — extract ALL of them
- Carry provider name forward when Col 1 is blank
- Do NOT use column headers as data values`;

export const normaliseAndNavigate = (data, source, navigate) => {
  const policies = (data.policies || []).map(p => ({
    ...p,
    row_type: p.row_type || "data",
    active_count: Number(p.active_count) || 0,
    inactive_count: Number(p.inactive_count) || 0,
    packages_count: Number(p.packages_count) || 0,
    status: (Number(p.active_count) > 0) ? "Active" : "Inactive",
  }));
  sessionStorage.setItem("importedReport", JSON.stringify({
    client_name: data.client_name || "",
    client_id_number: data.client_id_number || "",
    policies,
    source,
  }));
  navigate("/simplified");
};

/**
 * Upload a File object, extract text, then run LLM extraction.
 * Returns the extracted data object or throws on failure.
 */
export const extractFromPdfFile = async (file) => {
  const { file_url } = await base44.integrations.Core.UploadFile({ file });
  const extracted = await base44.integrations.Core.ExtractDataFromUploadedFile({
    file_url,
    json_schema: { type: "object", properties: { text: { type: "string" } } }
  });
  const rawText = typeof extracted?.output === "string"
    ? extracted.output
    : JSON.stringify(extracted?.output || "");
  const data = await base44.integrations.Core.InvokeLLM({
    prompt: `${ASTUTE_EXTRACT_PROMPT}\n\nDOCUMENT TEXT:\n${rawText.slice(0, 40000)}`,
    response_json_schema: EXTRACT_SCHEMA,
  });
  return data;
};

/**
 * Run LLM extraction directly on raw HTML/text (bookmarklet path).
 */
export const extractFromHtml = async (html) => {
  // Strip any residual HTML tags and collapse whitespace before sending to LLM
  const clean = html.replace(/<[^>]*>/g, " ").replace(/\s{2,}/g, " ").trim();
  const data = await base44.integrations.Core.InvokeLLM({
    prompt: `${ASTUTE_EXTRACT_PROMPT}\n\nDOCUMENT TEXT:\n${clean.slice(0, 35000)}`,
    response_json_schema: EXTRACT_SCHEMA,
  });
  return data;
};

export const saveReportToDb = async (data, source) => {
  return base44.entities.Report.create({
    client_name: data.client_name || "",
    client_id_number: data.client_id_number || "",
    policies_snapshot: JSON.stringify(data.policies || []),
    status: "Complete",
    source,
    report_date: new Date().toISOString().split("T")[0],
  });
};