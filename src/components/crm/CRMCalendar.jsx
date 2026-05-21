import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday, parseISO, isValid, getDay, addMonths, subMonths } from "date-fns";

const priorityColors = {
  Urgent: "bg-red-500",
  High: "bg-orange-400",
  Medium: "bg-amber-400",
  Low: "bg-green-500",
};

export default function CRMCalendar({ tasks, loaRecords, clients, navigateTo }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Pad start
  const startPad = getDay(monthStart);
  const paddedDays = [...Array(startPad).fill(null), ...days];

  // Build events per day
  const getEventsForDay = (date) => {
    if (!date) return [];
    const dateStr = format(date, "yyyy-MM-dd");
    const taskEvents = tasks.filter(t => t.due_date === dateStr).map(t => ({
      type: "task",
      label: t.title,
      priority: t.priority,
      clientId: t.client_id,
      id: t.id,
    }));
    const loaEvents = loaRecords.filter(l => {
      const sentDate = l.loa_sent_at ? format(parseISO(l.loa_sent_at), "yyyy-MM-dd") : null;
      return sentDate === dateStr;
    }).map(l => {
      const c = clients.find(x => x.id === l.client_id);
      return { type: "loa", label: `LOA: ${c ? c.name + " " + c.surname : "Client"}`, clientId: l.client_id, id: l.id };
    });
    return [...taskEvents, ...loaEvents];
  };

  const selectedEvents = selectedDay ? getEventsForDay(selectedDay) : [];

  const allEvents = days.reduce((acc, d) => acc + getEventsForDay(d).length, 0);
  const urgentCount = tasks.filter(t => t.priority === "Urgent" && t.status !== "Done").length;
  const loaThisMonth = loaRecords.filter(l => {
    if (!l.loa_sent_at) return false;
    const d = parseISO(l.loa_sent_at);
    return isValid(d) && isSameMonth(d, currentMonth);
  }).length;

  return (
    <div className="space-y-4 max-w-5xl">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border bg-slate-50 p-3 text-center">
          <div className="text-2xl font-bold">{allEvents}</div>
          <div className="text-xs text-muted-foreground">Events this month</div>
        </div>
        <div className="rounded-lg border bg-red-50 border-red-200 p-3 text-center">
          <div className="text-2xl font-bold text-red-600">{urgentCount}</div>
          <div className="text-xs text-red-600">Urgent tasks</div>
        </div>
        <div className="rounded-lg border bg-blue-50 border-blue-200 p-3 text-center">
          <div className="text-2xl font-bold text-blue-600">{loaThisMonth}</div>
          <div className="text-xs text-blue-600">LOA activities</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Calendar grid */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-heading">{format(currentMonth, "MMMM yyyy")}</CardTitle>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 mb-1">
              {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                <div key={d} className="text-center text-xs text-muted-foreground py-1 font-medium">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {paddedDays.map((day, idx) => {
                if (!day) return <div key={`pad-${idx}`} />;
                const events = getEventsForDay(day);
                const isSelected = selectedDay && format(day, "yyyy-MM-dd") === format(selectedDay, "yyyy-MM-dd");
                return (
                  <button key={idx} onClick={() => setSelectedDay(day)}
                    className={`min-h-[52px] rounded-lg p-1 text-left transition-colors border ${isSelected ? "border-primary bg-primary/5" : "border-transparent hover:bg-muted/40"} ${isToday(day) ? "font-bold" : ""}`}>
                    <div className={`text-xs mb-0.5 ${isToday(day) ? "text-primary" : "text-foreground"}`}>{format(day, "d")}</div>
                    <div className="space-y-0.5">
                      {events.slice(0, 2).map((e, i) => (
                        <div key={i} className={`h-1.5 rounded-full ${e.type === "loa" ? "bg-red-400" : priorityColors[e.priority] || "bg-slate-400"}`} />
                      ))}
                      {events.length > 2 && <div className="text-[9px] text-muted-foreground">+{events.length - 2}</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Day panel */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-heading flex items-center gap-2">
              <CalendarDays className="w-4 h-4" />
              {selectedDay ? format(selectedDay, "dd MMMM yyyy") : "Select a day"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {!selectedDay && <p className="text-xs text-muted-foreground">Click on a day to see events</p>}
            {selectedDay && selectedEvents.length === 0 && <p className="text-xs text-muted-foreground">No events on this day</p>}
            {selectedEvents.map((e, i) => (
              <div key={i} className={`p-2 rounded-lg border text-xs ${e.type === "loa" ? "bg-red-50 border-red-200" : "bg-orange-50 border-orange-200"}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <Badge className={`text-[10px] py-0 mb-0.5 ${e.type === "loa" ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"}`}>
                      {e.type === "loa" ? "LOA" : "Task"}
                    </Badge>
                    <div className="font-medium">{e.label}</div>
                    {e.priority && <div className="text-muted-foreground">{e.priority} priority</div>}
                  </div>
                  {e.clientId && (
                    <Button size="sm" variant="ghost" className="h-6 text-[10px] shrink-0" onClick={() => navigateTo("comms", e.clientId)}>Go</Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}