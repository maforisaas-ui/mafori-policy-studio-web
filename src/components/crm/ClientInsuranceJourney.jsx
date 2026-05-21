import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import {
  Shield, FileText, CheckCircle2, AlertCircle, Clock, Upload,
  ChevronDown, ChevronUp, ExternalLink, FileCheck, XCircle
} from "lucide-react";
import { format, parseISO, isValid, differenceInDays } from "date-fns";

const DOCUMENT_REQUIREMENTS = [
  { key: "loa", label: "Letter of Authorisation (LOA)", description: "Required to access policy information on your behalf" },
  { key: "id_copy", label: "Certified ID Copy", description: "SA ID or passport — certified within 3 months" },
  { key: "policy_docs", label: "Policy Documents", description: "Original policy schedule from each provider" },
  { key: "bank_statement", label: "Bank Statement", description: "3 months — for premium verification" },
];

function JourneyStep({ step, active, done }) {
  return (
    <div className={`flex items-start gap-3 p-3 rounded-lg border transition-all ${done ? "bg-emerald-50 border-emerald-200" : active ? "bg-amber-50 border-amber-200" : "bg-muted/30 border-border"}`}>
      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${done ? "bg-emerald-500 text-white" : active ? "bg-amber-500 text-white" : "bg-muted text-muted-foreground"}`}>
        {done ? <CheckCircle2 className="w-4 h-4" /> : step.number}
      </div>
      <div>
        <div className={`text-sm font-semibold ${done ? "text-emerald-700" : active ? "text-amber-700" : "text-muted-foreground"}`}>{step.label}</div>
        <div className="text-xs text-muted-foreground mt-0.5">{step.description}</div>
      </div>
      {active && <Badge className="ml-auto bg-amber-100 text-amber-700 border-amber-300 shrink-0">In Progress</Badge>}
      {done && <Badge className="ml-auto bg-emerald-100 text-emerald-700 border-emerald-300 shrink-0">Complete</Badge>}
    </div>
  );
}

export default function ClientInsuranceJourney({ client, policies, loaRecords, commLogs }) {
  const [uploading, setUploading] = useState(null);
  const [expandedPolicy, setExpandedPolicy] = useState(null);

  const loa = loaRecords?.find(l => l.client_id === client.id);
  const loaSigned = !!loa?.loa_signed_at;
  const loaSent = !!loa?.loa_sent_at;

  const activePolicies = policies.filter(p => p.status === "Active");
  const inactivePolicies = policies.filter(p => p.status === "Inactive");
  const totalContacts = commLogs.filter(l => l.client_id === client.id).length;

  const loaExpiryDate = loaSigned ? new Date(new Date(loa.loa_signed_at).getTime() + 365 * 24 * 60 * 60 * 1000) : null;
  const loaDaysLeft = loaExpiryDate ? differenceInDays(loaExpiryDate, new Date()) : null;

  // Journey steps
  const steps = [
    { number: 1, label: "Client Onboarded", description: "Profile created and contact details captured" },
    { number: 2, label: "LOA Sent", description: "Letter of Authorisation sent to client for signature" },
    { number: 3, label: "LOA Signed", description: "Client has digitally signed the authorisation" },
    { number: 4, label: "Portfolio Requested", description: "Policy data requested from providers via Astute" },
    { number: 5, label: "Portfolio Reviewed", description: "Full portfolio analysis and report generated" },
    { number: 6, label: "Report Shared", description: "Consolidated report delivered to client" },
  ];

  const stepDone = [
    true,             // 1: always done if client exists
    loaSent,          // 2
    loaSigned,        // 3
    policies.length > 0, // 4
    policies.length > 0, // 5
    totalContacts > 0,   // 6
  ];
  const currentStep = stepDone.lastIndexOf(true);

  // Policy expiry alerts
  const expiringPolicies = activePolicies.filter(p => {
    if (!p.end_date || !isValid(parseISO(p.end_date))) return false;
    const days = differenceInDays(parseISO(p.end_date), new Date());
    return days >= 0 && days <= 30;
  });

  const handleUploadDoc = async (policyId, file) => {
    if (!file) return;
    setUploading(policyId);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    await base44.entities.Policy.update(policyId, { document_url: file_url });
    setUploading(null);
  };

  return (
    <div className="space-y-6">
      {/* Expiry Alerts */}
      {expiringPolicies.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <div className="flex items-center gap-2 text-red-700 font-semibold mb-2">
            <AlertCircle className="w-4 h-4" /> {expiringPolicies.length} Policy Expiring Soon
          </div>
          {expiringPolicies.map(p => (
            <div key={p.id} className="text-sm text-red-600">
              <span className="font-medium">{p.product_provider}</span> — {p.product_type}
              {p.end_date && ` · Expires ${format(parseISO(p.end_date), "dd MMM yyyy")}`}
              {p.end_date && ` (${differenceInDays(parseISO(p.end_date), new Date())} days)`}
            </div>
          ))}
        </div>
      )}

      {/* LOA Status Banner */}
      <div className={`rounded-xl border p-4 flex items-center gap-3 ${loaSigned ? "bg-emerald-50 border-emerald-200" : loaSent ? "bg-amber-50 border-amber-200" : "bg-slate-50 border-slate-200"}`}>
        {loaSigned ? <FileCheck className="w-5 h-5 text-emerald-600 shrink-0" /> : <Clock className="w-5 h-5 text-amber-500 shrink-0" />}
        <div className="flex-1">
          <div className={`font-semibold text-sm ${loaSigned ? "text-emerald-700" : loaSent ? "text-amber-700" : "text-slate-600"}`}>
            LOA: {loaSigned ? "Active & Signed" : loaSent ? "Sent — Awaiting Signature" : "Not Yet Sent"}
          </div>
          {loaSigned && loaExpiryDate && (
            <div className={`text-xs mt-0.5 ${loaDaysLeft !== null && loaDaysLeft <= 30 ? "text-red-600 font-medium" : "text-muted-foreground"}`}>
              Expires {format(loaExpiryDate, "dd MMMM yyyy")}
              {loaDaysLeft !== null && loaDaysLeft <= 30 && ` — ${loaDaysLeft} days remaining!`}
            </div>
          )}
          {loaSigned && loa.loa_signed_at && (
            <div className="text-xs text-muted-foreground">Signed {format(parseISO(loa.loa_signed_at), "dd MMM yyyy")}</div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Active Policies", value: activePolicies.length, color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" },
          { label: "Inactive Policies", value: inactivePolicies.length, color: "text-slate-500", bg: "bg-slate-50 border-slate-200" },
          { label: "Communications", value: totalContacts, color: "text-blue-600", bg: "bg-blue-50 border-blue-200" },
          { label: "Expiring Soon", value: expiringPolicies.length, color: expiringPolicies.length > 0 ? "text-red-600" : "text-slate-400", bg: expiringPolicies.length > 0 ? "bg-red-50 border-red-200" : "bg-slate-50 border-slate-200" },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border p-3 text-center ${s.bg}`}>
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Insurance Journey */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-heading">Insurance Journey</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {steps.map((step, i) => (
            <JourneyStep key={i} step={step} done={stepDone[i]} active={!stepDone[i] && (i === 0 || stepDone[i - 1])} />
          ))}
        </CardContent>
      </Card>

      {/* Policy Details */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-heading">Policy Status & Documents</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {policies.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No policies recorded</p>}
          {policies.map(p => {
            const isExpanded = expandedPolicy === p.id;
            const daysToExpiry = p.end_date && isValid(parseISO(p.end_date)) ? differenceInDays(parseISO(p.end_date), new Date()) : null;
            return (
              <div key={p.id} className={`rounded-xl border transition-all ${p.status === "Active" ? "border-emerald-200" : "border-slate-200"}`}>
                <div
                  className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/20 rounded-xl"
                  onClick={() => setExpandedPolicy(isExpanded ? null : p.id)}
                >
                  <Shield className={`w-4 h-4 shrink-0 ${p.status === "Active" ? "text-emerald-500" : "text-slate-400"}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{p.product_provider}</span>
                      <span className="text-xs text-muted-foreground">{p.product_type}</span>
                      {p.policy_number && <span className="text-xs text-muted-foreground font-mono">#{p.policy_number}</span>}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <Badge variant="outline" className={`text-xs py-0 ${p.status === "Active" ? "text-emerald-700 border-emerald-300 bg-emerald-50" : "text-slate-500"}`}>
                        {p.status}
                      </Badge>
                      {p.premium && <span className="text-xs text-muted-foreground">R{p.premium}/mo</span>}
                      {daysToExpiry !== null && (
                        <span className={`text-xs font-medium ${daysToExpiry <= 30 ? "text-red-600" : "text-muted-foreground"}`}>
                          Expires {format(parseISO(p.end_date), "dd MMM yyyy")}
                          {daysToExpiry <= 30 && ` (${daysToExpiry}d)`}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {p.document_url ? (
                      <a href={p.document_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
                        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-emerald-600">
                          <FileCheck className="w-3 h-3" /> Doc
                        </Button>
                      </a>
                    ) : (
                      <label onClick={e => e.stopPropagation()} className="cursor-pointer">
                        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 pointer-events-none" disabled={uploading === p.id}>
                          <Upload className="w-3 h-3" /> {uploading === p.id ? "..." : "Upload"}
                        </Button>
                        <input type="file" accept=".pdf,.jpg,.png" className="hidden" onChange={e => handleUploadDoc(p.id, e.target.files[0])} />
                      </label>
                    )}
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-border px-4 py-3 grid sm:grid-cols-2 gap-3 text-xs">
                    {p.details && <div><span className="font-semibold text-muted-foreground uppercase tracking-wide">Details: </span>{p.details}</div>}
                    {p.benefit && <div><span className="font-semibold text-muted-foreground uppercase tracking-wide">Benefit: </span>{p.benefit}</div>}
                    {p.start_date && <div><span className="font-semibold text-muted-foreground uppercase tracking-wide">Start Date: </span>{format(parseISO(p.start_date), "dd MMM yyyy")}</div>}
                    {p.end_date && <div><span className="font-semibold text-muted-foreground uppercase tracking-wide">End Date: </span>{format(parseISO(p.end_date), "dd MMM yyyy")}</div>}
                    {p.beneficiary && <div><span className="font-semibold text-muted-foreground uppercase tracking-wide">Beneficiary: </span>{p.beneficiary}</div>}
                    {!p.details && !p.benefit && !p.start_date && !p.beneficiary && (
                      <p className="text-muted-foreground italic col-span-2">No additional details recorded.</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Document Checklist */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-heading">Document Requirements</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {DOCUMENT_REQUIREMENTS.map(req => {
            const isComplete = req.key === "loa" ? loaSigned : req.key === "policy_docs" ? policies.some(p => p.document_url) : false;
            return (
              <div key={req.key} className={`flex items-start gap-3 p-3 rounded-lg border ${isComplete ? "bg-emerald-50 border-emerald-200" : "bg-slate-50 border-slate-200"}`}>
                {isComplete
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  : <XCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                }
                <div>
                  <div className={`text-sm font-medium ${isComplete ? "text-emerald-700" : "text-slate-700"}`}>{req.label}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{req.description}</div>
                </div>
                {isComplete && <Badge className="ml-auto bg-emerald-100 text-emerald-700 border-emerald-200 shrink-0 text-xs">✓ Done</Badge>}
                {!isComplete && <Badge className="ml-auto bg-slate-100 text-slate-500 border-slate-200 shrink-0 text-xs">Pending</Badge>}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}