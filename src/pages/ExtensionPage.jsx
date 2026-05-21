import React, { useState } from "react";
import { Download, Chrome, CheckCircle2, AlertCircle, Puzzle, Zap, Shield, ExternalLink, Package, Upload, Star, Terminal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const MAFORI_ORIGIN = window.location.origin;

// ── Extension file contents ──────────────────────────────────────────────────

const MANIFEST = JSON.stringify({
  manifest_version: 3,
  name: "Mafori Astute Capture",
  version: "1.0.0",
  description: "Directly export Astute reports to Mafori Policy Studio — no PDF download needed.",
  permissions: ["webRequest", "storage", "activeTab"],
  host_permissions: ["https://*.astutefse.com/*"],
  background: { service_worker: "background.js" },
  content_scripts: [{
    matches: ["https://*.astutefse.com/*"],
    js: ["content.js"],
    run_at: "document_idle"
  }],
  action: { default_popup: "popup.html", default_title: "Mafori Capture" }
}, null, 2);

const BACKGROUND_JS = `// Mafori Astute Capture — background.js
const MAFORI_URL = '${MAFORI_ORIGIN}';

chrome.webNavigation?.onCompleted?.addListener((details) => {
  if (details.url.includes('/Ccp/Response/') || details.url.includes('/TransactionDetails')) {
    chrome.tabs.sendMessage(details.tabId, { action: 'pageReady', url: details.url });
  }
}, { url: [{ hostContains: 'astutefse.com' }] });

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'captureToMafori') {
    fetch(MAFORI_URL + '/api/captureFromAstute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request.data)
    })
      .then(res => res.json())
      .then(result => {
        if (result.reportId) {
          chrome.tabs.create({ url: \`\${MAFORI_URL}/simplified?reportId=\${result.reportId}\` });
        } else {
          chrome.tabs.create({ url: MAFORI_URL + '/import' });
        }
        sendResponse({ success: true });
      })
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }
  if (request.action === 'openDashboard') {
    chrome.tabs.create({ url: MAFORI_URL + '/dashboard' });
  }
});
`;

const CONTENT_JS = `// Mafori Astute Capture — content.js

function removeExistingPopup() {
  const old = document.getElementById('mafori-capture-popup');
  if (old) old.remove();
}

function showCapturePopup() {
  removeExistingPopup();
  const overlay = document.createElement('div');
  overlay.id = 'mafori-capture-popup';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;font-family:"Segoe UI",Arial,sans-serif;';
  overlay.innerHTML = \`
    <div style="background:#fff;border-radius:14px;box-shadow:0 24px 48px rgba(0,0,0,0.28);width:380px;overflow:hidden;">
      <div style="background:#D35400;padding:16px 20px;color:white;display:flex;align-items:center;gap:12px;">
        <div style="width:40px;height:40px;background:rgba(255,255,255,0.2);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:22px;">📋</div>
        <div>
          <div style="font-weight:700;font-size:15px;">Mafori Policy Studio</div>
          <div style="font-size:11px;opacity:0.85;">Astute Report Detected</div>
        </div>
        <button id="mafori-close" style="margin-left:auto;background:none;border:none;color:white;font-size:20px;cursor:pointer;opacity:0.7;padding:0 4px;">✕</button>
      </div>
      <div style="padding:20px;">
        <p style="margin:0 0 16px;font-size:14px;color:#333;line-height:1.5;">
          An Astute Consolidated Portfolio report has been detected.<br>
          <strong>Export it directly to Mafori?</strong> No PDF download needed.
        </p>
        <div id="mafori-status" style="display:none;padding:10px 14px;border-radius:8px;font-size:13px;margin-bottom:14px;"></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button id="mafori-cancel" style="background:#f5f5f5;border:1px solid #ddd;padding:9px 20px;border-radius:8px;cursor:pointer;font-size:13px;">Not Now</button>
          <button id="mafori-confirm" style="background:#D35400;color:white;border:none;padding:9px 20px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:700;">Export to Mafori ⚡</button>
        </div>
      </div>
    </div>
  \`;
  document.body.appendChild(overlay);
  const close = () => removeExistingPopup();
  overlay.querySelector('#mafori-close').onclick = close;
  overlay.querySelector('#mafori-cancel').onclick = close;
  overlay.querySelector('#mafori-confirm').onclick = () => {
    const btn = overlay.querySelector('#mafori-confirm');
    const statusEl = overlay.querySelector('#mafori-status');
    btn.disabled = true;
    btn.textContent = 'Capturing…';
    statusEl.style.display = 'block';
    statusEl.style.background = '#fff8e1';
    statusEl.style.color = '#7c5200';
    statusEl.textContent = '⏳ Capturing page content…';
    chrome.runtime.sendMessage(
      { action: 'captureToMafori', data: { html: document.documentElement.outerHTML, url: window.location.href, source: 'extension' } },
      (res) => {
        if (res && res.success) {
          statusEl.style.background = '#e8f5e9';
          statusEl.style.color = '#2e7d32';
          statusEl.textContent = '✅ Captured! Opening Mafori…';
          setTimeout(close, 1800);
        } else {
          statusEl.style.background = '#fdecea';
          statusEl.style.color = '#c62828';
          statusEl.textContent = '❌ Failed. Please try the bookmarklet instead.';
          btn.disabled = false;
          btn.textContent = 'Retry';
        }
      }
    );
  };
}

chrome.runtime.onMessage.addListener((request) => {
  if (request.action === 'pageReady') setTimeout(showCapturePopup, 1200);
});

if (window.location.href.includes('/Ccp/Response/') || window.location.href.includes('/TransactionDetails')) {
  window.addEventListener('load', () => setTimeout(showCapturePopup, 1500));
}
`;

const POPUP_HTML = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { width: 260px; padding: 16px; font-family: 'Segoe UI', Arial, sans-serif; background: #fff9f0; }
  .logo { background: #D35400; color: white; width: 48px; height: 48px; border-radius: 12px;
          display: flex; align-items: center; justify-content: center; font-size: 26px; margin: 0 auto 10px; }
  h3 { text-align: center; color: #D35400; font-size: 14px; margin-bottom: 4px; }
  .sub { text-align: center; color: #888; font-size: 11px; margin-bottom: 12px; }
  .status { background: #e8f5e9; padding: 10px 12px; border-radius: 8px; font-size: 11px; color: #2e7d32; margin-bottom: 10px; line-height: 1.6; }
  .btn { background: #D35400; color: white; border: none; padding: 9px 12px; border-radius: 8px;
         width: 100%; cursor: pointer; font-size: 12px; font-weight: 700; margin-top: 6px; }
  .btn:hover { background: #b84600; }
</style></head>
<body>
  <div class="logo">M</div>
  <h3>Mafori Policy Studio</h3>
  <p class="sub">Astute Capture Extension</p>
  <div class="status">✅ Active — watching Astute<br>⚡ Auto-popup on report pages</div>
  <button class="btn" id="dashboardBtn">Open Mafori Dashboard</button>
  <script>
    document.getElementById('dashboardBtn').onclick = () =>
      chrome.runtime.sendMessage({ action: 'openDashboard' });
  </script>
</body>
</html>
`;

function downloadPowerShellScript(manifest, backgroundJs, contentJs, popupHtml) {
  const escape = (s) => s.replace(/'/g, "''");
  const script = `# Mafori Astute Capture — Extension Builder
# Run this script in PowerShell to auto-create and zip the extension folder.
# Right-click the .ps1 file → "Run with PowerShell"

$folder = "$PSScriptRoot\\mafori-extension"
New-Item -ItemType Directory -Force -Path $folder | Out-Null

# manifest.json
Set-Content -Path "$folder\\manifest.json" -Value @'
${escape(manifest)}
'@ -Encoding UTF8

# background.js
Set-Content -Path "$folder\\background.js" -Value @'
${escape(backgroundJs)}
'@ -Encoding UTF8

# content.js
Set-Content -Path "$folder\\content.js" -Value @'
${escape(contentJs)}
'@ -Encoding UTF8

# popup.html
Set-Content -Path "$folder\\popup.html" -Value @'
${escape(popupHtml)}
'@ -Encoding UTF8

# Zip it
$zipPath = "$PSScriptRoot\\mafori-extension.zip"
if (Test-Path $zipPath) { Remove-Item $zipPath }
Compress-Archive -Path "$folder\\*" -DestinationPath $zipPath

Write-Host ""
Write-Host "✅ Done! Files created in: $folder" -ForegroundColor Green
Write-Host "📦 Zip ready at: $zipPath" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "  1. Go to chrome://extensions → Enable Developer Mode → Load unpacked → select the folder" -ForegroundColor White
Write-Host "  2. OR upload the zip to https://chrome.google.com/webstore/devconsole" -ForegroundColor White
Write-Host ""
Pause
`;
  const blob = new Blob([script], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'build-mafori-extension.ps1';
  a.click();
  URL.revokeObjectURL(url);
}

function downloadExtensionSource() {
  const files = {
    "manifest.json": MANIFEST,
    "background.js": BACKGROUND_JS,
    "content.js": CONTENT_JS,
    "popup.html": POPUP_HTML,
    "README.txt": `MAFORI ASTUTE CAPTURE — BROWSER EXTENSION
==========================================
Save each FILE section below into its own file inside a folder called "mafori-extension".

To test locally (Developer Mode):
1. Open chrome://extensions
2. Enable Developer Mode (top-right)
3. Click "Load unpacked" → select the folder

To publish on Chrome Web Store:
1. Zip the entire folder
2. Go to https://chrome.google.com/webstore/devconsole
3. Click "New item" and upload the zip
4. Fill in description + screenshots
5. Pay $5 one-time developer fee
6. Submit for review (~1-2 days)
7. Share the store link with your users

SUPPORT: support@maforigroup.co.za
`
  };

  const content = Object.entries(files)
    .map(([name, code]) => `${'='.repeat(64)}\nFILE: ${name}\n${'='.repeat(64)}\n${code}\n`)
    .join('\n');

  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mafori-astute-extension.txt';
  a.click();
  URL.revokeObjectURL(url);
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function ExtensionPage() {
  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl lg:text-3xl font-heading font-bold">Browser Extension</h1>
        <p className="text-muted-foreground text-sm mt-1">
          One-click capture — popup appears automatically on every Astute report
        </p>
      </div>

      {/* How it works for users */}
      <Card className="border-2 border-primary/20 overflow-hidden">
        <div className="bg-gradient-to-br from-primary/10 to-accent/10 p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-3">What your users experience</p>
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            {[
              { icon: "🔍", label: "Open report in Astute" },
              { icon: "💬", label: "Popup appears automatically" },
              { icon: "⚡", label: "Click \"Export to Mafori\"" },
              { icon: "✅", label: "Done — report is in Mafori" },
            ].map((s, i) => (
              <React.Fragment key={i}>
                <div className="flex items-center gap-2 bg-white rounded-xl px-4 py-3 shadow-sm border border-border text-sm font-medium">
                  <span className="text-xl">{s.icon}</span>
                  <span>{s.label}</span>
                </div>
                {i < 3 && <span className="text-muted-foreground text-lg hidden sm:block">→</span>}
              </React.Fragment>
            ))}
          </div>
        </div>
      </Card>

      {/* Your action plan */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-heading">Your Action Plan — Publish to Chrome Web Store</CardTitle>
          <p className="text-xs text-muted-foreground">One-time setup. After this, users install with a single click.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {[
            {
              n: 1,
              icon: Download,
              title: "Download the extension source",
              desc: "Click the button below to download all 4 extension files in one go.",
              action: (
                <Button onClick={downloadExtensionSource} className="bg-primary hover:bg-primary/90 gap-2 text-sm font-semibold">
                  <Download className="w-4 h-4" /> Download Extension Files
                </Button>
              )
            },
            {
              n: 2,
              icon: Package,
              title: "Create the folder & files",
              desc: <>Create a folder called <code className="bg-muted px-1 rounded text-xs font-mono">mafori-extension</code>. Open the downloaded .txt file and copy each FILE section into its own file, or use the <strong>PowerShell script</strong> below to do it all automatically — it creates the folder, writes every file, and zips it for you.</>,
              action: (
                <Button variant="outline" onClick={() => downloadPowerShellScript(MANIFEST, BACKGROUND_JS, CONTENT_JS, POPUP_HTML)} className="gap-2 text-sm">
                  <Terminal className="w-4 h-4" /> Download PowerShell Script (.ps1)
                </Button>
              )
            },
            {
              n: 3,
              icon: Chrome,
              title: "Create a Chrome Developer account",
              desc: "Pay the $5 one-time fee. You only ever pay this once.",
              action: (
                <a href="https://chrome.google.com/webstore/devconsole" target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 border border-input bg-background hover:bg-muted px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                  Open Chrome Web Store Console <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )
            },
            {
              n: 4,
              icon: Upload,
              title: "Upload & submit",
              desc: 'Click "New item", upload your zip file, add a description and 1-2 screenshots of the popup. Submit for review.'
            },
            {
              n: 5,
              icon: CheckCircle2,
              title: "Wait ~1–2 days for approval",
              desc: "Google reviews and approves it. You get a public Chrome Web Store link."
            },
            {
              n: 6,
              icon: Star,
              title: "Share the link with your users",
              desc: 'Users click the link → click "Add to Chrome" → done. The popup activates automatically on all Astute report pages.'
            },
          ].map(s => (
            <div key={s.n} className="flex gap-4">
              <span className="shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">{s.n}</span>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <s.icon className="w-4 h-4 text-muted-foreground" />
                  <p className="font-semibold text-sm">{s.title}</p>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{s.desc}</p>
                {s.action && <div className="pt-1">{s.action}</div>}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* In the meantime */}
      <Card className="border-amber-200">
        <CardContent className="pt-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">While waiting for Chrome Store approval</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Use the <strong>Bookmarklet</strong> method on the <a href="/import" className="text-primary underline">Import Astute</a> page — it works identically, just requires dragging one button to the bookmarks bar once.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Support */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <p className="font-semibold text-sm">Need help publishing?</p>
          <p className="text-xs text-muted-foreground mt-0.5">We can help you set up the Chrome Developer account and submit the extension.</p>
        </div>
        <a href="mailto:support@maforigroup.co.za" className="inline-flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap">
          Contact Support
        </a>
      </div>
    </div>
  );
}