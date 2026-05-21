import React from "react";
import { format } from "date-fns";

// Extract only actual beneficiary names, filtering out Planholders/Owners/Insureds.
// Handles formats like:
//   "A WYNN - Planholder, M WYNN - Beneficiary - Primary"
//   "Insured: X; Owner: Y; Beneficiary: Z"
//   "M WYNN (100%)"   (already clean)
function extractBeneficiaryOnly(value) {
  if (!value || !value.trim()) return "";

  // Format: "Name - Role, Name - Role" (Astute detailed view)
  if (value.includes(" - ")) {
    const parts = value.split(",").map(s => s.trim()).filter(Boolean);
    const benefs = parts.filter(part => {
      const lowerPart = part.toLowerCase();
      // Keep only if it has "beneficiar" and doesn't have "planholder" or other non-beneficiary roles
      return /beneficiar/i.test(part) && !/planholder|owner|insured|life assured/i.test(part);
    });
    if (benefs.length > 0) {
      // Return only the name part (before the first " - ")
      return benefs.map(b => b.replace(/ - .+$/, "").trim()).join(", ");
    }
    // If no beneficiary found, return empty
    return "";
  }

  // Format: "Beneficiary: Z" or "Insured: X; Beneficiary: Z"
  if (/Beneficiary[:\s]/i.test(value)) {
    const match = value.match(/Beneficiary[:\s]+([^;,]+)/i);
    if (match) return match[1].trim();
  }

  // Already clean value (e.g. "M WYNN (100%)")
  return value.trim();
}

