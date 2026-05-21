import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Inbox, Send, FileText, Trash2, Search, RefreshCw, Paperclip,
  Star, Archive, Reply, Forward, Mail, Loader2, Plus, ChevronDown,
  X, User, Clock, CheckCircle, AlertCircle, Filter, MoreHorizontal,
  Shield, Calendar, Tag
} from "lucide-react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { logAudit } from "@/lib/audit";

const FOLDERS = [
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "sent", label: "Sent", icon: Send },
  { id: "drafts", label: "Drafts", icon: FileText },
  { id: "trash", label: "Trash", icon: Trash2 },
];

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "client", label: "Client" },
  { id: "loa", label: "LOA" },
  { id: "policy", label: "Policy" },
  { id: "internal", label: "Internal" },
];

// Mock email data — in production these come from IMAP/API
const MOCK_EMAILS = [
  {
    id: "1", folder: "inbox", from: "client@example.com", from_name: "John Mokoena",
    to: "insurance@mafori.co.za", subject: "RE: Policy Portfolio Update",
    preview: "Thank you for sending my policy summary. I have a question about...",
    body: "Thank you for sending my policy summary. I have a question about the FNB Life coverage — could you clarify the beneficiary options?",
    date: new Date(Date.now() - 1000 * 60 * 25).toISOString(), read: false, starred: false, category: "client",
    attachments: [],
  },
  {
    id: "2", folder: "inbox", from: "noreply@fnb.co.za", from_name: "FNB Insurance",
    to: "insurance@mafori.co.za", subject: "Policy Renewal Notice — Client Ref #4421",
    preview: "This is an automated notice that the following policy is due for renewal...",
    body: "This is an automated notice that the following policy is due for renewal on 15 June 2026. Please contact us to arrange the renewal.",
    date: new Date(Date.now() - 1000 * 60 * 90).toISOString(), read: true, starred: true, category: "policy",
    attachments: [{ name: "renewal_notice.pdf" }],
  },
  {
    id: "3", folder: "sent", from: "insurance@mafori.co.za", from_name: "Mafori Insurance",
    to: "thabo.nkosi@gmail.com", subject: "Your Policy Portfolio — Mafori Insurance Brokers",
    preview: "Dear Thabo, please find attached your consolidated policy portfolio...",
    body: "Dear Thabo,\n\nPlease find attached your consolidated policy portfolio summary as requested. Your secure document link is valid for 72 hours.\n\nKind regards,\nMafori Insurance Brokers",
    date: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(), read: true, starred: false, category: "policy",
    attachments: [{ name: "PolicyReport_Thabo_Nkosi.pdf" }],
  },
  {
    id: "4", folder: "inbox", from: "loa-signing@mafori.co.za", from_name: "LOA System",
    to: "insurance@mafori.co.za", subject: "LOA Signed — Naledi Dlamini",
    preview: "Naledi Dlamini has signed their Letter of Authorisation digitally.",
    body: "Naledi Dlamini has completed and signed their Letter of Authorisation. The LOA is now active and will expire in 12 months.",
    date: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(), read: false, starred: false, category: "loa",
    attachments: [],
  },
];

