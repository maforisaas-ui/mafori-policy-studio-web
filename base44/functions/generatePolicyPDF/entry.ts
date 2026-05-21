import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';

function extractBeneficiaryOnly(value) {
  if (!value || !value.trim()) return "";
  if (value.includes(" - ")) {
    const parts = value.split(",").map(s => s.trim()).filter(Boolean);
    const benefs = parts.filter(part => /beneficiar/i.test(part) && !/planholder|owner|insured|life assured/i.test(part));
    if (benefs.length > 0) return benefs.map(b => b.replace(/ - .+$/, "").trim()).join(", ");
    return "";
  }
  if (/Beneficiary[:\s]/i.test(value)) {
    const match = value.match(/Beneficiary[:\s]+([^;,]+)/i);
    if (match) return match[1].trim();
  }
  return value.trim();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { clientName, clientIdNumber, policies = [], reportDate } = await req.json();

    const pdfDoc = await PDFDocument.create();
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const W = 595.28;
    const H = 841.89;
    const ML = 32;
    const MR = 32;
    const CW = W - ML - MR;

    // Colors
    const black = rgb(0.1, 0.1, 0.1);
    const darkBg = rgb(0.1, 0.1, 0.1);
    const orange = rgb(0.83, 0.29, 0.04);
    const midGray = rgb(0.45, 0.45, 0.45);
    const lightBorder = rgb(0.88, 0.85, 0.80);
    const veryLight = rgb(0.96, 0.95, 0.93);
    const white = rgb(1, 1, 1);
    const emerald = rgb(0.04, 0.37, 0.27);
    const emeraldBg = rgb(0.93, 1, 0.97);
    const gold = rgb(0.89, 0.70, 0.20);
    const darkRow = rgb(0.17, 0.17, 0.17);

    const page = pdfDoc.addPage([W, H]);
    let y = H - ML;

    const truncate = (font, text, size, maxW) => {
      let t = String(text || '');
      while (font.widthOfTextAtSize(t, size) > maxW && t.length > 1) t = t.slice(0, -1);
      if (t !== String(text || '')) t = t.slice(0, -2) + '…';
      return t;
    };

    // ── LETTERHEAD ────────────────────────────────────────────────────────────
    // Logo placeholder box
    page.drawRectangle({ x: ML, y: y - 64, width: 64, height: 64, borderColor: lightBorder, borderWidth: 1, color: veryLight });
    page.drawText('M', { x: ML + 22, y: y - 38, font: bold, size: 26, color: orange });
    page.drawText('MAFORI', { x: ML + 76, y: y - 22, font: bold, size: 16, color: black, characterSpacing: 2 });
    page.drawText('INSURANCE BROKERS', { x: ML + 76, y: y - 35, font: regular, size: 7.5, color: midGray, characterSpacing: 1.5 });

    // Right side contact info
    const contacts = [
      'www.maforigroup.co.za',
      '+27 86 1 (MAFORI) 62 3674',
      'Agri-Hub Office Park, 477 Witherite Street, Die Wilgers, Pretoria, 0184',
    ];
    contacts.forEach((c, i) => {
      const tw = regular.widthOfTextAtSize(c, 7.5);
      page.drawText(c, { x: W - MR - tw, y: y - 18 - i * 14, font: regular, size: 7.5, color: midGray });
    });

    y -= 78;

    // Gold divider
    page.drawRectangle({ x: ML, y: y, width: CW, height: 1.5, color: gold });
    y -= 14;

    // Title
    const title = 'CONSOLIDATED CLIENT PORTFOLIO \u2014 SUMMARY';
    const tw = bold.widthOfTextAtSize(title, 10);
    page.drawText(title, { x: ML + (CW - tw) / 2, y, font: bold, size: 10, color: black, characterSpacing: 0.8 });
    y -= 20;

    // ── CLIENT INFO BOX ───────────────────────────────────────────────────────
    const ciH = 46;
    page.drawRectangle({ x: ML, y: y - ciH, width: CW, height: ciH, color: veryLight, borderColor: lightBorder, borderWidth: 0.5 });

    const colW = CW / 3;
    const fields = [
      { label: 'CLIENT NAME', value: clientName || '—' },
      { label: 'ID NUMBER', value: clientIdNumber || '—' },
      { label: 'DATE', value: reportDate || new Date().toLocaleDateString('en-ZA', { day: '2-digit', month: '2-digit', year: 'numeric' }) },
    ];
    fields.forEach((f, i) => {
      const fx = ML + 12 + i * colW;
      page.drawText(f.label, { x: fx, y: y - 14, font: bold, size: 7, color: midGray, characterSpacing: 0.8 });
      page.drawText(truncate(bold, f.value, 11, colW - 16), { x: fx, y: y - 30, font: bold, size: 11, color: black });
    });
    y -= ciH + 14;

    // ── POLICY TABLE ─────────────────────────────────────────────────────────
    const dataRows = policies.filter(p => {
      const rt = p.row_type || 'data';
      if (rt === 'error') return false;
      if (/client record not found|unable to match|awaiting content provider|not found/i.test(p.error_message || p.details || p.product_type || '')) return false;
      return rt !== 'total';
    });
    const totalRow = policies.find(p => (p.row_type || '') === 'total');

    // Totals
    const isDetailed = dataRows.some(p => p.policy_number && p.policy_number.trim());
    const totalActive = isDetailed
      ? dataRows.filter(p => p.status === 'Active').length
      : (totalRow ? (totalRow.active_count || 0) : dataRows.reduce((s, p) => s + (p.active_count || 0), 0));
    const totalInactive = isDetailed
      ? dataRows.filter(p => p.status !== 'Active').length
      : (totalRow ? (totalRow.inactive_count || 0) : dataRows.reduce((s, p) => s + (p.inactive_count || 0), 0));
    const totalPkg = totalRow ? (totalRow.packages_count || 0) : dataRows.reduce((s, p) => s + (p.packages_count || 0), 0);
    const allProviders = [...new Set(dataRows.map(p => p.product_provider).filter(Boolean))];
    const uniqueBenefs = [...new Set(
      dataRows.filter(p => p.beneficiary && p.beneficiary.trim())
        .flatMap(p => extractBeneficiaryOnly(p.beneficiary).split(',').map(b => b.trim()).filter(Boolean))
    )];
    const totalBenefCount = dataRows.reduce((sum, row) => {
      const cb = extractBeneficiaryOnly(row.beneficiary || '');
      return sum + (cb ? cb.split(',').map(b => b.trim()).filter(Boolean).length : 0);
    }, 0);

    // Table columns: Provider | Product Type | Active | Inactive | Packages | Beneficiary
    const tCols = [
      { label: 'Content/Product Provider', width: 148 },
      { label: 'Product Type', width: 118 },
      { label: 'Active', width: 52, center: true },
      { label: 'Inactive', width: 52, center: true },
      { label: 'Packages', width: 60, center: true },
      { label: 'Beneficiary', width: 51, center: true },
    ];

    // Header row 1 — dark background
    const thH = 22;
    page.drawRectangle({ x: ML, y: y - thH, width: CW, height: thH, color: darkBg });
    let cx = ML + 8;
    tCols.forEach((col, ci) => {
      // "Policies/Products" spanning cols 2+3
      if (ci === 2) {
        const spanW = tCols[2].width + tCols[3].width;
        const spanLabel = 'Policies/Products';
        const lw = bold.widthOfTextAtSize(spanLabel, 7);
        page.drawText(spanLabel, { x: ML + tCols[0].width + tCols[1].width + 8 + (spanW - lw) / 2, y: y - 14, font: bold, size: 7, color: white, characterSpacing: 0.5 });
      }
      if (ci !== 2 && ci !== 3) {
        page.drawText(col.label.toUpperCase(), { x: cx + (col.center ? 2 : 0), y: y - 14, font: bold, size: 7, color: white, characterSpacing: 0.4 });
      }
      cx += col.width;
    });
    y -= thH;

    // Header row 2 — sub-labels (Active / Inactive)
    const th2H = 16;
    page.drawRectangle({ x: ML, y: y - th2H, width: CW, height: th2H, color: darkRow });
    cx = ML + 8;
    tCols.forEach((col, ci) => {
      if (ci === 2) {
        const acw = bold.widthOfTextAtSize('Active', 7);
        page.drawText('Active', { x: cx + (col.width - acw) / 2, y: y - 11, font: bold, size: 7, color: rgb(0.43, 0.91, 0.70) });
      } else if (ci === 3) {
        const icw = regular.widthOfTextAtSize('Inactive', 7);
        page.drawText('Inactive', { x: cx + (col.width - icw) / 2, y: y - 11, font: regular, size: 7, color: rgb(0.65, 0.65, 0.65) });
      }
      cx += col.width;
    });
    y -= th2H;

    // Data rows
    dataRows.forEach((row, idx) => {
      const rowH = 20;
      const rowBg = idx % 2 === 0 ? white : veryLight;
      page.drawRectangle({ x: ML, y: y - rowH, width: CW, height: rowH, color: rowBg, borderColor: lightBorder, borderWidth: 0 });
      // bottom border
      page.drawRectangle({ x: ML, y: y - rowH, width: CW, height: 0.4, color: lightBorder });

      cx = ML + 8;
      const vals = [
        row.product_provider || '—',
        row.product_type || '—',
        isDetailed ? (row.status === 'Active' ? '1' : '') : (row.active_count > 0 ? String(row.active_count) : ''),
        isDetailed ? (row.status !== 'Active' ? '1' : '') : (row.inactive_count > 0 ? String(row.inactive_count) : '0'),
        row.packages_count > 0 ? String(row.packages_count) : '',
        (() => {
          const cb = extractBeneficiaryOnly(row.beneficiary || '');
          const n = cb ? cb.split(',').map(b => b.trim()).filter(Boolean).length : 0;
          return n > 0 ? String(n) : '';
        })(),
      ];
      tCols.forEach((col, ci) => {
        const val = vals[ci];
        const isNum = ci >= 2;
        const font = ci === 0 ? bold : regular;
        const textColor = ci === 2 && val ? emerald : (ci === 0 ? black : midGray);
        if (isNum) {
          const vw = font.widthOfTextAtSize(val, 8.5);
          page.drawText(val, { x: cx + (col.width - vw) / 2 - 4, y: y - 13, font: ci === 2 ? bold : regular, size: 8.5, color: textColor });
        } else {
          page.drawText(truncate(font, val, 8.5, col.width - 6), { x: cx, y: y - 13, font, size: 8.5, color: textColor });
        }
        cx += col.width;
      });
      y -= rowH;
    });

    // TOTAL row
    const trH = 22;
    page.drawRectangle({ x: ML, y: y - trH, width: CW, height: trH, color: rgb(0.93, 0.90, 0.87), borderColor: lightBorder, borderWidth: 0.5 });
    cx = ML + 8;
    const totVals = ['', 'TOTAL', totalActive > 0 ? String(totalActive) : '', totalInactive > 0 ? String(totalInactive) : '', totalPkg > 0 ? String(totalPkg) : '', totalBenefCount > 0 ? String(totalBenefCount) : ''];
    tCols.forEach((col, ci) => {
      const val = totVals[ci];
      const isNum = ci >= 2;
      if (isNum) {
        const vw = bold.widthOfTextAtSize(val, 9);
        page.drawText(val, { x: cx + (col.width - vw) / 2 - 4, y: y - 14, font: bold, size: 9, color: ci === 2 ? emerald : midGray });
      } else {
        page.drawText(val, { x: cx, y: y - 14, font: bold, size: 8, color: ci === 1 ? midGray : black, characterSpacing: ci === 1 ? 0.8 : 0 });
      }
      cx += col.width;
    });
    y -= trH + 16;

    // ── STATS CARDS ─────────────────────────────────────────────────────────
    const stats = [
      { val: String(totalActive + totalInactive), label: 'TOTAL POLICIES', bg: white, border: lightBorder, valColor: black, labelColor: midGray },
      { val: String(totalActive), label: 'ACTIVE', bg: emeraldBg, border: rgb(0.65, 0.93, 0.80), valColor: emerald, labelColor: emerald },
      { val: String(totalInactive), label: 'INACTIVE', bg: white, border: lightBorder, valColor: midGray, labelColor: midGray },
      { val: String(allProviders.length), label: 'PROVIDERS', bg: white, border: lightBorder, valColor: black, labelColor: midGray },
      { val: String(uniqueBenefs.length), label: 'BENEFICIARIES', bg: white, border: lightBorder, valColor: black, labelColor: midGray },
    ];
    const cardW = (CW - 8 * 4) / 5;
    const cardH = 48;
    stats.forEach((s, i) => {
      const sx = ML + i * (cardW + 8);
      page.drawRectangle({ x: sx, y: y - cardH, width: cardW, height: cardH, color: s.bg, borderColor: s.border, borderWidth: 1 });
      const vw = bold.widthOfTextAtSize(s.val, 18);
      page.drawText(s.val, { x: sx + (cardW - vw) / 2, y: y - 24, font: bold, size: 18, color: s.valColor });
      const lw = regular.widthOfTextAtSize(s.label, 6.5);
      page.drawText(s.label, { x: sx + (cardW - lw) / 2, y: y - 38, font: regular, size: 6.5, color: s.labelColor, characterSpacing: 0.6 });
    });
    y -= cardH + 14;

    // ── PROVIDERS + BENEFICIARIES BOX ────────────────────────────────────────
    const boxH = Math.max(56, 26 + uniqueBenefs.length * 22);
    const halfW = (CW - 12) / 2;

    // Providers box
    page.drawRectangle({ x: ML, y: y - boxH, width: halfW, height: boxH, color: veryLight, borderColor: lightBorder, borderWidth: 0.5 });
    page.drawText('PROVIDERS ON RECORD', { x: ML + 10, y: y - 14, font: bold, size: 7, color: midGray, characterSpacing: 0.8 });
    let px = ML + 10;
    let py = y - 28;
    allProviders.forEach(prov => {
      const pw = regular.widthOfTextAtSize(prov, 8) + 16;
      if (px + pw > ML + halfW - 8) { px = ML + 10; py -= 18; }
      page.drawRectangle({ x: px, y: py - 10, width: pw, height: 14, color: white, borderColor: lightBorder, borderWidth: 0.5 });
      page.drawText(prov, { x: px + 8, y: py - 4, font: regular, size: 8, color: black });
      px += pw + 6;
    });
    if (allProviders.length === 0) {
      page.drawText('None', { x: ML + 10, y: y - 30, font: regular, size: 9, color: rgb(0.75, 0.75, 0.75) });
    }

    // Beneficiaries box
    const bx = ML + halfW + 12;
    page.drawRectangle({ x: bx, y: y - boxH, width: halfW, height: boxH, color: veryLight, borderColor: lightBorder, borderWidth: 0.5 });
    page.drawText('BENEFICIARIES', { x: bx + 10, y: y - 14, font: bold, size: 7, color: midGray, characterSpacing: 0.8 });
    // Count badge
    const countLabel = `${uniqueBenefs.length} total`;
    const clw = bold.widthOfTextAtSize(countLabel, 7.5) + 12;
    page.drawRectangle({ x: bx + halfW - clw - 8, y: y - 20, width: clw, height: 13, color: lightBorder });
    page.drawText(countLabel, { x: bx + halfW - clw - 2, y: y - 14, font: bold, size: 7.5, color: black });
    if (uniqueBenefs.length > 0) {
      uniqueBenefs.slice(0, 5).forEach((name, i) => {
        const ry = y - 32 - i * 20;
        page.drawRectangle({ x: bx + 10, y: ry - 12, width: halfW - 20, height: 16, color: white, borderColor: lightBorder, borderWidth: 0.5 });
        page.drawText(truncate(bold, name, 8.5, halfW - 36), { x: bx + 16, y: ry - 6, font: bold, size: 8.5, color: black });
      });
    } else {
      page.drawText('No beneficiaries recorded', { x: bx + 10, y: y - 30, font: regular, size: 8.5, color: rgb(0.72, 0.72, 0.72) });
    }

    y -= boxH + 16;

    // ── TAGLINE ──────────────────────────────────────────────────────────────
    const tagline = 'Defending those excluded by finance & banking industries';
    const tlw = regular.widthOfTextAtSize(tagline, 8.5);
    page.drawText(tagline, { x: ML + (CW - tlw) / 2, y, font: regular, size: 8.5, color: midGray });

    // ── FOOTER ───────────────────────────────────────────────────────────────
    const footH = 30;
    page.drawRectangle({ x: 0, y: 0, width: W, height: footH, color: darkBg });
    page.drawText('Reg no: 2020/856570/07', { x: ML, y: 11, font: regular, size: 7.5, color: rgb(0.65, 0.65, 0.65) });
    const dirText = 'Director: P.M. Mphahlele';
    const dtw = bold.widthOfTextAtSize(dirText, 7.5);
    page.drawText(dirText, { x: W - MR - dtw, y: 11, font: bold, size: 7.5, color: white });

    // ── GENERATE & UPLOAD ─────────────────────────────────────────────────────
    const pdfBytes = await pdfDoc.save();
    const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
    const pdfFile = new File([pdfBlob], `PolicyReport${(clientName || 'Client').replace(/\s+/g, '')}.pdf`, { type: 'application/pdf' });
    const uploadResult = await base44.integrations.Core.UploadFile({ file: pdfFile });
    return Response.json({ file_url: uploadResult?.file_url, success: true });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});