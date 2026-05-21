import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Phone, Mail, User, Calendar, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

const STAGES = ["New", "Contacted", "Interested", "Quote Sent", "Converted", "Lost"];

const stageColors = {
  "New": "bg-slate-100 text-slate-700 border-slate-300",
  "Contacted": "bg-blue-100 text-blue-700 border-blue-300",
  "Interested": "bg-amber-100 text-amber-700 border-amber-300",
  "Quote Sent": "bg-purple-100 text-purple-700 border-purple-300",
  "Converted": "bg-emerald-100 text-emerald-700 border-emerald-300",
  "Lost": "bg-red-100 text-red-700 border-red-300",
};

const BLANK = { name: "", surname: "", phone: "", email: "", source: "Other", stage: "New", notes: "", product_interest: "", follow_up_date: "", assigned_to: "" };

export default function LeadPipeline() {
  const qc = useQueryClient();
  const [dialog, setDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [stageFilter, setStageFilter] = useState("All");

  const { data: leads = [] } = useQuery({
    queryKey: ["leads"],
    queryFn: () => base44.entities.Lead.list("-created_date"),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => editing
      ? base44.entities.Lead.update(editing.id, data)
      : base44.entities.Lead.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leads"] });
      setDialog(false);
      setEditing(null);
      setForm(BLANK);
      toast.success(editing ? "Lead updated" : "Lead added");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Lead.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["leads"] }); toast.success("Lead removed"); },
  });

  const openNew = () => { setEditing(null); setForm(BLANK); setDialog(true); };
  const openEdit = (lead) => { setEditing(lead); setForm(lead); setDialog(true); };

  const filtered = stageFilter === "All" ? leads : leads.filter(l => l.stage === stageFilter);

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {STAGES.map(s => (
          <button key={s} onClick={() => setStageFilter(stageFilter === s ? "All" : s)}
            className={`rounded-lg border p-3 text-center transition-all ${stageFilter === s ? "ring-2 ring-primary" : ""} ${stageColors[s]}`}>
            <div className="text-lg font-bold">{leads.filter(l => l.stage === s).length}</div>
            <div className="text-xs">{s}</div>
          </button>
        ))}
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{filtered.length} lead{filtered.length !== 1 ? "s" : ""} {stageFilter !== "All" ? `· ${stageFilter}` : ""}</p>
        <div className="flex gap-2">
          {stageFilter !== "All" && <Button variant="outline" size="sm" onClick={() => setStageFilter("All")}>Clear filter</Button>}
          <Button size="sm" onClick={openNew} className="gap-2"><Plus className="w-4 h-4" /> Add Lead</Button>
        </div>
      </div>

      {/* Leads list */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map(lead => (
          <Card key={lead.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base font-heading">{lead.name} {lead.surname}</CardTitle>
                <Badge variant="outline" className={`text-xs mt-1 ${stageColors[lead.stage]}`}>{lead.stage}</Badge>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(lead)}><Pencil className="w-3.5 h-3.5" /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate(lead.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              {lead.phone && <p className="flex items-center gap-2 text-muted-foreground"><Phone className="w-3.5 h-3.5" />{lead.phone}</p>}
              {lead.email && <p className="flex items-center gap-2 text-muted-foreground"><Mail className="w-3.5 h-3.5" />{lead.email}</p>}
              {lead.product_interest && <p className="flex items-center gap-2 text-muted-foreground"><User className="w-3.5 h-3.5" />Interested in: {lead.product_interest}</p>}
              {lead.follow_up_date && <p className="flex items-center gap-2 text-muted-foreground"><Calendar className="w-3.5 h-3.5" />Follow-up: {format(new Date(lead.follow_up_date), "dd MMM yyyy")}</p>}
              {lead.source && <p className="text-xs text-muted-foreground">Source: {lead.source}</p>}
              {lead.notes && <p className="text-xs text-muted-foreground border-t pt-1 mt-1">{lead.notes}</p>}
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full text-center py-12 text-muted-foreground text-sm">No leads found. Click "Add Lead" to get started.</div>
        )}
      </div>

      {/* Dialog */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading">{editing ? "Edit Lead" : "Add New Lead"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label className="text-xs">First Name *</Label><Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></div>
            <div className="space-y-1"><Label className="text-xs">Surname *</Label><Input value={form.surname} onChange={e => setForm({...form, surname: e.target.value})} /></div>
            <div className="space-y-1"><Label className="text-xs">Phone *</Label><Input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} /></div>
            <div className="space-y-1"><Label className="text-xs">Email</Label><Input value={form.email} onChange={e => setForm({...form, email: e.target.value})} /></div>
            <div className="space-y-1">
              <Label className="text-xs">Stage</Label>
              <Select value={form.stage} onValueChange={v => setForm({...form, stage: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STAGES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Source</Label>
              <Select value={form.source} onValueChange={v => setForm({...form, source: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["Referral","Walk-in","Social Media","Cold Call","Website","Other"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1 col-span-2"><Label className="text-xs">Product Interest</Label><Input value={form.product_interest} onChange={e => setForm({...form, product_interest: e.target.value})} placeholder="e.g. Life Cover, Vehicle, etc." /></div>
            <div className="space-y-1"><Label className="text-xs">Follow-up Date</Label><Input type="date" value={form.follow_up_date} onChange={e => setForm({...form, follow_up_date: e.target.value})} /></div>
            <div className="space-y-1"><Label className="text-xs">Assigned To</Label><Input value={form.assigned_to} onChange={e => setForm({...form, assigned_to: e.target.value})} placeholder="Broker email" /></div>
            <div className="space-y-1 col-span-2"><Label className="text-xs">Notes</Label><Input value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} /></div>
          </div>
          <DialogFooter className="gap-2 mt-2">
            <Button variant="outline" onClick={() => setDialog(false)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate(form)} disabled={!form.name || !form.surname || !form.phone}>{editing ? "Update" : "Add Lead"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}