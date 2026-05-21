import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Zap, Plus, Trash2, ArrowRight } from "lucide-react";

const TRIGGERS = ["Policy Lapsed", "LOA Expired", "LOA Expiring Soon", "No Contact 30 Days", "Document Uploaded", "New Client"];
const ACTIONS = ["Create Task", "Send WhatsApp", "Send SMS", "Send Email"];

const STARTER_RULES = [
  { id: "s1", trigger: "New Client", action: "Send WhatsApp", actionConfig: "Welcome to Mafori! We're excited to help protect what matters most.", priority: "High", daysOffset: 0, enabled: true },
  { id: "s2", trigger: "LOA Expiring Soon", action: "Create Task", actionConfig: "Renew LOA", priority: "High", daysOffset: 7, enabled: true },
  { id: "s3", trigger: "No Contact 30 Days", action: "Create Task", actionConfig: "Follow up with client", priority: "Medium", daysOffset: 30, enabled: false },
  { id: "s4", trigger: "Policy Lapsed", action: "Send SMS", actionConfig: "Hi {client_name}, your policy has lapsed. Contact us to reinstate: +27861623674", priority: "Urgent", daysOffset: 0, enabled: false },
];

const priorityColors = {
  Urgent: "bg-red-100 text-red-700",
  High: "bg-orange-100 text-orange-700",
  Medium: "bg-amber-100 text-amber-700",
  Low: "bg-green-100 text-green-700",
};

const BLANK = { trigger: "New Client", action: "Send WhatsApp", actionConfig: "", priority: "Medium", daysOffset: 0, enabled: true };

export default function AutomationWorkflow() {
  const [rules, setRules] = useState(STARTER_RULES);
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState(BLANK);

  const toggleRule = (id) => setRules(prev => prev.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));
  const deleteRule = (id) => setRules(prev => prev.filter(r => r.id !== id));
  const addRule = () => {
    setRules(prev => [...prev, { ...form, id: `custom_${Date.now()}` }]);
    setDialog(false);
    setForm(BLANK);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Automation Rules</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Define triggers and actions to automate client workflows</p>
        </div>
        <Button size="sm" className="gap-2" onClick={() => { setForm(BLANK); setDialog(true); }}>
          <Plus className="w-4 h-4" /> Add Rule
        </Button>
      </div>

      <div className="space-y-3">
        {rules.map(rule => (
          <Card key={rule.id} className={`transition-opacity ${!rule.enabled ? "opacity-60" : ""}`}>
            <CardContent className="py-3 px-4">
              <div className="flex items-center gap-3">
                <Zap className={`w-4 h-4 shrink-0 ${rule.enabled ? "text-primary" : "text-muted-foreground"}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-2 mb-0.5">
                    <Badge className="text-xs bg-blue-100 text-blue-700">{rule.trigger}</Badge>
                    <ArrowRight className="w-3 h-3 text-muted-foreground shrink-0" />
                    <Badge className="text-xs bg-violet-100 text-violet-700">{rule.action}</Badge>
                    <Badge className={`text-xs ${priorityColors[rule.priority]}`} variant="outline">{rule.priority}</Badge>
                    {rule.daysOffset > 0 && <span className="text-xs text-muted-foreground">after {rule.daysOffset} days</span>}
                  </div>
                  {rule.actionConfig && <p className="text-xs text-muted-foreground truncate">{rule.actionConfig}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Switch checked={rule.enabled} onCheckedChange={() => toggleRule(rule.id)} />
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteRule(rule.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {rules.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No rules defined. Add one to get started.</p>}
      </div>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="font-heading">New Automation Rule</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Trigger</Label>
              <Select value={form.trigger} onValueChange={v => setForm({...form, trigger: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TRIGGERS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Action</Label>
              <Select value={form.action} onValueChange={v => setForm({...form, action: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ACTIONS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{form.action === "Create Task" ? "Task Title" : "Message / Template Name"}</Label>
              <Input value={form.actionConfig} onChange={e => setForm({...form, actionConfig: e.target.value})} placeholder={form.action === "Create Task" ? "e.g. Renew LOA" : "e.g. Hi {client_name}..."} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Priority</Label>
                <Select value={form.priority} onValueChange={v => setForm({...form, priority: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["Urgent","High","Medium","Low"].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Days Offset</Label>
                <Input type="number" min={0} value={form.daysOffset} onChange={e => setForm({...form, daysOffset: parseInt(e.target.value) || 0})} />
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialog(false)}>Cancel</Button>
            <Button onClick={addRule} disabled={!form.trigger || !form.action}>Add Rule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}