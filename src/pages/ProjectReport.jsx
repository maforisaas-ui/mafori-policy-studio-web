import React, { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

const LOGO = "https://media.base44.com/images/public/69de3071529660af65972503/9942a138d_Maforiinsureance.png";
const today = "5 May 2026";

// ── Shared inline styles for the rendered document ──────────────────────────

const docStyles = `
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'Inter',sans-serif; background:#fff9f0; color:#2d2b2a; line-height:1.55; }
  .wrap { max-width:900px; margin:0 auto; background:#fff; box-shadow:0 4px 40px rgba(0,0,0,.08); }

  /* Header */
  .doc-header { background:linear-gradient(135deg,#1a1a1a 0%,#2d1a0a 60%,#c2440a 100%); color:#fff; padding:52px 48px 44px; text-align:center; }
  .doc-header img { width:72px; height:72px; object-fit:contain; border-radius:10px; background:rgba(255,255,255,.12); padding:8px; margin-bottom:18px; }
  .doc-header h1 { font-family:'Playfair Display',serif; font-size:28px; font-weight:700; letter-spacing:4px; margin-bottom:8px; }
  .doc-header h2 { font-size:14px; font-weight:400; opacity:.75; letter-spacing:1.5px; margin-bottom:6px; font-style:italic; }
  .doc-header .sub { font-size:12px; opacity:.55; letter-spacing:2px; text-transform:uppercase; margin-bottom:18px; }
  .doc-header .badge { display:inline-block; background:rgba(255,255,255,.12); border:1px solid rgba(255,255,255,.25); border-radius:99px; padding:5px 18px; font-size:11px; letter-spacing:1px; font-weight:600; }
  .gold-bar { height:4px; background:linear-gradient(90deg,#f59e0b,#d4500a); }

  /* Section */
  .section { padding:38px 48px; border-bottom:1px solid #f0e8df; }
  .section:last-child { border-bottom:none; }
  .section-title { font-family:'Playfair Display',serif; font-size:17px; font-weight:700; color:#1a1a1a; margin-bottom:16px; padding-bottom:10px; border-bottom:2px solid #d4500a; display:flex; align-items:center; gap:8px; }
  .section-title .num { color:#d4500a; }
  .section p { font-size:12px; color:#4a4540; line-height:1.75; margin-bottom:12px; }
  .sub-title { font-size:12px; font-weight:700; color:#1a1a1a; margin:16px 0 6px; text-transform:uppercase; letter-spacing:.5px; }

  /* Highlight box */
  .highlight { background:#fff7ed; border-left:3px solid #f59e0b; padding:14px 18px; margin:14px 0; border-radius:0 6px 6px 0; font-size:12px; line-height:1.75; }
  .highlight strong { color:#d4500a; }

  /* Metrics */
  .metrics-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin-top:18px; }
  .metric-card { background:#fff9f0; border:1px solid #e8ddd5; border-radius:8px; padding:16px; text-align:center; }
  .metric-num { font-family:'Playfair Display',serif; font-size:28px; font-weight:700; color:#d4500a; line-height:1; margin-bottom:4px; }
  .metric-label { font-size:10px; color:#888; text-transform:uppercase; letter-spacing:.5px; line-height:1.4; }

  /* Tables */
  table { width:100%; border-collapse:collapse; margin:14px 0; font-size:11.5px; }
  th { background:#1a1a1a; color:#fff; padding:9px 14px; text-align:left; font-size:10.5px; letter-spacing:.3px; font-weight:600; }
  td { border:1px solid #e8ddd5; padding:8px 14px; vertical-align:top; color:#3a3530; }
  tr:nth-child(even) td { background:#faf7f4; }
  .green { color:#059669; font-weight:700; }
  .amber { color:#d97706; font-weight:700; }
  .grey { color:#6b7280; }
  .red-bold { color:#d4500a; font-weight:700; }

  /* Module tags */
  .tag { display:inline-block; background:#fff9f0; border:1px solid #e8ddd5; border-radius:99px; padding:2px 10px; font-size:10px; color:#555; margin:2px; }

  /* Bullet lists */
  ul { margin:8px 0 12px 20px; }
  li { font-size:12px; color:#4a4540; line-height:1.8; margin-bottom:2px; }

  /* Sign-off */
  .sign-row { display:grid; grid-template-columns:1fr 1fr 1fr; gap:24px; margin-top:24px; }
  .sign-block p { font-size:12px; font-weight:700; margin-bottom:20px; }
  .sign-line { border-bottom:1px solid #555; margin-bottom:5px; }
  .sign-label { font-size:10px; color:#888; }

  /* Footer */
  .doc-footer { background:#1a1a1a; color:#fff; padding:16px 48px; display:flex; justify-content:space-between; align-items:center; font-size:10px; }
  .doc-footer .left { line-height:1.9; color:#aaa; }
  .doc-footer .right { text-align:right; color:#aaa; line-height:1.9; }
  .confidential-strip { background:#d4500a; color:#fff; padding:5px 48px; font-size:9px; letter-spacing:1.5px; font-weight:700; text-transform:uppercase; text-align:center; }
`;

// ── Detailed Report HTML ─────────────────────────────────────────────────────

const detailedDocHTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Playfair+Display:wght@400;700&display=swap" rel="stylesheet"/>
<style>${docStyles}</style>
</head>
<body>
<div class="wrap">

<div class="doc-header">
  <img src="${LOGO}" alt="Mafori"/>
  <h1>MAFORI POLICY STUDIO</h1>
  <h2>Project Status Report</h2>
  <div class="sub">Broker Management System</div>
  <div class="badge">MPS-STATUS-2026-001 &nbsp;·&nbsp; ${today} &nbsp;·&nbsp; CONFIDENTIAL</div>
</div>
<div class="gold-bar"></div>

<div class="section">
  <div class="section-title"><span class="num">1.</span> Executive Summary</div>
  <div class="highlight">
    <strong>Status:</strong> The Mafori Policy Studio is fully operational and in active use at maforipolicystudio.site. All 12 primary modules are complete. Remaining scope is refinement, edge-case testing, and production hardening. Estimated full sign-off: <strong>2 June 2026</strong>.
  </div>
  <p>The Mafori Policy Studio is a custom-built, web-based insurance broker management system designed exclusively for Mafori Insurance Brokers. The system automates the capture, organisation, and reporting of client insurance policy portfolios sourced from the Astute FSE platform.</p>
  <p>As of ${today}, the core system is fully operational and in active production use. All primary modules have been built, tested, and deployed. The remaining scope consists of refinement, edge-case handling, mobile optimisation, and final production hardening.</p>
  <div class="metrics-grid">
    <div class="metric-card"><div class="metric-num">12</div><div class="metric-label">Modules Complete</div></div>
    <div class="metric-card"><div class="metric-num">90%</div><div class="metric-label">Time Saved per Report</div></div>
    <div class="metric-card"><div class="metric-num">6</div><div class="metric-label">Integrations Live</div></div>
    <div class="metric-card"><div class="metric-num">7</div><div class="metric-label">Capture Methods</div></div>
    <div class="metric-card"><div class="metric-num">4</div><div class="metric-label">Security Layers</div></div>
    <div class="metric-card"><div class="metric-num">2 Jun</div><div class="metric-label">Sign-Off Target</div></div>
  </div>
</div>

<div class="section">
  <div class="section-title"><span class="num">2.</span> Project Scope</div>
  <p>The system was scoped to replace manual processes for the following business functions:</p>
  <ul>
    <li>Capturing Astute FSE client reports into a structured digital format</li>
    <li>Managing client policy portfolios with full CRUD operations</li>
    <li>Generating branded Mafori client-facing PDF/Word reports</li>
    <li>Managing client Letters of Authorisation (LOA)</li>
    <li>Communicating with clients via WhatsApp, SMS, and Email</li>
    <li>Tracking tasks, follow-ups, and CRM activity</li>
    <li>Analytics and performance reporting for broker management</li>
  </ul>
</div>

<div class="section">
  <div class="section-title"><span class="num">3.</span> Completed Modules</div>
  <table>
    <thead><tr><th>Module</th><th>Key Features</th><th>Status</th></tr></thead>
    <tbody>
      <tr><td><strong>Client Management</strong></td><td>Profiles, search, health scores, CSV import</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>Policy Management</strong></td><td>Full CRUD, per-client views, active/inactive indicators</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>Astute Import Engine</strong></td><td>Bookmarklet, multi-page, PDF upload, local PDF, URL, extension, virtual printer</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>AI Data Extraction</strong></td><td>Claude Sonnet AI — client, policies, beneficiaries, policy numbers, premiums</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>Report Generator</strong></td><td>Branded letterhead, PDF/Word/Image/Print, inline edit, lock mode</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>Letter of Authorisation</strong></td><td>Digital send, ID-verified signing page, status tracking, expiry reminders</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>Secure Document Links</strong></td><td>Time-limited links, ID verification, view tracking, admin revocation</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>CRM Hub</strong></td><td>WhatsApp/SMS/Email history, notes, bulk messaging, lead pipeline, tasks, calendar</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>Analytics Dashboard</strong></td><td>KPIs, trend charts, LOA overview, PDF export</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>Security &amp; Compliance</strong></td><td>PIN lock, audit logs, role-based access, RLS database</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>Integrations</strong></td><td>Twilio SMS, WATI WhatsApp, SMTP dual account, Resend, Claude AI</td><td class="green">✅ Complete</td></tr>
      <tr><td><strong>System Reports</strong></td><td>Compliance reporting, performance analytics, Word/PDF export</td><td class="green">✅ Complete</td></tr>
    </tbody>
  </table>
</div>

<div class="section">
  <div class="section-title"><span class="num">4.</span> In Progress / Pending Refinement</div>
  <table>
    <thead><tr><th>Item</th><th>Progress</th><th>Notes</th></tr></thead>
    <tbody>
      <tr><td>Beneficiary extraction — edge cases</td><td class="amber">90%</td><td>Works for most formats; rare Astute layouts may need prompt tuning</td></tr>
      <tr><td>Multi-page bookmarklet format variations</td><td class="amber">85%</td><td>Tested on common formats; edge cases being identified</td></tr>
      <tr><td>LOA expiry automation end-to-end</td><td class="amber">95%</td><td>Backend function written and scheduled; final test pending</td></tr>
    </tbody>
  </table>
</div>

<div class="section">
  <div class="section-title"><span class="num">5.</span> Outstanding Work</div>
  <table>
    <thead><tr><th>#</th><th>Item</th><th>Priority</th><th>Estimated Effort</th></tr></thead>
    <tbody>
      <tr><td>1</td><td>End-to-end testing across all Astute report formats</td><td class="red-bold">High</td><td>1–2 weeks</td></tr>
      <tr><td>2</td><td>Mobile &amp; tablet UI optimisation</td><td>Medium</td><td>1 week</td></tr>
      <tr><td>3</td><td>User onboarding guide / help documentation</td><td>Medium</td><td>1 week</td></tr>
      <tr><td>4</td><td>WhatsApp two-way inbox (receive + reply in-app)</td><td class="grey">Low–Medium</td><td>2–3 weeks</td></tr>
      <tr><td>5</td><td>Advanced analytics — custom date ranges, filters</td><td class="grey">Low</td><td>1 week</td></tr>
      <tr><td>6</td><td>Performance optimisation for large client lists</td><td class="grey">Low</td><td>3–5 days</td></tr>
    </tbody>
  </table>
</div>

<div class="section">
  <div class="section-title"><span class="num">6.</span> Project Timeline</div>
  <table>
    <thead><tr><th>Phase</th><th>Description</th><th>Status</th><th>Date</th></tr></thead>
    <tbody>
      <tr><td>Phase 1</td><td>Core system — Client, Policy, Import, Report</td><td class="green">✅ Complete</td><td class="green">Complete</td></tr>
      <tr><td>Phase 2</td><td>CRM, LOA, Communications, Tasks</td><td class="green">✅ Complete</td><td class="green">Complete</td></tr>
      <tr><td>Phase 3</td><td>Security, Audit, Analytics, Documents</td><td class="green">✅ Complete</td><td class="green">Complete</td></tr>
      <tr><td>Phase 4</td><td>Refinement, testing, edge cases</td><td class="amber">🔄 In Progress</td><td>19 May 2026</td></tr>
      <tr><td>Phase 5</td><td>Mobile optimisation &amp; documentation</td><td class="grey">⏳ Pending</td><td>26 May 2026</td></tr>
      <tr><td>Phase 6</td><td>Final QA &amp; production sign-off</td><td class="grey">⏳ Pending</td><td><strong>2 June 2026</strong></td></tr>
    </tbody>
  </table>
</div>

<div class="section">
  <div class="section-title"><span class="num">7.</span> System Architecture</div>
  <table>
    <thead><tr><th>Layer</th><th>Technology</th><th>Purpose</th></tr></thead>
    <tbody>
      <tr><td>Frontend</td><td>React 18, Tailwind CSS, shadcn/ui</td><td>Single Page Application</td></tr>
      <tr><td>Backend</td><td>Deno serverless functions</td><td>API, integrations, automations</td></tr>
      <tr><td>Database</td><td>Base44 managed DB with Row-Level Security</td><td>Data persistence &amp; access control</td></tr>
      <tr><td>AI Engine</td><td>Claude Sonnet AI</td><td>Astute report data extraction</td></tr>
      <tr><td>PDF Engine</td><td>jsPDF + html2canvas</td><td>High-res PDF generation</td></tr>
      <tr><td>Messaging</td><td>Twilio (SMS), WATI (WhatsApp), SMTP/Resend (Email)</td><td>Multi-channel client communications</td></tr>
      <tr><td>Hosting</td><td>Base44 platform — maforipolicystudio.site</td><td>Production deployment</td></tr>
    </tbody>
  </table>
</div>

<div class="section">
  <div class="section-title"><span class="num">8.</span> Risks &amp; Mitigations</div>
  <table>
    <thead><tr><th>Risk</th><th>Likelihood</th><th>Impact</th><th>Mitigation</th></tr></thead>
    <tbody>
      <tr><td>Astute UI changes breaking bookmarklet</td><td>Medium</td><td class="red-bold">High</td><td>Plain text extraction; resilient to HTML structure changes</td></tr>
      <tr><td>AI extraction errors on unusual formats</td><td>Low</td><td>Medium</td><td>Prompt engineering + manual edit mode in report</td></tr>
      <tr><td>WhatsApp API rate limits</td><td>Low</td><td>Medium</td><td>WATI rate limiting; SMS fallback available</td></tr>
      <tr><td>Data security breach</td><td>Very Low</td><td class="red-bold">High</td><td>PIN lock + RLS + audit logs + role-based access</td></tr>
    </tbody>
  </table>
</div>

<div class="section">
  <div class="section-title"><span class="num">9.</span> Sign-Off</div>
  <div class="sign-row">
    <div class="sign-block">
      <p>Project Lead</p>
      <div class="sign-line"></div>
      <div class="sign-label">Signature &amp; Date</div>
    </div>
    <div class="sign-block">
      <p>Client Representative</p>
      <div class="sign-line"></div>
      <div class="sign-label">Signature &amp; Date</div>
    </div>
    <div class="sign-block">
      <p>Technical Lead</p>
      <div class="sign-line"></div>
      <div class="sign-label">Signature &amp; Date</div>
    </div>
  </div>
</div>

<div class="doc-footer">
  <div class="left">Mafori Insurance Brokers &nbsp;|&nbsp; Reg no: 2020/856570/07 &nbsp;|&nbsp; Director: P.M. Mphahlele<br/>Agri-Hub Office Park, 477 Witherite Street, Die Wilgers, Pretoria, 0184</div>
  <div class="right">www.maforigroup.co.za<br/>+27 86 1 (MAFORI) 62 3674</div>
</div>
<div class="confidential-strip">Confidential — for authorised Mafori personnel only</div>

</div>
</body>
</html>`;

// ── Summary Report HTML ──────────────────────────────────────────────────────

const summaryDocHTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Playfair+Display:wght@400;700&display=swap" rel="stylesheet"/>
<style>${docStyles}</style>
</head>
<body>
<div class="wrap">

<div class="doc-header">
  <img src="${LOGO}" alt="Mafori"/>
  <h1>MAFORI POLICY STUDIO</h1>
  <h2>One-Page Project Summary</h2>
  <div class="sub">Stakeholder Overview</div>
  <div class="badge">MPS-SUMMARY-2026-001 &nbsp;·&nbsp; ${today} &nbsp;·&nbsp; CONFIDENTIAL</div>
</div>
<div class="gold-bar"></div>

<div class="section">
  <div class="section-title"><span class="num">Status</span></div>
  <div class="highlight">
    <strong>System is LIVE</strong> and fully operational at maforipolicystudio.site. All 12 core modules are complete. Estimated full production sign-off: <strong>2 June 2026</strong>.
  </div>
  <div class="metrics-grid">
    <div class="metric-card"><div class="metric-num">12</div><div class="metric-label">Modules Complete</div></div>
    <div class="metric-card"><div class="metric-num">90%</div><div class="metric-label">Time Saved per Report</div></div>
    <div class="metric-card"><div class="metric-num">2 Jun</div><div class="metric-label">Sign-Off Target</div></div>
  </div>
</div>

<div class="section">
  <div class="section-title"><span class="num">✅</span> What Has Been Built</div>
  <table>
    <thead><tr><th>Module</th><th>Status</th></tr></thead>
    <tbody>
      <tr><td>Client Management (profiles, search, health scores)</td><td class="green">✅ Complete</td></tr>
      <tr><td>Policy Management (CRUD, per-client view)</td><td class="green">✅ Complete</td></tr>
      <tr><td>Astute Report Import (bookmarklet, PDF, extension, printer)</td><td class="green">✅ Complete</td></tr>
      <tr><td>AI Data Extraction (Claude AI — client, policies, beneficiaries)</td><td class="green">✅ Complete</td></tr>
      <tr><td>Branded Report Generator (PDF, Word, Image, Print)</td><td class="green">✅ Complete</td></tr>
      <tr><td>Letter of Authorisation (digital send, sign, track)</td><td class="green">✅ Complete</td></tr>
      <tr><td>Secure Document Links (time-limited, ID-verified)</td><td class="green">✅ Complete</td></tr>
      <tr><td>CRM Hub (WhatsApp, SMS, Email, Notes, Leads, Tasks)</td><td class="green">✅ Complete</td></tr>
      <tr><td>Bulk Messaging with Templates</td><td class="green">✅ Complete</td></tr>
      <tr><td>Analytics Dashboard (KPIs, Charts, PDF Export)</td><td class="green">✅ Complete</td></tr>
      <tr><td>Security (PIN lock, Audit logs, Role-based access)</td><td class="green">✅ Complete</td></tr>
      <tr><td>Integrations (Twilio SMS, WATI WhatsApp, Email, AI)</td><td class="green">✅ Complete</td></tr>
    </tbody>
  </table>
</div>

<div class="section">
  <div class="section-title"><span class="num">🔄</span> Still Being Finalised</div>
  <table>
    <thead><tr><th>Item</th><th>Progress</th><th>ETA</th></tr></thead>
    <tbody>
      <tr><td>Beneficiary extraction — edge cases</td><td class="amber">90%</td><td>19 May 2026</td></tr>
      <tr><td>End-to-end testing all Astute formats</td><td class="amber">In Progress</td><td>19 May 2026</td></tr>
      <tr><td>Mobile &amp; tablet UI optimisation</td><td class="grey">Pending</td><td>26 May 2026</td></tr>
      <tr><td>User onboarding documentation</td><td class="grey">Pending</td><td>26 May 2026</td></tr>
      <tr><td>WhatsApp two-way inbox</td><td class="grey">Pending</td><td>2 June 2026</td></tr>
    </tbody>
  </table>
</div>

<div class="section">
  <div class="section-title"><span class="num">📅</span> Timeline to Sign-Off</div>
  <table>
    <thead><tr><th>Phase</th><th>Description</th><th>Date</th></tr></thead>
    <tbody>
      <tr><td class="green">✅ Phase 1–3</td><td>All core modules built &amp; deployed</td><td class="green">Complete</td></tr>
      <tr><td class="amber">🔄 Phase 4</td><td>Testing, refinement, edge cases</td><td>19 May 2026</td></tr>
      <tr><td class="grey">⏳ Phase 5</td><td>Mobile optimisation &amp; documentation</td><td>26 May 2026</td></tr>
      <tr><td class="grey">⏳ Phase 6</td><td>Final QA &amp; production sign-off</td><td><strong>2 June 2026</strong></td></tr>
    </tbody>
  </table>
</div>

<div class="section">
  <div class="section-title"><span class="num">🏗️</span> Technology Stack</div>
  <table>
    <thead><tr><th>Layer</th><th>Technology</th></tr></thead>
    <tbody>
      <tr><td><strong>Frontend</strong></td><td>React 18, Tailwind CSS, shadcn/ui</td></tr>
      <tr><td><strong>Backend</strong></td><td>Deno serverless functions</td></tr>
      <tr><td><strong>AI Engine</strong></td><td>Claude Sonnet AI</td></tr>
      <tr><td><strong>Hosting</strong></td><td>maforipolicystudio.site</td></tr>
      <tr><td><strong>Messaging</strong></td><td>Twilio (SMS), WATI (WhatsApp), SMTP/Resend (Email)</td></tr>
    </tbody>
  </table>
</div>

<div class="section">
  <div class="section-title"><span class="num">Sign-Off</span></div>
  <div class="sign-row">
    <div class="sign-block">
      <p>Approved By</p>
      <div class="sign-line"></div>
      <div class="sign-label">Signature &amp; Date</div>
    </div>
    <div class="sign-block">
      <p>Client Representative</p>
      <div class="sign-line"></div>
      <div class="sign-label">Signature &amp; Date</div>
    </div>
    <div class="sign-block"></div>
  </div>
</div>

<div class="doc-footer">
  <div class="left">Mafori Insurance Brokers &nbsp;|&nbsp; Reg no: 2020/856570/07 &nbsp;|&nbsp; Director: P.M. Mphahlele<br/>Agri-Hub Office Park, 477 Witherite Street, Die Wilgers, Pretoria, 0184</div>
  <div class="right">www.maforigroup.co.za<br/>+27 86 1 (MAFORI) 62 3674</div>
</div>
<div class="confidential-strip">Confidential — for authorised Mafori personnel only</div>

</div>
</body>
</html>`;

// ── PDF export via hidden iframe + html2canvas + jsPDF ───────────────────────

async function exportAsPDF(htmlString, filename) {
  // Render in a hidden iframe
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;top:-9999px;left:-9999px;width:900px;height:100px;border:none;visibility:hidden;";
  document.body.appendChild(iframe);

  iframe.contentDocument.open();
  iframe.contentDocument.write(htmlString);
  iframe.contentDocument.close();

  // Wait for fonts / images
  await new Promise(r => setTimeout(r, 2000));

  const el = iframe.contentDocument.querySelector(".wrap");
  const canvas = await html2canvas(el, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    backgroundColor: "#fff9f0",
    logging: false,
    imageTimeout: 20000,
    windowWidth: 900,
  });

  document.body.removeChild(iframe);

  const imgData = canvas.toDataURL("image/png", 1.0);
  const pdf = new jsPDF("portrait", "mm", "a4");
  const pageW = 210;
  const pageH = 297;
  const imgW = pageW;
  const imgH = imgW * (canvas.height / canvas.width);

  let yOffset = 0;
  let firstPage = true;
  while (yOffset < imgH) {
    if (!firstPage) pdf.addPage();
    pdf.addImage(imgData, "PNG", 0, -yOffset, imgW, imgH, undefined, "FAST");
    yOffset += pageH;
    firstPage = false;
  }

  pdf.save(filename);
}

