import React from "react";

const PROVIDERS = [
  "Old Mutual", "Allan Gray", "Absa Life", "Discovery", "PPS",
  "Momentum", "Liberty", "Nedbank Insurance", "Bidvest Life", "Sanlam",
  "Hollard Life", "Assupol", "STANLIB",
];

export default function LOADocument({ client, signedDate, signatureData, selectedProviders = [], otherProviders = "" }) {
  return (
    <div
      style={{
        backgroundColor: "#fff",
        fontFamily: "Georgia, serif",
        color: "#1a1a1a",
        maxWidth: "794px",
        margin: "0 auto",
        padding: "48px 60px",
        boxShadow: "0 4px 32px rgba(0,0,0,0.14)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Watermark curves (decorative) */}
      <div style={{ position: "absolute", top: 0, left: 0, width: "180px", height: "180px", borderRadius: "0 0 100% 0", background: "rgba(212,80,10,0.05)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: 0, right: 0, width: "220px", height: "220px", borderRadius: "100% 0 0 0", background: "rgba(212,80,10,0.05)", pointerEvents: "none" }} />

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "32px" }}>
        <div style={{ fontSize: "11px", lineHeight: "1.8", color: "#555" }}>
          <div><strong>FSP Name:</strong> Mafori Insurance Brokers</div>
          <div><strong>FSP Number:</strong> 51562</div>
          <div><strong>Office Number:</strong> +27 861(MAFORI) 62 3674</div>
          <div><strong>Email Address:</strong> insurance@mafori.co.za</div>
        </div>
        <img
          src="https://media.base44.com/images/public/69de3071529660af65972503/9942a138d_Maforiinsureance.png"
          alt="Mafori"
          crossOrigin="anonymous"
          style={{ width: "80px", height: "80px", objectFit: "contain", border: "1px solid #e5e0d8", borderRadius: "6px" }}
        />
      </div>

      {/* Title */}
      <div style={{ textAlign: "center", marginBottom: "28px" }}>
        <div style={{ fontSize: "16px", fontWeight: "700", textDecoration: "underline", letterSpacing: "0.05em" }}>
          LETTER OF AUTHORISATION
        </div>
      </div>

      {/* Body */}
      <div style={{ fontSize: "12px", lineHeight: "1.9", marginBottom: "20px" }}>
        <p style={{ fontStyle: "italic", marginBottom: "18px" }}><strong>To Whom This May Concern:</strong></p>

        <p style={{ marginBottom: "18px", textDecoration: "underline", fontWeight: "600" }}>AUTHORISATION TO REQUEST INFORMATION:</p>

        <p style={{ marginBottom: "6px" }}>
          I, the undersigned: <span style={{ borderBottom: "1px solid #333", display: "inline-block", minWidth: "300px", marginLeft: "4px" }}>
            {client ? `${client.name} ${client.surname}` : "\u00A0"}
          </span>
        </p>
        <p style={{ marginBottom: "6px" }}>
          Identity Number: <span style={{ borderBottom: "1px solid #333", display: "inline-block", minWidth: "300px", marginLeft: "4px", fontFamily: "monospace" }}>
            {client?.id_number || "\u00A0"}
          </span>
        </p>
        <p style={{ marginBottom: "18px" }}>
          Telephone Number: <span style={{ borderBottom: "1px solid #333", display: "inline-block", minWidth: "290px", marginLeft: "4px" }}>
            {client?.phone || "\u00A0"}
          </span>
        </p>

        <p style={{ marginBottom: "16px" }}>
          Hereby authorize <strong>MAFORI INSURANCE BROKERS</strong>, FSP License Number <strong>51562</strong> to obtain any information on my behalf regarding my assurance and/or investment portfolio, and any of my employee benefits, from any life office, short term insurer, retirement fund, medical aid or other financial institution directly, or by using the services of The Financial Services Exchange (Pty) Ltd., trading as Astute.
        </p>

        <p style={{ marginBottom: "16px" }}>
          I hereby give consent to any financial institution or employer in possession of information regarding my insurance / assurance, investment and employee benefits portfolio to release that information upon request directly to the person who is in terms of this document authorized to request it, or the authorized person via Astute. For this purpose, I confirm that the authorized person is acting on my behalf and/or my interest. It was explained to me, and I understand, that this consent may possibly have a restricting influence on my constitutional right to privacy.
        </p>

        <p style={{ fontWeight: "700", marginBottom: "20px" }}>
          This authorization shall remain valid for 12 months (365 calendar days) from the date of my signature.
        </p>
      </div>

      {/* Provider checkboxes */}
      <div style={{ fontSize: "12px", marginBottom: "20px" }}>
        <p style={{ fontWeight: "700", marginBottom: "12px" }}>Kindly tick if you have policies with any of the Service Providers listed below</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "8px 4px" }}>
          {PROVIDERS.map(p => (
            <div key={p} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <div style={{
                width: "14px", height: "14px",
                border: "1.5px solid #555", borderRadius: "2px", flexShrink: 0,
                background: selectedProviders.includes(p) ? "hsl(20,100%,42%)" : "transparent",
                display: "flex", alignItems: "center", justifyContent: "center"
              }}>
                {selectedProviders.includes(p) && (
                  <svg width="8" height="6" viewBox="0 0 9 7" fill="none">
                    <path d="M1 3L3.5 5.5L8 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </div>
              <span>{p}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Other providers */}
      <div style={{ fontSize: "12px", marginBottom: "28px" }}>
        <p style={{ fontWeight: "700", marginBottom: "8px" }}>If you have any other services provider not listed above, please provide the details below:</p>
        {otherProviders ? (
          <p style={{ marginBottom: "6px" }}>1. <span style={{ borderBottom: "1px solid #aaa", display: "inline-block", minWidth: "420px", paddingLeft: "4px" }}>{otherProviders}</span></p>
        ) : (
          [1, 2, 3].map(n => (
            <p key={n} style={{ marginBottom: "6px" }}>{n}. <span style={{ borderBottom: "1px solid #aaa", display: "inline-block", width: "420px" }}>&nbsp;</span></p>
          ))
        )}
      </div>

      {/* Signature */}
      <div style={{ display: "flex", gap: "60px", fontSize: "12px", marginBottom: "32px", alignItems: "flex-end" }}>
        <div>
          <div style={{ fontWeight: "700", marginBottom: "6px" }}>Client Signature:</div>
          <div style={{ border: "1px solid #333", borderRadius: "4px", width: "240px", height: "64px", background: "#fafafa", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            {signatureData ? (
              <img src={signatureData} alt="Client Signature" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
            ) : signedDate ? (
              <span style={{ fontSize: "10px", color: "#888", fontFamily: "sans-serif" }}>✓ Signed digitally</span>
            ) : (
              <span style={{ fontSize: "10px", color: "#ccc", fontFamily: "sans-serif" }}>Not yet signed</span>
            )}
          </div>
        </div>
        <div>
          <div style={{ fontWeight: "700", marginBottom: "6px" }}>Date:</div>
          <div style={{ borderBottom: "1px solid #333", minWidth: "200px", paddingBottom: "2px" }}>
            {signedDate || "\u00A0"}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{ textAlign: "center", fontSize: "11px", fontWeight: "700", lineHeight: "1.8", borderTop: "1px solid #ddd", paddingTop: "16px" }}>
        <div>FSP Name: Mafori Insurance Brokers</div>
        <div>FSP Number: 51562</div>
        <div>Office Number: +27 861(MAFORI) 62 3674</div>
        <div style={{ color: "hsl(20,100%,42%)" }}>Email Address: insurance@mafori.co.za</div>
      </div>
    </div>
  );
}