function EmailRow({ email, isSelected, onSelect }) {
  return (
    <button
      onClick={() => onSelect(email)}
      className={`w-full text-left flex items-start gap-3 px-4 py-3 border-b border-border hover:bg-muted/40 transition-colors ${isSelected ? "bg-primary/5 border-l-2 border-l-primary" : ""} ${!email.read ? "bg-white" : "bg-muted/10"}`}
    >
      <div className="mt-0.5 shrink-0">
        <div className={`w-2 h-2 rounded-full mt-1.5 ${!email.read ? "bg-primary" : "bg-transparent"}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className={`text-sm truncate ${!email.read ? "font-semibold" : "font-medium"}`}>
            {email.folder === "sent" ? email.to : email.from_name || email.from}
          </span>
          <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
            {format(parseISO(email.date), "HH:mm")}
          </span>
        </div>
        <div className={`text-sm truncate ${!email.read ? "text-foreground" : "text-muted-foreground"}`}>
          {email.subject}
        </div>
        <div className="text-xs text-muted-foreground truncate mt-0.5">{email.preview}</div>
        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
          {email.category && (
            <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">{email.category}</Badge>
          )}
          {email.attachments?.length > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
              <Paperclip className="w-3 h-3" />{email.attachments.length}
            </span>
          )}
          {email.starred && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
        </div>
      </div>
    </button>
  );
}

function ComposeDialog({ open, onClose, replyTo, forwardOf, clients = [], templates = [] }) {
  const [to, setTo] = useState(replyTo?.from || "");
  const [subject, setSubject] = useState(
    replyTo ? `RE: ${replyTo.subject}` :
    forwardOf ? `FW: ${forwardOf.subject}` : ""
  );
  const [body, setBody] = useState(
    replyTo ? `\n\n--- Original message ---\n${replyTo.body}` :
    forwardOf ? `\n\n--- Forwarded message ---\nFrom: ${forwardOf.from}\n\n${forwardOf.body}` : ""
  );
  const [sending, setSending] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [showSchedule, setShowSchedule] = useState(false);

  const emailTemplates = templates.filter(t => t.channel === "Email");

  const fillTemplate = (tplId) => {
    const tpl = emailTemplates.find(t => t.id === tplId);
    if (!tpl) return;
    setSelectedTemplate(tplId);
    if (tpl.subject) setSubject(tpl.subject);
    setBody(tpl.body || "");
  };

  const handleSend = async () => {
    if (!to || !subject || !body.trim()) { toast.error("Please fill in all fields"); return; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to.trim())) { toast.error("Please enter a valid email address"); return; }
    setSending(true);
    const sendingToast = toast.loading(`Sending to ${to}…`);
    try {
      const res = await base44.functions.invoke("sendMessage", {
        channel: "email",
        emailTo: to.trim(),
        clientName: to,
        emailSubject: subject,
        emailBody: body,
      });
      if (res?.data?.error) throw new Error(res.data.error);
      logAudit("EMAIL_SENT", "CommunicationLog", `Email sent to ${to}: "${subject}"`);
      toast.dismiss(sendingToast);
      toast.success(`Email delivered to ${to}`, { description: `Subject: "${subject}"`, duration: 5000 });
      onClose();
    } catch (e) {
      toast.dismiss(sendingToast);
      toast.error("Failed to send email", { description: e.message, duration: 8000 });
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
              <Label className="text-xs">Load Template</Label>
              <Select value={selectedTemplate} onValueChange={fillTemplate}>
                <SelectTrigger><SelectValue placeholder="Choose a template…" /></SelectTrigger>
                <SelectContent>
                  {emailTemplates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">To</Label>
            <Input value={to} onChange={e => setTo(e.target.value)} placeholder="recipient@email.com" />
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
              <Label className="text-xs">Schedule for</Label>
              <Input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-border">
          <Button onClick={handleSend} disabled={sending} className="gap-2">
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {sending ? "Sending…" : scheduledAt ? "Schedule" : "Send"}
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={() => setShowSchedule(v => !v)}>
            <Calendar className="w-3.5 h-3.5" /> {showSchedule ? "Remove schedule" : "Schedule"}
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
            <Paperclip className="w-3.5 h-3.5" /> Attach
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
            <Shield className="w-3.5 h-3.5" /> Secure link
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function InboxPage() {
  const [activeFolder, setActiveFolder] = useState("inbox");
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [showCompose, setShowCompose] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [forwardOf, setForwardOf] = useState(null);
  const [emails, setEmails] = useState(MOCK_EMAILS);
  const [refreshing, setRefreshing] = useState(false);

  const { data: templates = [] } = useQuery({
    queryKey: ["message-templates"],
    queryFn: () => base44.entities.MessageTemplate.list(),
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["clients-list"],
    queryFn: () => base44.entities.Client.list(),
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    await new Promise(r => setTimeout(r, 1000));
    setRefreshing(false);
    toast.success("Inbox refreshed");
  };

  const filteredEmails = emails.filter(e => {
    if (e.folder !== activeFolder) return false;
    if (activeCategory !== "all" && e.category !== activeCategory) return false;
    if (search && !`${e.subject} ${e.from} ${e.from_name} ${e.preview}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const unreadCount = emails.filter(e => e.folder === "inbox" && !e.read).length;

  const markRead = (email) => {
    setEmails(prev => prev.map(e => e.id === email.id ? { ...e, read: true } : e));
    setSelectedEmail({ ...email, read: true });
  };

  const deleteEmail = (id) => {
    setEmails(prev => prev.map(e => e.id === id ? { ...e, folder: "trash" } : e));
    if (selectedEmail?.id === id) setSelectedEmail(null);
    toast.success("Moved to trash");
  };

  const handleSelect = (email) => {
    markRead(email);
  };

  return (
    <div className="flex h-[calc(100vh-100px)] overflow-hidden">
      {/* ── Sidebar ── */}
      <div className="w-52 shrink-0 border-r border-border bg-card flex flex-col py-3 px-2 space-y-1">
        <Button className="w-full gap-2 mb-3" onClick={() => { setReplyTo(null); setForwardOf(null); setShowCompose(true); }}>
          <Plus className="w-4 h-4" /> Compose
        </Button>

        {FOLDERS.map(f => (
          <button key={f.id}
            onClick={() => { setActiveFolder(f.id); setSelectedEmail(null); }}
            className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${activeFolder === f.id ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"}`}
          >
            <div className="flex items-center gap-2">
              <f.icon className="w-4 h-4" />
              {f.label}
            </div>
            {f.id === "inbox" && unreadCount > 0 && (
              <Badge className="bg-primary text-white text-[10px] px-1.5 min-w-[18px] justify-center">{unreadCount}</Badge>
            )}
          </button>
        ))}

        <div className="pt-4 border-t border-border mt-2">
          <p className="text-[10px] uppercase font-semibold text-muted-foreground px-3 mb-1.5 tracking-wider">Categories</p>
          {CATEGORIES.map(c => (
            <button key={c.id}
              onClick={() => setActiveCategory(c.id)}
              className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors ${activeCategory === c.id ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:bg-muted/50"}`}
            >
              <Tag className="w-3 h-3" />{c.label}
            </button>
          ))}
        </div>

        <div className="mt-auto pt-3 border-t border-border">
          <p className="text-[10px] text-muted-foreground px-3">Sending via Resend</p>
          <div className="flex items-center gap-1.5 px-3 mt-0.5">
            <CheckCircle className="w-3 h-3 text-emerald-500" />
            <span className="text-[10px] text-emerald-600">Connected</span>
          </div>
        </div>
      </div>

      {/* ── Email List ── */}
      <div className="w-80 shrink-0 border-r border-border flex flex-col">
        <div className="p-3 border-b border-border space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-muted-foreground" />
              <Input className="pl-8 h-8 text-xs" placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={handleRefresh}>
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <div className="text-xs text-muted-foreground font-medium px-1">
            {filteredEmails.length} messages
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredEmails.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">
              <Mail className="w-8 h-8 mx-auto mb-2 opacity-20" />
              No messages
            </div>
          ) : filteredEmails.map(email => (
            <EmailRow key={email.id} email={email} isSelected={selectedEmail?.id === email.id} onSelect={handleSelect} />
          ))}
        </div>
      </div>

      {/* ── Email Detail ── */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {!selectedEmail ? (
          <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground flex-col gap-2">
            <Mail className="w-12 h-12 opacity-10" />
            Select an email to read
          </div>
        ) : (
          <>
            {/* Email header */}
            <div className="p-5 border-b border-border">
              <div className="flex items-start justify-between gap-3 mb-3">
                <h2 className="text-lg font-semibold font-heading">{selectedEmail.subject}</h2>
                <div className="flex items-center gap-1 shrink-0">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setReplyTo(selectedEmail); setForwardOf(null); setShowCompose(true); }}>
                    <Reply className="w-4 h-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setForwardOf(selectedEmail); setReplyTo(null); setShowCompose(true); }}>
                    <Forward className="w-4 h-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => deleteEmail(selectedEmail.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <div className="font-medium">{selectedEmail.from_name || selectedEmail.from}</div>
                  <div className="text-xs text-muted-foreground">{selectedEmail.from} → {selectedEmail.to}</div>
                </div>
                <div className="ml-auto text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {format(parseISO(selectedEmail.date), "dd MMM yyyy · HH:mm")}
                </div>
              </div>
              {selectedEmail.attachments?.length > 0 && (
                <div className="flex items-center gap-2 mt-3 flex-wrap">
                  {selectedEmail.attachments.map((a, i) => (
                    <div key={i} className="flex items-center gap-1.5 px-2.5 py-1 bg-muted/50 border border-border rounded-lg text-xs">
                      <Paperclip className="w-3 h-3 text-muted-foreground" />{a.name}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Email body */}
            <div className="flex-1 overflow-y-auto p-5">
              <div className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{selectedEmail.body}</div>
            </div>

            {/* Quick reply */}
            <div className="p-4 border-t border-border bg-muted/20">
              <Button className="gap-2" size="sm" onClick={() => { setReplyTo(selectedEmail); setForwardOf(null); setShowCompose(true); }}>
                <Reply className="w-3.5 h-3.5" /> Reply
              </Button>
            </div>
          </>
        )}
      </div>

      <ComposeDialog
        open={showCompose}
        onClose={() => { setShowCompose(false); setReplyTo(null); setForwardOf(null); }}
        replyTo={replyTo}
        forwardOf={forwardOf}
        clients={clients}
        templates={templates}
      />
    </div>
  );
}