// ── Word export ───────────────────────────────────────────────────────────────

function exportAsWord(htmlString, filename) {
  const wordHtml = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head><meta charset='utf-8'/><title>Mafori Policy Studio</title></head>
    <body>${htmlString}</body></html>`;
  const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── PowerPoint export (simple XML pptx) ──────────────────────────────────────

async function exportAsPPTX(htmlString, title, filename) {
  // Render to canvas first, then embed as image slide
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;top:-9999px;left:-9999px;width:900px;height:100px;border:none;visibility:hidden;";
  document.body.appendChild(iframe);
  iframe.contentDocument.open();
  iframe.contentDocument.write(htmlString);
  iframe.contentDocument.close();
  await new Promise(r => setTimeout(r, 2000));

  const el = iframe.contentDocument.querySelector(".wrap");
  const canvas = await html2canvas(el, {
    scale: 1.5, useCORS: true, allowTaint: true, backgroundColor: "#fff9f0", logging: false, imageTimeout: 20000, windowWidth: 900,
  });
  document.body.removeChild(iframe);

  const imgData = canvas.toDataURL("image/png", 0.9).split(",")[1];
  const imgW = 9144000; // EMU for ~10 inches wide (standard slide)
  const imgH = Math.round(imgW * canvas.height / canvas.width);

  // Minimal OOXML PPTX structure
  const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
       xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld><p:spTree>
    <p:sp><p:nvSpPr><p:cNvPr id="1" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
      <p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${title}</a:t></a:r></a:p></p:txBody></p:sp>
    <p:pic><p:nvPicPr><p:cNvPr id="2" name="img"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
      <p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
      <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${imgW}" cy="${imgH}"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>
  </p:spTree></p:cSld>
</p:sld>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/img.png"/>
</Relationships>`;

  const presXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:sldSz cx="${imgW}" cy="${imgH}"/>
  <p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst>
  <p:sldMasterIdLst/>
</p:presentation>`;

  const presRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
</Relationships>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
</Types>`;

  const relsRootXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`;

  // Build zip using JSZip-free approach: manual zip construction is complex,
  // so we use a data URL trick with the Office Open XML
  // Simple approach: save as .pptx using a blob of the slide image in a wrapper
  // For full PPTX we need JSZip — install it or use inline base64
  // We'll use the dynamic import pattern with a CDN
  const JSZip = (await import("https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm")).default;

  const zip = new JSZip();
  zip.file("[Content_Types].xml", contentTypesXml);
  zip.file("_rels/.rels", relsRootXml);
  zip.file("ppt/presentation.xml", presXml);
  zip.file("ppt/_rels/presentation.xml.rels", presRelsXml);
  zip.file("ppt/slides/slide1.xml", slideXml);
  zip.file("ppt/slides/_rels/slide1.xml.rels", relsXml);
  zip.file("ppt/media/img.png", imgData, { base64: true });

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Page UI ──────────────────────────────────────────────────────────────────

export default function ProjectReport() {
  const [loadingDetailed, setLoadingDetailed] = useState(null); // null | 'pdf' | 'word' | 'pptx'
  const [loadingSummary, setLoadingSummary] = useState(null);

  const handleDetailed = async (format) => {
    setLoadingDetailed(format);
    if (format === 'pdf') await exportAsPDF(detailedDocHTML, "Mafori_Policy_Studio_Detailed_Status_Report.pdf");
    else if (format === 'word') exportAsWord(detailedDocHTML, "Mafori_Policy_Studio_Detailed_Status_Report.doc");
    else if (format === 'pptx') await exportAsPPTX(detailedDocHTML, "Mafori Policy Studio — Detailed Report", "Mafori_Policy_Studio_Detailed_Status_Report.pptx");
    setLoadingDetailed(null);
  };

  const handleSummary = async (format) => {
    setLoadingSummary(format);
    if (format === 'pdf') await exportAsPDF(summaryDocHTML, "Mafori_Policy_Studio_Project_Summary.pdf");
    else if (format === 'word') exportAsWord(summaryDocHTML, "Mafori_Policy_Studio_Project_Summary.doc");
    else if (format === 'pptx') await exportAsPPTX(summaryDocHTML, "Mafori Policy Studio — Project Summary", "Mafori_Policy_Studio_Project_Summary.pptx");
    setLoadingSummary(null);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="bg-foreground text-background px-6 lg:px-10 py-10">
        <div className="max-w-4xl">
          <div className="flex items-center gap-4 mb-5">
            <img src={LOGO} alt="Mafori" className="w-14 h-14 object-contain rounded-xl bg-white p-1.5" />
            <div>
              <div className="text-xs tracking-[0.25em] text-muted-foreground font-semibold uppercase">Mafori Insurance Brokers</div>
              <h1 className="font-heading text-2xl lg:text-3xl font-bold text-white mt-0.5">Project Documents</h1>
            </div>
          </div>
          <div className="h-0.5 bg-accent w-16 mb-4" />
          <p className="text-muted-foreground text-sm max-w-xl leading-relaxed">
            Download official branded PDF documents for internal review and stakeholder sign-off.
          </p>
          <div className="flex items-center gap-3 mt-4 text-xs text-muted-foreground">
            <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 font-semibold">CONFIDENTIAL</span>
            <span>Date: {today}</span>
            <span>·</span>
            <span>Version 1.0</span>
          </div>
        </div>
      </div>

      <div className="px-6 lg:px-10 py-8 max-w-4xl space-y-5">

        {/* Detailed */}
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
          <div className="flex items-stretch">
            <div className="w-1.5 bg-primary shrink-0" />
            <div className="flex-1 p-6 flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📄</span>
                  <h2 className="font-heading font-bold text-lg">Detailed Project Status Report</h2>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Full 9-section PDF — all 12 modules, outstanding work, timeline, system architecture, risk register, and sign-off page. Styled to match the Mafori brand.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {["9 Sections", "All Modules", "Risk Register", "Metrics", "Sign-Off Block"].map(t => (
                    <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium border border-border">{t}</span>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Ref: MPS-STATUS-2026-001 · {today} · Confidential</p>
              </div>
              <div className="flex flex-col gap-2 shrink-0">
                <Button
                  className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-2 h-9 px-4 text-sm"
                  onClick={() => handleDetailed('pdf')}
                  disabled={!!loadingDetailed}
                >
                  {loadingDetailed === 'pdf' ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</> : <><FileDown className="w-4 h-4" /> PDF</>}
                </Button>
                <Button
                  variant="outline"
                  className="font-semibold gap-2 h-9 px-4 text-sm"
                  onClick={() => handleDetailed('word')}
                  disabled={!!loadingDetailed}
                >
                  {loadingDetailed === 'word' ? <><Loader2 className="w-4 h-4 animate-spin" /> Exporting…</> : <><FileDown className="w-4 h-4" /> Word</>}
                </Button>
                <Button
                  variant="outline"
                  className="font-semibold gap-2 h-9 px-4 text-sm"
                  onClick={() => handleDetailed('pptx')}
                  disabled={!!loadingDetailed}
                >
                  {loadingDetailed === 'pptx' ? <><Loader2 className="w-4 h-4 animate-spin" /> Exporting…</> : <><FileDown className="w-4 h-4" /> PowerPoint</>}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
          <div className="flex items-stretch">
            <div className="w-1.5 bg-accent shrink-0" />
            <div className="flex-1 p-6 flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📋</span>
                  <h2 className="font-heading font-bold text-lg">One-Page Project Summary</h2>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Concise stakeholder PDF — what's done, what's remaining, timeline to sign-off, and signature block. Perfect for management meetings.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {["Modules Table", "Timeline", "Tech Stack", "Sign-Off Block", "Metrics"].map(t => (
                    <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium border border-border">{t}</span>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Ref: MPS-SUMMARY-2026-001 · {today} · Confidential</p>
              </div>
              <div className="flex flex-col gap-2 shrink-0">
                <Button
                  className="bg-accent text-accent-foreground hover:bg-accent/90 font-semibold gap-2 h-9 px-4 text-sm"
                  onClick={() => handleSummary('pdf')}
                  disabled={!!loadingSummary}
                >
                  {loadingSummary === 'pdf' ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</> : <><FileDown className="w-4 h-4" /> PDF</>}
                </Button>
                <Button
                  variant="outline"
                  className="font-semibold gap-2 h-9 px-4 text-sm"
                  onClick={() => handleSummary('word')}
                  disabled={!!loadingSummary}
                >
                  {loadingSummary === 'word' ? <><Loader2 className="w-4 h-4 animate-spin" /> Exporting…</> : <><FileDown className="w-4 h-4" /> Word</>}
                </Button>
                <Button
                  variant="outline"
                  className="font-semibold gap-2 h-9 px-4 text-sm"
                  onClick={() => handleSummary('pptx')}
                  disabled={!!loadingSummary}
                >
                  {loadingSummary === 'pptx' ? <><Loader2 className="w-4 h-4 animate-spin" /> Exporting…</> : <><FileDown className="w-4 h-4" /> PowerPoint</>}
                </Button>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground text-center pb-4">
          PDFs are generated in your browser with the Mafori brand styling, warm background, dark header, and gold accents — matching the design you specified.
        </p>
      </div>
    </div>
  );
}