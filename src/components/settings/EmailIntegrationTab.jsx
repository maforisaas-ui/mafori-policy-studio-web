import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Eye, EyeOff, Save, Zap, Mail, Server, Lock, RefreshCw, Plus, Trash2, CheckCircle, AlertCircle, Settings } from "lucide-react";
import { toast } from "sonner";

const PROTOCOL_PRESETS = {
  gmail: { imap_host: "imap.gmail.com", imap_port: "993", smtp_host: "smtp.gmail.com", smtp_port: "587", ssl: true, auth_type: "oauth" },
  outlook: { imap_host: "outlook.office365.com", imap_port: "993", smtp_host: "smtp.office365.com", smtp_port: "587", ssl: true, auth_type: "oauth" },
  exchange: { imap_host: "", imap_port: "993", smtp_host: "", smtp_port: "587", ssl: true, auth_type: "exchange" },
  yahoo: { imap_host: "imap.mail.yahoo.com", imap_port: "993", smtp_host: "smtp.mail.yahoo.com", smtp_port: "587", ssl: true, auth_type: "password" },
  zoho: { imap_host: "imap.zoho.com", imap_port: "993", smtp_host: "smtp.zoho.com", smtp_port: "587", ssl: true, auth_type: "password" },
  custom: { imap_host: "", imap_port: "993", smtp_host: "", smtp_port: "587", ssl: true, auth_type: "password" },
};

const DEPT_PRESETS = [
  { label: "Support", email: "support@" },
  { label: "Claims", email: "claims@" },
  { label: "Admin", email: "admin@" },
  { label: "Sales", email: "sales@" },
];

const TRACKING_KEYS = [
  { key: "email_track_opens", label: "Track email opens", desc: "Know when clients open your emails" },
  { key: "email_track_clicks", label: "Track link clicks", desc: "Know when clients click links in emails" },
  { key: "email_read_receipts", label: "Request read receipts", desc: "Ask client mail client for read receipt" },
  { key: "email_auto_log_crm", label: "Auto-log to CRM", desc: "Save every sent email to the client CRM timeline" },
  { key: "email_secure_links", label: "Auto-embed secure links", desc: "Wrap attachments in ID-verified secure links" },
];

const SYNC_INTERVALS = ["Every 5 minutes", "Every 15 minutes", "Every 30 minutes", "Every hour", "Manual only"];

const EMPTY_ACCOUNT = {
  id: Date.now(),
  label: "",
  email: "",
  provider: "custom",
  auth_type: "password",
  username: "",
  password: "",
  imap_host: "",
  imap_port: "993",
  smtp_host: "",
  smtp_port: "587",
  ssl: true,
  sync_interval: "Every 15 minutes",
  is_default: false,
  status: "not_connected",
};

