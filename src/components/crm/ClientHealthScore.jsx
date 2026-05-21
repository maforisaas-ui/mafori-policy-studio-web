import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Heart, AlertTriangle, TrendingUp, ArrowRight, ChevronDown, ChevronUp, Phone, Mail, Shield, FileCheck, Clock } from "lucide-react";
import { subDays, parseISO, isValid, formatDistanceToNow } from "date-fns";

function calcScore(client, policies, commLogs, loaRecords) {
  let score = 50;
  const now = new Date();
  const cPolicies = policies.filter(p => p.client_id === client.id);
  const active = cPolicies.filter(p => p.status === "Active").length;
  const inactive = cPolicies.filter(p => p.status === "Inactive").length;

  score += active * 10;
  score -= inactive * 5;

  const loa = loaRecords.find(l => l.client_id === client.id);
  if (loa?.loa_signed_at) score += 15;
  else if (loa?.loa_sent_at) score += 5;
  else score -= 10;

  const lastLog = commLogs.filter(l => l.client_id === client.id)
    .sort((a, b) => (b.created_date || "").localeCompare(a.created_date || ""))[0];
  if (lastLog?.created_date) {
    const d = parseISO(lastLog.created_date);
    if (isValid(d)) {
      const daysAgo = Math.floor((now - d) / (1000 * 60 * 60 * 24));
      if (daysAgo <= 7) score += 15;
      else if (daysAgo <= 30) score += 5;
      else if (daysAgo <= 90) score -= 10;
      else score -= 20;
    }
  } else {
    score -= 20;
  }

  return Math.max(0, Math.min(100, score));
}

function scoreLabel(score) {
  if (score >= 70) return { label: "Healthy", color: "text-emerald-600", bg: "bg-emerald-500", badgeCls: "bg-emerald-100 text-emerald-700 border-emerald-200", ring: "border-emerald-200" };
  if (score >= 40) return { label: "At Risk", color: "text-amber-600", bg: "bg-amber-500", badgeCls: "bg-amber-100 text-amber-700 border-amber-200", ring: "border-amber-200" };
  return { label: "Churn Risk", color: "text-red-600", bg: "bg-red-500", badgeCls: "bg-red-100 text-red-700 border-red-200", ring: "border-red-200" };
}

function ScoreFactor({ icon: Icon, label, value, ok }) {
  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs ${ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span className="font-medium">{label}:</span>
      <span>{value}</span>
    </div>
  );
}

