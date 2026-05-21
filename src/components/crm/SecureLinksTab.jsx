import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Shield, Eye, Download, Clock, CheckCircle, XCircle, Copy, AlertTriangle, Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";

function statusBadge(link) {
  if (link.status === "revoked") return <Badge className="bg-red-100 text-red-700 text-[10px] gap-1"><XCircle className="w-3 h-3" />Revoked</Badge>;
  if (link.status === "expired") return <Badge className="bg-slate-100 text-slate-500 text-[10px] gap-1"><Clock className="w-3 h-3" />Expired</Badge>;
  if (new Date(link.expires_at) < new Date()) return <Badge className="bg-slate-100 text-slate-500 text-[10px] gap-1"><Clock className="w-3 h-3" />Expired</Badge>;
  if (link.view_count > 0) return <Badge className="bg-emerald-100 text-emerald-700 text-[10px] gap-1"><Eye className="w-3 h-3" />Viewed {link.view_count}×</Badge>;
  return <Badge className="bg-amber-100 text-amber-700 text-[10px] gap-1"><Clock className="w-3 h-3" />Not opened</Badge>;
}

export default function SecureLinksTab({ clientId, sessionLinks = [] }) {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState(null);

  useEffect(() => {
    if (!clientId) { setLoading(false); return; }
    base44.entities.SecureDocumentLink.filter({ client_id: clientId })
      .then(data => setLinks((data || []).sort((a, b) => new Date(b.created_date) - new Date(a.created_date))))
      .catch(() => setLinks([]))
      .finally(() => setLoading(false));
  }, [clientId, sessionLinks.length]);

  const handleRevoke = async (link) => {
    setRevoking(link.id);
    try {
      await base44.functions.invoke("secureDocument", { action: "revoke", link_id: link.id });
      setLinks(prev => prev.map(l => l.id === link.id ? { ...l, status: "revoked" } : l));
      toast.success("Link revoked");
    } catch {
      toast.error("Failed to revoke");
    } finally {
      setRevoking(null);
    }
  };

  const handleCopy = (url) => {
    navigator.clipboard.writeText(url);
    toast.success("Link copied");
  };

  const buildUrl = (token) => `${window.location.origin}/secure-doc?token=${token}`;

  if (loading) return <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;

  if (links.length === 0) {
    return (
      <div className="text-center py-6 text-sm text-muted-foreground">
        <Shield className="w-8 h-8 mx-auto mb-2 opacity-20" />
        No secure links generated yet
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-64 overflow-y-auto">
      {links.map(link => {
        const isExpiredOrRevoked = link.status !== "active" || new Date(link.expires_at) < new Date();
        return (
          <div key={link.id} className="border border-border rounded-lg p-2.5 text-xs space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="font-medium text-foreground truncate flex-1">{link.document_name || link.document_type}</div>
              {statusBadge(link)}
            </div>
            <div className="flex items-center gap-2 text-muted-foreground flex-wrap">
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" />Expires {format(parseISO(link.expires_at), "dd MMM yy HH:mm")}</span>
              {link.last_viewed_at && <span className="flex items-center gap-1 text-emerald-600"><Eye className="w-3 h-3" />Last viewed {format(parseISO(link.last_viewed_at), "dd MMM HH:mm")}</span>}
              {link.failed_attempts > 0 && <span className="flex items-center gap-1 text-amber-600"><AlertTriangle className="w-3 h-3" />{link.failed_attempts} failed attempts</span>}
            </div>
            {!isExpiredOrRevoked && (
              <div className="flex gap-1.5 pt-1">
                <Button size="sm" variant="outline" className="h-6 px-2 text-[10px] gap-1" onClick={() => handleCopy(buildUrl(link.token))}>
                  <Copy className="w-3 h-3" /> Copy
                </Button>
                <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px] gap-1 text-destructive hover:bg-red-50"
                  onClick={() => handleRevoke(link)} disabled={revoking === link.id}>
                  {revoking === link.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3 h-3" />} Revoke
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}