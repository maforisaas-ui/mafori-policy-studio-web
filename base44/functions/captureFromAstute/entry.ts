import { createClientFromRequest } from 'npm:@base44/sdk@0.8.27';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    client_name: { type: 'string' },
    client_id_number: { type: 'string' },
    policies: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          product_provider: { type: 'string' },
          product_type: { type: 'string' },
          row_type: { type: 'string' },
          active_count: { type: 'number' },
          inactive_count: { type: 'number' },
          packages_count: { type: 'number' },
          error_message: { type: 'string' },
          details: { type: 'string' },
          status: { type: 'string' },
          beneficiary: { type: 'string' },
          policy_number: { type: 'string' },
          premium: { type: 'string' },
          benefit: { type: 'string' },
        }
      }
    }
  }
};

const EXTRACTION_PROMPT = `You are extracting data from an Astute FSE client portfolio page.

═══ STEP 1 — CLIENT IDENTITY ═══
Try EACH of these methods in order until you find the client name and ID:

METHOD A — Header table (classic format):
Look for a table with columns: Client ID No | Client Name | Date of Birth | Content Provider | Time Requested | User Name | Reference
- client_id_number: 13-digit number in "Client ID No" column
- client_name: name in "Client Name" column

METHOD B — TransactionDetails page (newer format):
This page has NO header table. Instead:
- client_name: Look for a name that appears repeatedly in "Owner : NAME" or "Payer : NAME" or "Insured : NAME" or "Beneficiary : NAME" patterns. The client's own name appears most frequently as Owner/Payer/Insured. Extract just the surname + initials e.g. "LL MAHLANGU".
- client_id_number: Look for a 13-digit number anywhere on the page. If not found, leave blank — DO NOT make one up.

METHOD C — Any other format:
Extract whatever name and ID number you can find. Look for patterns like "Client:" or "ID:" or any 13-digit number.

IMPORTANT: Never return "Unknown" for client_name. If you find ANY name on the page (even from Owner/Payer/Insured fields), use it.

═══ STEP 2 — SUMMARY TABLE ═══
Find the table titled "Consolidated Client Portfolio - Summary".

THE EXACT COLUMN LAYOUT IS:
| Content/Product Provider | Product Type | Active | Inactive | Packages |

Note: In the rendered HTML, "Active" and "Inactive" appear as sub-columns under a "Policies/Products" header. Ignore the group header — the actual data columns are:
  col1=Provider, col2=ProductType, col3=Active, col4=Inactive, col5=Packages

For EACH data row in this table, produce one JSON object:
- product_provider: text from col1. If col1 is blank/merged, carry forward the provider from the row above.
- product_type: text from col2. NEVER carry forward — each row has its own product type. For the TOTAL row, use "TOTAL".
- row_type: "data" | "total" | "error"
- active_count: integer from col3 (0 if blank or dash)
- inactive_count: integer from col4 (0 if blank or dash)
- packages_count: integer from col5 if it is a plain number (0 if blank, dash, or contains error text)
- error_message: only set if row_type="error" and col5 has error text like "Client record not found."
- status: "Active" if active_count > 0, else "Inactive"

CRITICAL RULES:
1. ONE ROW in the table = ONE object in the output. Never merge rows.
2. "Whole Life" and "Funeral Policy" under the same provider are TWO SEPARATE rows → TWO separate objects.
3. The number in "Active" column is ONLY for active_count. The number in "Inactive" column is ONLY for inactive_count. The number in "Packages" column is ONLY for packages_count. NEVER mix them.
4. If a cell is empty/blank, use 0 for number fields.
5. Include the TOTAL row (row_type="total").
6. Include error rows (row_type="error") even if they have no counts.

WORKED EXAMPLE (from the screenshot):
Row: Old Mutual | Whole Life | (blank) | 1 | (blank)
→ { product_provider:"Old Mutual", product_type:"Whole Life", active_count:0, inactive_count:1, packages_count:0, row_type:"data", status:"Inactive" }

Row: (blank→Old Mutual) | Funeral Policy | 8 | 9 | (blank)
→ { product_provider:"Old Mutual", product_type:"Funeral Policy", active_count:8, inactive_count:9, packages_count:0, row_type:"data", status:"Active" }

Row: (blank) | TOTAL | 8 | 10 | (blank)
→ { product_provider:"", product_type:"TOTAL", active_count:8, inactive_count:10, packages_count:0, row_type:"total", status:"Active" }

IF THE PAGE ALSO HAS A DETAIL SECTION (individual policy numbers with premiums):
Extract each individual policy as a separate row:
- product_provider, product_type, policy_number, status ("Active"/"Inactive"), premium, benefit, beneficiary, details
- row_type: "data", active_count: 1 if Active else 0, inactive_count: 1 if Inactive else 0, packages_count: 0

═══ STEP 3 — BENEFICIARIES / POLICY DETAIL PAGE (if present after "--- PAGE 2 ---") ═══
If the text contains "--- PAGE 2 ---", that section contains detailed policy breakdowns.

Each policy block in that section looks like:
  [Policy Number]
  [Product Type]
  [Status e.g. Active / Lapsed]
  [Insured Name]
  [Premium]
  ...
  Payer : X; Owner : X; Insured : X; Beneficiary : NAME (XX %) ; ...
  OR at the bottom: "NAME (XX%) - Beneficiary - Primary"

For EACH policy block found on page 2:
- Extract: policy_number, product_provider (from the section heading e.g. "Old Mutual"), product_type, status, premium
- Extract beneficiary: look for "Beneficiary : NAME (XX %)" OR "NAME (XX%) - Beneficiary" patterns — use the PRIMARY beneficiary name + percentage, e.g. "TA MAFABATHO (100%)"
- Extract beneficiary name only (no role labels), e.g. "TA MAFABATHO (100%)"

Then MATCH each page-2 policy to a page-1 summary row (by product_provider + product_type) and SET its beneficiary field.
If no match, create a new row with row_type="detail".

CRITICAL: Do NOT skip any policy block. Extract ALL beneficiaries from ALL policy blocks on page 2.

TEXT TO PARSE:`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
  }

  // createClientFromRequest works for service role even without a user token
  const base44 = createClientFromRequest(req);

  const { html, url, source } = await req.json();

  if (!html) {
    return new Response(JSON.stringify({ error: 'No HTML received' }), { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
  }

  // Clean input — handles both raw HTML and pre-cleaned plain text from bookmarklet
  const cleanHtml = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 25000);

  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt: EXTRACTION_PROMPT + '\n' + cleanHtml,
    response_json_schema: EXTRACT_SCHEMA,
    model: 'gpt_5_4',
  });

  // InvokeLLM with json schema returns the object directly OR nested under 'response'
  const parsed = result?.response || result;
  const clientName = parsed?.client_name || '';
  const clientIdNumber = parsed?.client_id_number || '';

  // Reject only if we have absolutely no client name
  if (!clientName || clientName === 'Unknown' || clientName.trim().length < 2) {
    return new Response(JSON.stringify({
      success: false,
      error: 'Could not extract client data from the captured page. Please ensure you are on the Astute Consolidated Portfolio Summary page and try again.'
    }), {
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
    });
  }

  const policies = (parsed?.policies || []).map(p => ({
    ...p,
    row_type: p.row_type || 'data',
    active_count: Number(p.active_count) || 0,
    inactive_count: Number(p.inactive_count) || 0,
    packages_count: Number(p.packages_count) || 0,
    status: (Number(p.active_count) > 0) ? 'Active' : 'Inactive',
  }));

  const report = await base44.asServiceRole.entities.Report.create({
    client_name: clientName,
    client_id_number: clientIdNumber,
    policies_snapshot: JSON.stringify(policies),
    status: 'Processing',
    source: source || 'bookmarklet',
    report_date: new Date().toISOString().split('T')[0],
  });

  return new Response(JSON.stringify({ success: true, reportId: report.id, client_name: clientName, policies_count: policies.length }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
});