function ClientRow({ client, policies, commLogs, loaRecords, navigateTo }) {
  const [expanded, setExpanded] = useState(false);
  const score = calcScore(client, policies, commLogs, loaRecords);
  const sl = scoreLabel(score);

  const cPolicies = policies.filter(p => p.client_id === client.id);
  const active = cPolicies.filter(p => p.status === "Active");
  const inactive = cPolicies.filter(p => p.status === "Inactive");
  const loa = loaRecords.find(l => l.client_id === client.id);
  const clientLogs = commLogs.filter(l => l.client_id === client.id)
    .sort((a, b) => (b.created_date || "").localeCompare(a.created_date || ""));
  const lastLog = clientLogs[0];

  const loaStatus = loa?.loa_signed_at ? "Signed" : loa?.loa_sent_at ? "Sent (awaiting)" : "Not sent";
  const loaOk = !!loa?.loa_signed_at;

  const hasContact = lastLog?.created_date && isValid(parseISO(lastLog.created_date));
  const lastContactText = hasContact
    ? formatDistanceToNow(parseISO(lastLog.created_date), { addSuffix: true })
    : "Never contacted";
  const daysAgo = hasContact
    ? Math.floor((new Date() - parseISO(lastLog.created_date)) / (1000 * 60 * 60 * 24))
    : 9999;
  const contactOk = daysAgo <= 30;

  const scoreArc = score;
  const strokeColor = score >= 70 ? "#10b981" : score >= 40 ? "#f59e0b" : "#ef4444";

  return (
    <div className={`rounded-xl border ${sl.ring} bg-white shadow-sm transition-all`}>
      {/* Main row */}
      <div
        className="flex items-center gap-4 p-3 cursor-pointer hover:bg-muted/30 rounded-xl"
        onClick={() => setExpanded(e => !e)}
      >
        {/* Score Ring */}
        <div className="relative w-12 h-12 shrink-0">
          <svg viewBox="0 0 36 36" className="w-12 h-12 -rotate-90">
            <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#e5e7eb" strokeWidth="3" />
            <circle cx="18" cy="18" r="15.9155" fill="none"
              stroke={strokeColor}
              strokeWidth="3"
              strokeDasharray={`${scoreArc} ${100 - scoreArc}`}
              strokeLinecap="round" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-xs font-bold">{score}</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm">{client.name} {client.surname}</span>
            <Badge className={`text-xs py-0 border ${sl.badgeCls}`}>{sl.label}</Badge>
          </div>
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            <span className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="w-3 h-3" />{client.phone}</span>
            {client.email && <span className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="w-3 h-3" />{client.email}</span>}
            <span className={`text-xs flex items-center gap-1 ${hasContact ? (contactOk ? "text-emerald-600" : "text-amber-600") : "text-red-500"}`}>
              <Clock className="w-3 h-3" />
              {hasContact ? (
                <><span className="font-medium">Contacted</span> {lastContactText}</>
              ) : "Never contacted"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-xs text-muted-foreground hidden sm:flex gap-3">
            <span className="text-emerald-600 font-medium">{active.length} active</span>
            {inactive.length > 0 && <span className="text-red-400">{inactive.length} inactive</span>}
          </div>
          <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={e => { e.stopPropagation(); navigateTo("comms", client.id); }}>
            Contact <ArrowRight className="w-3 h-3" />
          </Button>
          {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </div>

      {/* Expanded Detail */}
      {expanded && (
        <div className="border-t border-border px-4 py-4 space-y-4">
          {/* Score Factors */}
          <div>
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Score Breakdown</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <ScoreFactor icon={Shield} label="Active Policies" value={active.length} ok={active.length > 0} />
              <ScoreFactor icon={AlertTriangle} label="Inactive Policies" value={inactive.length} ok={inactive.length === 0} />
              <ScoreFactor icon={FileCheck} label="LOA Status" value={loaStatus} ok={loaOk} />
              <ScoreFactor icon={Clock} label="Last Contact" value={lastContactText} ok={contactOk} />
            </div>
          </div>

          {/* Policies List */}
          {cPolicies.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Policies ({cPolicies.length})</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {cPolicies.map((p, i) => (
                  <div key={i} className={`flex items-center justify-between px-3 py-2 rounded-md border text-xs ${p.status === "Active" ? "bg-emerald-50 border-emerald-100" : "bg-slate-50 border-slate-200"}`}>
                    <div>
                      <span className="font-medium">{p.product_provider}</span>
                      {p.product_type && <span className="text-muted-foreground ml-1">· {p.product_type}</span>}
                      {p.policy_number && <span className="text-muted-foreground ml-1">· #{p.policy_number}</span>}
                    </div>
                    <span className={`font-semibold ${p.status === "Active" ? "text-emerald-600" : "text-slate-400"}`}>{p.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Comms */}
          {clientLogs.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Recent Communications</div>
              <div className="space-y-1">
                {clientLogs.slice(0, 5).map((log, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-md bg-muted/40">
                    <span className={`font-medium w-16 ${log.channel === "WhatsApp" ? "text-emerald-600" : log.channel === "Email" ? "text-purple-600" : log.channel === "SMS" ? "text-orange-500" : "text-blue-500"}`}>{log.channel}</span>
                    <span className="flex-1 text-muted-foreground truncate">{log.body || log.subject || "—"}</span>
                    <span className="text-muted-foreground shrink-0">
                      {log.created_date && isValid(parseISO(log.created_date)) ? formatDistanceToNow(parseISO(log.created_date), { addSuffix: true }) : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {cPolicies.length === 0 && clientLogs.length === 0 && (
            <p className="text-xs text-muted-foreground italic">No policy or communication records found for this client.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function ClientHealthScore({ clients, policies, commLogs, loaRecords, navigateTo }) {
  const [filter, setFilter] = useState("all");

  const scored = clients.map(c => ({
    ...c,
    score: calcScore(c, policies, commLogs, loaRecords),
  })).sort((a, b) => a.score - b.score);

  const churnRisks = scored.filter(c => c.score < 40);
  const atRisk = scored.filter(c => c.score >= 40 && c.score < 70);
  const healthy = scored.filter(c => c.score >= 70);

  const filtered = filter === "churn" ? churnRisks : filter === "risk" ? atRisk : filter === "healthy" ? healthy : scored;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <button onClick={() => setFilter(filter === "churn" ? "all" : "churn")}
          className={`rounded-xl border p-4 text-center transition-all hover:shadow-md ${filter === "churn" ? "ring-2 ring-red-400" : ""} bg-red-50 border-red-200`}>
          <AlertTriangle className="w-5 h-5 text-red-500 mx-auto mb-1" />
          <div className="text-2xl font-bold text-red-600">{churnRisks.length}</div>
          <div className="text-xs text-red-600 font-medium">Churn Risk</div>
          <div className="text-xs text-red-400 mt-0.5">Score &lt; 40</div>
        </button>
        <button onClick={() => setFilter(filter === "risk" ? "all" : "risk")}
          className={`rounded-xl border p-4 text-center transition-all hover:shadow-md ${filter === "risk" ? "ring-2 ring-amber-400" : ""} bg-amber-50 border-amber-200`}>
          <TrendingUp className="w-5 h-5 text-amber-500 mx-auto mb-1" />
          <div className="text-2xl font-bold text-amber-600">{atRisk.length}</div>
          <div className="text-xs text-amber-600 font-medium">At Risk</div>
          <div className="text-xs text-amber-400 mt-0.5">Score 40–69</div>
        </button>
        <button onClick={() => setFilter(filter === "healthy" ? "all" : "healthy")}
          className={`rounded-xl border p-4 text-center transition-all hover:shadow-md ${filter === "healthy" ? "ring-2 ring-emerald-400" : ""} bg-emerald-50 border-emerald-200`}>
          <Heart className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
          <div className="text-2xl font-bold text-emerald-600">{healthy.length}</div>
          <div className="text-xs text-emerald-600 font-medium">Healthy</div>
          <div className="text-xs text-emerald-400 mt-0.5">Score ≥ 70</div>
        </button>
      </div>

      {filter !== "all" && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Showing: <strong>{filter === "churn" ? "Churn Risk" : filter === "risk" ? "At Risk" : "Healthy"}</strong> ({filtered.length} clients)</span>
          <button onClick={() => setFilter("all")} className="text-xs text-primary underline">Clear filter</button>
        </div>
      )}

      {/* Client List */}
      <div className="space-y-2">
        {filtered.map(c => (
          <ClientRow
            key={c.id}
            client={c}
            policies={policies}
            commLogs={commLogs}
            loaRecords={loaRecords}
            navigateTo={navigateTo}
          />
        ))}
        {filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No clients in this category</p>}
      </div>
    </div>
  );
}