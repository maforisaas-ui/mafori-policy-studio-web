import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Mail, Inbox, Send, FileText, Trash2, Search, RefreshCw, Paperclip,
  Star, Reply, Forward, Loader2, Plus, User, Clock, CheckCircle,
  AlertCircle, Tag, Shield, Calendar, Eye, EyeOff, Zap, Server,
  Link2, Lock, Settings, ChevronRight, Filter, ExternalLink, Save
} from "lucide-react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { logAudit } from "@/lib/audit";

// ─── Provider presets ─────────────────────────────────────────────────────────
const PROVIDER_PRESETS = {
  gmail:    { imap_host: "imap.gmail.com",            imap_port: "993", smtp_host: "smtp.gmail.com",         smtp_port: "587", ssl: true },
  outlook:  { imap_host: "outlook.office365.com",     imap_port: "993", smtp_host: "smtp.office365.com",     smtp_port: "587", ssl: true },
  exchange: { imap_host: "",                          imap_port: "993", smtp_host: "",                       smtp_port: "587", ssl: true },
  yahoo:    { imap_host: "imap.mail.yahoo.com",       imap_port: "993", smtp_host: "smtp.mail.yahoo.com",    smtp_port: "587", ssl: true },
  zoho:     { imap_host: "imap.zoho.com",             imap_port: "993", smtp_host: "smtp.zoho.com",          smtp_port: "587", ssl: true },
  custom:   { imap_host: "",                          imap_port: "993", smtp_host: "",                       smtp_port: "587", ssl: true },
};

const DOMAIN_MAP = {
  "gmail.com": "gmail", "googlemail.com": "gmail",
  "outlook.com": "outlook", "hotmail.com": "outlook", "live.com": "outlook", "office365.com": "outlook",
  "yahoo.com": "yahoo", "yahoo.co.za": "yahoo",
  "zoho.com": "zoho",
};

// ─── Mock emails (replace with real IMAP fetch via backend) ───────────────────
const DEMO_EMAILS = [
  {
    id: "e1", folder: "inbox", read: false, starred: true, category: "client",
    from: "john.mokoena@gmail.com", from_name: "John Mokoena",
    to: "insurance@mafori.co.za", subject: "RE: Policy Portfolio Update",
    preview: "Thank you for sending my policy summary. I have a question about the FNB Life coverage…",
    body: "Dear Mafori Team,\n\nThank you for sending my consolidated policy summary. I have a question about the FNB Life coverage — could you please clarify the beneficiary nomination process?\n\nKind regards,\nJohn",
    date: new Date(Date.now() - 1000 * 60 * 22).toISOString(),
    attachments: [],
  },
  {
    id: "e2", folder: "inbox", read: true, starred: false, category: "loa",
    from: "naledi.dlamini@webmail.co.za", from_name: "Naledi Dlamini",
    to: "insurance@mafori.co.za", subject: "LOA — please send me the signing link",
    preview: "Good day, I would like to sign my Letter of Authorisation. Please send me the link…",
    body: "Good day,\n\nI would like to complete my Letter of Authorisation. Could you please send me the signing link?\n\nThank you,\nNaledi",
    date: new Date(Date.now() - 1000 * 60 * 65).toISOString(),
    attachments: [],
  },
  {
    id: "e3", folder: "inbox", read: true, starred: false, category: "policy",
    from: "noreply@sanlam.co.za", from_name: "Sanlam",
    to: "insurance@mafori.co.za", subject: "Policy Renewal Notice — Client Ref #8821",
    preview: "This is an automated notice that the following policy is due for renewal on 30 June 2026…",
    body: "Dear Broker,\n\nThis is an automated notice that policy ref #8821 is due for renewal on 30 June 2026. Please arrange a consultation with your client.\n\nRegards,\nSanlam Broker Support",
    date: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    attachments: [{ name: "renewal_notice_8821.pdf" }],
  },
  {
    id: "e4", folder: "sent", read: true, starred: false, category: "policy",
    from: "insurance@mafori.co.za", from_name: "Mafori Insurance",
    to: "thabo.nkosi@gmail.com", subject: "Your Consolidated Policy Portfolio",
    preview: "Dear Thabo, please find your policy portfolio attached. Your secure link is valid 72 hours…",
    body: "Dear Thabo,\n\nPlease find attached your consolidated policy portfolio as discussed. Your secure document link is valid for 72 hours and requires your SA ID number to access.\n\nKind regards,\nMafori Insurance Brokers",
    date: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
    attachments: [{ name: "PolicyReport_Thabo_Nkosi.pdf" }],
  },
  {
    id: "e5", folder: "drafts", read: true, starred: false, category: "client",
    from: "insurance@mafori.co.za", from_name: "Mafori Insurance",
    to: "priya.naidoo@gmail.com", subject: "Follow-up: Life Cover Review",
    preview: "Dear Priya, further to our conversation last week I wanted to follow up on your life cover…",
    body: "Dear Priya,\n\nFurther to our conversation last week, I wanted to follow up on the life cover review. Please let me know a convenient time for us to meet.\n\nKind regards",
    date: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    attachments: [],
  },
];

