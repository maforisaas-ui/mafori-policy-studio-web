import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Search, Send, CheckSquare } from "lucide-react";
import { toast } from "sonner";

export default function BulkSend({ clients, policies, templates, loaRecords, createLog }) {
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [channel, setChannel] = useState("WhatsApp");
  const [templateId, setTemplateId] = useState("");
  const [customMsg, setCustomMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total }
  const [loaFilter, setLoaFilter] = useState("all");

  const channelTemplates = templates.filter(t => t.channel === channel);
  const selectedTemplate = templates.find(t => t.id === templateId);

  const filteredClients = clients.filter(c => {
    const matchSearch = !search || `${c.name} ${c.surname} ${c.phone}`.toLowerCase().includes(search.toLowerCase());
    if (!matchSearch) return false;
    if (loaFilter === "signed") return loaRecords.some(l => l.client_id === c.id && l.loa_signed_at);
    if (loaFilter === "none") return !loaRecords.some(l => l.client_id === c.id);
    return true;
  });

  const toggleAll = () => {
    if (selectedIds.length === filteredClients.length) setSelectedIds([]);
    else setSelectedIds(filteredClients.map(c => c.id));
  };

  const toggleOne = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const getMessage = (client) => {
    const base = selectedTemplate ? selectedTemplate.body : customMsg;
    return base.replace(/{client_name}/g, `${client.name} ${client.surname}`)
      .replace(/{phone}/g, client.phone || "")
      .replace(/{email}/g, client.email || "");
  };

  const handleSend = async () => {
    const targets = clients.filter(c => selectedIds.includes(c.id));
    if (!targets.length || (!selectedTemplate && !customMsg)) return;
    setSending(true);
    setProgress({ done: 0, total: targets.length });

    for (let i = 0; i < targets.length; i++) {
      const c = targets[i];
      const msg = getMessage(c);
      try {
        if (channel !== "Call") {
          await base44.functions.invoke("sendMessage", {
            channel: channel.toLowerCase(),
            phoneTo: c.phone,
            emailTo: c.email,
            clientName: `${c.name} ${c.surname}`,
            clientIdNumber: c.id_number,
            activePolicies: policies.filter(p => p.client_id === c.id && p.status === "Active").length,
            totalPolicies: policies.filter(p => p.client_id === c.id).length,
            emailSubject: selectedTemplate?.subject || `Message from Mafori Insurance`,
            emailBody: msg,
            smsBody: msg,
          });
        }
        await createLog.mutateAsync({
          client_id: c.id,
          client_name: `${c.name} ${c.surname}`,
          channel,
          body: msg,
          status: "sent",
        });
      } catch (e) {
        // continue with next
      }
      setProgress({ done: i + 1, total: targets.length });
    }

    setSending(false);
    setSelectedIds([]);
    setProgress(null);
    toast.success(`Sent to ${targets.length} client${targets.length !== 1 ? "s" : ""}`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-6xl">
      {/* Client selector */}
      <div className="space-y-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-heading">Select Recipients</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" />
                <Input className="pl-8 h-9 text-sm" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <Select value={loaFilter} onValueChange={setLoaFilter}>
                <SelectTrigger className="w-28 h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="signed">LOA Signed</SelectItem>
                  <SelectItem value="none">No LOA</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
              <button onClick={toggleAll} className="flex items-center gap-1.5 hover:text-foreground transition-colors">
                <CheckSquare className="w-3.5 h-3.5" />
                {selectedIds.length === filteredClients.length ? "Deselect All" : "Select All"}
              </button>
              <span>{selectedIds.length} selected</span>
            </div>

            <div className="border rounded-lg max-h-80 overflow-y-auto">
              {filteredClients.map(c => (
                <div key={c.id} onClick={() => toggleOne(c.id)}
                  className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-muted/40 border-b last:border-0 transition-colors ${selectedIds.includes(c.id) ? "bg-primary/5" : ""}`}>
                  <Checkbox checked={selectedIds.includes(c.id)} onCheckedChange={() => toggleOne(c.id)} onClick={e => e.stopPropagation()} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{c.name} {c.surname}</div>
                    <div className="text-xs text-muted-foreground">{c.phone}</div>
                  </div>
                </div>
              ))}
              {filteredClients.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">No clients</p>}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Message composer */}
      <div className="space-y-3">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-heading">Compose Message</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              {["WhatsApp", "SMS", "Email"].map(ch => (
                <Button key={ch} size="sm" variant={channel === ch ? "default" : "outline"} className="flex-1 text-xs" onClick={() => { setChannel(ch); setTemplateId(""); }}>
                  {ch}
                </Button>
              ))}
            </div>

            {channelTemplates.length > 0 && (
              <div className="space-y-1">
                <Label className="text-xs">Template</Label>
                <Select value={templateId} onValueChange={setTemplateId}>
                  <SelectTrigger className="text-xs h-8"><SelectValue placeholder="Select template or write custom..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null}>Custom message</SelectItem>
                    {channelTemplates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}

            {!templateId && (
              <div className="space-y-1">
                <Label className="text-xs">Custom Message <span className="text-muted-foreground">(use {"{client_name}"})</span></Label>
                <Textarea value={customMsg} onChange={e => setCustomMsg(e.target.value)} rows={5} placeholder="Hi {client_name}, ..." />
              </div>
            )}

            {(selectedTemplate || customMsg) && selectedIds.length > 0 && (
              <div className="rounded-lg bg-muted/40 p-3 text-xs space-y-1">
                <p className="font-medium text-muted-foreground">Preview (first recipient):</p>
                <p className="text-foreground">{getMessage(clients.find(c => c.id === selectedIds[0]) || {})}</p>
              </div>
            )}

            {progress && (
              <div className="rounded-lg bg-primary/5 border border-primary/20 p-3">
                <div className="flex justify-between text-xs mb-1">
                  <span>Sending...</span>
                  <span>{progress.done}/{progress.total}</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
                </div>
              </div>
            )}

            <Button className="w-full gap-2" onClick={handleSend}
              disabled={selectedIds.length === 0 || (!selectedTemplate && !customMsg) || sending}>
              <Send className="w-4 h-4" />
              {sending ? `Sending ${progress?.done}/${progress?.total}...` : `Send to ${selectedIds.length} Client${selectedIds.length !== 1 ? "s" : ""}`}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}