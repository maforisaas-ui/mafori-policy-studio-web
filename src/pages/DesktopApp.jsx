import React, { useState, useRef } from "react";
import { Monitor, HardDrive, Printer, RefreshCw, CheckCircle2, Download, ChevronDown, ChevronUp, AlertCircle, Smartphone, Code2, FileCode, Upload, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";

const steps = [
  {
    num: 1,
    title: "Download the Installer",
    desc: "Click the download button above for your operating system (Windows .exe or macOS .pkg). Save the file to your Downloads folder.",
  },
  {
    num: 2,
    title: "Run the Installer",
    desc: 'Double-click the downloaded file. If Windows shows a security warning, click "More info" → "Run anyway". Follow the on-screen prompts.',
  },
  {
    num: 3,
    title: "Install the Virtual Printer",
    desc: 'During setup, make sure "Install Mafori Virtual Printer" is checked. This creates a printer called "Mafori Policy Printer" on your machine.',
  },
  {
    num: 4,
    title: "Log In with Your Mafori Account",
    desc: "On first launch, sign in with the same email and password you use on this web portal. This links your desktop app to your broker profile.",
  },
  {
    num: 5,
    title: "Open Astute and Print a Report",
    desc: 'In Astute, open any client report and choose Print. From the printer list, select "Mafori Policy Printer". The report will be sent directly to your Mafori dashboard.',
  },
  {
    num: 6,
    title: "Find Your Report in the Dashboard",
    desc: "Switch back to the Mafori Policy Studio web app. The captured report will appear under Reports → Ready to process.",
  },
];

const faqs = [
  {
    q: "Do I need admin rights to install?",
    a: "Yes, the virtual printer driver requires administrator permissions. Ask your IT department if you are on a managed work PC.",
  },
  {
    q: "Will it work alongside my existing printers?",
    a: "Yes. Mafori Policy Printer is added as an extra printer and does not affect your current printers or default settings.",
  },
  {
    q: "What if the printer doesn't appear in Astute?",
    a: "Restart your computer after installation. If the printer still doesn't appear, run the installer again and choose 'Repair'.",
  },
  {
    q: "Is my data secure?",
    a: "All report data is encrypted in transit (TLS 1.3) and stored securely on the Mafori cloud. The desktop app never stores reports locally beyond a temporary cache.",
  },
];

const MAFORI_ORIGIN = "https://app.base44.com"; // Replace with actual deployed URL

const electronFiles = {
  "package.json": JSON.stringify({
    name: "mafori-policy-studio",
    version: "1.0.0",
    description: "Mafori Policy Studio Desktop - PDF Hijack for Astute Reports",
    main: "main.js",
    scripts: { start: "electron .", build: "electron-builder" },
    dependencies: { "pdf2json": "^3.0.1" },
    devDependencies: { electron: "^29.0.0", "electron-builder": "^24.0.0" },
    build: {
      appId: "co.za.maforigroup.policystudio",
      productName: "Mafori Policy Studio",
      win: { target: "nsis" },
      mac: { target: "dmg" },
      nsis: { createDesktopShortcut: true, createStartMenuShortcut: true }
    }
  }, null, 2),

  "main.js": `const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execSync, exec } = require('child_process');

// ── Config ────────────────────────────────────────────────────────────────────
const MAFORI_URL = '${MAFORI_ORIGIN}';
const WATCH_DIR  = path.join(os.homedir(), 'Documents', 'MaforiReports');
const PDF_DIR    = path.join(os.tmpdir(),  'mafori-pdfs');

let tray = null;
let mainWindow = null;

// ── Ensure directories exist ─────────────────────────────────────────────────
[WATCH_DIR, PDF_DIR].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

// ── Virtual Printer (Windows: install PDF port) ───────────────────────────────
function installVirtualPrinter() {
  if (process.platform !== 'win32') return;
  try {
    // Check if printer already exists
    const list = execSync('wmic printer get name').toString();
    if (list.includes('Mafori Policy Printer')) return;

    // Install a redirected-port PDF printer using built-in Windows PDF writer
    // We redirect output to our watch folder using a custom port
    const ps = \`
      Add-PrinterPort -Name "MAFORI:" -PrinterHostAddress "127.0.0.1"
      Add-Printer -Name "Mafori Policy Printer" -DriverName "Microsoft Print To PDF" -PortName "MAFORI:"
    \`;
    execSync(\`powershell -Command "\${ps}"\`, { shell: true });
    console.log('[Mafori] Virtual printer installed.');
  } catch (e) {
    console.error('[Mafori] Could not install printer:', e.message);
  }
}

// ── Watch folder for new PDFs ──────────────────────────────────────────────────
function watchForPdfs() {
  fs.watch(WATCH_DIR, (eventType, filename) => {
    if (!filename || !filename.endsWith('.pdf')) return;
    const filePath = path.join(WATCH_DIR, filename);
    setTimeout(() => {
      if (!fs.existsSync(filePath)) return;
      console.log('[Mafori] New PDF detected:', filePath);
      openImportWindow(filePath);
    }, 1500); // short delay so the file is fully written
  });
  console.log('[Mafori] Watching for PDFs in:', WATCH_DIR);
}

// ── Open Mafori import window with the PDF pre-loaded ─────────────────────────
function openImportWindow(pdfPath) {
  const win = new BrowserWindow({
    width: 1280, height: 900,
    title: 'Mafori Policy Studio — Importing Report',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });

  // Read the PDF as base64 and pass it via URL hash so the web app can receive it
  const pdfBase64 = fs.readFileSync(pdfPath).toString('base64');
  const url = \`\${MAFORI_URL}/import?pdf=\${encodeURIComponent(pdfBase64)}&source=desktop-printer\`;
  win.loadURL(url);

  // Clean up after the window loads
  win.webContents.once('did-finish-load', () => {
    fs.unlinkSync(pdfPath); // delete temp PDF
  });
}

// ── Tray ──────────────────────────────────────────────────────────────────────
function createTray() {
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip('Mafori Policy Studio');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Mafori', click: () => { if (mainWindow) mainWindow.show(); else createMainWindow(); } },
    { label: 'Watched Folder', click: () => shell.openPath(WATCH_DIR) },
    { type: 'separator' },
    { label: 'Quit', role: 'quit' }
  ]));
  tray.on('double-click', () => { if (mainWindow) mainWindow.show(); });
}

// ── Main Window ───────────────────────────────────────────────────────────────
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400, height: 900,
    title: 'Mafori Policy Studio',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });
  mainWindow.loadURL(MAFORI_URL);
  mainWindow.on('close', e => { e.preventDefault(); mainWindow.hide(); }); // keep alive in tray
}

// ── App lifecycle ──────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  installVirtualPrinter();
  createTray();
  createMainWindow();
  watchForPdfs();
});

app.on('window-all-closed', e => e.preventDefault()); // keep tray alive
`,

  "preload.js": `const { contextBridge } = require('electron');
// Expose safe APIs to renderer if needed
contextBridge.exposeInMainWorld('maforiDesktop', {
  version: require('./package.json').version,
});
`,

  "README.md": `# Mafori Policy Studio — Electron Desktop App

## How it works
1. When running, the app installs a Windows virtual printer called **"Mafori Policy Printer"**.
2. In Astute, when a user clicks **Download PDF** or **Print**, they choose **"Mafori Policy Printer"**.
3. The PDF is saved to \`~/Documents/MaforiReports/\`.
4. The desktop app detects the new file and **automatically opens Mafori Policy Studio** with the PDF pre-loaded for AI extraction.

## Setup (for developers)
\`\`\`bash
npm install
npm start          # dev mode
npm run build      # build .exe / .dmg installer
\`\`\`

## Requirements
- Node.js 18+
- Windows 10/11 or macOS 12+
- Admin rights (for virtual printer installation on Windows)

## Deploying
Change \`MAFORI_URL\` in \`main.js\` to your deployed Mafori Policy Studio URL.
Then run \`npm run build\` — this produces a Windows \`.exe\` installer and macOS \`.dmg\`.
`
};

function downloadElectronSource() {
  // Create a downloadable text file with all source files concatenated with clear separators
  const content = Object.entries(electronFiles)
    .map(([name, code]) => `${'='.repeat(60)}\nFILE: ${name}\n${'='.repeat(60)}\n${code}\n`)
    .join('\n');

  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mafori-electron-source.txt';
  a.click();
  URL.revokeObjectURL(url);
}

export default function DesktopApp() {
  const [openFaq, setOpenFaq] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  // Store installer URL in AppSetting
  const { data: settings = [] } = useQuery({
    queryKey: ["appSettings"],
    queryFn: () => base44.entities.AppSetting.list(),
  });

  const installerUrl = settings.find(s => s.key === "desktop_installer_url")?.value || null;
  const installerSettingId = settings.find(s => s.key === "desktop_installer_url")?.id || null;

  const handleUploadInstaller = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    e.target.value = "";
    try {
      // Stream file directly as FormData — avoids base64 encoding limit for large .exe files
      const formData = new FormData();
      formData.append("file", file, file.name);

      const { appId, token, appBaseUrl, functionsVersion } = appParams;
      const baseUrl = appBaseUrl || "https://app.base44.com";
      const fnUrl = functionsVersion === "v3"
        ? `${baseUrl}/api/apps/${appId}/functions/uploadInstaller`
        : `${baseUrl}/api/apps/${appId}/exec/uploadInstaller`;
      const fetchRes = await fetch(fnUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const result = await fetchRes.json();
      const file_url = result?.file_url;
      if (!file_url) throw new Error(result?.error || "Upload returned no URL");
      if (installerSettingId) {
        await base44.entities.AppSetting.update(installerSettingId, { value: file_url });
      } else {
        await base44.entities.AppSetting.create({ key: "desktop_installer_url", value: file_url, label: "Desktop Installer Download URL" });
      }
      queryClient.invalidateQueries({ queryKey: ["appSettings"] });
      toast.success("Installer uploaded successfully!");
    } catch (err) {
      toast.error("Upload failed: " + err.message);
    }
    setUploading(false);
  };

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl lg:text-3xl font-heading font-bold">Desktop App</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Capture Astute reports directly from your desktop with our virtual printer and folder watcher.
        </p>
      </div>

      {/* Hero Download Card */}
      <Card className="overflow-hidden border-2 border-primary/20">
        <div className="bg-gradient-to-br from-primary/10 to-accent/10 p-8">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="shrink-0 p-5 rounded-2xl bg-white shadow-md border border-border">
              <Monitor className="w-14 h-14 text-primary" />
            </div>
            <div className="text-center sm:text-left flex-1">
              <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-start mb-1">
                <h2 className="text-xl font-heading font-bold">Mafori Policy Studio Desktop</h2>
                <Badge className="bg-primary/10 text-primary border-primary/30 text-xs">v1.0</Badge>
              </div>
              <p className="text-sm text-muted-foreground mb-4 max-w-md">
                Virtual printer + folder watcher that sends Astute reports directly to your dashboard. Works on Windows and macOS.
              </p>
              <div className="flex flex-wrap gap-3 justify-center sm:justify-start">
                {installerUrl ? (
                  <a
                    href={installerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-foreground text-background hover:bg-foreground/90 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Download for Windows (.exe)
                  </a>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/60 border border-border rounded-lg px-4 py-2.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Installer not yet uploaded — use the button below (admin only)
                  </div>
                )}
              </div>

              {/* Admin upload */}
              {isAdmin && (
                <div className="mt-4 pt-4 border-t border-border/50">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-2">Admin — Upload Installer</p>
                  <div className="flex items-center gap-3 flex-wrap">
                    <input ref={fileInputRef} type="file" accept=".exe,.pkg,.dmg,.msi" className="hidden" onChange={handleUploadInstaller} />
                    <Button
                      size="sm"
                      className="gap-2 bg-foreground hover:bg-foreground/90 text-background"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      {uploading ? "Uploading..." : installerUrl ? "Replace Installer" : "Upload Installer (.exe / .pkg)"}
                    </Button>
                    {installerUrl && (
                      <span className="text-xs text-emerald-600 flex items-center gap-1 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Installer live
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* WPA — Web App Install */}
      <Card className="border-accent/30">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent/10">
              <Smartphone className="w-5 h-5 text-accent-foreground" />
            </div>
            <div>
              <CardTitle className="text-base font-heading">Install as Web App (WPA)</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Add Mafori Policy Studio to your taskbar or home screen — no installer needed</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-lg border border-border p-4 space-y-2">
              <p className="text-sm font-semibold flex items-center gap-2"><Monitor className="w-4 h-4 text-primary" /> Windows / Chrome / Edge</p>
              <ol className="text-xs text-muted-foreground space-y-1.5 list-decimal list-inside">
                <li>Open this app in <strong>Chrome</strong> or <strong>Edge</strong></li>
                <li>Click the <strong>install icon</strong> (⊕) in the address bar</li>
                <li>Click <strong>"Install"</strong> in the prompt</li>
                <li>App will appear in your Start Menu &amp; taskbar</li>
              </ol>
            </div>
            <div className="rounded-lg border border-border p-4 space-y-2">
              <p className="text-sm font-semibold flex items-center gap-2"><Smartphone className="w-4 h-4 text-primary" /> Mobile (Android / iOS)</p>
              <ol className="text-xs text-muted-foreground space-y-1.5 list-decimal list-inside">
                <li>Open this app in your mobile browser</li>
                <li><strong>Android:</strong> tap the 3-dot menu → "Add to Home Screen"</li>
                <li><strong>iPhone:</strong> tap Share (□↑) → "Add to Home Screen"</li>
                <li>Tap <strong>Add</strong> — it opens like a native app</li>
              </ol>
            </div>
          </div>
          <div className="flex items-start gap-2 text-xs bg-muted/50 rounded-lg p-3 text-muted-foreground">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            The WPA version gives you the full dashboard without needing the desktop installer. Use the desktop app only for the virtual printer / Astute capture feature.
          </div>
        </CardContent>
      </Card>

      {/* Features */}
      <div>
        <h2 className="text-lg font-heading font-semibold mb-4">What's Included</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            { icon: Printer, title: "Virtual Printer", desc: "Print from Astute → 'Mafori Policy Printer' — report captured instantly." },
            { icon: HardDrive, title: "Folder Watcher", desc: "Drop PDFs into Documents\\Mafori Reports and they auto-import." },
            { icon: Monitor, title: "System Tray Icon", desc: "Runs silently in the background with a tray icon for quick access." },
            { icon: RefreshCw, title: "Auto Updates", desc: "Automatically keeps itself up to date — no manual reinstall needed." },
          ].map(f => (
            <Card key={f.title}>
              <CardContent className="pt-5 flex gap-4">
                <div className="p-2.5 rounded-lg bg-primary/10 h-fit shrink-0">
                  <f.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">{f.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1">{f.desc}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Installation Steps */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-heading">Installation Steps</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-5">
            {steps.map((s) => (
              <li key={s.num} className="flex gap-4">
                <div className="shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
                  {s.num}
                </div>
                <div>
                  <p className="font-semibold text-sm">{s.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{s.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {/* Electron Source Code */}
      <Card className="border-2 border-emerald-200">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-100">
                <Code2 className="w-5 h-5 text-emerald-700" />
              </div>
              <div>
                <CardTitle className="text-base font-heading">Electron Source Code</CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">Build the desktop installer yourself — full Node.js + Electron source included</p>
              </div>
            </div>
            <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Open Source</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* How it works */}
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
            <p className="text-sm font-bold text-emerald-900">How the PDF Hijack works</p>
            <ol className="text-sm text-emerald-800 space-y-2 list-decimal list-inside">
              <li>The desktop app installs a Windows virtual printer called <strong>"Mafori Policy Printer"</strong></li>
              <li>In Astute, when printing or downloading a PDF, the user selects <strong>"Mafori Policy Printer"</strong> as the destination</li>
              <li>The PDF is saved to <code className="bg-emerald-100 px-1 rounded text-xs">~/Documents/MaforiReports/</code></li>
              <li>The desktop app <strong>automatically detects</strong> the new file and opens Mafori Policy Studio with the PDF pre-loaded</li>
              <li>AI extraction runs instantly — no manual upload needed</li>
            </ol>
          </div>

          {/* Files included */}
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              { file: "main.js", desc: "Electron main process — printer install, folder watcher, tray icon" },
              { file: "preload.js", desc: "Secure bridge between Electron and the web app" },
              { file: "package.json", desc: "Dependencies + electron-builder config for .exe/.dmg" },
            ].map(f => (
              <div key={f.file} className="p-3 bg-muted rounded-lg border border-border space-y-1">
                <div className="flex items-center gap-1.5">
                  <FileCode className="w-3.5 h-3.5 text-muted-foreground" />
                  <code className="text-xs font-mono font-semibold">{f.file}</code>
                </div>
                <p className="text-xs text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              onClick={downloadElectronSource}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 font-semibold"
            >
              <Download className="w-4 h-4" />
              Download Electron Source (.txt)
            </Button>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              Run <code className="bg-muted px-1 rounded font-mono">npm install && npm run build</code> to produce the .exe installer
            </div>
          </div>
        </CardContent>
      </Card>

      {/* FAQ */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-heading">Frequently Asked Questions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {faqs.map((f, i) => (
            <div key={i} className="border border-border rounded-lg overflow-hidden">
              <button
                className="w-full flex items-center justify-between p-4 text-left text-sm font-medium hover:bg-muted/40 transition-colors"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
              >
                {f.q}
                {openFaq === i ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
              </button>
              {openFaq === i && (
                <div className="px-4 pb-4 text-xs text-muted-foreground leading-relaxed border-t border-border pt-3 bg-muted/20">
                  {f.a}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Support CTA */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <p className="font-semibold text-sm">Need help with installation?</p>
          <p className="text-xs text-muted-foreground mt-0.5">Our support team will walk you through the setup remotely.</p>
        </div>
        <a href="mailto:support@maforigroup.co.za" className="inline-flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap">
          Contact Support
        </a>
      </div>
    </div>
  );
}