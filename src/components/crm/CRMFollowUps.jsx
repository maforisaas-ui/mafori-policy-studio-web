import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertCircle, Clock, Calendar, Plus } from "lucide-react";
import { format, isToday, isPast, isFuture, parseISO, isValid, addDays } from "date-fns";
import { toast } from "sonner";

const priorityColors = {
  Urgent: "bg-red-100 text-red-700 border-red-300",
  High: "bg-orange-100 text-orange-700 border-orange-300",
  Medium: "bg-amber-100 text-amber-700 border-amber-300",
  Low: "bg-green-100 text-green-700 border-green-300",
};

const BLANK_TASK = { title: "", description: "", priority: "Medium", status: "Open", due_date: "", client_id: "", client_name: "", category: "Follow-up", assigned_to: "" };

export default function CRMFollowUps({ tasks, clients, createTask, updateTask }) {
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState(BLANK_TASK);

  const todayStr = new Date().toISOString().slice(0, 10);

  const groups = {
    overdue: tasks.filter(t => t.status !== "Done" && t.due_date && isPast(parseISO(t.due_date)) && !isToday(parseISO(t.due_date))),
    today: tasks.filter(t => t.status !== "Done" && t.due_date && isToday(parseISO(t.due_date))),
    upcoming: tasks.filter(t => t.status !== "Done" && t.due_date && isFuture(parseISO(t.due_date)) && !isToday(parseISO(t.due_date))),
    unscheduled: tasks.filter(t => t.status !== "Done" && !t.due_date),
  };

  const handleSave = () => {
    createTask.mutate(form, {
      onSuccess: () => { setDialog(false); setForm(BLANK_TASK); toast.success("Task created"); }
    });
  };

  const handleComplete = (task) => {
    updateTask.mutate({ id: task.id, data: { status: task.status === "Done" ? "Open" : "Done" } }, {
      onSuccess: () => toast.success(task.status === "Done" ? "Reopened" : "Completed"),
    });
  };

  const TaskCard = ({ task }) => (
    <Card className={`transition-opacity ${task.status === "Done" ? "opacity-50" : ""}`}>
      <CardContent className="py-3 px-4 flex items-start gap-3">
        <Checkbox checked={task.status === "Done"} onCheckedChange={() => handleComplete(task)} className="mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center flex-wrap gap-1.5 mb-0.5">
            <span className={`text-sm font-medium ${task.status === "Done" ? "line-through text-muted-foreground" : ""}`}>{task.title}</span>
            <Badge className={`text-xs py-0 ${priorityColors[task.priority]}`} variant="outline">{task.priority}</Badge>
          </div>
          {task.client_name && <p className="text-xs text-muted-foreground">Client: {task.client_name}</p>}
          {task.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{task.description}</p>}
          {task.due_date && <p className="text-xs text-muted-foreground mt-0.5">{format(parseISO(task.due_date), "dd MMM yyyy")}</p>}
        </div>
      </CardContent>
    </Card>
  );

  const Section = ({ title, icon: SectionIcon, iconClass, items, emptyMsg }) => (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <SectionIcon className={`w-4 h-4 ${iconClass}`} /> {title}
        <Badge variant="outline" className="text-xs ml-1">{items.length}</Badge>
      </h3>
      {items.length === 0 ? <p className="text-xs text-muted-foreground pl-6">{emptyMsg}</p> : items.map(t => <TaskCard key={t.id} task={t} />)}
    </div>
  );

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Summary */}
      <div className="grid grid-cols-4 gap-3">
        <div className="rounded-lg border bg-red-50 p-3 text-center">
          <div className="text-xl font-bold text-red-600">{groups.overdue.length}</div>
          <div className="text-xs text-red-600">Overdue</div>
        </div>
        <div className="rounded-lg border bg-amber-50 p-3 text-center">
          <div className="text-xl font-bold text-amber-600">{groups.today.length}</div>
          <div className="text-xs text-amber-600">Today</div>
        </div>
        <div className="rounded-lg border bg-blue-50 p-3 text-center">
          <div className="text-xl font-bold text-blue-600">{groups.upcoming.length}</div>
          <div className="text-xs text-blue-600">Upcoming</div>
        </div>
        <div className="rounded-lg border bg-slate-50 p-3 text-center">
          <div className="text-xl font-bold text-slate-600">{groups.unscheduled.length}</div>
          <div className="text-xs text-slate-600">Unscheduled</div>
        </div>
      </div>

      <Button size="sm" className="gap-2" onClick={() => { setForm(BLANK_TASK); setDialog(true); }}>
        <Plus className="w-4 h-4" /> New Task
      </Button>

      <Section title="Overdue" icon={AlertCircle} iconClass="text-red-500" items={groups.overdue} emptyMsg="No overdue tasks" />
      <Section title="Today" icon={Clock} iconClass="text-amber-500" items={groups.today} emptyMsg="Nothing due today" />
      <Section title="Upcoming (7 days)" icon={Calendar} iconClass="text-blue-500" items={groups.upcoming.filter(t => parseISO(t.due_date) <= addDays(new Date(), 7))} emptyMsg="No upcoming tasks" />
      <Section title="Unscheduled" icon={Calendar} iconClass="text-slate-400" items={groups.unscheduled} emptyMsg="No unscheduled tasks" />

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="font-heading">New Task</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label className="text-xs">Title *</Label><Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Priority</Label>
                <Select value={form.priority} onValueChange={v => setForm({...form, priority: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["Urgent","High","Medium","Low"].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label className="text-xs">Due Date</Label><Input type="date" value={form.due_date} onChange={e => setForm({...form, due_date: e.target.value})} /></div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Link to Client</Label>
              <Select value={form.client_id} onValueChange={v => {
                const c = clients.find(x => x.id === v);
                setForm({...form, client_id: v, client_name: c ? `${c.name} ${c.surname}` : ""});
              }}>
                <SelectTrigger><SelectValue placeholder="Select client (optional)" /></SelectTrigger>
                <SelectContent>{clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name} {c.surname}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label className="text-xs">Description</Label><Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} rows={3} /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={!form.title || createTask.isPending}>Create Task</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}