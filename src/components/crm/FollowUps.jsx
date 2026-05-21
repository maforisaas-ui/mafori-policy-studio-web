import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Bell, Calendar, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { format, isToday, isPast, isFuture, parseISO } from "date-fns";
import { toast } from "sonner";

const typeColors = {
  "Call": "bg-blue-100 text-blue-700",
  "Email": "bg-violet-100 text-violet-700",
  "WhatsApp": "bg-emerald-100 text-emerald-700",
  "Meeting": "bg-amber-100 text-amber-700",
  "Note": "bg-slate-100 text-slate-700",
  "SMS": "bg-orange-100 text-orange-700",
};

export default function FollowUps() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState("pending"); // pending | today | done | all

  const { data: notes = [] } = useQuery({
    queryKey: ["crm-notes"],
    queryFn: () => base44.entities.CRMNote.list("-created_date", 200),
  });

  const markDone = useMutation({
    mutationFn: (note) => base44.entities.CRMNote.update(note.id, { follow_up_done: !note.follow_up_done }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["crm-notes"] }); toast.success("Updated"); },
  });

  // Only notes with a follow_up_date
  const withFollowUp = notes.filter(n => n.follow_up_date);

  const filtered = withFollowUp.filter(n => {
    const d = parseISO(n.follow_up_date);
    if (filter === "today") return isToday(d) && !n.follow_up_done;
    if (filter === "pending") return (isToday(d) || isPast(d)) && !n.follow_up_done;
    if (filter === "done") return n.follow_up_done;
    return true;
  });

  const overdue = withFollowUp.filter(n => !n.follow_up_done && isPast(parseISO(n.follow_up_date)) && !isToday(parseISO(n.follow_up_date)));
  const todayCount = withFollowUp.filter(n => !n.follow_up_done && isToday(parseISO(n.follow_up_date))).length;
  const upcoming = withFollowUp.filter(n => !n.follow_up_done && isFuture(parseISO(n.follow_up_date)));

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border bg-red-50 border-red-200 p-3 text-center">
          <AlertCircle className="w-5 h-5 text-red-500 mx-auto mb-1" />
          <div className="text-2xl font-bold text-red-600">{overdue.length}</div>
          <div className="text-xs text-red-600">Overdue</div>
        </div>
        <div className="rounded-lg border bg-amber-50 border-amber-200 p-3 text-center">
          <Clock className="w-5 h-5 text-amber-500 mx-auto mb-1" />
          <div className="text-2xl font-bold text-amber-600">{todayCount}</div>
          <div className="text-xs text-amber-600">Due Today</div>
        </div>
        <div className="rounded-lg border bg-blue-50 border-blue-200 p-3 text-center">
          <Calendar className="w-5 h-5 text-blue-500 mx-auto mb-1" />
          <div className="text-2xl font-bold text-blue-600">{upcoming.length}</div>
          <div className="text-xs text-blue-600">Upcoming</div>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2">
        {[["pending","Overdue & Today"], ["today","Today Only"], ["all","All"], ["done","Completed"]].map(([val, label]) => (
          <button key={val} onClick={() => setFilter(val)}
            className={`text-xs px-3 py-1.5 rounded-full border transition-all ${filter === val ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:bg-muted"}`}>
            {label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="space-y-2">
        {filtered.map(note => {
          const d = parseISO(note.follow_up_date);
          const isOverdue = !note.follow_up_done && isPast(d) && !isToday(d);
          const isDueToday = !note.follow_up_done && isToday(d);
          return (
            <Card key={note.id} className={`transition-opacity ${note.follow_up_done ? "opacity-60" : ""}`}>
              <CardContent className="py-3 px-4 flex items-start gap-3">
                <Checkbox
                  checked={!!note.follow_up_done}
                  onCheckedChange={() => markDone.mutate(note)}
                  className="mt-1"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-2 mb-1">
                    <span className="font-medium text-sm">{note.contact_name || "Unknown"}</span>
                    <Badge className={`text-xs py-0 ${typeColors[note.type]}`}>{note.type}</Badge>
                    {isOverdue && <Badge className="text-xs py-0 bg-red-100 text-red-700">Overdue</Badge>}
                    {isDueToday && <Badge className="text-xs py-0 bg-amber-100 text-amber-700">Today</Badge>}
                    {note.follow_up_done && <Badge className="text-xs py-0 bg-emerald-100 text-emerald-700"><CheckCircle2 className="w-3 h-3 mr-1" />Done</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{note.body}</p>
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Bell className="w-3 h-3" />
                    Follow-up: {format(d, "dd MMM yyyy")}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-sm">
            No follow-ups in this category. Add interaction notes with follow-up dates from the "Interaction History" tab.
          </div>
        )}
      </div>
    </div>
  );
}