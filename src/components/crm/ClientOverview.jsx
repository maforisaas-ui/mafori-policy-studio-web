import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageSquare, Phone, Mail, Search } from "lucide-react";
import { format, parseISO, isValid, subDays } from "date-fns";

export default function ClientOverview({ clients, policies, commLogs, loaRecords, navigateTo }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const clientRows = clients.map(c => {
    const cPolicies = policies.filter(p => p.client_id === c.id);
    const activePols = cPolicies.filter(p => p.status === "Active").length;
    const loa = loaRecords.find(l => l.client_id === c.id);
    const loaStatus = loa?.loa_signed_at ? "Valid" : loa?.loa_sent_at ? "Pending" : "None";
    const lastLog = commLogs.filter(l => l.client_id === c.id).sort((a, b) => (b.created_date || "").localeCompare(a.created_date || ""))[0];
    const lastContact = lastLog?.created_date;
    const isActive = activePols > 0;
    return { ...c, activePols, totalPols: cPolicies.length, loaStatus, lastContact, isActive };
  });

  const filtered = clientRows.filter(c => {
    const matchSearch = !search || `${c.name} ${c.surname} ${c.phone} ${c.id_number}`.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || (statusFilter === "active" && c.isActive) || (statusFilter === "inactive" && !c.isActive);
    return matchSearch && matchStatus;
  });

  const loaBadge = (status) => {
    const map = { Valid: "bg-emerald-100 text-emerald-700", Pending: "bg-amber-100 text-amber-700", None: "bg-slate-100 text-slate-600" };
    return map[status] || map.None;
  };

  return (
    <div className="space-y-4 max-w-6xl">
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-muted-foreground" />
          <Input className="pl-8 h-9" placeholder="Search name / ID / phone..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Clients</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground self-center">{filtered.length} client{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {["Client", "ID Number", "Policies", "Last Contact", "LOA", "Actions"].map(h => (
                  <th key={h} className="text-left px-3 py-2.5 text-xs font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, i) => (
                <tr key={c.id} className={`border-t hover:bg-muted/30 transition-colors ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                  <td className="px-3 py-2.5">
                    <div className="font-medium">{c.name} {c.surname}</div>
                    <div className="text-xs text-muted-foreground">{c.phone}</div>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{c.id_number || "–"}</td>
                  <td className="px-3 py-2.5">
                    <span className="text-emerald-600 font-semibold">{c.activePols}</span>
                    <span className="text-muted-foreground">/{c.totalPols}</span>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">
                    {c.lastContact && isValid(parseISO(c.lastContact)) ? format(parseISO(c.lastContact), "dd MMM yyyy") : "Never"}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge className={`text-xs ${loaBadge(c.loaStatus)}`} variant="outline">{c.loaStatus}</Badge>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" title="WhatsApp" onClick={() => navigateTo("comms", c.id, "WhatsApp")}><MessageSquare className="w-3.5 h-3.5 text-emerald-600" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" title="SMS" onClick={() => navigateTo("comms", c.id, "SMS")}><Phone className="w-3.5 h-3.5 text-orange-600" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" title="Email" onClick={() => navigateTo("comms", c.id, "Email")}><Mail className="w-3.5 h-3.5 text-violet-600" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="px-3 py-8 text-center text-muted-foreground text-sm">No clients found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}