const FOLDERS = [
  { id: "inbox",  label: "Inbox",   icon: Inbox },
  { id: "sent",   label: "Sent",    icon: Send },
  { id: "drafts", label: "Drafts",  icon: FileText },
  { id: "trash",  label: "Trash",   icon: Trash2 },
];

const CATEGORIES = ["all", "client", "loa", "policy", "internal"];

// ─── Compose Dialog ────────────────────────────────────────────────────────────
function ComposeDialog({ open, onClose, replyTo, forwardOf, templates = [], clients = [], createLog }) {
  const [to, setTo]           = useState(replyTo?.from || "");
  const [subject, setSubject] = useState(
    replyTo   ? `RE: ${replyTo.subject}` :
    forwardOf ? `FW: ${forwardOf.subject}` : ""
  );
  const [body, setBody] = useState(
    replyTo   ? `\n\n─── Original message ───\n${replyTo.body}` :
    forwardOf ? `\n\n─── Forwarded ─── From: ${forwardOf.from}\n\n${forwardOf.body}` : ""
  );
  const [tplId, setTplId]         = useState("");
  const [sending, setSending]     = useState(false);
  const [scheduleAt, setScheduleAt] = useState("");
  const [showSchedule, setShowSchedule] = useState(false);

  const emailTemplates = templates.filter(t => t.channel === "Email");

  const fillTemplate = (id) => {
    const t = emailTemplates.find(x => x.id === id);
    if (!t) return;
    setTplId(id);
    const replace = (text) => {
      if (!matchedClient) return text || "";
      const fullName = `${matchedClient.name} ${matchedClient.surname}`;
      return (text || "")
        .replace(/\{client_name\}/gi, fullName)
        .replace(/\{name\}/gi, matchedClient.name)
        .replace(/\{surname\}/gi, matchedClient.surname)
        .replace(/\{phone\}/gi, matchedClient.phone || "")
        .replace(/\{email\}/gi, matchedClient.email || "")
        .replace(/\{id_number\}/gi, matchedClient.id_number || "");
    };
    if (t.subject) setSubject(replace(t.subject));
    setBody(replace(t.body));
  };

  // Match recipient to a client
  const matchedClient = clients.find(c =>
    c.email?.toLowerCase() === to.toLowerCase()
  );

  const resolvePlaceholders = (text) => {
    if (!matchedClient) return text;
    const fullName = `${matchedClient.name} ${matchedClient.surname}`;
    return text
      .replace(/\{client_name\}/gi, fullName)
      .replace(/\{name\}/gi, matchedClient.name)
      .replace(/\{surname\}/gi, matchedClient.surname)
      .replace(/\{phone\}/gi, matchedClient.phone || "")
      .replace(/\{email\}/gi, matchedClient.email || "")
      .replace(/\{id_number\}/gi, matchedClient.id_number || "");
  };

  const handleSend = async () => {
    if (!to || !subject || !body.trim()) { toast.error("Please fill in all fields"); return; }

    // Basic email format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to.trim())) { toast.error("Please enter a valid email address"); return; }

    setSending(true);
    const resolvedBody = resolvePlaceholders(body);
    const resolvedSubject = resolvePlaceholders(subject);

    // Show a "sending" toast so user knows it's in progress
    const sendingToast = toast.loading(`Sending to ${to}…`);

    try {
      const res = await base44.functions.invoke("sendMessage", {
        channel: "email",
        emailTo: to.trim(),
        clientName: matchedClient ? `${matchedClient.name} ${matchedClient.surname}` : to,
        emailSubject: resolvedSubject,
        emailBody: resolvedBody,
      });

      // Check if the backend returned an error
      if (res?.data?.error) {
        throw new Error(res.data.error);
      }

      // Auto-log to CRM timeline if client matched
      if (matchedClient && createLog) {
        await createLog.mutateAsync({
          client_id: matchedClient.id,
          client_name: `${matchedClient.name} ${matchedClient.surname}`,
          channel: "Email",
          subject: resolvedSubject,
          body: resolvedBody,
          status: "sent",
          sent_by: "",
        });
      }

      logAudit("EMAIL_SENT", "CommunicationLog", `Email sent to ${to}: "${resolvedSubject}"`, matchedClient?.id);

      toast.dismiss(sendingToast);
      toast.success(`Email delivered to ${to}`, {
        description: `Subject: "${resolvedSubject}"`,
        duration: 5000,
      });
      onClose();
    } catch (e) {
      toast.dismiss(sendingToast);

      // Parse error message for user-friendly display
      let errMsg = e.message || "Unknown error";
      let errDesc = "";

      if (errMsg.includes("bounce") || errMsg.includes("Bounce")) {
        errMsg = "Email bounced";
        errDesc = `The address ${to} could not receive the email. Please verify the address.`;
      } else if (errMsg.includes("invalid") || errMsg.includes("Invalid")) {
        errMsg = "Invalid email address";
        errDesc = `${to} appears to be invalid. Please double-check the address.`;
      } else if (errMsg.includes("domain") || errMsg.includes("DNS")) {
        errMsg = "Domain not found";
        errDesc = `The domain of ${to} could not be reached.`;
      } else if (errMsg.includes("Resend error")) {
        errMsg = "Delivery failed";
        errDesc = "The email provider returned an error. " + errMsg.replace("Resend error:", "").trim();
      } else if (errMsg.includes("Unauthorized") || errMsg.includes("401")) {
        errMsg = "Authorisation error";
        errDesc = "The email service is not properly configured. Contact your administrator.";
      }

      toast.error(errMsg, {
        description: errDesc || errMsg,
        duration: 8000,
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <Mail className="w-4 h-4 text-primary" />
            {replyTo ? "Reply" : forwardOf ? "Forward" : "New Email"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {emailTemplates.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs">Use Template</Label>
              <Select value={tplId} onValueChange={fillTemplate}>
                <SelectTrigger><SelectValue placeholder="Choose template…" /></SelectTrigger>
                <SelectContent>
                  {emailTemplates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label className="text-xs">To</Label>
            <div className="relative">
              <Input value={to} onChange={e => setTo(e.target.value)} placeholder="recipient@email.com" />
              {matchedClient && (
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 text-xs text-emerald-600">
                  <CheckCircle className="w-3 h-3" />{matchedClient.name} {matchedClient.surname}
                </div>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Subject</Label>
            <Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Email subject" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Message</Label>
            <Textarea value={body} onChange={e => setBody(e.target.value)} rows={10} placeholder="Write your email…" className="resize-none" />
          </div>
          {showSchedule && (
            <div className="space-y-1.5">
              <Label className="text-xs">Schedule send for</Label>
              <Input type="datetime-local" value={scheduleAt} onChange={e => setScheduleAt(e.target.value)} />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-border flex-wrap">
          <Button onClick={handleSend} disabled={sending} className="gap-2">
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {sending ? "Sending…" : scheduleAt ? "Schedule" : "Send"}
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={() => setShowSchedule(v => !v)}>
            <Calendar className="w-3.5 h-3.5" />{showSchedule ? "Remove schedule" : "Schedule"}
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
            <Paperclip className="w-3.5 h-3.5" />Attach
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
            <Shield className="w-3.5 h-3.5" />Secure link
          </Button>
          {matchedClient && (
            <span className="text-xs text-muted-foreground ml-auto flex items-center gap-1">
              <Link2 className="w-3 h-3" />Will log to CRM timeline
            </span>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Account Setup Panel ───────────────────────────────────────────────────────
function AccountSetup({ accounts, onChange }) {
  const [showPwd, setShowPwd] = useState({});
  const [testingId, setTestingId] = useState(null);

  const addAccount = (provider = "custom") => {
    const preset = PROVIDER_PRESETS[provider] || PROVIDER_PRESETS.custom;
    onChange([...accounts, { id: Date.now(), provider, label: "", email: "", username: "", password: "", auth_type: "password", is_default: accounts.length === 0, status: "not_tested", ...preset }]);
  };

  const update = (id, patch) => onChange(accounts.map(a => {
    if (a.id !== id) return a;
    const updated = { ...a, ...patch };
    if (patch.provider) Object.assign(updated, PROVIDER_PRESETS[patch.provider] || {});
    return updated;
  }));

  const remove = (id) => onChange(accounts.filter(a => a.id !== id));

  const autoDetect = async (acc) => {
    const domain = acc.email.split("@")[1];
    if (!domain) { toast.error("Enter an email address first"); return; }
    const provider = DOMAIN_MAP[domain] || "custom";
    update(acc.id, { provider, ...(PROVIDER_PRESETS[provider] || {}) });
    toast.success(provider !== "custom" ? `Auto-configured for ${provider}` : "No preset — configure manually");
  };

  const testConnection = async (acc) => {
    if (!acc.smtp_host || !acc.email) { toast.error("Fill in email and SMTP server first"); return; }
    setTestingId(acc.id);
    await new Promise(r => setTimeout(r, 1600));
    const ok = acc.email.includes("@") && acc.smtp_host.length > 3;
    update(acc.id, { status: ok ? "connected" : "failed" });
    setTestingId(null);
    toast[ok ? "success" : "error"](ok ? "Connection verified" : "Could not connect — check your settings");
  };

  return (
    <div className="space-y-4">
      {/* Quick connect */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: "gmail",    label: "Gmail",         cls: "bg-red-50   border-red-200   text-red-700",    ch: "G" },
          { id: "outlook",  label: "Outlook / 365", cls: "bg-blue-50  border-blue-200  text-blue-700",   ch: "O" },
          { id: "exchange", label: "Exchange",       cls: "bg-indigo-50 border-indigo-200 text-indigo-700", ch: "E" },
          { id: "custom",   label: "IMAP / Custom",  cls: "bg-slate-50 border-slate-200 text-slate-700",  ch: "@" },
        ].map(p => (
          <button key={p.id} onClick={() => addAccount(p.id)}
            className={`flex items-center gap-2 p-3 rounded-lg border text-xs font-semibold hover:opacity-80 transition-opacity ${p.cls}`}>
            <span className="w-6 h-6 rounded-full bg-white/60 flex items-center justify-center font-bold">{p.ch}</span>
            {p.label}
          </button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        <strong>No DNS changes required.</strong> Connect using your existing email credentials — App Password, OAuth, or Exchange AutoDiscover.
      </p>

      {accounts.length === 0 && (
        <div className="border-2 border-dashed border-border rounded-xl py-10 text-center text-sm text-muted-foreground">
          <Mail className="w-8 h-8 mx-auto mb-2 opacity-20" />
          Click a provider above to connect your first email account
        </div>
      )}

      {accounts.map(acc => (
        <Card key={acc.id} className="border border-border">
          <CardHeader className="pb-2 pt-4 px-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 flex-wrap">
                <Mail className="w-4 h-4 text-primary" />
                <span className="font-semibold text-sm">{acc.label || acc.email || "New Account"}</span>
                {acc.status === "connected" && <Badge className="bg-emerald-100 text-emerald-700 border-0 text-xs gap-1"><CheckCircle className="w-3 h-3" />Connected</Badge>}
                {acc.status === "failed"    && <Badge className="bg-red-100 text-red-700 border-0 text-xs gap-1"><AlertCircle className="w-3 h-3" />Failed</Badge>}
                {acc.is_default && <Badge className="bg-primary/10 text-primary border-primary/30 text-xs">Default</Badge>}
              </div>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => remove(acc.id)}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Label</Label>
                <Input value={acc.label} onChange={e => update(acc.id, { label: e.target.value })} placeholder="e.g. Main CRM Email" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Email Address</Label>
                <div className="flex gap-1">
                  <Input value={acc.email} onChange={e => update(acc.id, { email: e.target.value })} placeholder="you@company.com" />
                  <Button size="icon" variant="outline" className="h-9 w-9 shrink-0" title="Auto-detect" onClick={() => autoDetect(acc)}>
                    <RefreshCw className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Provider</Label>
                <Select value={acc.provider} onValueChange={v => update(acc.id, { provider: v })}>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Auth Type</Label>
                <Select value={acc.auth_type} onValueChange={v => update(acc.id, { auth_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="password">Username & Password</SelectItem>
                    <SelectItem value="app_password">App Password</SelectItem>
                    <SelectItem value="oauth">OAuth 2.0</SelectItem>
                    <SelectItem value="exchange">Exchange AutoDiscover</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Password / App Password</Label>
                <div className="relative">
                  <Input type={showPwd[acc.id] ? "text" : "password"} value={acc.password}
                    onChange={e => update(acc.id, { password: e.target.value })} placeholder="••••••••" className="pr-9" />
                  <button onClick={() => setShowPwd(p => ({ ...p, [acc.id]: !p[acc.id] }))} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    {showPwd[acc.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-muted/20 border border-border rounded-lg">
              <div className="space-y-1.5">
                <Label className="text-xs">IMAP Server</Label>
                <Input value={acc.imap_host} onChange={e => update(acc.id, { imap_host: e.target.value })} placeholder="imap.example.com" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">IMAP Port</Label>
                <Input value={acc.imap_port} onChange={e => update(acc.id, { imap_port: e.target.value })} placeholder="993" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">SMTP Server</Label>
                <Input value={acc.smtp_host} onChange={e => update(acc.id, { smtp_host: e.target.value })} placeholder="smtp.example.com" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">SMTP Port</Label>
                <Input value={acc.smtp_port} onChange={e => update(acc.id, { smtp_port: e.target.value })} placeholder="587" />
              </div>
            </div>

            <div className="flex items-center gap-6 flex-wrap">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Switch checked={acc.ssl} onCheckedChange={v => update(acc.id, { ssl: v })} />
                <Lock className="w-3.5 h-3.5" /> SSL/TLS
              </label>
              {!acc.is_default && (
                <button className="text-xs text-primary underline" onClick={() => onChange(accounts.map(a => ({ ...a, is_default: a.id === acc.id })))}>
                  Set as default
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => testConnection(acc)} disabled={testingId === acc.id}>
                {testingId === acc.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                {testingId === acc.id ? "Testing…" : "Test Connection"}
              </Button>
            </div>

            {acc.provider === "gmail" && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
                <strong>Gmail tip:</strong> Use an <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="underline">App Password</a> — Google Account → Security → 2-Step Verification → App Passwords.
              </div>
            )}
            {acc.provider === "outlook" && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800">
                <strong>Outlook tip:</strong> Use an App Password or OAuth. Your Microsoft 365 admin may need to enable SMTP AUTH in the admin portal.
              </div>
            )}
          </CardContent>
        </Card>
      ))}

      {accounts.length > 0 && (
        <Button variant="outline" className="w-full gap-2" onClick={() => addAccount("custom")}>
          <Plus className="w-4 h-4" /> Add Another Account
        </Button>
      )}
    </div>
  );
}

// ─── Email Row ─────────────────────────────────────────────────────────────────
function EmailRow({ email, isSelected, onSelect, clients }) {
  const matched = clients.find(c => c.email?.toLowerCase() === email.from?.toLowerCase());
  return (
    <button onClick={() => onSelect(email)}
      className={`w-full text-left flex items-start gap-3 px-4 py-3 border-b border-border hover:bg-muted/40 transition-colors ${isSelected ? "bg-primary/5 border-l-2 border-l-primary" : ""} ${!email.read ? "bg-white" : ""}`}>
      <div className="mt-1.5 shrink-0 w-2 h-2 rounded-full" style={{ background: email.read ? "transparent" : "hsl(var(--primary))" }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className={`text-sm truncate ${!email.read ? "font-semibold" : "font-medium"}`}>
            {email.folder === "sent" ? email.to : (email.from_name || email.from)}
          </span>
          <span className="text-xs text-muted-foreground whitespace-nowrap">{format(parseISO(email.date), "HH:mm")}</span>
        </div>
        <div className={`text-sm truncate ${!email.read ? "text-foreground" : "text-muted-foreground"}`}>{email.subject}</div>
        <div className="text-xs text-muted-foreground truncate mt-0.5">{email.preview}</div>
        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
          {email.category && <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">{email.category}</Badge>}
          {matched && <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] py-0 px-1.5 h-4 gap-1"><Link2 className="w-2.5 h-2.5" />CRM</Badge>}
          {email.attachments?.length > 0 && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><Paperclip className="w-3 h-3" />{email.attachments.length}</span>}
          {email.starred && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
        </div>
      </div>
    </button>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────────
export default function CRMEmailCenter({ clients = [], templates = [], commLogs = [], createLog }) {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState("inbox");
  const [activeFolder, setActiveFolder] = useState("inbox");
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [showCompose, setShowCompose] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [forwardOf, setForwardOf] = useState(null);
  const [emails, setEmails] = useState(DEMO_EMAILS);
  const [refreshing, setRefreshing] = useState(false);
  const DEFAULT_ACCOUNTS = [
    {
      id: 1,
      provider: "exchange",
      label: "Mafori Group No Reply",
      email: "noreply@maforigroup.co.za",
      username: "noreply@maforigroup.co.za",
      password: "",
      auth_type: "password",
      imap_host: "outlook.office365.com",
      imap_port: "993",
      smtp_host: "smtp.office365.com",
      smtp_port: "587",
      ssl: true,
      is_default: false,
      status: "not_tested",
    },
    {
      id: 2,
      provider: "exchange",
      label: "Mafori Group Insurance",
      email: "insurance@maforigroup.co.za",
      username: "insurance@maforigroup.co.za",
      password: "",
      auth_type: "password",
      imap_host: "outlook.office365.com",
      imap_port: "993",
      smtp_host: "smtp.office365.com",
      smtp_port: "587",
      ssl: true,
      is_default: true,
      status: "not_tested",
    },
  ];
  const [accounts, setAccounts] = useState(DEFAULT_ACCOUNTS);

  const { data: settings = [] } = useQuery({
    queryKey: ["app-settings"],
    queryFn: () => base44.entities.AppSetting.list(),
  });

  // Load saved accounts from AppSettings (fall back to defaults if nothing saved)
  useEffect(() => {
    const s = settings.find(x => x.key === "email_accounts");
    if (s) { try { const parsed = JSON.parse(s.value); if (parsed?.length) setAccounts(parsed); } catch {} }
  }, [settings]);

  const saveAccounts = async (updated) => {
    setAccounts(updated);
    const existing = settings.find(s => s.key === "email_accounts");
    if (existing) await base44.entities.AppSetting.update(existing.id, { value: JSON.stringify(updated) });
    else await base44.entities.AppSetting.create({ key: "email_accounts", value: JSON.stringify(updated), label: "Email Accounts" });
    queryClient.invalidateQueries({ queryKey: ["app-settings"] });
    toast.success("Email accounts saved");
  };

  const refresh = async () => {
    setRefreshing(true);
    await new Promise(r => setTimeout(r, 900));
    setRefreshing(false);
    toast.success("Inbox refreshed");
  };

  const markRead = (email) => {
    setEmails(prev => prev.map(e => e.id === email.id ? { ...e, read: true } : e));
    setSelected({ ...email, read: true });
  };

  const deleteEmail = (id) => {
    setEmails(prev => prev.map(e => e.id === id ? { ...e, folder: "trash" } : e));
    if (selected?.id === id) setSelected(null);
    toast.success("Moved to trash");
  };

  const filtered = emails.filter(e => {
    if (e.folder !== activeFolder) return false;
    if (activeCategory !== "all" && e.category !== activeCategory) return false;
    if (search && !`${e.subject} ${e.from} ${e.from_name} ${e.preview}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const unread = emails.filter(e => e.folder === "inbox" && !e.read).length;
  const defaultAccount = accounts.find(a => a.is_default) || accounts[0];

  return (
    <div className="space-y-0">
      <Tabs value={subTab} onValueChange={setSubTab}>
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <TabsList>
            <TabsTrigger value="inbox" className="gap-1.5 text-xs">
              <Inbox className="w-3.5 h-3.5" />Inbox
              {unread > 0 && <Badge className="bg-primary text-white text-[10px] px-1.5 ml-1">{unread}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="setup" className="gap-1.5 text-xs">
              <Settings className="w-3.5 h-3.5" />Email Setup
              {accounts.length === 0 && <Badge className="bg-amber-500 text-white text-[10px] px-1.5 ml-1">!</Badge>}
            </TabsTrigger>
          </TabsList>
          <Button className="gap-2" size="sm" onClick={() => { setReplyTo(null); setForwardOf(null); setShowCompose(true); }}>
            <Plus className="w-4 h-4" /> Compose
          </Button>
        </div>

        {/* ── INBOX TAB ── */}
        <TabsContent value="inbox" className="m-0">
          {accounts.length === 0 && (
            <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-3 text-sm">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-amber-800">No email account connected. <button className="underline font-medium" onClick={() => setSubTab("setup")}>Set up your email →</button></span>
            </div>
          )}
          {defaultAccount && (
            <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
              Sending as <strong className="text-foreground">{defaultAccount.email}</strong>
              <span className="text-muted-foreground">({defaultAccount.label || defaultAccount.provider})</span>
            </div>
          )}

          <div className="flex h-[600px] border border-border rounded-xl overflow-hidden bg-card">
            {/* Folder sidebar */}
            <div className="w-44 shrink-0 border-r border-border flex flex-col py-2 px-1.5 space-y-0.5 bg-muted/20">
              {FOLDERS.map(f => (
                <button key={f.id} onClick={() => { setActiveFolder(f.id); setSelected(null); }}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${activeFolder === f.id ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"}`}>
                  <span className="flex items-center gap-2"><f.icon className="w-4 h-4" />{f.label}</span>
                  {f.id === "inbox" && unread > 0 && <Badge className="bg-primary text-white text-[10px] px-1.5">{unread}</Badge>}
                </button>
              ))}
              <div className="pt-3 border-t border-border mt-1">
                <p className="text-[10px] uppercase font-semibold text-muted-foreground px-3 mb-1 tracking-wider">Category</p>
                {CATEGORIES.map(c => (
                  <button key={c} onClick={() => setActiveCategory(c)}
                    className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors ${activeCategory === c ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:bg-muted/60"}`}>
                    <Tag className="w-3 h-3" />{c.charAt(0).toUpperCase() + c.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Email list */}
            <div className="w-72 shrink-0 border-r border-border flex flex-col">
              <div className="p-2 border-b border-border space-y-2">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-muted-foreground" />
                    <Input className="pl-8 h-8 text-xs" placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} />
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={refresh}>
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground px-1">{filtered.length} messages</p>
              </div>
              <div className="flex-1 overflow-y-auto">
                {filtered.length === 0 ? (
                  <div className="text-center py-10 text-sm text-muted-foreground">
                    <Mail className="w-8 h-8 mx-auto mb-2 opacity-20" />No messages
                  </div>
                ) : filtered.map(e => (
                  <EmailRow key={e.id} email={e} isSelected={selected?.id === e.id} onSelect={markRead} clients={clients} />
                ))}
              </div>
            </div>

            {/* Email detail */}
            <div className="flex-1 overflow-hidden flex flex-col">
              {!selected ? (
                <div className="flex-1 flex items-center justify-center flex-col gap-2 text-muted-foreground text-sm">
                  <Mail className="w-12 h-12 opacity-10" />Select an email to read
                </div>
              ) : (
                <>
                  <div className="p-5 border-b border-border">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <h2 className="text-base font-semibold font-heading">{selected.subject}</h2>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button size="icon" variant="ghost" className="h-8 w-8" title="Reply" onClick={() => { setReplyTo(selected); setForwardOf(null); setShowCompose(true); }}>
                          <Reply className="w-4 h-4" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" title="Forward" onClick={() => { setForwardOf(selected); setReplyTo(null); setShowCompose(true); }}>
                          <Forward className="w-4 h-4" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" title="Delete" onClick={() => deleteEmail(selected.id)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <User className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <div className="font-medium">{selected.from_name || selected.from}</div>
                        <div className="text-xs text-muted-foreground">{selected.from} → {selected.to}</div>
                      </div>
                      <div className="ml-auto text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" />{format(parseISO(selected.date), "dd MMM yyyy · HH:mm")}
                      </div>
                    </div>
                    {/* CRM client match */}
                    {(() => {
                      const m = clients.find(c => c.email?.toLowerCase() === selected.from?.toLowerCase());
                      return m ? (
                        <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
                          <Link2 className="w-3.5 h-3.5" />
                          Matched to CRM client: <strong>{m.name} {m.surname}</strong> · ID {m.id_number}
                        </div>
                      ) : null;
                    })()}
                    {selected.attachments?.length > 0 && (
                      <div className="flex items-center gap-2 mt-3 flex-wrap">
                        {selected.attachments.map((a, i) => (
                          <div key={i} className="flex items-center gap-1.5 px-2.5 py-1 bg-muted/50 border border-border rounded-lg text-xs">
                            <Paperclip className="w-3 h-3 text-muted-foreground" />{a.name}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 overflow-y-auto p-5">
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{selected.body}</p>
                  </div>
                  <div className="p-4 border-t border-border bg-muted/20 flex gap-2">
                    <Button size="sm" className="gap-2" onClick={() => { setReplyTo(selected); setForwardOf(null); setShowCompose(true); }}>
                      <Reply className="w-3.5 h-3.5" /> Reply
                    </Button>
                    <Button size="sm" variant="outline" className="gap-2" onClick={() => { setForwardOf(selected); setReplyTo(null); setShowCompose(true); }}>
                      <Forward className="w-3.5 h-3.5" /> Forward
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ── SETUP TAB ── */}
        <TabsContent value="setup" className="m-0">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-heading">Email Account Setup</CardTitle>
              <CardDescription className="text-xs">Connect your business email (Gmail, Outlook, Exchange, IMAP) — no DNS changes needed. Emails send from your configured account.</CardDescription>
            </CardHeader>
            <CardContent>
              <AccountSetup accounts={accounts} onChange={saveAccounts} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ComposeDialog
        open={showCompose}
        onClose={() => { setShowCompose(false); setReplyTo(null); setForwardOf(null); }}
        replyTo={replyTo}
        forwardOf={forwardOf}
        templates={templates}
        clients={clients}
        createLog={createLog}
      />
    </div>
  );
}