import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Phone, Mail, MessageSquare, Users, StickyNote, Trash2, Search } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

const typeColors = {
  "Call": "bg-blue-100 text-blue-700",
  "Email": "bg-violet-100 text-violet-700",
  "WhatsApp": "bg-emerald-100 text-emerald-700",
  "Meeting": "bg-amber-100 text-amber-700",
  "Note": "bg-slate-100 text-slate-700",
  "SMS": "bg-orange-100 text-orange-700",
};

const typeIcons = {
  "Call": <Phone className="w-3.5 h-3.5" />,
  "Email": <Mail className="w-3.5 h-3.5" />,
  "WhatsApp": <MessageSquare className="w-3.5 h-3.5" />,
  "Meeting": <Users className="w-3.5 h-3.5" />,
  "Note": <StickyNote className="w-3.5 h-3.5" />,
  "SMS": <Phone className="w-3.5 h-3.5" />,
};

const BLANK = { contact_name: "", type: "Note", body: "", follow_up_date: "", follow_up_done: false };

export default function CRMNotes() {
  const qc = useQueryClient();
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");

  const { data: notes = [] } = useQuery({
    queryKey: ["crm-notes"],
    queryFn: () => base44.entities.CRMNote.list("-created_date", 200),
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => base44.entities.Client.list("-created_date", 200),
  });

  const { data: leads = [] } = useQuery({
    queryKey: ["leads"],
    queryFn: () => base44.entities.Lead.list("-created_date", 200),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => base44.entities.CRMNote.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crm-notes"] });
      setDialog(false);
      setForm(BLANK);
      toast.success("Interaction logged");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.CRMNote.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["crm-notes"] }); toast.success("Deleted"); },
  });

  const allContacts = [
    ...clients.map(c => ({ id: c.id, label: `${c.name} ${c.surname} (Client)`, type: "client" })),
    ...leads.map(l => ({ id: l.id, label: `${l.name} ${l.surname} (Lead)`, type: "lead" })),
  ];

  const filtered = notes.filter(n => {
    const matchSearch = !search || (n.contact_name || "").toLowerCase().includes(search.toLowerCase()) || (n.body || "").toLowerCase().includes(search.toLowerCase());
    const matchType = typeFilter === "All" || n.type === typeFilter;
    return matchSearch && matchType;
  });

  const handleContactSelect = (value) => {
    const contact = allContacts.find(c => c.id === value);
    if (contact) {
      const updated = { ...form, contact_name: contact.label.split(" (")[0] };
      if (contact.type === "client") updated.client_id = contact.id;
      else updated.lead_id = contact.id;
      setForm(updated);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex flex-1 gap-2 w-full sm:w-auto">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" />
            <Input className="pl-8 h-9" placeholder="Search interactions..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Types</SelectItem>
              {["Call","Email","WhatsApp","Meeting","Note","SMS"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" onClick={() => { setForm(BLANK); setDialog(true); }} className="gap-2 shrink-0">
          <Plus className="w-4 h-4" /> Log Interaction
        </Button>
      </div>

      {/* Notes list */}
      <div className="space-y-2">
        {filtered.map(note => (
          <Card key={note.id} className="hover:shadow-sm transition-shadow">
            <CardContent className="py-3 px-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className={`p-1.5 rounded-md ${typeColors[note.type]} shrink-0`}>
                    {typeIcons[note.type]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center flex-wrap gap-2 mb-0.5">
                      <span className="font-medium text-sm">{note.contact_name || "Unknown"}</span>
                      <Badge className={`text-xs py-0 border-0 ${typeColors[note.type]}`}>{note.type}</Badge>
                      {note.follow_up_date && (
                        <Badge variant="outline" className="text-xs py-0">Follow-up: {format(new Date(note.follow_up_date), "dd MMM")}</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{note.body}</p>
                    <p className="text-xs text-muted-foreground mt-1">{format(new Date(note.created_date), "dd MMM yyyy · HH:mm")}</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive shrink-0" onClick={() => deleteMutation.mutate(note.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-sm">No interactions logged yet. Click "Log Interaction" to start.</div>
        )}
      </div>

      {/* Dialog */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading">Log Interaction</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Contact (Client or Lead)</Label>
              <Select onValueChange={handleContactSelect}>
                <SelectTrigger><SelectValue placeholder="Select a contact..." /></SelectTrigger>
                <SelectContent>
                  {allContacts.map(c => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Or type name manually</Label>
              <Input value={form.contact_name} onChange={e => setForm({...form, contact_name: e.target.value})} placeholder="Contact name" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Interaction Type</Label>
              <Select value={form.type} onValueChange={v => setForm({...form, type: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["Call","Email","WhatsApp","Meeting","Note","SMS"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes / Summary *</Label>
              <Textarea value={form.body} onChange={e => setForm({...form, body: e.target.value})} rows={3} placeholder="What was discussed or actioned?" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Follow-up Date (optional)</Label>
              <Input type="date" value={form.follow_up_date} onChange={e => setForm({...form, follow_up_date: e.target.value})} />
            </div>
          </div>
          <DialogFooter className="gap-2 mt-2">
            <Button variant="outline" onClick={() => setDialog(false)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate(form)} disabled={!form.body}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}