export default function ReportView({ clientName, clientIdNumber, policies = [], reportDate, editable = false, onFieldChange, preparedBy, brokerName, managerName, beneficiarySummary = "" }) {
  const dataRows = policies.filter(p => (p.row_type || "data") === "data");
  const providers = [...new Set(dataRows.map(p => p.product_provider).filter(Boolean))];

  // Detect if this is detailed (individual policies with policy_number/premium) or summary (counts)
  const isDetailedView = dataRows.some(p => p.policy_number && p.policy_number.trim());

  // Use the TOTAL row for accurate counts, fallback to summing data rows
  let totalRow = policies.find(p => (p.row_type || "") === "total");
  const totalActive = isDetailedView
    ? dataRows.filter(p => p.status === "Active").length
    : (totalRow ? (totalRow.active_count || 0) : dataRows.reduce((s, p) => s + (p.active_count || 0), 0));
  const totalInactive = isDetailedView
    ? dataRows.filter(p => p.status !== "Active").length
    : (totalRow ? (totalRow.inactive_count || 0) : dataRows.reduce((s, p) => s + (p.inactive_count || 0), 0));

  // If no TOTAL row exists, create one for display
  if (!totalRow) {
    totalRow = {
      row_type: "total",
      active_count: totalActive,
      inactive_count: totalInactive,
      packages_count: 0,
    };
  }

  const editProps = (field, style = {}) => editable ? {
    contentEditable: true,
    suppressContentEditableWarning: true,
    onBlur: (e) => onFieldChange && onFieldChange(field, e.target.innerText),
    style: { ...style, outline: "none", cursor: "text", borderBottom: "1px dashed #d4500a" },
  } : { style };

  return (
    <div style={{ position: "relative", backgroundColor: "#ffffff", fontFamily: "'Inter', sans-serif", color: "#1a1a1a", border: "1px solid #e5e0d8", borderRadius: "12px", overflow: "hidden", maxWidth: "900px" }}>

      {/* Watermark — logo M, bottom-right like the reference document */}
      <div style={{
        position: "absolute",
        bottom: "60px",
        right: "-40px",
        width: "420px",
        height: "420px",
        pointerEvents: "none",
        userSelect: "none",
        zIndex: 0,
        opacity: 0.07,
        overflow: "hidden",
      }}>
        <img
          src="https://media.base44.com/images/public/69de3071529660af65972503/9942a138d_Maforiinsureance.png"
          alt=""
          crossOrigin="anonymous"
          style={{ width: "100%", height: "100%", objectFit: "contain", filter: "grayscale(100%) contrast(200%)" }}
        />
      </div>

      {/* All content above watermark */}
      <div style={{ position: "relative", zIndex: 1 }}>

        {/* Letterhead */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "28px 32px 20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <img
              src="https://media.base44.com/images/public/69de3071529660af65972503/9942a138d_Maforiinsureance.png"
              alt="Mafori"
              crossOrigin="anonymous"
              style={{ width: "68px", height: "68px", objectFit: "contain", border: "1px solid #e5e0d8", borderRadius: "8px" }}
            />
            <div>
              <div style={{ fontFamily: "'Playfair Display', serif", fontSize: "18px", letterSpacing: "0.3em", fontWeight: "700", color: "#1a1a1a" }}>MAFORI</div>
              <div style={{ fontSize: "10px", letterSpacing: "0.2em", color: "#888", fontWeight: "600", marginTop: "2px" }}>INSURANCE BROKERS</div>
            </div>
          </div>
          <div style={{ textAlign: "right", fontSize: "11px", color: "#777", lineHeight: "2" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
              <span>www.maforigroup.co.za</span>
              <span style={{ fontSize: "13px" }}>🌐</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
              <span>+27 86 1 (MAFORI) 62 3674</span>
              <span style={{ fontSize: "13px" }}>📞</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
              <span>Agri-Hub Office Park, 477 Witherite Street, Die Wilgers, Pretoria, 0184</span>
              <span style={{ fontSize: "13px" }}>📍</span>
            </div>
          </div>
        </div>

        {/* Gold divider */}
        <div style={{ height: "2px", background: "hsl(40,89%,51%)", margin: "0 32px 20px" }} />

        {/* Title */}
        <div style={{ textAlign: "center", fontFamily: "'Playfair Display', serif", fontWeight: "700", fontSize: "13px", letterSpacing: "0.12em", marginBottom: "20px", color: "#1a1a1a" }}>
          CONSOLIDATED CLIENT PORTFOLIO — SUMMARY
        </div>

        {/* Client Info Row */}
        <div style={{ margin: "0 32px 20px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px", padding: "14px 18px", borderRadius: "8px", border: "1px solid #e5e0d8", background: "#faf8f5" }}>
          <div>
            <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "4px" }}>CLIENT NAME</div>
            <div
              {...editProps("clientName", { fontWeight: "700", fontSize: "13px", color: "#1a1a1a" })}
            >{clientName || "—"}</div>
          </div>
          <div>
            <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "4px" }}>ID NUMBER</div>
            <div
              {...editProps("clientIdNumber", { fontWeight: "700", fontSize: "13px", color: "#1a1a1a", fontFamily: "monospace" })}
            >{clientIdNumber || "—"}</div>
          </div>
          <div>
            <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "4px" }}>DATE</div>
            <div style={{ fontWeight: "700", fontSize: "13px", color: "#1a1a1a" }}>{reportDate || format(new Date(), "dd MMMM yyyy")}</div>
          </div>
        </div>

        {/* Policy Table — same columns always: Provider | Product Type | Active | Inactive | Packages | Beneficiary */}
        <div style={{ margin: "0 32px 20px", borderRadius: "8px", overflow: "hidden", border: "1px solid #e5e0d8" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
            <thead>
              <tr style={{ background: "#1a1a1a", color: "#ffffff" }}>
                {["Content/Product Provider", "Product Type"].map(h => (
                  <th key={h} style={{ textAlign: "left", padding: "10px 12px", fontWeight: "600", fontSize: "10px", letterSpacing: "0.04em" }}>{h}</th>
                ))}
                <th colSpan={2} style={{ textAlign: "center", padding: "10px 12px", fontWeight: "600", fontSize: "10px", letterSpacing: "0.04em", borderLeft: "1px solid #333" }}>Policies/Products</th>
                <th style={{ textAlign: "left", padding: "10px 12px", fontWeight: "600", fontSize: "10px", letterSpacing: "0.04em" }}>Packages</th>
                <th style={{ textAlign: "left", padding: "10px 12px", fontWeight: "600", fontSize: "10px", letterSpacing: "0.04em" }}>Beneficiary</th>
              </tr>
              <tr style={{ background: "#2d2d2d", color: "#ffffff" }}>
                <th style={{ padding: "6px 12px" }}></th>
                <th style={{ padding: "6px 12px" }}></th>
                <th style={{ textAlign: "center", padding: "6px 12px", fontWeight: "600", fontSize: "10px", letterSpacing: "0.04em", borderLeft: "1px solid #444", color: "#6ee7b7" }}>Active</th>
                <th style={{ textAlign: "center", padding: "6px 12px", fontWeight: "600", fontSize: "10px", letterSpacing: "0.04em", color: "#aaa" }}>Inactive</th>
                <th style={{ padding: "6px 12px" }}></th>
                <th style={{ padding: "6px 12px" }}></th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const filtered = policies.filter(p => {
                  const rt = p.row_type || (p.error_message ? "error" : "data");
                  if (rt === "error") return false;
                  const isErrorText = /client record not found|unable to match|awaiting content provider|not found/i.test(p.error_message || p.details || p.product_type || "");
                  if (isErrorText) return false;
                  return true;
                });
                const totalIdx = filtered.findIndex(p => (p.row_type || "") === "total");
                const rows = totalIdx >= 0 ? filtered.slice(0, totalIdx + 1) : filtered;
                // Ensure TOTAL row is always present
                if (!rows.some(p => (p.row_type || "") === "total")) {
                  rows.push(totalRow);
                }
                return rows;
              })().map((p, idx) => {
                const rowType = p.row_type || (p.error_message ? "error" : "data");
                const isTotal = rowType === "total";
                if (isTotal) {
                  // Sum per-row beneficiary counts — mirrors exactly how Active/Inactive totals work
                  const totalBenefCount = dataRows.reduce((sum, row) => {
                    const cleanBenef = extractBeneficiaryOnly(row.beneficiary || "");
                    const names = cleanBenef ? cleanBenef.split(",").map(b => b.trim()).filter(Boolean) : [];
                    return sum + names.length;
                  }, 0);
                  return (
                    <tr key={idx} style={{ borderTop: "2px solid #d4c9bb", background: "#f0ece6" }}>
                      <td style={{ padding: "9px 12px" }}></td>
                      <td style={{ padding: "9px 12px", fontWeight: "700", fontSize: "10px", letterSpacing: "0.08em", color: "#555", textTransform: "uppercase" }}>TOTAL</td>
                      <td style={{ padding: "9px 12px", textAlign: "center", borderLeft: "1px solid #d4c9bb", fontWeight: "700", color: "#065f46" }}>{p.active_count > 0 ? p.active_count : ""}</td>
                      <td style={{ padding: "9px 12px", textAlign: "center", fontWeight: "700", color: "#555" }}>{p.inactive_count > 0 ? p.inactive_count : ""}</td>
                      <td style={{ padding: "9px 12px", textAlign: "center", fontWeight: "700", color: "#555" }}>{p.packages_count > 0 ? p.packages_count : ""}</td>
                      <td style={{ padding: "9px 12px", textAlign: "center", fontWeight: "700", color: "#555" }}>{totalBenefCount > 0 ? totalBenefCount : ""}</td>
                    </tr>
                  );
                }
                const packagesDisplay = p.packages_count > 0 ? p.packages_count : "";
                const cleanBenef = extractBeneficiaryOnly(p.beneficiary || "");
                const benefNames = cleanBenef ? cleanBenef.split(",").map(b => b.trim()).filter(Boolean) : [];
                const beneficiaryCount = benefNames.length > 0 ? benefNames.length : "";
                return (
                  <tr key={idx} style={{ borderTop: "1px solid #ede8e0", background: idx % 2 === 0 ? "#ffffff" : "#faf8f5" }}>
                    <td style={{ padding: "10px 12px", fontWeight: "600", color: "#1a1a1a" }}>
                      {editable ? <span contentEditable suppressContentEditableWarning onBlur={e => onFieldChange && onFieldChange(`policy_${idx}_product_provider`, e.target.innerText)} style={{ outline: "none", cursor: "text", borderBottom: "1px dashed #d4500a" }}>{p.product_provider}</span> : p.product_provider}
                    </td>
                    <td style={{ padding: "10px 12px", color: "#555" }}>
                      {editable ? <span contentEditable suppressContentEditableWarning onBlur={e => onFieldChange && onFieldChange(`policy_${idx}_product_type`, e.target.innerText)} style={{ outline: "none", cursor: "text", borderBottom: "1px dashed #d4500a" }}>{p.product_type}</span> : p.product_type}
                    </td>
                    <td style={{ padding: "10px 12px", textAlign: "center", borderLeft: "1px solid #ede8e0", fontWeight: "600", color: "#059669" }}>{p.active_count > 0 ? p.active_count : ""}</td>
                    <td style={{ padding: "10px 12px", textAlign: "center", fontWeight: "600", color: "#555" }}>{p.inactive_count > 0 ? p.inactive_count : 0}</td>
                    <td style={{ padding: "10px 12px", textAlign: "center", fontWeight: "600", color: "#555" }}>{packagesDisplay}</td>
                    <td style={{ padding: "10px 12px", textAlign: "center", fontWeight: "600", color: "#555" }}>{beneficiaryCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Stats Row — 5 tabs including Beneficiaries */}
        {(() => {
          const benefRows = dataRows.filter(p => p.beneficiary && p.beneficiary.trim());
          const uniqueBenefs = [...new Set(
            benefRows.flatMap(p => extractBeneficiaryOnly(p.beneficiary).split(",").map(b => b.trim()).filter(Boolean))
          )];
          const totalBenef = uniqueBenefs.length;
          return (
            <div style={{ margin: "0 32px 20px", display: "flex", flexWrap: "wrap", gap: "12px" }}>
              {[
                { val: totalActive + totalInactive, label: "Total Policies", border: "#e5e0d8", bg: "#fff", color: "#1a1a1a", labelColor: "#999" },
                { val: totalActive, label: "Active", border: "#a7f3d0", bg: "#ecfdf5", color: "#065f46", labelColor: "#059669" },
                { val: totalInactive, label: "Inactive", border: "#e5e0d8", bg: "#fff", color: "#999", labelColor: "#999" },
                { val: providers.length, label: "Providers", border: "#e5e0d8", bg: "#fff", color: "#1a1a1a", labelColor: "#999" },
                { val: totalBenef, label: "Beneficiaries", border: "#e5e0d8", bg: "#fff", color: "#1a1a1a", labelColor: "#999" },
              ].map(s => (
                <div key={s.label} style={{ padding: "10px 24px", borderRadius: "8px", border: `1px solid ${s.border}`, background: s.bg, textAlign: "center" }}>
                  <div style={{ fontFamily: "'Playfair Display', serif", fontSize: "22px", fontWeight: "700", color: s.color }}>{s.val}</div>
                  <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.1em", color: s.labelColor, marginTop: "2px" }}>{s.label}</div>
                </div>
              ))}
            </div>
          );
        })()}

        {/* Providers + Beneficiaries — side by side */}
        {(() => {
          const benefRows = dataRows.filter(p => p.beneficiary && p.beneficiary.trim());
          const uniqueBenefNames = [...new Set(
            benefRows.flatMap(p => extractBeneficiaryOnly(p.beneficiary).split(",").map(b => b.trim()).filter(Boolean))
          )];
          return (
            <div style={{ margin: "0 32px 20px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>

              {/* Providers Box */}
              <div style={{ padding: "14px 18px", borderRadius: "8px", border: "1px solid #e5e0d8", background: "#faf8f5" }}>
                <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700", marginBottom: "10px" }}>Providers on Record</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {providers.map(prov => (
                    <span key={prov} style={{ padding: "3px 12px", borderRadius: "999px", border: "1px solid #e5e0d8", fontSize: "10px", fontWeight: "500", color: "#333", background: "#fff" }}>{prov}</span>
                  ))}
                  {providers.length === 0 && <span style={{ fontSize: "11px", color: "#bbb" }}>None</span>}
                </div>
              </div>

              {/* Beneficiaries Box */}
              <div style={{ padding: "14px 18px", borderRadius: "8px", border: "1px solid #e5e0d8", background: "#faf8f5" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                  <div style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.12em", color: "#999", fontWeight: "700" }}>Beneficiaries</div>
                  <div style={{ fontSize: "10px", fontWeight: "700", color: "#1a1a1a", background: "#e5e0d8", padding: "2px 10px", borderRadius: "999px" }}>{uniqueBenefNames.length} total</div>
                </div>
                {uniqueBenefNames.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "8px" }}>
                    {uniqueBenefNames.map((name, i) => {
                      const benefPolicies = dataRows.filter(p => {
                        const cleanBenef = extractBeneficiaryOnly(p.beneficiary || "");
                        return cleanBenef.split(",").map(b => b.trim()).includes(name);
                      });
                      const providerList = [...new Set(benefPolicies.map(p => p.product_provider).filter(Boolean))].join(", ");
                      return (
                        <div key={i} style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid #d4c9bb", background: "#fff" }}>
                          <div style={{ fontSize: "10px", fontWeight: "600", color: "#333" }}>{name}</div>
                          {benefPolicies.length > 0 && (
                            <div style={{ fontSize: "9px", color: "#888", marginTop: "2px" }}>
                              {benefPolicies.length} policy(ies) — {providerList}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ fontSize: "11px", color: "#bbb", marginBottom: "8px" }}>No beneficiaries recorded</div>
                )}
              </div>

            </div>
          );
        })()}

        {/* Footer */}
        <div style={{ marginTop: "8px" }}>
          <div style={{ textAlign: "center", fontSize: "11px", fontStyle: "italic", color: "#999", padding: "12px" }}>
            Defending those excluded by finance &amp; banking industries
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 32px", background: "#1a1a1a", color: "#ffffff", fontSize: "11px" }}>
            <span>Reg no: 2020/856570/07</span>
            <span style={{ fontWeight: "600" }}>Director: P.M. Mphahlele</span>
          </div>
        </div>

      </div>
    </div>
  );
}