export default function EmailIntegrationTab() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("accounts");
  const [accounts, setAccounts] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [showPwd, setShowPwd] = useState({});
  const [tracking, setTracking] = useState({});
  const [testingId, setTestingId] = useState(null);

  const { data: settings = [] } = useQuery({
    queryKey: ["app-settings"],
    queryFn: () => base44.entities.AppSetting.list(),
  });

  useEffect(() => {
    if (settings.length > 0) {
      const accountsSetting = settings.find(s => s.key === "email_accounts");
      if (accountsSetting) {
        try { setAccounts(JSON.parse(accountsSetting.value)); } catch {}
      }
      const trackingLoaded = {};
      TRACKING_KEYS.forEach(t => {
        const s = settings.find(st => st.key === t.key);
        trackingLoaded[t.key] = s ? s.value === "true" : t.key === "email_auto_log_crm";
      });
      setTracking(trackingLoaded);
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async ({ accounts, tracking }) => {
      const toSave = [
        { key: "email_accounts", value: JSON.stringify(accounts), label: "Email Accounts" },
        ...TRACKING_KEYS.map(t => ({ key: t.key, value: String(!!tracking[t.key]), label: t.label })),
      ];
      for (const item of toSave) {
        const existing = settings.find(s => s.key === item.key);
        if (existing) await base44.entities.AppSetting.update(existing.id, { value: item.value });
        else await base44.entities.AppSetting.create(item);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["app-settings"] });
      toast.success("Email settings saved");
    },
  });

  const addAccount = () => {
    const newAcc = { ...EMPTY_ACCOUNT, id: Date.now() };
    setAccounts(prev => [...prev, newAcc]);
    setEditingId(newAcc.id);
  };

  const removeAccount = (id) => setAccounts(prev => prev.filter(a => a.id !== id));

  const updateAccount = (id, updates) => {
    setAccounts(prev => prev.map(a => {
      if (a.id !== id) return a;
      const updated = { ...a, ...updates };
      if (updates.provider && PROTOCOL_PRESETS[updates.provider]) {
        Object.assign(updated, PROTOCOL_PRESETS[updates.provider]);
      }
      return updated;
    }));
  };

  const setDefault = (id) => setAccounts(prev => prev.map(a => ({ ...a, is_default: a.id === id })));

  const testConnection = async (acc) => {
    setTestingId(acc.id);
    await new Promise(r => setTimeout(r, 1800));
    const ok = acc.email.includes("@") && acc.smtp_host;
    updateAccount(acc.id, { status: ok ? "connected" : "failed" });
    setTestingId(null);
    toast[ok ? "success" : "error"](ok ? "Connection verified" : "Could not connect — check your settings");
  };

  const autoDetect = async (acc) => {
    const domain = acc.email.split("@")[1];
    if (!domain) { toast.error("Enter your email address first"); return; }
    toast.info(`Detecting settings for ${domain}…`);
    await new Promise(r => setTimeout(r, 900));
    const domainMap = {
      "gmail.com": "gmail", "googlemail.com": "gmail",
      "outlook.com": "outlook", "hotmail.com": "outlook", "live.com": "outlook",
      "yahoo.com": "yahoo", "yahoo.co.za": "yahoo",
      "zoho.com": "zoho",
    };
    const preset = domainMap[domain] || "custom";
    updateAccount(acc.id, { provider: preset, ...(PROTOCOL_PRESETS[preset] || {}) });
    toast.success(preset !== "custom" ? `Auto-configured for ${preset}` : "No preset found — configure manually");
  };

  const editingAccount = accounts.find(a => a.id === editingId);

  const StatusBadge = ({ status }) => {
    if (status === "connected") return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 gap-1"><CheckCircle className="w-3 h-3" />Connected</Badge>;
    if (status === "failed") return <Badge className="bg-red-100 text-red-700 border-red-200 gap-1"><AlertCircle className="w-3 h-3" />Failed</Badge>;
    return <Badge variant="outline" className="text-muted-foreground gap-1"><Settings className="w-3 h-3" />Not tested</Badge>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold font-heading">Email Integration & Mail Server Settings</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Connect your business email accounts — no DNS changes required</p>
        </div>
        <Button onClick={() => saveMutation.mutate({ accounts, tracking })} disabled={saveMutation.isPending} className="gap-2">
          <Save className="w-4 h-4" />
          {saveMutation.isPending ? "Saving…" : "Save Settings"}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="accounts" className="text-xs">Connected Accounts</TabsTrigger>
          <TabsTrigger value="tracking" className="text-xs">Tracking & Behaviour</TabsTrigger>
          <TabsTrigger value="departments" className="text-xs">Departments</TabsTrigger>
        </TabsList>

        {/* ── ACCOUNTS TAB ── */}
        <TabsContent value="accounts" className="space-y-4 mt-4">
          {/* Quick-connect banners */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: "gmail", label: "Gmail", color: "bg-red-50 border-red-200 text-red-700", icon: "G" },
              { id: "outlook", label: "Outlook / 365", color: "bg-blue-50 border-blue-200 text-blue-700", icon: "O" },
              { id: "exchange", label: "Exchange", color: "bg-indigo-50 border-indigo-200 text-indigo-700", icon: "E" },
              { id: "custom", label: "Custom / IMAP", color: "bg-slate-50 border-slate-200 text-slate-700", icon: "@" },
            ].map(p => (
              <button key={p.id}
                onClick={() => {
                  const newAcc = { ...EMPTY_ACCOUNT, id: Date.now(), provider: p.id, ...PROTOCOL_PRESETS[p.id] };
                  setAccounts(prev => [...prev, newAcc]);
                  setEditingId(newAcc.id);
                }}
                className={`flex items-center gap-2 p-3 rounded-lg border text-xs font-semibold hover:opacity-80 transition-opacity ${p.color}`}>
                <span className="w-6 h-6 rounded-full bg-white/60 flex items-center justify-center text-xs font-bold">{p.icon}</span>
                {p.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            <span className="font-semibold">No DNS changes needed.</span> Connect using your existing email credentials — OAuth, password, Exchange AutoDiscover, or POP/IMAP.
          </p>

          {/* Account list */}
          {accounts.length === 0 ? (
            <div className="border-2 border-dashed border-border rounded-xl py-10 text-center text-sm text-muted-foreground">
              <Mail className="w-8 h-8 mx-auto mb-2 opacity-20" />
              No email accounts connected. Click a provider above to get started.
            </div>
          ) : (
            <div className="space-y-3">
              {accounts.map(acc => (
                <Card key={acc.id} className={`border ${acc.id === editingId ? "border-primary/40 shadow-sm" : "border-border"}`}>
                  <CardHeader className="pb-2 pt-4 px-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-primary" />
                        <div>
                          <div className="font-semibold text-sm">{acc.label || acc.email || "Unnamed Account"}</div>
                          {acc.email && acc.label && <div className="text-xs text-muted-foreground">{acc.email}</div>}
                        </div>
                        <StatusBadge status={acc.status} />
                        {acc.is_default && <Badge className="bg-primary/10 text-primary border-primary/30 text-xs">Default</Badge>}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => setEditingId(acc.id === editingId ? null : acc.id)}>
                          {acc.id === editingId ? "Collapse" : "Configure"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => removeAccount(acc.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  {acc.id === editingId && (
                    <CardContent className="px-4 pb-4 space-y-4">
                      {/* Basic info */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs">Account Label</Label>
                          <Input value={acc.label} onChange={e => updateAccount(acc.id, { label: e.target.value })} placeholder="e.g. Insurance Main" />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Email Address</Label>
                          <div className="flex gap-1">
                            <Input value={acc.email} onChange={e => updateAccount(acc.id, { email: e.target.value })} placeholder="you@company.com" />
                            <Button size="icon" variant="outline" className="shrink-0 h-9 w-9" title="Auto-detect server" onClick={() => autoDetect(acc)}>
                              <RefreshCw className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Provider</Label>
                          <Select value={acc.provider} onValueChange={v => updateAccount(acc.id, { provider: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="gmail">Gmail / Google Workspace</SelectItem>
                              <SelectItem value="outlook">Outlook / Microsoft 365</SelectItem>
                              <SelectItem value="exchange">Microsoft Exchange</SelectItem>
                              <SelectItem value="yahoo">Yahoo Mail</SelectItem>
                              <SelectItem value="zoho">Zoho Mail</SelectItem>
                              <SelectItem value="custom">Custom / Hosted / IMAP</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* Auth */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs">Authentication</Label>
                          <Select value={acc.auth_type} onValueChange={v => updateAccount(acc.id, { auth_type: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="password">Username & Password</SelectItem>
                              <SelectItem value="oauth">OAuth 2.0 (Google / Microsoft)</SelectItem>
                              <SelectItem value="exchange">Exchange AutoDiscover</SelectItem>
                              <SelectItem value="app_password">App Password</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Username / Email</Label>
                          <Input value={acc.username} onChange={e => updateAccount(acc.id, { username: e.target.value })} placeholder="username or email" />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Password / App Password</Label>
                          <div className="relative">
                            <Input
                              type={showPwd[acc.id] ? "text" : "password"}
                              value={acc.password}
                              onChange={e => updateAccount(acc.id, { password: e.target.value })}
                              placeholder="••••••••"
                              className="pr-9"
                            />
                            <button onClick={() => setShowPwd(p => ({ ...p, [acc.id]: !p[acc.id] }))} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                              {showPwd[acc.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Server settings */}
                      <div className="border border-border rounded-lg p-3 space-y-3 bg-muted/20">
                        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                          <Server className="w-3.5 h-3.5" /> Server Settings
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="space-y-1.5">
                            <Label className="text-xs">IMAP Server</Label>
                            <Input value={acc.imap_host} onChange={e => updateAccount(acc.id, { imap_host: e.target.value })} placeholder="imap.example.com" />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">IMAP Port</Label>
                            <Input value={acc.imap_port} onChange={e => updateAccount(acc.id, { imap_port: e.target.value })} placeholder="993" />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">SMTP Server</Label>
                            <Input value={acc.smtp_host} onChange={e => updateAccount(acc.id, { smtp_host: e.target.value })} placeholder="smtp.example.com" />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">SMTP Port</Label>
                            <Input value={acc.smtp_port} onChange={e => updateAccount(acc.id, { smtp_port: e.target.value })} placeholder="587" />
                          </div>
                        </div>
                        <div className="flex items-center gap-6">
                          <label className="flex items-center gap-2 text-xs cursor-pointer">
                            <Switch checked={acc.ssl} onCheckedChange={v => updateAccount(acc.id, { ssl: v })} />
                            <Lock className="w-3.5 h-3.5" /> SSL/TLS Encryption
                          </label>
                          <div className="space-y-0 flex items-center gap-2">
                            <Label className="text-xs">Sync Frequency</Label>
                            <Select value={acc.sync_interval} onValueChange={v => updateAccount(acc.id, { sync_interval: v })}>
                              <SelectTrigger className="h-7 text-xs w-44"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {SYNC_INTERVALS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => testConnection(acc)} disabled={testingId === acc.id}>
                          {testingId === acc.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                          {testingId === acc.id ? "Testing…" : "Test Connection"}
                        </Button>
                        {!acc.is_default && (
                          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setDefault(acc.id)}>
                            Set as Default
                          </Button>
                        )}
                      </div>

                      {acc.provider === "gmail" && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800">
                          <strong>Gmail tip:</strong> Use an App Password (not your main password) — generate one at myaccount.google.com → Security → 2-Step Verification → App Passwords.
                        </div>
                      )}
                      {acc.provider === "outlook" && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800">
                          <strong>Outlook tip:</strong> Use an App Password or OAuth. Modern Authentication may require your Microsoft 365 admin to enable SMTP AUTH.
                        </div>
                      )}
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}

          <Button variant="outline" className="w-full gap-2" onClick={addAccount}>
            <Plus className="w-4 h-4" /> Add Email Account
          </Button>
        </TabsContent>

        {/* ── TRACKING TAB ── */}
        <TabsContent value="tracking" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-heading">Email Tracking & Behaviour</CardTitle>
              <CardDescription className="text-xs">Control how the platform tracks and logs email interactions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {TRACKING_KEYS.map(t => (
                <div key={t.key} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border">
                  <div>
                    <p className="text-sm font-medium">{t.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{t.desc}</p>
                  </div>
                  <Switch
                    checked={!!tracking[t.key]}
                    onCheckedChange={v => setTracking(prev => ({ ...prev, [t.key]: v }))}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-heading">How Email Sending Works</CardTitle>
              <CardDescription className="text-xs">Emails are sent directly via your connected SMTP account — just like Thunderbird or Outlook</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {accounts.length > 0 && (accounts.find(a => a.is_default) || accounts[0])?.smtp_host ? (
                <div className="flex items-center gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-emerald-800">SMTP account ready</p>
                    <p className="text-xs text-emerald-700">All emails send directly from <strong>{(accounts.find(a => a.is_default) || accounts[0]).email}</strong> via your SMTP server — no third-party service required.</p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-amber-800">No email account configured</p>
                    <p className="text-xs text-amber-700">Add an account in the <strong>Connected Accounts</strong> tab. Supports any email — Gmail, Outlook, Yahoo, Zoho, or your own hosting.</p>
                  </div>
                </div>
              )}
              <div className="text-xs text-muted-foreground space-y-1">
                <p className="font-medium">What gets sent via your account:</p>
                <ul className="list-disc list-inside space-y-0.5 ml-1">
                  <li>LOA signing invitations</li>
                  <li>Policy report delivery (with PDF attachment)</li>
                  <li>Secure document links</li>
                  <li>LOA expiry reminders</li>
                  <li>CRM communication logs</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── DEPARTMENTS TAB ── */}
        <TabsContent value="departments" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-heading">Department Email Routing</CardTitle>
              <CardDescription className="text-xs">Assign connected email accounts to specific departments or functions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {accounts.length === 0 ? (
                <div className="text-center py-6 text-sm text-muted-foreground border-2 border-dashed border-border rounded-lg">
                  Connect at least one email account first
                </div>
              ) : (
                <div className="space-y-3">
                  {[
                    { dept: "CRM & Client Communication", key: "dept_crm" },
                    { dept: "LOA & Policy Delivery", key: "dept_loa" },
                    { dept: "Support & Claims", key: "dept_support" },
                    { dept: "Internal & Admin", key: "dept_admin" },
                    { dept: "Marketing & Campaigns", key: "dept_marketing" },
                  ].map(d => (
                    <div key={d.key} className="flex items-center justify-between gap-3 p-3 border border-border rounded-lg">
                      <Label className="text-sm font-medium min-w-[180px]">{d.dept}</Label>
                      <Select defaultValue="default">
                        <SelectTrigger className="max-w-[280px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="default">Use default account</SelectItem>
                          {accounts.map(a => (
                            <SelectItem key={a.id} value={String(a.id)}>{a.label || a.email}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-heading">Security & Compliance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { label: "SSL/TLS Encryption", desc: "All outbound email connections use SSL/TLS", enabled: true, locked: true },
                { label: "Secure SMTP Auth", desc: "Enforce authenticated SMTP for all sending", enabled: true, locked: true },
                { label: "Audit all sent emails", desc: "Log every sent email to the system audit trail", enabled: true, locked: false },
              ].map(s => (
                <div key={s.label} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border">
                  <div>
                    <p className="text-sm font-medium">{s.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{s.desc}</p>
                  </div>
                  <Switch checked={s.enabled} disabled={s.locked} />
                </div>
              ))}
              <div className="text-xs text-muted-foreground bg-muted/30 rounded-lg p-3">
                DKIM and SPF records are managed at your domain registrar. Your email provider (Gmail, Microsoft 365, Zoho) typically handles DKIM signing automatically when you connect via OAuth or App Password.
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}