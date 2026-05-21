import React from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PolicyTable({ policies, onEdit, onDelete, editable = true }) {
  const activePolicies = policies.filter(p => p.status === "Active");
  const inactivePolicies = policies.filter(p => p.status === "Inactive");

  if (policies.length === 0) {
    return (
      <div className="p-8 text-center">
        <p className="text-lg font-heading font-semibold text-muted-foreground">&nbsp;</p>
      </div>
    );
  }

  return (
    <div className="px-6">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="bg-primary/10">
            <th className="text-left p-2.5 font-semibold text-primary text-xs uppercase tracking-wider">Content/Product Provider</th>
            <th className="text-left p-2.5 font-semibold text-primary text-xs uppercase tracking-wider">Product Type</th>
            <th colSpan={2} className="text-center p-2.5 font-semibold text-primary text-xs uppercase tracking-wider border-l border-primary/20">Policies/Products</th>
            <th className="text-left p-2.5 font-semibold text-primary text-xs uppercase tracking-wider">Packages</th>
            {editable && <th className="p-2.5 no-print w-16"></th>}
          </tr>
          <tr className="bg-primary/5">
            <th className="p-2.5"></th>
            <th className="p-2.5"></th>
            <th className="text-center p-2.5 font-semibold text-emerald-700 text-xs border-l border-primary/20">Active</th>
            <th className="text-center p-2.5 font-semibold text-muted-foreground text-xs">Inactive</th>
            <th className="p-2.5"></th>
            {editable && <th className="p-2.5"></th>}
          </tr>
        </thead>
        <tbody>
          {policies.map((p, idx) => {
            const isError = /client record not found|unable to match|awaiting content provider/i.test(p.details || "");
            const packageText = (!isError && p.details && p.details.trim()) ? p.details.trim() : "";
            const activeCount = p.status === "Active" ? (p.active_count || 1) : "";
            const inactiveCount = p.status === "Inactive" ? (p.inactive_count || 1) : "";
            return (
            <tr key={idx} className="border-b border-border/50 hover:bg-muted/30">
              <td className="p-2.5 font-medium">{p.product_provider}</td>
              <td className="p-2.5">{p.product_type}</td>
              <td className="p-2.5 text-center border-l border-border/30 font-semibold">{activeCount}</td>
              <td className="p-2.5 text-center font-semibold">{inactiveCount}</td>
              <td className="p-2.5 text-xs max-w-[200px]">{packageText}</td>
              {editable && (
                <td className="p-2.5 no-print">
                  <div className="flex gap-0.5">
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onEdit?.(idx)}>
                      <Pencil className="w-3 h-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => onDelete?.(idx)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </td>
              )}
            </tr>
          );})}
        </tbody>
      </table>

      {/* TOTAL Row */}
      <div className="border-t-2 border-foreground/20 mt-2 pt-3 pb-4 flex flex-wrap gap-6">
        <div className="flex items-center gap-6">
          <div className="text-center px-6 py-2 rounded-lg border border-border">
            <p className="text-2xl font-heading font-bold">{policies.length}</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Total Policies</p>
          </div>
          {activePolicies.length > 0 && (
            <div className="text-center px-6 py-2 rounded-lg border border-emerald-200 bg-emerald-50">
              <p className="text-2xl font-heading font-bold text-emerald-700">{activePolicies.length}</p>
              <p className="text-[10px] uppercase tracking-wider text-emerald-600">Active</p>
            </div>
          )}
          {inactivePolicies.length > 0 && (
            <div className="text-center px-6 py-2 rounded-lg border border-border">
              <p className="text-2xl font-heading font-bold text-muted-foreground">{inactivePolicies.length}</p>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Inactive</p>
            </div>
          )}
          <div className="text-center px-6 py-2 rounded-lg border border-border">
            <p className="text-2xl font-heading font-bold">{[...new Set(policies.map(p => p.product_provider))].length}</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Providers</p>
          </div>
        </div>
      </div>

      {/* Provider List */}
      <div className="pb-4">
        <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2 font-semibold">Providers on Record</p>
        <div className="flex flex-wrap gap-2">
          {[...new Set(policies.map(p => p.product_provider))].map(prov => (
            <span key={prov} className="px-3 py-1 rounded-full border border-border text-xs font-medium">{prov}</span>
          ))}
        </div>
      </div>
    </div>
  );
}